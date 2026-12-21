from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, Body, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api import deps
from app.services.announcement_service import AnnouncementService

router = APIRouter()


class ReadReceiptRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    roll_number: Optional[str] = None


def _serialize_row(row_map) -> Dict[str, Any]:
    data = dict(row_map)
    for k, v in data.items():
        if v is not None and not isinstance(v, (int, float, str, bool)):
            if isinstance(v, datetime):
                data[k] = v.isoformat()
            else:
                data[k] = str(v)
    return data


def _calc_midterm_avg(m1: Optional[float], m2: Optional[float], m3: Optional[float]) -> Optional[float]:
    valid = [float(x) for x in (m1, m2, m3) if x is not None]
    if not valid:
        return None
    if len(valid) <= 2:
        return round(sum(valid) / len(valid), 2)
    valid.sort(reverse=True)
    return round((valid[0] + valid[1]) / 2.0, 2)


def _format_time_ago(c_at: Any, now_utc: datetime) -> str:
    if not isinstance(c_at, datetime):
        return "Recently"
    if c_at.tzinfo is None:
        c_at = c_at.replace(tzinfo=timezone.utc)
    diff_seconds = (now_utc - c_at).total_seconds()
    if diff_seconds < 60:
        return "Just now"
    if diff_seconds < 3600:
        return f"{int(diff_seconds // 60)} mins ago"
    if diff_seconds < 86400:
        return f"{int(diff_seconds // 3600)} hours ago"
    return f"{int(diff_seconds // 86400)} days ago"


# 1. Profile Endpoint
@router.get("/profile/{student_id}", summary="Get Student Profile")
def get_student_profile(
    student_id: str,
    db: Session = Depends(deps.get_db),
    auth_user: dict = Depends(deps.get_current_user_payload),
) -> Any:
    student = deps.assert_student_access(db, auth_user, student_id)
    return {
        "id": str(student.id),
        "user_id": str(student.user_id) if student.user_id else None,
        "roll_number": student.roll_number,
        "full_name": student.full_name,
        "department_code": student.department_code,
        "batch": student.batch,
        "email": student.email,
        "mobile_number": student.mobile_number,
        "current_sem": student.current_sem,
        "dob": str(student.dob) if student.dob else None,
        "section": student.section,
        "is_active": getattr(student, "is_active", True),
        "status": getattr(student, "status", "ACTIVE"),
        "created_at": student.created_at.isoformat() if student.created_at else None,
    }


# 2. Attendance Endpoint (Joined with attendance_sessions & subjects)
@router.get("/attendance/{student_id}", summary="Get Student Attendance Summary & History")
def get_student_attendance(
    student_id: str,
    db: Session = Depends(deps.get_db),
    auth_user: dict = Depends(deps.get_current_user_payload),
) -> Any:
    student = deps.assert_student_access(db, auth_user, student_id)
    roll = student.roll_number

    query = text("""
        SELECT
            ar.id,
            ar.session_id,
            ar.roll_number,
            ar.status,
            ar.created_at,
            ar.updated_at,
            s.subject_code,
            COALESCE(sub.name, s.subject_code) AS subject_name,
            s.department_code,
            s.course_type,
            s.semester,
            s.batch,
            s.section,
            s.session_date,
            COALESCE(f.full_name, 'Faculty') AS faculty_name
        FROM public.attendance_records ar
        JOIN public.attendance_sessions s ON s.id = ar.session_id
        LEFT JOIN public.subjects sub ON UPPER(TRIM(sub.code)) = UPPER(TRIM(s.subject_code))
        LEFT JOIN public.faculty f ON f.id = s.faculty_id
        WHERE UPPER(TRIM(ar.roll_number)) = UPPER(TRIM(:roll))
        ORDER BY s.session_date DESC, ar.created_at DESC
    """)
    rows = db.execute(query, {"roll": roll}).mappings().all()
    records = [_serialize_row(r) for r in rows]

    total = len(records)
    present = sum(1 for r in records if str(r.get("status", "")).strip().upper() == "PRESENT")
    pct = round((present / total) * 100, 2) if total > 0 else 0.0

    subject_map: Dict[str, Dict[str, Any]] = {}
    for r in records:
        code = r.get("subject_code") or "GENERAL"
        if code not in subject_map:
            subject_map[code] = {
                "subject_code": code,
                "subject_name": r.get("subject_name") or code,
                "faculty_name": r.get("faculty_name") or "Faculty",
                "total_classes": 0,
                "attended_classes": 0,
                "percentage": 0.0,
                "last_updated_at": r.get("updated_at") or r.get("created_at"),
            }
        subject_map[code]["total_classes"] += 1
        if str(r.get("status", "")).strip().upper() == "PRESENT":
            subject_map[code]["attended_classes"] += 1

    subject_wise = []
    for item in subject_map.values():
        t = item["total_classes"]
        p = item["attended_classes"]
        item["percentage"] = round((p / t) * 100, 2) if t > 0 else 0.0
        subject_wise.append(item)

    return {
        "roll_number": roll,
        "full_name": student.full_name,
        "total_classes": total,
        "attended_classes": present,
        "classes_missed": max(0, total - present),
        "total_sessions": total,
        "total_present": present,
        "overall_percentage": pct,
        "overallPercentage": pct,
        "overall_attendance_pct": pct,
        "is_short_attendance": total > 0 and pct < 75.0,
        "subject_wise": subject_wise,
        "records": records,
    }


# 3. Academics Endpoint (semester_academic_records + midterm_marks + endterm_marks)
@router.get("/academics/{student_id}", summary="Get Student Academics (Semesters 1-3, Endterm & Midterm Marks)")
def get_student_academics(
    student_id: str,
    db: Session = Depends(deps.get_db),
    auth_user: dict = Depends(deps.get_current_user_payload),
) -> Any:
    student = deps.assert_student_access(db, auth_user, student_id)
    roll = student.roll_number

    sem_rows = db.execute(
        text("""
            SELECT *
            FROM public.semester_academic_records
            WHERE UPPER(TRIM(roll_number)) = UPPER(TRIM(:roll))
            ORDER BY semester ASC
        """),
        {"roll": roll},
    ).mappings().all()

    mid_rows = db.execute(
        text("""
            SELECT
                m.*,
                COALESCE(sub.name, m.subject_code) AS subject_name
            FROM public.midterm_marks m
            LEFT JOIN public.subjects sub ON UPPER(TRIM(sub.code)) = UPPER(TRIM(m.subject_code))
            WHERE UPPER(TRIM(m.roll_number)) = UPPER(TRIM(:roll))
            ORDER BY m.semester ASC, m.subject_code ASC
        """),
        {"roll": roll},
    ).mappings().all()

    end_rows = db.execute(
        text("""
            SELECT
                e.*,
                COALESCE(sub.name, e.subject_code) AS subject_name
            FROM public.endterm_marks e
            LEFT JOIN public.subjects sub ON UPPER(TRIM(sub.code)) = UPPER(TRIM(e.subject_code))
            WHERE UPPER(TRIM(e.roll_number)) = UPPER(TRIM(:roll))
            ORDER BY e.semester ASC, e.subject_code ASC
        """),
        {"roll": roll},
    ).mappings().all()

    endterms_by_sem: Dict[int, List[Dict[str, Any]]] = {}
    formatted_endterms: List[Dict[str, Any]] = []
    for er in end_rows:
        item = _serialize_row(er)
        item["end_term"] = float(er["end_term"]) if er["end_term"] is not None else None
        formatted_endterms.append(item)
        endterms_by_sem.setdefault(int(er["semester"]), []).append(item)

    formatted_midterms: List[Dict[str, Any]] = []
    for mr in mid_rows:
        item = _serialize_row(mr)
        m1 = float(mr["midterm_1"]) if mr["midterm_1"] is not None else None
        m2 = float(mr["midterm_2"]) if mr["midterm_2"] is not None else None
        m3 = float(mr["midterm_3"]) if mr["midterm_3"] is not None else None
        item["midterm_1"] = m1
        item["midterm_2"] = m2
        item["midterm_3"] = m3
        item["best_avg"] = _calc_midterm_avg(m1, m2, m3)
        formatted_midterms.append(item)

    formatted_semesters: List[Dict[str, Any]] = []
    for sr in sem_rows:
        item = _serialize_row(sr)
        item["sgpa"] = float(sr["sgpa"]) if sr["sgpa"] is not None else None
        item["cgpa"] = float(sr["cgpa"]) if sr["cgpa"] is not None else None
        item["class_x_percentage"] = float(sr["class_x_percentage"]) if sr["class_x_percentage"] is not None else None
        item["class_xii_percentage"] = float(sr["class_xii_percentage"]) if sr["class_xii_percentage"] is not None else None
        item["subjects"] = endterms_by_sem.get(int(sr["semester"]), [])
        formatted_semesters.append(item)

    latest_sem = formatted_semesters[-1] if formatted_semesters else None
    cgpa_val = next(
        (s["cgpa"] for s in reversed(formatted_semesters) if s.get("cgpa") is not None),
        None,
    )
    sgpa_val = next(
        (s["sgpa"] for s in reversed(formatted_semesters) if s.get("sgpa") is not None),
        None,
    )
    class_x_val = next(
        (s["class_x_percentage"] for s in reversed(formatted_semesters) if s.get("class_x_percentage") is not None),
        None,
    )
    class_xii_val = next(
        (s["class_xii_percentage"] for s in reversed(formatted_semesters) if s.get("class_xii_percentage") is not None),
        None,
    )
    total_backlogs = sum(int(s.get("total_backlogs") or 0) for s in formatted_semesters) if formatted_semesters else 0

    return {
        "roll_number": roll,
        "full_name": student.full_name,
        "current_sem": student.current_sem,
        "cgpa": cgpa_val,
        "sgpa": sgpa_val,
        "latest_cgpa": cgpa_val,
        "backlogs": total_backlogs,
        "class_x_percentage": class_x_val,
        "class_xii_percentage": class_xii_val,
        "semester_records": formatted_semesters,
        "midterm_marks": formatted_midterms,
        "endterm_marks": formatted_endterms,
    }


# 4. Skills Endpoint
@router.get("/skills/{student_id}", summary="Get Student Skills")
def get_student_skills(
    student_id: str,
    db: Session = Depends(deps.get_db),
    auth_user: dict = Depends(deps.get_current_user_payload),
) -> Any:
    student = deps.assert_student_access(db, auth_user, student_id)
    rows = db.execute(
        text("""
            SELECT *
            FROM public.skills_certifications
            WHERE UPPER(TRIM(roll_number)) = UPPER(TRIM(:roll))
            ORDER BY issue_date DESC NULLS LAST, created_at DESC
        """),
        {"roll": student.roll_number},
    ).mappings().all()
    return [_serialize_row(r) for r in rows]


# 5. Announcements Endpoint (with per-student read receipts)
@router.get("/announcements/{student_id}", summary="Get Student Announcements with Read Receipts")
def get_student_announcements(
    student_id: str,
    db: Session = Depends(deps.get_db),
    auth_user: dict = Depends(deps.get_current_user_payload),
) -> Any:
    student = deps.assert_student_access(db, auth_user, student_id)
    role_upper = str(auth_user.get("role", "STUDENT")).strip().upper()
    allowed_audiences = ("PARENTS", "PARENT", "ALL") if role_upper == "PARENT" else ("STUDENTS", "STUDENT", "ALL")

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
            a.created_at,
            (arr.id IS NOT NULL) AS is_read,
            arr.read_at
        FROM public.announcements a
        LEFT JOIN public.announcement_read_receipts arr
            ON arr.announcement_id = a.id
           AND UPPER(TRIM(arr.roll_number)) = UPPER(TRIM(:roll))
        WHERE UPPER(TRIM(COALESCE(a.target_audience, 'ALL'))) = ANY(:audiences)
          AND (
                UPPER(TRIM(COALESCE(a.department_code, 'ALL'))) = 'ALL'
                OR :dept = ''
                OR UPPER(TRIM(a.department_code)) = :dept
          )
          AND (
                UPPER(TRIM(COALESCE(a.target_batch, 'ALL'))) = 'ALL'
                OR :batch = ''
                OR UPPER(TRIM(a.target_batch)) = :batch
          )
          AND (
                UPPER(TRIM(COALESCE(a.target_section, 'ALL'))) = 'ALL'
                OR :sec = ''
                OR UPPER(TRIM(a.target_section)) = :sec
          )
        ORDER BY a.created_at DESC
        LIMIT 50
    """)

    rows = db.execute(
        query,
        {
            "roll": student.roll_number,
            "audiences": list(allowed_audiences),
            "dept": (student.department_code or "").strip().upper(),
            "batch": (student.batch or "").strip().upper(),
            "sec": (student.section or "").strip().upper(),
        },
    ).mappings().all()

    now_utc = datetime.now(timezone.utc)
    records = []
    for r in rows:
        item = dict(r)
        item["posted_time_ago"] = _format_time_ago(r.get("created_at"), now_utc)
        item["is_read"] = bool(r.get("is_read"))
        records.append(_serialize_row(item))
    return records


# 5b. Announcement Read Receipt Endpoint
@router.post("/announcements/{announcement_id}/read", summary="Mark Announcement Read (Persist Read Receipt)")
def mark_announcement_as_read(
    announcement_id: UUID,
    payload: Optional[ReadReceiptRequest] = Body(default=None),
    db: Session = Depends(deps.get_db),
    auth_user: dict = Depends(deps.get_current_user_payload),
) -> Any:
    if str(auth_user.get("role", "")).strip().upper() != "STUDENT":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only students can record announcement read receipts.",
        )
    requested_roll = payload.roll_number if payload else None
    target_identifier = (
        requested_roll
        or auth_user.get("roll_number")
        or auth_user.get("identifier")
    )
    if not target_identifier:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Student roll_number is required to record read receipt.",
        )

    student = deps.assert_student_access(db, auth_user, target_identifier)
    try:
        user_uuid = UUID(str(auth_user.get("sub")))
    except (ValueError, TypeError):
        user_uuid = None

    return AnnouncementService.mark_announcement_read(
        db=db,
        announcement_id=announcement_id,
        roll_number=student.roll_number,
        user_id=user_uuid,
    )


# 6. Timetable Endpoint (Fixed current_sem column lookup)
@router.get("/timetable/{student_id}", summary="Get Student Timetable")
def get_student_timetable(
    student_id: str,
    db: Session = Depends(deps.get_db),
    auth_user: dict = Depends(deps.get_current_user_payload),
) -> Any:
    student = deps.assert_student_access(db, auth_user, student_id)

    timetable_query = text("""
        SELECT
            id,
            department_code,
            semester,
            section,
            batch,
            day_of_week,
            start_time,
            end_time,
            subject_code,
            subject_name,
            faculty_name,
            room_number,
            course_type,
            created_at
        FROM public.timetables
        WHERE UPPER(TRIM(section)) = UPPER(TRIM(:sec))
          AND semester = :sem
          AND UPPER(TRIM(department_code)) = UPPER(TRIM(:dept))
        ORDER BY
            CASE UPPER(TRIM(day_of_week))
                WHEN 'MONDAY' THEN 1
                WHEN 'TUESDAY' THEN 2
                WHEN 'WEDNESDAY' THEN 3
                WHEN 'THURSDAY' THEN 4
                WHEN 'FRIDAY' THEN 5
                WHEN 'SATURDAY' THEN 6
                WHEN 'SUNDAY' THEN 7
                ELSE 8
            END,
            start_time ASC
    """)

    rows = db.execute(
        timetable_query,
        {
            "sec": student.section,
            "sem": int(student.current_sem),
            "dept": student.department_code,
        },
    ).mappings().all()

    entries = []
    for row in rows:
        item = _serialize_row(row)
        start = str(item.get("start_time") or "")[:5]
        end = str(item.get("end_time") or "")[:5]
        if start and end:
            item["time_slot"] = f"{start} - {end}"
        entries.append(item)
    return entries


# 7. Fees Endpoint (Accurate total_amount / paid_amount / due_amount / status)
@router.get("/fees/{student_id}", summary="Get Student Fees")
def get_fee_status(
    student_id: str,
    db: Session = Depends(deps.get_db),
    auth_user: dict = Depends(deps.get_current_user_payload),
) -> Any:
    student = deps.assert_student_access(db, auth_user, student_id)
    candidate_ids = [str(student.id), student.roll_number]
    if student.user_id:
        candidate_ids.append(str(student.user_id))

    rows = db.execute(
        text("""
            SELECT *
            FROM public.fee_records
            WHERE student_id = ANY(:ids)
               OR UPPER(TRIM(student_id)) = UPPER(TRIM(:roll))
            ORDER BY semester DESC, created_at DESC
        """),
        {"ids": candidate_ids, "roll": student.roll_number},
    ).mappings().all()

    records = [_serialize_row(r) for r in rows]
    total_fees = sum(float(r.get("total_amount") or 0.0) for r in rows)
    total_paid = sum(float(r.get("paid_amount") or 0.0) for r in rows)
    total_due = sum(
        float(r["due_amount"])
        if r.get("due_amount") is not None
        else max(0.0, float(r.get("total_amount") or 0.0) - float(r.get("paid_amount") or 0.0))
        for r in rows
    )

    if not records:
        overall_status = "NO_RECORDS"
    elif total_due <= 0:
        overall_status = "PAID"
    elif total_paid > 0:
        overall_status = "PARTIALLY_PAID"
    else:
        overall_status = "PENDING"

    return {
        "roll_number": student.roll_number,
        "has_records": len(records) > 0,
        "status": overall_status,
        "total_fees": total_fees,
        "total_paid": total_paid,
        "total_due": total_due,
        "totalDue": total_due,
        "records": records,
        "breakdown": records,
    }


# 8. Consolidated Student Dashboard Summary Endpoint
@router.get("/students/{student_id}/dashboard", summary="Get Consolidated Student Dashboard Summary")
def get_student_dashboard_summary(
    student_id: str,
    db: Session = Depends(deps.get_db),
    auth_user: dict = Depends(deps.get_current_user_payload),
) -> Any:
    profile = get_student_profile(student_id=student_id, db=db, auth_user=auth_user)
    attendance = get_student_attendance(student_id=student_id, db=db, auth_user=auth_user)
    academics = get_student_academics(student_id=student_id, db=db, auth_user=auth_user)
    fees = get_fee_status(student_id=student_id, db=db, auth_user=auth_user)
    announcements = get_student_announcements(student_id=student_id, db=db, auth_user=auth_user)
    unread_count = sum(1 for a in announcements if not a.get("is_read"))

    return {
        "profile": profile,
        "attendance": attendance,
        "academics": academics,
        "fees": fees,
        "announcements": announcements,
        "unread_announcements_count": unread_count,
    }
