from datetime import datetime, timezone
from typing import List, Optional, Union
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import desc, func, or_, text

from app.models.faculty import Faculty
from app.models.student import Student
from app.models.attendance import AttendanceSession, AttendanceRecord
from app.models.academic import Subject
from app.schemas.attendance import (
    AttendanceMarkRequest,
    AttendanceUpdateRequest,
    AttendanceSessionResponse,
    AttendanceRecordItem,
)


class FacultyPortalService:

    RTU_SUBJECT_MAP = {
        "CS301": "Data Structures and Algorithms",
        "CS302": "Object Oriented Programming using C++",
        "CS303": "Software Engineering",
        "CS304": "Digital Electronics",
        "CS305": "Discrete Mathematics Structure",
        "CS306_LAB": "Software Engineering Lab",
        "CS307_LAB": "Data Structures & Algorithms Lab",
        "CS308_LAB": "Object Oriented Programming Lab",
        "CS309_LAB": "Digital Electronics Lab",
        "CS401": "Discrete Mathematics Structure",
        "CS402": "Database Management Systems",
        "CS403": "Theory of Computation",
        "CS404": "Data Communication and Computer Networks",
        "CS407_LAB": "Database Management Systems Lab",
    }

    @classmethod
    def resolve_faculty(cls, db: Session, identifier: Union[UUID, str]) -> Faculty:
        id_str = str(identifier).strip()
        val_uuid = None
        try:
            val_uuid = UUID(id_str)
        except (ValueError, TypeError):
            val_uuid = None

        faculty = None

        if val_uuid is not None and hasattr(Faculty, "user_id"):
            faculty = db.query(Faculty).filter(Faculty.user_id == val_uuid).first()

        if not faculty and val_uuid is not None:
            faculty = db.query(Faculty).filter(Faculty.id == val_uuid).first()

        if not faculty and hasattr(Faculty, "employee_code"):
            faculty = (
                db.query(Faculty)
                .filter(func.upper(func.trim(Faculty.employee_code)) == id_str.upper())
                .first()
            )

        if not faculty:
            from app.models.user import User
            user_q = db.query(User).filter(func.upper(func.trim(User.identifier)) == id_str.upper())
            if val_uuid is not None:
                user_q = db.query(User).filter(
                    (User.id == val_uuid) | (func.upper(func.trim(User.identifier)) == id_str.upper())
                )
            user = user_q.first()
            if user:
                faculty = (
                    db.query(Faculty)
                    .filter(func.lower(func.trim(Faculty.email)) == user.email.strip().lower())
                    .first()
                )

        if not faculty:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Faculty record '{identifier}' not found in database.",
            )

        return faculty

    @classmethod
    def get_faculty_profile(cls, db: Session, faculty_id: Union[UUID, str]) -> dict:
        faculty = cls.resolve_faculty(db, faculty_id)
        actual_fac_id = str(faculty.id)
        auth_user_id = str(getattr(faculty, "user_id", None) or actual_fac_id)

        return {
            "id": actual_fac_id,
            "fac_id": actual_fac_id,
            "user_id": auth_user_id,
            "employee_code": getattr(faculty, "employee_code", ""),
            "full_name": getattr(faculty, "full_name", "Faculty Member"),
            "email": faculty.email,
            "mobile_number": getattr(faculty, "mobile_number", None),
            "department_code": getattr(faculty, "department_code", "CSE"),
            "designation": getattr(faculty, "designation", "Assistant Professor"),
            "created_at": faculty.created_at,
        }

    @classmethod
    def get_faculty_allocations(
        cls, db: Session, faculty_id: Union[UUID, str]
    ) -> List[dict]:
        faculty = cls.resolve_faculty(db, faculty_id)
        actual_fac_id = faculty.id

        rows = db.execute(
            text("""
                SELECT
                    fa.id,
                    fa.faculty_id,
                    fa.subject_code,
                    fa.course_type,
                    fa.department_code,
                    fa.semester,
                    fa.batch,
                    fa.section,
                    sub.name AS db_subject_name
                FROM public.faculty_allocations fa
                LEFT JOIN public.subjects sub
                    ON UPPER(TRIM(sub.code)) = UPPER(TRIM(fa.subject_code))
                WHERE fa.faculty_id = :faculty_id
                ORDER BY fa.semester ASC, fa.section ASC, fa.subject_code ASC
            """),
            {"faculty_id": actual_fac_id},
        ).mappings().all()

        allocations_data = []
        for r in rows:
            sub_code = str(r.get("subject_code") or "").strip()
            subject_name = r.get("db_subject_name") or cls.RTU_SUBJECT_MAP.get(sub_code.upper())
            if not subject_name and sub_code:
                subject_name = sub_code.replace("_", " ").title()

            allocations_data.append({
                "id": str(r["id"]),
                "faculty_id": str(r["faculty_id"]),
                "subject_code": sub_code,
                "subject_name": subject_name,
                "course_type": r["course_type"],
                "department_code": r["department_code"],
                "semester": r["semester"],
                "batch": r["batch"],
                "section": r["section"],
            })

        return allocations_data

    @classmethod
    def get_students_for_class(
        cls,
        db: Session,
        department_code: str,
        semester: int,
        batch: Optional[str],
        section: str,
        subject_code: Optional[str] = None,
        course_type: Optional[str] = None,
        search: Optional[str] = None,
    ) -> List[dict]:
        """
        Loads student roster strictly scoped by department_code, current_sem, and section
        to preserve section-transfer consistency.
        """
        dept_clean = department_code.strip().upper()
        sec_clean = section.strip().upper()
        batch_clean = (batch or "").strip().upper()

        base_q = db.query(Student).filter(
            func.upper(func.trim(Student.department_code)) == dept_clean,
            Student.current_sem == int(semester),
        )
        if hasattr(Student, "is_active"):
            base_q = base_q.filter((Student.is_active == True) | (Student.is_active.is_(None)))

        if sec_clean and sec_clean != "ALL":
            base_q = base_q.filter(func.upper(func.trim(Student.section)) == sec_clean)

        if search and search.strip():
            term = f"%{search.strip()}%"
            base_q = base_q.filter(
                or_(
                    Student.full_name.ilike(term),
                    Student.roll_number.ilike(term),
                )
            )

        students = []
        if batch_clean and batch_clean != "ALL":
            students = (
                base_q.filter(func.upper(func.trim(Student.batch)) == batch_clean)
                .order_by(Student.roll_number.asc())
                .all()
            )

        # If allocation had an academic-year label that differs from student batch,
        # still preserve strict section & semester scope without leaking other sections.
        if not students:
            students = base_q.order_by(Student.roll_number.asc()).all()

        roll_list = [s.roll_number for s in students if s.roll_number]
        pct_map = {}
        subj_pct_map = {}
        if roll_list:
            agg_rows = db.execute(
                text("""
                    SELECT
                        UPPER(TRIM(ar.roll_number)) AS roll_key,
                        COUNT(*) AS total_cls,
                        SUM(CASE WHEN UPPER(TRIM(ar.status)) = 'PRESENT' THEN 1 ELSE 0 END) AS present_cls
                    FROM public.attendance_records ar
                    WHERE UPPER(TRIM(ar.roll_number)) = ANY(:rolls)
                    GROUP BY UPPER(TRIM(ar.roll_number))
                """),
                {"rolls": [r.strip().upper() for r in roll_list]},
            ).mappings().all()
            for r in agg_rows:
                tot = int(r["total_cls"] or 0)
                pres = int(r["present_cls"] or 0)
                pct_map[r["roll_key"]] = round((pres / tot) * 100.0, 1) if tot > 0 else 0.0

            if subject_code and subject_code.strip():
                subj_rows = db.execute(
                    text("""
                        SELECT
                            UPPER(TRIM(ar.roll_number)) AS roll_key,
                            COUNT(*) AS total_cls,
                            SUM(CASE WHEN UPPER(TRIM(ar.status)) = 'PRESENT' THEN 1 ELSE 0 END) AS present_cls
                        FROM public.attendance_records ar
                        JOIN public.attendance_sessions s ON s.id = ar.session_id
                        WHERE UPPER(TRIM(ar.roll_number)) = ANY(:rolls)
                          AND UPPER(TRIM(s.subject_code)) = :subj
                        GROUP BY UPPER(TRIM(ar.roll_number))
                    """),
                    {
                        "rolls": [r.strip().upper() for r in roll_list],
                        "subj": subject_code.strip().upper(),
                    },
                ).mappings().all()
                for r in subj_rows:
                    tot = int(r["total_cls"] or 0)
                    pres = int(r["present_cls"] or 0)
                    subj_pct_map[r["roll_key"]] = round((pres / tot) * 100.0, 1) if tot > 0 else 0.0

        return [
            {
                "student_id": str(s.id),
                "roll_number": s.roll_number,
                "full_name": s.full_name,
                "email": s.email,
                "department_code": s.department_code,
                "current_sem": s.current_sem,
                "section": s.section,
                "batch": s.batch,
                "overall_percentage": pct_map.get(s.roll_number.strip().upper(), 0.0),
                "subject_percentage": subj_pct_map.get(
                    s.roll_number.strip().upper(),
                    pct_map.get(s.roll_number.strip().upper(), 0.0),
                ),
                "status": "PRESENT",
                "default_status": getattr(s, "status", "ACTIVE") or "ACTIVE",
            }
            for s in students
        ]

    @classmethod
    def get_attendance_history(
        cls, db: Session, faculty_id: Union[UUID, str]
    ) -> List[dict]:
        faculty = cls.resolve_faculty(db, faculty_id)
        actual_fac_id = faculty.id

        rows = db.execute(
            text("""
                SELECT
                    s.id AS session_id,
                    s.subject_code,
                    COALESCE(sub.name, s.subject_code) AS subject_name,
                    s.department_code,
                    s.course_type,
                    s.semester,
                    s.batch,
                    s.section,
                    s.session_date,
                    s.created_at,
                    s.updated_at,
                    COUNT(ar.id) AS total_records,
                    SUM(CASE WHEN UPPER(TRIM(ar.status)) = 'PRESENT' THEN 1 ELSE 0 END) AS total_present,
                    SUM(CASE WHEN UPPER(TRIM(ar.status)) <> 'PRESENT' THEN 1 ELSE 0 END) AS total_absent
                FROM public.attendance_sessions s
                LEFT JOIN public.attendance_records ar ON ar.session_id = s.id
                LEFT JOIN public.subjects sub ON UPPER(TRIM(sub.code)) = UPPER(TRIM(s.subject_code))
                WHERE s.faculty_id = :fid
                GROUP BY s.id, sub.name
                ORDER BY s.created_at DESC
            """),
            {"fid": actual_fac_id},
        ).mappings().all()

        now = datetime.now(timezone.utc)
        history = []

        for sess in rows:
            sess_time = sess["created_at"] or now
            if sess_time.tzinfo is None:
                sess_time = sess_time.replace(tzinfo=timezone.utc)

            elapsed_hours = max(0.0, (now - sess_time).total_seconds() / 3600.0)
            is_editable = elapsed_hours < 24.0
            remaining_hours = max(0.0, round(24.0 - elapsed_hours, 2))

            history.append({
                "session_id": str(sess["session_id"]),
                "subject_code": sess["subject_code"],
                "subject_name": sess["subject_name"],
                "department_code": sess["department_code"],
                "course_type": sess["course_type"] or "RTU_THEORY",
                "semester": sess["semester"],
                "batch": sess["batch"],
                "session_date": str(sess["session_date"]),
                "section": sess["section"],
                "total_records": int(sess["total_records"] or 0),
                "total_present": int(sess["total_present"] or 0),
                "total_absent": int(sess["total_absent"] or 0),
                "created_at": sess["created_at"].isoformat() if sess["created_at"] else None,
                "updated_at": sess["updated_at"].isoformat() if sess["updated_at"] else None,
                "is_editable": is_editable,
                "hours_remaining_to_edit": remaining_hours,
            })

        return history

    @classmethod
    def mark_attendance(
        cls,
        db: Session,
        payload: AttendanceMarkRequest,
    ) -> AttendanceSessionResponse:
        now = datetime.now(timezone.utc)
        faculty = cls.resolve_faculty(db, payload.faculty_id)
        actual_fac_id = faculty.id
        clean_section = payload.section.strip().upper()
        clean_subject = payload.subject_code.strip().upper()
        clean_dept = payload.department_code.strip().upper()
        clean_batch = payload.batch.strip()

        # IDOR protection: verify faculty owns an allocation for this subject/dept/sem/section
        alloc_match = db.execute(
            text("""
                SELECT 1
                FROM public.faculty_allocations
                WHERE faculty_id = :fid
                  AND UPPER(TRIM(subject_code)) = :subj
                  AND UPPER(TRIM(department_code)) = :dept
                  AND semester = :sem
                  AND UPPER(TRIM(section)) = :sec
                LIMIT 1
            """),
            {
                "fid": actual_fac_id,
                "subj": clean_subject,
                "dept": clean_dept,
                "sem": int(payload.semester),
                "sec": clean_section,
            },
        ).scalar()
        if not alloc_match:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: You are not allocated to teach this subject/section.",
            )

        # Deduplicate submitted attendance by roll_number (preserving last value in payload)
        dedup_map = {}
        for item in payload.attendance:
            roll = str(item.roll_number).strip()
            status_val = str(item.status).strip().upper()
            dedup_map[roll.upper()] = (roll, status_val)

        if not dedup_map:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Attendance list cannot be empty.",
            )

        try:
            session_row = db.execute(
                text("""
                    INSERT INTO public.attendance_sessions (
                        id, faculty_id, subject_code, department_code, course_type,
                        semester, batch, section, session_date, created_at, updated_at
                    ) VALUES (
                        :id, :faculty_id, :subject_code, :department_code, :course_type,
                        :semester, :batch, :section, :session_date, :created_at, :updated_at
                    )
                    ON CONFLICT ON CONSTRAINT uq_session_faculty_subj_date_sec
                    DO UPDATE SET
                        updated_at = EXCLUDED.updated_at
                    RETURNING id, created_at, updated_at, subject_code, course_type, session_date
                """),
                {
                    "id": uuid4(),
                    "faculty_id": actual_fac_id,
                    "subject_code": clean_subject,
                    "department_code": clean_dept,
                    "course_type": payload.course_type,
                    "semester": int(payload.semester),
                    "batch": clean_batch,
                    "section": clean_section,
                    "session_date": payload.session_date,
                    "created_at": now,
                    "updated_at": now,
                },
            ).mappings().first()

            session_id = session_row["id"]
            saved_records: List[AttendanceRecordItem] = []

            for roll, status_val in dedup_map.values():
                db.execute(
                    text("""
                        INSERT INTO public.attendance_records (
                            id, session_id, roll_number, status, created_at, updated_at
                        ) VALUES (
                            :id, :session_id, :roll_number, :status, :created_at, :updated_at
                        )
                        ON CONFLICT ON CONSTRAINT uq_session_student_record
                        DO UPDATE SET
                            status = EXCLUDED.status,
                            updated_at = EXCLUDED.updated_at
                    """),
                    {
                        "id": uuid4(),
                        "session_id": session_id,
                        "roll_number": roll,
                        "status": status_val,
                        "created_at": now,
                        "updated_at": now,
                    },
                )
                saved_records.append(AttendanceRecordItem(roll_number=roll, status=status_val))

            db.commit()
        except Exception:
            db.rollback()
            raise

        ref_time = session_row["created_at"] or now
        if ref_time.tzinfo is None:
            ref_time = ref_time.replace(tzinfo=timezone.utc)
        elapsed_hours = max(0.0, (now - ref_time).total_seconds() / 3600.0)
        remaining = max(0.0, round(24.0 - elapsed_hours, 2))

        return AttendanceSessionResponse(
            session_id=session_id,
            subject_code=session_row["subject_code"],
            course_type=session_row["course_type"],
            session_date=session_row["session_date"],
            created_at=ref_time,
            last_updated_at=session_row["updated_at"] or now,
            is_editable=elapsed_hours < 24.0,
            hours_remaining_to_edit=remaining,
            total_records=len(saved_records),
            attendance=saved_records,
        )

    @classmethod
    def get_session_details_rich(
        cls,
        db: Session,
        session_id: UUID,
        faculty_identifier: Optional[Union[UUID, str]] = None,
    ) -> dict:
        session = (
            db.query(AttendanceSession)
            .filter(AttendanceSession.id == session_id)
            .first()
        )
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Attendance session not found",
            )

        if faculty_identifier is not None:
            faculty = cls.resolve_faculty(db, faculty_identifier)
            if session.faculty_id != faculty.id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You are not authorized to view or edit this attendance session.",
                )

        now = datetime.now(timezone.utc)
        ref_time = session.created_at or now
        if ref_time.tzinfo is None:
            ref_time = ref_time.replace(tzinfo=timezone.utc)

        elapsed_hours = max(0.0, (now - ref_time).total_seconds() / 3600.0)
        is_editable = elapsed_hours < 24.0
        remaining_hours = max(0.0, round(24.0 - elapsed_hours, 2))

        rows = (
            db.query(AttendanceRecord, Student)
            .outerjoin(Student, AttendanceRecord.roll_number == Student.roll_number)
            .filter(AttendanceRecord.session_id == session.id)
            .order_by(AttendanceRecord.roll_number.asc())
            .all()
        )

        student_records = []
        total_present = 0
        total_absent = 0
        for rec, stu in rows:
            st_upper = str(rec.status or "").strip().upper()
            if st_upper == "PRESENT":
                total_present += 1
            else:
                total_absent += 1

            student_records.append({
                "student_id": str(stu.id) if stu else None,
                "roll_number": rec.roll_number,
                "full_name": stu.full_name if stu else rec.roll_number,
                "current_section": stu.section if stu else session.section,
                "status": st_upper,
            })

        return {
            "session_id": str(session.id),
            "subject_code": session.subject_code,
            "department_code": session.department_code,
            "semester": session.semester,
            "section": session.section,
            "batch": session.batch,
            "course_type": session.course_type,
            "session_date": str(session.session_date),
            "created_at": ref_time.isoformat(),
            "is_editable": is_editable,
            "hours_remaining_to_edit": remaining_hours,
            "total_present": total_present,
            "total_absent": total_absent,
            "records": student_records,
        }

    @classmethod
    def get_session_details(
        cls, db: Session, session_id: UUID
    ) -> AttendanceSessionResponse:
        rich = cls.get_session_details_rich(db, session_id)
        return AttendanceSessionResponse(
            session_id=UUID(rich["session_id"]),
            subject_code=rich["subject_code"],
            course_type=rich["course_type"],
            session_date=datetime.fromisoformat(rich["session_date"]).date()
            if len(rich["session_date"]) == 10
            else datetime.now(timezone.utc).date(),
            created_at=datetime.fromisoformat(rich["created_at"]),
            last_updated_at=None,
            is_editable=rich["is_editable"],
            hours_remaining_to_edit=rich["hours_remaining_to_edit"],
            total_records=len(rich["records"]),
            attendance=[
                AttendanceRecordItem(roll_number=r["roll_number"], status=r["status"])
                for r in rich["records"]
            ],
        )

    @classmethod
    def update_attendance_session(
        cls,
        db: Session,
        session_id: UUID,
        payload: AttendanceUpdateRequest,
    ) -> AttendanceSessionResponse:
        session = (
            db.query(AttendanceSession)
            .filter(AttendanceSession.id == session_id)
            .first()
        )
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Attendance session not found",
            )

        faculty = cls.resolve_faculty(db, payload.faculty_id)
        if session.faculty_id != faculty.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to edit this attendance session.",
            )

        now = datetime.now(timezone.utc)
        ref_time = session.created_at or now
        if ref_time.tzinfo is None:
            ref_time = ref_time.replace(tzinfo=timezone.utc)

        elapsed_hours = max(0.0, (now - ref_time).total_seconds() / 3600.0)
        if elapsed_hours >= 24.0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"The 24-hour edit window has expired ({round(elapsed_hours, 1)} hrs elapsed). Modification is locked.",
            )

        # Deduplicate submitted records by roll_number and update atomically in place
        dedup_map = {}
        for item in payload.attendance:
            roll = str(item.roll_number).strip()
            status_val = str(item.status).strip().upper()
            dedup_map[roll.upper()] = status_val

        if not dedup_map:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Attendance records list cannot be empty.",
            )

        updated_items = []
        try:
            existing_rows = (
                db.query(AttendanceRecord)
                .filter(AttendanceRecord.session_id == session.id)
                .all()
            )
            existing_by_roll = {r.roll_number.strip().upper(): r for r in existing_rows}

            for roll_up, status_val in dedup_map.items():
                rec = existing_by_roll.get(roll_up)
                if rec:
                    rec.status = status_val
                    rec.updated_at = now
                    updated_items.append(AttendanceRecordItem(roll_number=rec.roll_number, status=status_val))

            if not updated_items:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="None of the submitted roll numbers belong to this attendance session.",
                )

            session.updated_at = now
            db.commit()
        except HTTPException:
            db.rollback()
            raise
        except Exception:
            db.rollback()
            raise

        remaining_hours = max(0.0, round(24.0 - elapsed_hours, 2))
        return AttendanceSessionResponse(
            session_id=session.id,
            subject_code=session.subject_code,
            course_type=session.course_type,
            session_date=session.session_date,
            created_at=ref_time,
            last_updated_at=now,
            is_editable=True,
            hours_remaining_to_edit=remaining_hours,
            total_records=len(updated_items),
            attendance=updated_items,
        )
