from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user_payload, RoleChecker, resolve_student_record
from app.services.faculty_service import FacultyPortalService

router = APIRouter(prefix="/timetable", tags=["Timetable"])
require_faculty = RoleChecker(allowed_roles=["FACULTY"])

DAY_ORDER_SQL = """
    CASE UPPER(TRIM(day_of_week))
        WHEN 'MONDAY' THEN 1
        WHEN 'TUESDAY' THEN 2
        WHEN 'WEDNESDAY' THEN 3
        WHEN 'THURSDAY' THEN 4
        WHEN 'FRIDAY' THEN 5
        WHEN 'SATURDAY' THEN 6
        WHEN 'SUNDAY' THEN 7
        ELSE 8
    END
"""


def _serialize_timetable_rows(rows) -> List[Dict[str, Any]]:
    entries = []
    for row in rows:
        item = dict(row)
        start = str(item.get("start_time") or "")[:5]
        end = str(item.get("end_time") or "")[:5]
        if start and end:
            item["time_slot"] = f"{start} - {end}"
        for k, v in item.items():
            if v is not None and not isinstance(v, (int, float, str, bool)):
                item[k] = str(v)
        entries.append(item)
    return entries


@router.get("/class", summary="Get Class Timetable by Department, Semester & Section")
def get_class_timetable(
    department_code: str = Query(..., description="e.g. CSE"),
    semester: int = Query(..., description="e.g. 3"),
    section: str = Query(..., description="e.g. A"),
    db: Session = Depends(get_db),
    auth_user: dict = Depends(get_current_user_payload),
) -> List[Dict[str, Any]]:
    role = str(auth_user.get("role", "")).strip().upper()
    if role == "STUDENT":
        stu = resolve_student_record(db, str(auth_user.get("roll_number") or auth_user.get("identifier") or ""))
        if (
            not stu
            or stu.department_code.strip().upper() != department_code.strip().upper()
            or int(stu.current_sem) != int(semester)
            or stu.section.strip().upper() != section.strip().upper()
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: You can only view your own class timetable.",
            )
    elif role not in ("FACULTY", "ADMIN"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Operation not permitted.")
    query = text(f"""
        SELECT
            id, department_code, semester, section, batch, day_of_week,
            start_time, end_time, subject_code, subject_name,
            faculty_name, room_number, course_type, created_at
        FROM public.timetables
        WHERE UPPER(TRIM(department_code)) = UPPER(TRIM(:dept))
          AND semester = :sem
          AND UPPER(TRIM(section)) = UPPER(TRIM(:sec))
        ORDER BY {DAY_ORDER_SQL}, start_time ASC
    """)
    rows = db.execute(
        query,
        {"dept": department_code, "sem": semester, "sec": section},
    ).mappings().all()
    return _serialize_timetable_rows(rows)


@router.get("/faculty/{faculty_id}", summary="Get Faculty Teaching Timetable")
def get_faculty_timetable(
    faculty_id: str,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(require_faculty),
) -> List[Dict[str, Any]]:
    faculty = FacultyPortalService.resolve_faculty(db, faculty_id)
    token_sub = str(auth_user.get("sub", "")).strip().lower()
    token_fac_id = str(auth_user.get("faculty_id", "")).strip().lower()
    if str(faculty.id).lower() not in (token_sub, token_fac_id) and str(faculty.user_id or "").lower() != token_sub:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Cannot access another faculty member's timetable.",
        )
    allocations = FacultyPortalService.get_faculty_allocations(db, faculty.id)

    # Match by faculty_name first; also union with allocated class+subject slots
    by_name_query = text(f"""
        SELECT
            id, department_code, semester, section, batch, day_of_week,
            start_time, end_time, subject_code, subject_name,
            faculty_name, room_number, course_type, created_at
        FROM public.timetables
        WHERE LOWER(TRIM(COALESCE(faculty_name, ''))) = LOWER(TRIM(:fac_name))
        ORDER BY {DAY_ORDER_SQL}, start_time ASC
    """)
    rows = db.execute(by_name_query, {"fac_name": faculty.full_name}).mappings().all()
    seen_ids = {str(r["id"]) for r in rows}
    combined = list(rows)

    for alloc in allocations:
        alloc_query = text(f"""
            SELECT
                id, department_code, semester, section, batch, day_of_week,
                start_time, end_time, subject_code, subject_name,
                faculty_name, room_number, course_type, created_at
            FROM public.timetables
            WHERE UPPER(TRIM(department_code)) = UPPER(TRIM(:dept))
              AND semester = :sem
              AND UPPER(TRIM(section)) = UPPER(TRIM(:sec))
              AND UPPER(TRIM(subject_code)) = UPPER(TRIM(:subj))
            ORDER BY {DAY_ORDER_SQL}, start_time ASC
        """)
        a_rows = db.execute(
            alloc_query,
            {
                "dept": alloc["department_code"],
                "sem": int(alloc["semester"]),
                "sec": alloc["section"],
                "subj": alloc["subject_code"],
            },
        ).mappings().all()
        for r in a_rows:
            if str(r["id"]) not in seen_ids:
                seen_ids.add(str(r["id"]))
                combined.append(r)

    return _serialize_timetable_rows(combined)
