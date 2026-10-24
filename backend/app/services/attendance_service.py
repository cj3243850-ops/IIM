import uuid
from datetime import datetime, timezone, date
from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.attendance import AttendanceSession, AttendanceRecord
from app.models.faculty import Faculty, FacultyAllocation
from app.models.student import Student
from app.schemas.attendance import (
    AttendanceMarkRequest,
    AttendanceSessionResponse,
    AttendanceUpdateRequest,
    AttendanceRecordItem,
)


class AttendanceService:

    @staticmethod
    def mark_attendance(db: Session, payload: AttendanceMarkRequest) -> AttendanceSessionResponse:
        # 1. Verify Faculty
        faculty = db.query(Faculty).filter(Faculty.id == payload.faculty_id).first()
        if not faculty:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Faculty with ID '{payload.faculty_id}' does not exist."
            )

        # 2. Check Allocation (Soft check for validation)
        allocation = (
            db.query(FacultyAllocation)
            .filter(
                FacultyAllocation.faculty_id == payload.faculty_id,
                FacultyAllocation.subject_code == payload.subject_code,
                FacultyAllocation.department_code == payload.department_code,
                FacultyAllocation.semester == payload.semester,
                FacultyAllocation.section == payload.section,
            )
            .first()
        )

        now_utc = datetime.now(timezone.utc)

        # 3. Create or Fetch Session
        session = (
            db.query(AttendanceSession)
            .filter(
                AttendanceSession.faculty_id == payload.faculty_id,
                AttendanceSession.subject_code == payload.subject_code,
                AttendanceSession.session_date == payload.session_date,
                AttendanceSession.section == payload.section,
            )
            .first()
        )

        if not session:
            session = AttendanceSession(
                id=uuid.uuid4(),
                faculty_id=payload.faculty_id,
                subject_code=payload.subject_code,
                department_code=payload.department_code,
                course_type=payload.course_type,
                semester=payload.semester,
                batch=payload.batch,
                section=payload.section,
                session_date=payload.session_date,
                created_at=now_utc,
                updated_at=now_utc,
            )
            db.add(session)
            db.flush()
        else:
            submitted_rolls = [str(item.roll_number).strip() for item in payload.attendance if item.roll_number]
            db.query(AttendanceRecord).filter(
                AttendanceRecord.session_id == session.id,
                AttendanceRecord.roll_number.notin_(submitted_rolls)
            ).delete(synchronize_session=False)

        # 4. Insert or Update Only Submitted Records
        result_records: List[AttendanceRecordItem] = []

        for item in payload.attendance:
            clean_roll = str(item.roll_number).strip()
            clean_status = str(item.status).strip().upper()

            rec = (
                db.query(AttendanceRecord)
                .filter(
                    AttendanceRecord.session_id == session.id,
                    AttendanceRecord.roll_number == clean_roll,
                )
                .first()
            )

            if rec:
                rec.status = clean_status
                rec.updated_at = now_utc
            else:
                rec = AttendanceRecord(
                    id=uuid.uuid4(),
                    session_id=session.id,
                    roll_number=clean_roll,
                    status=clean_status,
                    created_at=now_utc,
                    updated_at=now_utc,
                )
                db.add(rec)

            result_records.append(
                AttendanceRecordItem(
                    roll_number=clean_roll,
                    status=clean_status,
                )
            )

        session.updated_at = now_utc
        db.commit()
        db.refresh(session)

        # 24-hour edit window calculation
        hours_diff = (now_utc - session.created_at).total_seconds() / 3600.0
        remaining_hours = max(0.0, round(24.0 - hours_diff, 1))

        return AttendanceSessionResponse(
            session_id=session.id,
            subject_code=session.subject_code,
            course_type=session.course_type,
            session_date=session.session_date,
            created_at=session.created_at,
            last_updated_at=session.updated_at,
            is_editable=remaining_hours > 0,
            hours_remaining_to_edit=remaining_hours,
            total_records=len(result_records),
            attendance=result_records,
        )

    @staticmethod
    def update_attendance(db: Session, session_id: uuid.UUID, payload: AttendanceUpdateRequest) -> AttendanceSessionResponse:
        session = db.query(AttendanceSession).filter(AttendanceSession.id == session_id).first()
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Attendance session not found."
            )

        if str(session.faculty_id) != str(payload.faculty_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Unauthorized: Only the assigned faculty can modify this attendance session."
            )

        now_utc = datetime.now(timezone.utc)

        hours_diff = (now_utc - session.created_at).total_seconds() / 3600.0
        if hours_diff > 24.0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Edit window expired. Attendance can only be modified within 24 hours of creation."
            )

        result_records: List[AttendanceRecordItem] = []
        for item in payload.attendance:
            clean_roll = str(item.roll_number).strip()
            clean_status = str(item.status).strip().upper()

            rec = (
                db.query(AttendanceRecord)
                .filter(
                    AttendanceRecord.session_id == session.id,
                    AttendanceRecord.roll_number == clean_roll,
                )
                .first()
            )

            if rec:
                rec.status = clean_status
                rec.updated_at = now_utc
            else:
                rec = AttendanceRecord(
                    id=uuid.uuid4(),
                    session_id=session.id,
                    roll_number=clean_roll,
                    status=clean_status,
                    created_at=now_utc,
                    updated_at=now_utc,
                )
                db.add(rec)

            result_records.append(
                AttendanceRecordItem(
                    roll_number=clean_roll,
                    status=clean_status,
                )
            )

        session.updated_at = now_utc
        db.commit()
        db.refresh(session)

        remaining_hours = max(0.0, round(24.0 - hours_diff, 1))

        return AttendanceSessionResponse(
            session_id=session.id,
            subject_code=session.subject_code,
            course_type=session.course_type,
            session_date=session.session_date,
            created_at=session.created_at,
            last_updated_at=session.updated_at,
            is_editable=True,
            hours_remaining_to_edit=remaining_hours,
            total_records=len(result_records),
            attendance=result_records,
        )
