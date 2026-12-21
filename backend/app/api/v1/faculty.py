from datetime import datetime, timezone, timedelta
from typing import List, Union, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import text, desc, func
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
    AttendanceUpdateRequest,
    AttendanceRecordItem,
)
from app.services.announcement_service import AnnouncementService
from app.services.faculty_service import FacultyPortalService

router = APIRouter(tags=["Faculty Portal"])

require_faculty = RoleChecker(allowed_roles=["FACULTY"])


def _verify_faculty_identity(auth_user: dict, target_id: Union[UUID, str], db: Optional[Session] = None) -> None:
    token_sub = str(auth_user.get("sub", "")).strip().lower()
    token_identifier = str(auth_user.get("identifier", "")).strip().lower()
    token_fac_id = str(auth_user.get("faculty_id", "")).strip().lower()
    str_target = str(target_id).strip().lower()

    if str_target in (token_sub, token_identifier, token_fac_id):
        return

    if db is not None:
        try:
            fac = FacultyPortalService.resolve_faculty(db, target_id)
            if str(fac.user_id or "").lower() == token_sub or str(fac.id).lower() in (token_sub, token_fac_id):
                return
        except HTTPException:
            pass

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Forbidden: Token user ID does not match requested faculty ID",
    )


class StudentAttendanceStatusItem(BaseModel):
    student_id: Optional[UUID] = None
    roll_number: str
    full_name: Optional[str] = None
    status: str

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str) -> str:
        clean = str(v or "").strip().upper()
        if clean not in {"PRESENT", "ABSENT", "LATE"}:
            raise ValueError(f"Invalid attendance status '{v}'")
        return clean


class RecentSessionDetailsResponse(BaseModel):
    session_id: Optional[str] = None
    subject_code: str
    department_code: str
    semester: int
    section: str
    batch: str
    course_type: str
    session_date: str
    created_at: str
    is_editable: bool = True
    hours_remaining_to_edit: float = 24.0
    total_present: int
    total_absent: int
    records: List[StudentAttendanceStatusItem]


class UpdateAttendanceByUserRequest(BaseModel):
    records: List[StudentAttendanceStatusItem] = Field(..., min_length=1)


# 1. Profile (supports both /profile/{id} and /faculty/profile/{id})
@router.get("/profile/{faculty_id}")
@router.get("/faculty/profile/{faculty_id}")
def get_faculty_profile(
    faculty_id: Union[UUID, str],
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    _verify_faculty_identity(auth_user, faculty_id, db=db)
    return FacultyPortalService.get_faculty_profile(db, faculty_id)


# 2. Allocations (supports both /allocations/{id} and /faculty/allocations/{id})
@router.get("/allocations/{faculty_id}")
@router.get("/faculty/allocations/{faculty_id}")
def get_faculty_allocations(
    faculty_id: Union[UUID, str],
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    _verify_faculty_identity(auth_user, faculty_id, db=db)
    return FacultyPortalService.get_faculty_allocations(db, faculty_id)


# 3. Class Student Roster & Student Lookup
@router.get("/students")
@router.get("/faculty/students")
def get_students_for_class(
    department_code: str = Query("CSE", description="e.g. CSE"),
    semester: int = Query(3, description="e.g. 3"),
    batch: Optional[str] = Query(None, description="e.g. 2025-2029 or ALL"),
    section: str = Query("A", description="e.g. A or ALL"),
    subject_code: Optional[str] = Query(None, description="e.g. CS301"),
    course_type: Optional[str] = Query(None, description="e.g. RTU_THEORY or LAB"),
    search: Optional[str] = Query(None, description="Name or roll number search"),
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
        search=search,
    )


# 4. Attendance History (Past Session Cards)
@router.get("/attendance/sessions/{faculty_id}")
@router.get("/faculty/attendance/sessions/{faculty_id}")
def get_attendance_history(
    faculty_id: Union[UUID, str],
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    _verify_faculty_identity(auth_user, faculty_id, db=db)
    return FacultyPortalService.get_attendance_history(db, faculty_id)


# 5. Mark Attendance (with section-transfer consistency validation)
@router.post(
    "/attendance/mark",
    response_model=AttendanceSessionResponse,
    status_code=status.HTTP_201_CREATED,
)
@router.post(
    "/faculty/attendance/mark",
    response_model=AttendanceSessionResponse,
    status_code=status.HTTP_201_CREATED,
)
def mark_attendance(
    payload: AttendanceMarkRequest,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    if getattr(payload, "faculty_id", None):
        _verify_faculty_identity(auth_user, payload.faculty_id, db=db)

    target_dept = str(payload.department_code).strip().upper()
    target_sem = int(payload.semester)
    target_sec = str(payload.section).strip().upper()

    attendance_list = getattr(payload, "attendance", []) or []
    invalid_students = []

    for item in attendance_list:
        roll = getattr(item, "roll_number", None)
        if not roll:
            continue

        student = (
            db.query(Student)
            .filter(func.upper(func.trim(Student.roll_number)) == str(roll).strip().upper())
            .first()
        )
        if not student:
            invalid_students.append(f"Roll {roll} (Student not registered in database)")
            continue

        stu_dept = str(getattr(student, "department_code", "")).strip().upper()
        stu_sem = int(getattr(student, "current_sem", 0))
        stu_sec = str(getattr(student, "section", "")).strip().upper()

        if stu_dept != target_dept or stu_sem != target_sem or stu_sec != target_sec:
            invalid_students.append(
                f"Roll {roll} ({student.full_name}) is currently in [{stu_dept} Sem-{stu_sem} Sec-{stu_sec}], "
                f"not [{target_dept} Sem-{target_sem} Sec-{target_sec}]"
            )

    if invalid_students:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "Section-Transfer / Roster Mismatch",
                "message": (
                    f"Cannot mark attendance for {target_dept} Sem {target_sem} Sec {target_sec}. "
                    "One or more students belong to a different section or semester."
                ),
                "invalid_students": invalid_students,
            },
        )

    return FacultyPortalService.mark_attendance(db=db, payload=payload)


# 6a. Exact Session Details by session_id (Preserves historical section membership)
@router.get(
    "/attendance/session-detail/{session_id}",
    summary="Get Attendance Session Details by Exact Session ID",
)
@router.get(
    "/faculty/attendance/session-detail/{session_id}",
    summary="Get Attendance Session Details by Exact Session ID",
)
def get_session_details_by_session_id(
    session_id: UUID,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    fac_ident = auth_user.get("faculty_id") or auth_user.get("sub")
    return FacultyPortalService.get_session_details_rich(
        db=db,
        session_id=session_id,
        faculty_identifier=fac_ident,
    )


# 6b. Update Attendance Session by Exact Session ID
@router.put(
    "/attendance/session-detail/{session_id}",
    summary="Update Attendance Session by Exact Session ID (Within 24h Window)",
)
@router.put(
    "/faculty/attendance/session-detail/{session_id}",
    summary="Update Attendance Session by Exact Session ID (Within 24h Window)",
)
def update_attendance_session_by_session_id(
    session_id: UUID,
    payload: UpdateAttendanceByUserRequest,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    fac_ident = auth_user.get("faculty_id") or auth_user.get("sub")
    faculty = FacultyPortalService.resolve_faculty(db, fac_ident)
    update_req = AttendanceUpdateRequest(
        faculty_id=faculty.id,
        attendance=[
            AttendanceRecordItem(roll_number=r.roll_number, status=r.status)
            for r in payload.records
        ],
    )
    res = FacultyPortalService.update_attendance_session(
        db=db,
        session_id=session_id,
        payload=update_req,
    )
    return {
        "status": "success",
        "message": "Attendance records updated successfully within 24-hour window.",
        "session_id": str(res.session_id),
        "subject_code": res.subject_code,
        "session_date": str(res.session_date),
        "total_records": res.total_records,
        "hours_remaining_to_edit": res.hours_remaining_to_edit,
    }


# 6c. Session Details by User ID (Optional session_id query param or latest in 24h)
@router.get(
    "/attendance/session/{user_id}",
    response_model=RecentSessionDetailsResponse,
    summary="Get Recent Attendance Session Details (Last 24 Hours by User ID)",
)
@router.get(
    "/faculty/attendance/session/{user_id}",
    response_model=RecentSessionDetailsResponse,
    summary="Get Recent Attendance Session Details (Last 24 Hours by User ID)",
)
def get_session_details_by_user(
    user_id: UUID,
    session_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    _verify_faculty_identity(auth_user, user_id, db=db)
    faculty = FacultyPortalService.resolve_faculty(db, user_id)

    if session_id is not None:
        rich = FacultyPortalService.get_session_details_rich(
            db=db,
            session_id=session_id,
            faculty_identifier=faculty.id,
        )
        return RecentSessionDetailsResponse(**rich)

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

    rich = FacultyPortalService.get_session_details_rich(
        db=db,
        session_id=session.id,
        faculty_identifier=faculty.id,
    )
    return RecentSessionDetailsResponse(**rich)


# 7. Update Attendance Session by User ID (Optional session_id query param or latest in 24h)
@router.put(
    "/attendance/session/{user_id}",
    summary="Update Attendance Session by User ID (Last 24 Hours)",
)
@router.put(
    "/faculty/attendance/session/{user_id}",
    summary="Update Attendance Session by User ID (Last 24 Hours)",
)
def update_attendance_session_by_user(
    user_id: UUID,
    payload: UpdateAttendanceByUserRequest,
    session_id: Optional[UUID] = Query(None),
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    _verify_faculty_identity(auth_user, user_id, db=db)
    faculty = FacultyPortalService.resolve_faculty(db, user_id)

    target_session_id = session_id
    if target_session_id is None:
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
        target_session_id = session.id

    update_req = AttendanceUpdateRequest(
        faculty_id=faculty.id,
        attendance=[
            AttendanceRecordItem(roll_number=r.roll_number, status=r.status)
            for r in payload.records
        ],
    )
    res = FacultyPortalService.update_attendance_session(
        db=db,
        session_id=target_session_id,
        payload=update_req,
    )
    return {
        "status": "success",
        "message": "Attendance records updated successfully within 24-hour window.",
        "session_id": str(res.session_id),
        "subject_code": res.subject_code,
        "session_date": str(res.session_date),
    }


# 8. Faculty Send Announcement
@router.post(
    "/announcements/send",
    response_model=AnnouncementResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Faculty Send Announcement",
)
@router.post(
    "/faculty/announcements/send",
    response_model=AnnouncementResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Faculty Send Announcement",
)
def faculty_send_announcement(
    payload: FacultyAnnouncementCreateRequest,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    if getattr(payload, "faculty_id", None):
        _verify_faculty_identity(auth_user, payload.faculty_id, db=db)
    return AnnouncementService.create_faculty_announcement(db=db, payload=payload)


# 9. Announcements Feed (with read counts)
@router.get(
    "/announcements",
    response_model=List[AnnouncementResponse],
    summary="Get All Announcements (Feed for Faculty)",
)
@router.get(
    "/faculty/announcements",
    response_model=List[AnnouncementResponse],
    summary="Get All Announcements (Feed for Faculty)",
)
def get_faculty_announcements(
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
):
    query = text("""
        SELECT
            a.id,
            a.title,
            a.content,
            COALESCE(a.author_name, 'Authority') AS author_name,
            COALESCE(a.author_role, 'FACULTY') AS author_role,
            COALESCE(a.target_audience, 'ALL') AS target_audience,
            COALESCE(a.target_batch, 'ALL') AS target_batch,
            COALESCE(a.department_code, 'ALL') AS department_code,
            COALESCE(a.target_section, 'ALL') AS target_section,
            a.created_at
        FROM public.announcements a
        ORDER BY a.created_at DESC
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
