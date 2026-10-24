from datetime import datetime, timezone
from typing import List, Optional, Union
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import and_, desc, text

from app.models.faculty import Faculty
from app.models.student import Student
from app.models.attendance import AttendanceSession, AttendanceRecord

# Safe imports for Subject model
try:
    from app.models.academic import Subject
except ImportError:
    try:
        from app.models.portal_models import Subject
    except ImportError:
        Subject = None

from app.schemas.attendance import (
    AttendanceMarkRequest,
    AttendanceUpdateRequest,
    AttendanceSessionResponse,
    AttendanceRecordItem,
)


class FacultyPortalService:

    @classmethod
    def resolve_faculty(cls, db: Session, identifier: Union[UUID, str]) -> Faculty:
        """
        Frontend se aayi hui user_id (22222222-...), fac_id (fa000000-...), 
        ya employee_code (FAC01 / FAC-CSE-01) ko actual Faculty table row se map karta hai.
        """
        id_str = str(identifier).strip()
        val_uuid = None
        try:
            val_uuid = UUID(id_str)
        except (ValueError, TypeError):
            val_uuid = None

        faculty = None

        # 1. Pehle user_id (Auth UUID jo frontend bhejta hai) se Faculty record dhoondo
        if val_uuid is not None and hasattr(Faculty, "user_id"):
            faculty = db.query(Faculty).filter(Faculty.user_id == val_uuid).first()

        # 2. Agar match na mile, toh direct Faculty.id (PK UUID jaise fa000000-...) se check karo
        if not faculty and val_uuid is not None:
            faculty = db.query(Faculty).filter(Faculty.id == val_uuid).first()

        # 3. String lookup: employee_code (FAC-CSE-01) ya faculty_id
        if not faculty and hasattr(Faculty, "employee_code"):
            faculty = db.query(Faculty).filter(Faculty.employee_code.ilike(f"%{id_str}%")).first()

        if not faculty and hasattr(Faculty, "faculty_id"):
            faculty = db.query(Faculty).filter(Faculty.faculty_id.ilike(f"%{id_str}%")).first()

        # 4. Fallback: users table se email nikal kar faculty dhoondo
        if not faculty:
            from app.models.user import User
            user = db.query(User).filter(
                (User.id == val_uuid) | (User.identifier == id_str)
            ).first()
            if user:
                faculty = db.query(Faculty).filter(Faculty.email == user.email).first()

        if not faculty:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Faculty record '{identifier}' not found in database.",
            )

        return faculty

    @classmethod
    def get_faculty_profile(cls, db: Session, faculty_id: Union[UUID, str]) -> dict:
        """
        Faculty details fetch karta hai actual database row se.
        Response me fac_id (id) aur user_id dono return karta hai.
        """
        faculty = cls.resolve_faculty(db, faculty_id)

        actual_fac_id = str(faculty.id)
        auth_user_id = str(getattr(faculty, "user_id", actual_fac_id))

        return {
            "id": actual_fac_id,
            "fac_id": actual_fac_id,
            "user_id": auth_user_id,
            "employee_code": getattr(faculty, "employee_code", "FAC-CSE-01"),
            "full_name": getattr(faculty, "full_name", "Dr. Rajesh Sharma"),
            "email": faculty.email,
            "mobile_number": getattr(faculty, "mobile_number", None),
            "department_code": getattr(faculty, "department_code", "CSE"),
            "designation": getattr(faculty, "designation", "Assistant Professor"),
            "created_at": faculty.created_at,
        }

    # Standard RTU/CSE Subject Code to Name Mapping (Fallback)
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
    def get_faculty_allocations(
        cls, db: Session, faculty_id: Union[UUID, str]
    ) -> List[dict]:
        """
        user_id se resolve hui actual PK fac_id (fa000000-...) se allocations fetch karta hai
        aur subject_name ko DB ya RTU syllabus mapping se reliably populate karta hai.
        """
        faculty = cls.resolve_faculty(db, faculty_id)
        actual_fac_id = faculty.id

        tables_to_check = ["faculty_allocations", "subject_allocations"]
        rows = []

        for table in tables_to_check:
            try:
                query = text(f"""
                    SELECT 
                        faculty_id,
                        subject_code,
                        course_type,
                        department_code,
                        semester,
                        batch,
                        section
                    FROM {table}
                    WHERE faculty_id = :faculty_id
                """)
                res = db.execute(query, {"faculty_id": actual_fac_id}).fetchall()
                if res:
                    rows = res
                    break
            except Exception:
                db.rollback()
                continue

        allocations_data = []
        for r in rows:
            sub_code = str(r.subject_code).strip() if getattr(r, "subject_code", None) else ""
            subject_name = None

            # 1. Database table se subject name fetch karne ki koshish karo
            if Subject is not None and sub_code:
                try:
                    # Multiple possible column names check
                    subj = (
                        db.query(Subject)
                        .filter(
                            (getattr(Subject, "subject_code", None) == sub_code) |
                            (getattr(Subject, "code", None) == sub_code)
                        )
                        .first()
                    )
                    if subj:
                        subject_name = (
                            getattr(subj, "subject_name", None) or
                            getattr(subj, "name", None) or
                            getattr(subj, "title", None) or
                            getattr(subj, "course_name", None)
                        )
                except Exception:
                    pass

            # 2. Agar DB mein subject name na mile, toh standard RTU mapping se uthao
            if not subject_name and sub_code:
                # Direct match
                subject_name = cls.RTU_SUBJECT_MAP.get(sub_code.upper())
                
                # Agar tab bhi na mile toh clean formatting (e.g., CS307_LAB -> CS307 Lab)
                if not subject_name:
                    cleaned = sub_code.replace("_", " ").title()
                    subject_name = f"{cleaned} Course"

            allocations_data.append({
                "subject_code": sub_code,
                "subject_name": subject_name,
                "course_type": r.course_type,
                "department_code": r.department_code,
                "semester": r.semester,
                "batch": r.batch,
                "section": r.section,
            })

        return allocations_data

    @classmethod
    def get_students_for_class(
        cls,
        db: Session,
        department_code: str,
        semester: int,
        batch: str,
        section: str,
        subject_code: str,
        course_type: str,
    ) -> List[dict]:
        """
        Class attendance roster filter karta hai student table ke exact columns se.
        """
        query = db.query(Student)

        # Department Code
        if hasattr(Student, "department_code"):
            query = query.filter(Student.department_code == department_code)
        elif hasattr(Student, "branch"):
            query = query.filter(Student.branch == department_code)

        # Semester filter (Actual DB column: current_sem)
        if hasattr(Student, "current_sem"):
            query = query.filter(Student.current_sem == semester)
        elif hasattr(Student, "current_semester"):
            query = query.filter(Student.current_semester == semester)
        elif hasattr(Student, "semester"):
            query = query.filter(Student.semester == semester)

        # Batch filter
        if hasattr(Student, "batch") and batch:
            query = query.filter(Student.batch == batch)

        # Section filter
        if hasattr(Student, "section") and section:
            query = query.filter(Student.section == section)

        # Roll Number order
        if hasattr(Student, "roll_number"):
            query = query.order_by(Student.roll_number.asc())

        students = query.all()

        return [
            {
                "student_id": s.id,
                "roll_number": s.roll_number,
                "full_name": s.full_name,
                "status": "PRESENT",
            }
            for s in students
        ]

    @classmethod
    def get_attendance_history(
        cls, db: Session, faculty_id: Union[UUID, str]
    ) -> List[dict]:
        """
        Actual PK fac_id (fa000000-...) se attendance history fetch karta hai.
        """
        faculty = cls.resolve_faculty(db, faculty_id)
        actual_fac_id = faculty.id

        sessions = (
            db.query(AttendanceSession)
            .filter(AttendanceSession.faculty_id == actual_fac_id)
            .order_by(desc(AttendanceSession.created_at))
            .all()
        )

        now = datetime.now(timezone.utc)
        history = []

        for sess in sessions:
            sess_time = sess.created_at
            if sess_time is None:
                sess_time = now
            if sess_time.tzinfo is None:
                sess_time = sess_time.replace(tzinfo=timezone.utc)

            elapsed_hours = (now - sess_time).total_seconds() / 3600.0
            is_editable = elapsed_hours < 24.0
            remaining_hours = max(0.0, round(24.0 - elapsed_hours, 2))

            records_count = (
                db.query(AttendanceRecord)
                .filter(AttendanceRecord.session_id == sess.id)
                .count()
            )

            history.append({
                "session_id": str(sess.id),
                "subject_code": sess.subject_code,
                "course_type": getattr(sess, "course_type", "RTU_THEORY"),
                "session_date": sess.session_date,
                "section": getattr(sess, "section", None),
                "total_records": records_count,
                "created_at": sess.created_at,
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
        """
        Frontend se user_id aane par use actual faculty PK fac_id me map karke attendance mark karta hai.
        """
        now = datetime.now(timezone.utc)

        faculty = cls.resolve_faculty(db, payload.faculty_id)
        actual_fac_id = faculty.id

        session = (
            db.query(AttendanceSession)
            .filter(
                and_(
                    AttendanceSession.faculty_id == actual_fac_id,
                    AttendanceSession.subject_code == payload.subject_code,
                    AttendanceSession.session_date == payload.session_date,
                    AttendanceSession.section == payload.section,
                )
            )
            .first()
        )

        if not session:
            session_kwargs = {
                "faculty_id": actual_fac_id,
                "subject_code": payload.subject_code,
                "session_date": payload.session_date,
                "section": payload.section,
                "created_at": now,
            }
            if hasattr(AttendanceSession, "course_type"):
                session_kwargs["course_type"] = payload.course_type
            if hasattr(AttendanceSession, "department_code"):
                session_kwargs["department_code"] = payload.department_code
            if hasattr(AttendanceSession, "semester"):
                session_kwargs["semester"] = payload.semester
            if hasattr(AttendanceSession, "batch"):
                session_kwargs["batch"] = payload.batch

            session = AttendanceSession(**session_kwargs)
            db.add(session)
            db.flush()
        else:
            session.created_at = now
            if hasattr(session, "updated_at"):
                session.updated_at = now

        has_roll_col = hasattr(AttendanceRecord, "roll_number")
        has_student_id_col = hasattr(AttendanceRecord, "student_id")
        saved_records = []

        for item in payload.attendance:
            roll = item.roll_number
            status_val = item.status

            student_obj = None
            if has_student_id_col and not has_roll_col:
                student_obj = (
                    db.query(Student).filter(Student.roll_number == roll).first()
                )

            rec_query = db.query(AttendanceRecord).filter(
                AttendanceRecord.session_id == session.id
            )
            if has_roll_col:
                rec_query = rec_query.filter(AttendanceRecord.roll_number == roll)
            elif has_student_id_col and student_obj:
                rec_query = rec_query.filter(
                    AttendanceRecord.student_id == student_obj.id
                )
            else:
                continue

            rec = rec_query.first()

            if rec:
                rec.status = status_val
                if hasattr(rec, "updated_at"):
                    rec.updated_at = now
            else:
                record_kwargs = {
                    "session_id": session.id,
                    "status": status_val,
                }
                if has_roll_col:
                    record_kwargs["roll_number"] = roll
                if has_student_id_col and student_obj:
                    record_kwargs["student_id"] = student_obj.id
                if hasattr(AttendanceRecord, "created_at"):
                    record_kwargs["created_at"] = now

                rec = AttendanceRecord(**record_kwargs)
                db.add(rec)

            saved_records.append(
                AttendanceRecordItem(
                    roll_number=roll,
                    status=status_val,
                )
            )

        db.commit()
        db.refresh(session)

        return AttendanceSessionResponse(
            session_id=session.id,
            subject_code=session.subject_code,
            course_type=getattr(session, "course_type", payload.course_type),
            session_date=session.session_date,
            created_at=session.created_at,
            last_updated_at=getattr(session, "updated_at", now),
            is_editable=True,
            hours_remaining_to_edit=24.0,
            total_records=len(saved_records),
            attendance=saved_records,
        )

    @classmethod
    def get_session_details(
        cls, db: Session, session_id: UUID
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

        now = datetime.now(timezone.utc)

        latest_record = (
            db.query(AttendanceRecord)
            .filter(AttendanceRecord.session_id == session.id)
            .order_by(desc(AttendanceRecord.created_at))
            .first()
        )

        ref_time = session.created_at
        if latest_record and hasattr(latest_record, "created_at") and latest_record.created_at:
            if ref_time is None or latest_record.created_at > ref_time:
                ref_time = latest_record.created_at

        if ref_time is None:
            ref_time = now

        if ref_time.tzinfo is None:
            ref_time = ref_time.replace(tzinfo=timezone.utc)

        elapsed_seconds = (now - ref_time).total_seconds()
        elapsed_hours = elapsed_seconds / 3600.0

        if elapsed_hours < 0:
            elapsed_hours = 0.0

        is_editable = elapsed_hours < 24.0
        remaining_hours = max(0.0, round(24.0 - elapsed_hours, 2))

        records = (
            db.query(AttendanceRecord)
            .filter(AttendanceRecord.session_id == session.id)
            .all()
        )

        attendance_items = []
        for r in records:
            roll_no = getattr(r, "roll_number", None)
            if not roll_no and hasattr(r, "student_id") and getattr(r, "student_id", None):
                student = (
                    db.query(Student)
                    .filter(Student.id == r.student_id)
                    .first()
                )
                roll_no = getattr(student, "roll_number", "") if student else ""

            attendance_items.append(
                AttendanceRecordItem(
                    roll_number=roll_no or "",
                    status=r.status,
                )
            )

        return AttendanceSessionResponse(
            session_id=session.id,
            subject_code=session.subject_code,
            course_type=getattr(session, "course_type", "RTU_THEORY"),
            session_date=session.session_date,
            created_at=session.created_at,
            last_updated_at=getattr(session, "updated_at", None),
            is_editable=is_editable,
            hours_remaining_to_edit=remaining_hours,
            total_records=len(attendance_items),
            attendance=attendance_items,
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
        actual_fac_id = faculty.id

        if session.faculty_id != actual_fac_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to edit this attendance session.",
            )

        now = datetime.now(timezone.utc)

        latest_record = (
            db.query(AttendanceRecord)
            .filter(AttendanceRecord.session_id == session.id)
            .order_by(desc(AttendanceRecord.created_at))
            .first()
        )

        ref_time = session.created_at
        if latest_record and hasattr(latest_record, "created_at") and latest_record.created_at:
            if ref_time is None or latest_record.created_at > ref_time:
                ref_time = latest_record.created_at

        if ref_time is None:
            ref_time = now

        if ref_time.tzinfo is None:
            ref_time = ref_time.replace(tzinfo=timezone.utc)

        elapsed_seconds = (now - ref_time).total_seconds()
        elapsed_hours = elapsed_seconds / 3600.0

        if elapsed_hours < 0:
            elapsed_hours = 0.0

        if elapsed_hours >= 24.0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"The 24-hour edit window has expired ({round(elapsed_hours, 1)} hrs elapsed). Modification is locked.",
            )

        has_roll_col = hasattr(AttendanceRecord, "roll_number")
        has_student_id_col = hasattr(AttendanceRecord, "student_id")
        updated_items = []

        for item in payload.attendance:
            roll = item.roll_number
            status_val = item.status

            student_obj = None
            if has_student_id_col and not has_roll_col:
                student_obj = (
                    db.query(Student).filter(Student.roll_number == roll).first()
                )

            rec_query = db.query(AttendanceRecord).filter(
                AttendanceRecord.session_id == session.id
            )
            if has_roll_col:
                rec_query = rec_query.filter(AttendanceRecord.roll_number == roll)
            elif has_student_id_col and student_obj:
                rec_query = rec_query.filter(
                    AttendanceRecord.student_id == student_obj.id
                )
            else:
                continue

            rec = rec_query.first()

            if rec:
                rec.status = status_val
                if hasattr(rec, "updated_at"):
                    rec.updated_at = now
            else:
                record_kwargs = {
                    "session_id": session.id,
                    "status": status_val,
                }
                if has_roll_col:
                    record_kwargs["roll_number"] = roll
                if has_student_id_col and student_obj:
                    record_kwargs["student_id"] = student_obj.id
                if hasattr(AttendanceRecord, "created_at"):
                    record_kwargs["created_at"] = now

                rec = AttendanceRecord(**record_kwargs)
                db.add(rec)

            updated_items.append(
                AttendanceRecordItem(
                    roll_number=roll,
                    status=status_val,
                )
            )

        session.created_at = ref_time
        if hasattr(session, "updated_at"):
            session.updated_at = now

        db.commit()

        remaining_hours = max(0.0, round(24.0 - elapsed_hours, 2))
        return AttendanceSessionResponse(
            session_id=session.id,
            subject_code=session.subject_code,
            course_type=getattr(session, "course_type", "RTU_THEORY"),
            session_date=session.session_date,
            created_at=session.created_at,
            last_updated_at=now,
            is_editable=True,
            hours_remaining_to_edit=remaining_hours,
            total_records=len(updated_items),
            attendance=updated_items,
        )