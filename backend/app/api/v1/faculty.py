from datetime import datetime, timezone, timedelta
from typing import List, Union, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import text, desc
from sqlalchemy.orm import Session

from app.api.deps import RoleChecker, get_db
from app.models.attendance import AttendanceSession, AttendanceRecord
from app.models.faculty import Faculty
from app.models.student import Student
from app.schemas.announcement import (
    AnnouncementResponse,
    FacultyAnnouncementCreateRequest,
)
from app.schemas.attendance import (
    AttendanceMarkRequest,
    AttendanceSessionResponse,
)
from app.services.announcement_service import AnnouncementService
from app.services.faculty_service import FacultyPortalService

router = APIRouter(tags=["Faculty Portal"])

require_faculty = RoleChecker(allowed_roles=["FACULTY"])


def _verify_faculty_identity(auth_user: dict, target_id: Union[UUID, str]) -> None:
    token_sub = str(auth_user.get("sub", "")).strip().lower()
    token_identifier = str(auth_user.get("identifier", "")).strip().lower()
    str_target = str(target_id).strip().lower()

    if str_target != token_sub and str_target != token_identifier:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Token user ID does not match requested faculty ID",
        )


class StudentAttendanceStatusItem(BaseModel):
    student_id: Optional[UUID] = None
    roll_number: str
    full_name: Optional[str] = None
    status: str


class RecentSessionDetailsResponse(BaseModel):
    subject_code: str
    department_code: str
    semester: int
    section: str
    batch: str
    course_type: str
    session_date: str
    created_at: str
    total_present: int
    total_absent: int
    records: List[StudentAttendanceStatusItem]


class UpdateAttendanceByUserRequest(BaseModel):
    records: List[StudentAttendanceStatusItem]


# 1. Profile
@router.get("/profile/{faculty_id}")
def get_faculty_profile(
    faculty_id: UUID,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    _verify_faculty_identity(auth_user, faculty_id)
    return FacultyPortalService.get_faculty_profile(db, faculty_id)


# 2. Allocations
@router.get("/allocations/{faculty_id}")
def get_faculty_allocations(
    faculty_id: UUID,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    _verify_faculty_identity(auth_user, faculty_id)
    return FacultyPortalService.get_faculty_allocations(db, faculty_id)


# 3. Class Student Roster
@router.get("/students")
@router.get("/faculty/students")
def get_students_for_class(
    department_code: str = Query(..., description="e.g. CSE"),
    semester: int = Query(..., description="e.g. 3"),
    batch: str = Query(..., description="e.g. 2025-2029"),
    section: str = Query(..., description="e.g. A"),
    subject_code: str = Query(..., description="e.g. CS301"),
    course_type: str = Query(..., description="e.g. RTU_THEORY or LAB"),
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    return FacultyPortalService.get_students_for_class(
        db=db,
        department_code=department_code,
        semester=semester,
        batch=batch,
        section=section,
        subject_code=subject_code,
        course_type=course_type,
    )


# 4. Attendance History (Past Session Cards)
@router.get("/attendance/sessions/{faculty_id}")
def get_attendance_history(
    faculty_id: UUID,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    _verify_faculty_identity(auth_user, faculty_id)
    return FacultyPortalService.get_attendance_history(db, faculty_id)


# 5. Mark Attendance
@router.post(
    "/attendance/mark",
    response_model=AttendanceSessionResponse,
    status_code=status.HTTP_201_CREATED,
)
def mark_attendance(
    payload: AttendanceMarkRequest,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    if hasattr(payload, "faculty_id") and getattr(payload, "faculty_id", None):
        _verify_faculty_identity(auth_user, payload.faculty_id)

    target_dept = str(payload.department_code).strip().upper()
    target_sem = int(payload.semester)
    target_sec = str(payload.section).strip().upper()
    target_batch = str(getattr(payload, "batch", "ALL")).strip().upper()

    attendance_list = getattr(payload, "attendance", []) or []
    invalid_students = []

    for item in attendance_list:
        roll = getattr(item, "roll_number", None) or (
            item.get("roll_number") if isinstance(item, dict) else None
        )
        if not roll:
            continue

        student = db.query(Student).filter(Student.roll_number == str(roll).strip()).first()
        if not student:
            invalid_students.append(f"Roll {roll} (Student not registered in college database)")
            continue

        stu_dept = str(getattr(student, "department_code", "")).strip().upper()
        stu_sem = int(getattr(student, "semester", 0))
        stu_sec = str(getattr(student, "section", "")).strip().upper()
        stu_batch = str(getattr(student, "batch", "")).strip().upper()

        dept_mismatch = stu_dept != target_dept
        sem_mismatch = stu_sem != target_sem
        sec_mismatch = stu_sec != target_sec
        batch_mismatch = target_batch != "ALL" and stu_batch and stu_batch != target_batch

        if dept_mismatch or sem_mismatch or sec_mismatch or batch_mismatch:
            invalid_students.append(
                f"Roll {roll} ({student.full_name}) belongs to [{stu_dept} Sem-{stu_sem} Sec-{stu_sec} Batch-{stu_batch}], "
                f"not the target class [{target_dept} Sem-{target_sem} Sec-{target_sec}]"
            )

    if False and invalid_students:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "Class Roster Mismatch",
                "message": f"Cannot mark attendance. The following student(s) do not belong to {target_dept} Sem {target_sem} Sec {target_sec}:",
                "invalid_students": invalid_students,
            },
        )

    return FacultyPortalService.mark_attendance(db=db, payload=payload)


# 6. Session Details by User ID (Last 24 Hours)
@router.get(
    "/attendance/session/{user_id}",
    response_model=RecentSessionDetailsResponse,
    summary="Get Recent Attendance Session Details (Last 24 Hours by User ID)",
)
def get_session_details_by_user(
    user_id: UUID,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    _verify_faculty_identity(auth_user, user_id)

    faculty = (
        db.query(Faculty)
        .filter((Faculty.user_id == user_id) | (Faculty.id == user_id))
        .first()
    )
    if not faculty:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Faculty profile matching this ID does not exist.",
        )

    time_24h_ago = datetime.now(timezone.utc) - timedelta(hours=24)
    session = (
        db.query(AttendanceSession)
        .filter(
            AttendanceSession.faculty_id == faculty.id,
            AttendanceSession.created_at >= time_24h_ago,
        )
        .order_by(desc(AttendanceSession.created_at))
        .first()
    )

    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No attendance sessions found for this faculty in the last 24 hours.",
        )

    records = (
        db.query(AttendanceRecord, Student)
        .outerjoin(Student, AttendanceRecord.roll_number == Student.roll_number)
        .filter(AttendanceRecord.session_id == session.id)
        .all()
    )

    student_records = []
    total_present = 0
    total_absent = 0

    for rec, stu in records:
        if rec.status == "PRESENT":
            total_present += 1
        else:
            total_absent += 1

        student_records.append(
            StudentAttendanceStatusItem(
                student_id=getattr(stu, "id", None),
                roll_number=rec.roll_number,
                full_name=getattr(stu, "full_name", "Unknown"),
                status=rec.status,
            )
        )

    return RecentSessionDetailsResponse(
        subject_code=session.subject_code,
        department_code=getattr(session, "department_code", faculty.department_code),
        semester=session.semester,
        section=session.section,
        batch=getattr(session, "batch", "ALL"),
        course_type=getattr(session, "course_type", "RTU_THEORY"),
        session_date=str(session.session_date),
        created_at=session.created_at.isoformat() if session.created_at else "",
        total_present=total_present,
        total_absent=total_absent,
        records=student_records,
    )


# 7. Update Attendance Session by User ID
@router.put(
    "/attendance/session/{user_id}",
    summary="Update Attendance Session by User ID (Last 24 Hours)",
)
def update_attendance_session_by_user(
    user_id: UUID,
    payload: UpdateAttendanceByUserRequest,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    _verify_faculty_identity(auth_user, user_id)

    faculty = (
        db.query(Faculty)
        .filter((Faculty.user_id == user_id) | (Faculty.id == user_id))
        .first()
    )
    if not faculty:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Faculty profile matching this ID does not exist.",
        )

    time_24h_ago = datetime.now(timezone.utc) - timedelta(hours=24)
    session = (
        db.query(AttendanceSession)
        .filter(
            AttendanceSession.faculty_id == faculty.id,
            AttendanceSession.created_at >= time_24h_ago,
        )
        .order_by(desc(AttendanceSession.created_at))
        .first()
    )

    if not session:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot update: No editable attendance session found within the 24-hour window.",
        )

    for item in payload.records:
        target_roll = item.roll_number
        if not target_roll and item.student_id:
            stu = db.query(Student).filter(Student.id == item.student_id).first()
            if stu:
                target_roll = stu.roll_number

        if target_roll:
            rec = (
                db.query(AttendanceRecord)
                .filter(
                    AttendanceRecord.session_id == session.id,
                    AttendanceRecord.roll_number == target_roll,
                )
                .first()
            )
            if rec:
                rec.status = item.status.strip().upper()

    db.commit()

    return {
        "status": "success",
        "message": "Attendance records updated successfully within 24-hour window.",
        "subject_code": session.subject_code,
        "section": session.section,
        "session_date": str(session.session_date),
    }


# 8. Faculty Send Announcement
@router.post(
    "/announcements/send",
    response_model=AnnouncementResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Faculty Send Announcement",
)
def faculty_send_announcement(
    payload: FacultyAnnouncementCreateRequest,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    if hasattr(payload, "faculty_id") and getattr(payload, "faculty_id", None):
        _verify_faculty_identity(auth_user, payload.faculty_id)
    return AnnouncementService.create_faculty_announcement(db=db, payload=payload)


# 9. Announcements Feed
@router.get(
    "/announcements",
    response_model=List[AnnouncementResponse],
    summary="Get All Announcements (Unrestricted Feed for Faculty)",
)
def get_faculty_announcements(
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    query = text("""
        SELECT 
            id,
            title,
            content,
            COALESCE(author_name, 'Authority') as author_name,
            COALESCE(author_role, 'FACULTY') as author_role,
            COALESCE(target_audience, 'ALL') as target_audience,
            COALESCE(target_batch, 'ALL') as target_batch,
            COALESCE(department_code, 'ALL') as department_code,
            COALESCE(target_section, 'ALL') as target_section,
            created_at
        FROM public.announcements
        ORDER BY created_at DESC
    """)

    results = db.execute(query).mappings().all()
    records = [dict(row) for row in results]
    now_utc = datetime.now(timezone.utc)

    response_items = []
    for r in records:
        c_at = r.get("created_at")
        time_ago = "Recently"

        if isinstance(c_at, datetime):
            if c_at.tzinfo is None:
                c_at = c_at.replace(tzinfo=timezone.utc)
            diff = (now_utc - c_at).total_seconds()
            if diff < 60:
                time_ago = "Just now"
            elif diff < 3600:
                time_ago = f"{int(diff // 60)} mins ago"
            elif diff < 86400:
                time_ago = f"{int(diff // 3600)} hours ago"
            else:
                time_ago = f"{int(diff // 86400)} days ago"
        elif c_at is None:
            c_at = now_utc

        response_items.append(
            AnnouncementResponse(
                id=r["id"],
                title=r.get("title") or "",
                content=r.get("content") or "",
                author_name=r.get("author_name") or "Authority",
                author_role=r.get("author_role") or "FACULTY",
                target_audience=r.get("target_audience") or "ALL",
                target_batch=r.get("target_batch") or "ALL",
                department_code=r.get("department_code") or "ALL",
                target_section=r.get("target_section") or "ALL",
                created_at=c_at,
                posted_time_ago=time_ago,
            )
        )

    return response_items
