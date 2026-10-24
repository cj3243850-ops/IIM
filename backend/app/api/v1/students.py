from typing import Any, List, Dict
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import text
from datetime import datetime, timezone

from app.api import deps
from app.models.user import User
from app.services.announcement_service import AnnouncementService

router = APIRouter()


# 1. Profile Endpoint
@router.get("/profile/{student_id}", summary="Get Student Profile")
def get_student_profile(
    student_id: str,
    db: Session = Depends(deps.get_db),
    current_user: Any = None,
) -> Any:
    clean_id = str(student_id).strip()
    
    query = text("""
        SELECT s.*, u.email 
        FROM public.students s
        LEFT JOIN public.users u ON u.identifier = s.roll_number OR u.id = s.user_id
        WHERE UPPER(TRIM(s.roll_number)) = UPPER(:s_id)
    """)
    res = db.execute(query, {"s_id": clean_id}).mappings().first()
    
    if not res:
        query_user = text("""
            SELECT id, email, role, identifier, created_at
            FROM public.users 
            WHERE UPPER(TRIM(identifier)) = UPPER(:s_id) OR id::text = :s_id
        """)
        res = db.execute(query_user, {"s_id": clean_id}).mappings().first()

    if res:
        data = dict(res)
        for k, v in data.items():
            if v is not None and not isinstance(v, (int, float, str, bool)):
                data[k] = str(v)
        return data

    raise HTTPException(status_code=404, detail="Student profile not found")


# 2. Attendance Endpoint (attendance_records table)
@router.get("/attendance/{student_id}", summary="Get Student Attendance")
def get_student_attendance(
    student_id: str,
    db: Session = Depends(deps.get_db),
    current_user: Any = None,
) -> Any:
    clean_id = str(student_id).strip()
    query = text("""
        SELECT id, session_id, roll_number, status, updated_at, created_at
        FROM public.attendance_records
        WHERE UPPER(TRIM(roll_number)) = UPPER(:s_id)
        ORDER BY created_at DESC
    """)
    try:
        result = db.execute(query, {"s_id": clean_id}).mappings().all()
        records = [dict(row) for row in result]
        for row in records:
            for k, v in row.items():
                if v is not None and not isinstance(v, (int, float, str, bool)):
                    row[k] = str(v)
        return records
    except Exception:
        return []


# 3. Academics Endpoint (semester_academic_records + midterm_marks)
@router.get("/academics/{student_id}", summary="Get Student Academics")
def get_student_academics(
    student_id: str,
    db: Session = Depends(deps.get_db),
    current_user: Any = None,
) -> Any:
    clean_id = str(student_id).strip()

    sem_query = text("""
        SELECT *
        FROM public.semester_academic_records
        WHERE UPPER(TRIM(roll_number)) = UPPER(:s_id)
        ORDER BY semester ASC
    """)
    
    marks_query = text("""
        SELECT *
        FROM public.midterm_marks
        WHERE UPPER(TRIM(roll_number)) = UPPER(:s_id)
        ORDER BY semester, subject_code ASC
    """)

    try:
        sem_res = db.execute(sem_query, {"s_id": clean_id}).mappings().all()
        marks_res = db.execute(marks_query, {"s_id": clean_id}).mappings().all()

        semesters = [dict(r) for r in sem_res]
        marks = [dict(r) for r in marks_res]

        for item in semesters + marks:
            for k, v in item.items():
                if v is not None and not isinstance(v, (int, float, str, bool)):
                    item[k] = str(v)

        return {
            "roll_number": clean_id,
            "semester_records": semesters,
            "midterm_marks": marks,
        }
    except Exception:
        return {"roll_number": clean_id, "semester_records": [], "midterm_marks": []}


# 4. Skills Endpoint (skills_certifications table)
@router.get("/skills/{student_id}", summary="Get Student Skills")
def get_student_skills(
    student_id: str,
    db: Session = Depends(deps.get_db),
    current_user: Any = None,
) -> Any:
    clean_id = str(student_id).strip()
    query = text("""
        SELECT *
        FROM public.skills_certifications
        WHERE UPPER(TRIM(roll_number)) = UPPER(:s_id)
        ORDER BY created_at DESC
    """)
    try:
        result = db.execute(query, {"s_id": clean_id}).mappings().all()
        records = [dict(row) for row in result]
        for row in records:
            for k, v in row.items():
                if v is not None and not isinstance(v, (int, float, str, bool)):
                    row[k] = str(v)
        return records
    except Exception:
        return []


# 5. Announcements Endpoint (Fixed: 'current_section' removed)
@router.get("/announcements/{student_id}", summary="Get Student Announcements")
def get_student_announcements(
    student_id: str,
    db: Session = Depends(deps.get_db),
    current_user: Any = None,
) -> Any:
    clean_id = str(student_id).strip()

    # 1. Student details resolve karo (Only existing columns)
    target_dept = ""
    target_batch = ""
    target_section = ""

    st_row = db.execute(
        text("""
            SELECT 
                COALESCE(department_code, '') as dept,
                COALESCE(batch, '') as batch,
                COALESCE(section, '') as sec
            FROM public.students 
            WHERE UPPER(TRIM(roll_number)) = UPPER(:s_id) 
               OR id::text = :s_id 
               OR user_id::text = :s_id 
            LIMIT 1
        """),
        {"s_id": clean_id}
    ).mappings().first()

    if st_row:
        target_dept = str(st_row.get("dept") or "").strip().upper()
        target_batch = str(st_row.get("batch") or "").strip().upper()
        target_section = str(st_row.get("sec") or "").strip().upper()

    # 2. Precision filtering query (PLURAL 'STUDENTS' aur 'ALL' support)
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
        WHERE UPPER(TRIM(COALESCE(target_audience, 'ALL'))) IN ('STUDENTS', 'STUDENT', 'ALL')
          AND (
                UPPER(TRIM(COALESCE(department_code, 'ALL'))) = 'ALL' 
                OR :dept = '' 
                OR UPPER(TRIM(department_code)) = :dept
          )
          AND (
                UPPER(TRIM(COALESCE(target_batch, 'ALL'))) = 'ALL' 
                OR :batch = '' 
                OR UPPER(TRIM(target_batch)) = :batch
          )
          AND (
                UPPER(TRIM(COALESCE(target_section, 'ALL'))) = 'ALL' 
                OR :sec = '' 
                OR UPPER(TRIM(target_section)) = :sec
          )
        ORDER BY created_at DESC
        LIMIT 50
    """)

    results = db.execute(
        query, 
        {"dept": target_dept, "batch": target_batch, "sec": target_section}
    ).mappings().all()

    records = [dict(row) for row in results]

    # 3. Safe Time Ago & Type Serialization
    now_utc = datetime.now(timezone.utc)
    for r in records:
        c_at = r.get("created_at")
        r["posted_time_ago"] = "Recently"

        if isinstance(c_at, datetime):
            if c_at.tzinfo is None:
                c_at = c_at.replace(tzinfo=timezone.utc)
            
            diff_seconds = (now_utc - c_at).total_seconds()
            if diff_seconds < 60:
                r["posted_time_ago"] = "Just now"
            elif diff_seconds < 3600:
                r["posted_time_ago"] = f"{int(diff_seconds // 60)} mins ago"
            elif diff_seconds < 86400:
                r["posted_time_ago"] = f"{int(diff_seconds // 3600)} hours ago"
            else:
                r["posted_time_ago"] = f"{int(diff_seconds // 86400)} days ago"

        for k, v in r.items():
            if v is not None and not isinstance(v, (int, float, str, bool)):
                r[k] = str(v)

    return records

# 6. Timetable Endpoint (Class & Section-Specific Filtering)
@router.get("/timetable/{student_id}", summary="Get Student Timetable")
def get_student_timetable(
    student_id: str,
    db: Session = Depends(deps.get_db),
    current_user: Any = None,
) -> Any:
    clean_id = str(student_id).strip()
    
    target_section = "A"
    target_semester = 3
    target_dept = "CSE"

    try:
        st_row = db.execute(
            text("SELECT * FROM public.students WHERE UPPER(TRIM(roll_number)) = UPPER(:s_id) LIMIT 1"),
            {"s_id": clean_id}
        ).mappings().first()
        if st_row:
            data = dict(st_row)
            target_section = data.get("section") or data.get("current_section") or target_section
            target_semester = data.get("semester") or data.get("current_semester") or target_semester
            target_dept = data.get("department_code") or target_dept
    except Exception:
        pass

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
        WHERE UPPER(TRIM(section)) = UPPER(:sec)
          AND semester = :sem
          AND UPPER(TRIM(department_code)) = UPPER(:dept)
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
    
    try:
        result = db.execute(
            timetable_query, 
            {
                "sec": str(target_section).strip(),
                "sem": int(target_semester),
                "dept": str(target_dept).strip()
            }
        ).mappings().all()
        
        entries = [dict(row) for row in result]
        for row in entries:
            for k, v in row.items():
                if v is not None and not isinstance(v, (int, float, str, bool)):
                    row[k] = str(v)
        return entries
    except Exception:
        return []


# 7. Fees Endpoint (Self-Detecting Universal Match)
@router.get("/fees/{student_id}", summary="Get Student Fees")
def get_fee_status(
    student_id: str,
    db: Session = Depends(deps.get_db),
    current_user: Any = None,
) -> Any:
    clean_id = str(student_id).strip()

    # 1. Student ki User UUID aur Roll number dono nikalo
    student_uuid = None
    try:
        user_res = db.execute(
            text("SELECT id::text FROM public.users WHERE UPPER(TRIM(identifier)) = UPPER(:s_id) OR id::text = :s_id LIMIT 1"),
            {"s_id": clean_id}
        ).first()
        if user_res:
            student_uuid = str(user_res[0])
        else:
            st_res = db.execute(
                text("SELECT id::text FROM public.students WHERE UPPER(TRIM(roll_number)) = UPPER(:s_id) OR id::text = :s_id LIMIT 1"),
                {"s_id": clean_id}
            ).first()
            if st_res:
                student_uuid = str(st_res[0])
    except Exception:
        pass

    # 2. Check karo fee_records table me kaun-kaun se columns exist karte hain
    records = []
    try:
        col_res = db.execute(text("""
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_schema = 'public' AND table_name = 'fee_records'
        """)).fetchall()
        available_cols = [c[0].lower() for c in col_res]

        # Dynamic WHERE condition banao table ke existing columns ke hisaab se
        conditions = []
        params = {"s_id": clean_id}

        for col in ["roll_number", "student_id", "student_roll_number", "identifier"]:
            if col in available_cols:
                conditions.append(f"UPPER(TRIM({col}::text)) = UPPER(:s_id)")

        if student_uuid:
            for col in ["student_id", "user_id", "student_uuid", "id"]:
                if col in available_cols:
                    conditions.append(f"{col}::text = :uuid")
                    params["uuid"] = student_uuid

        if conditions:
            where_clause = " OR ".join(conditions)
            final_query = f"SELECT * FROM public.fee_records WHERE {where_clause} ORDER BY 1 DESC"
            result = db.execute(text(final_query), params).mappings().all()
            records = [dict(row) for row in result]
        else:
            result = db.execute(text("SELECT * FROM public.fee_records LIMIT 50")).mappings().all()
            records = [dict(row) for row in result]

    except Exception:
        pass

    # Datetime / UUID serialization
    for record in records:
        for key, val in record.items():
            if val is not None and not isinstance(val, (int, float, str, bool)):
                record[key] = str(val)

    return records