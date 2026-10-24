from typing import Dict, Any, List
from uuid import UUID
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.timetable import Timetable
from app.models.student import Student
from app.models.user import User


class TimetableService:

    @classmethod
    def get_student_timetable(cls, db: Session, student_id: str) -> Dict[str, Any]:
        clean_id = str(student_id).strip()

        val_uuid = None
        try:
            val_uuid = UUID(clean_id)
        except (ValueError, TypeError):
            val_uuid = None

        dept = "CSE"
        sem = 3
        sec = "A"
        batch = "2025-2029"

        # 1. Student Identity Resolution (Roll Number, UUID, ya User identifier)
        student = None
        if val_uuid is not None:
            student = db.query(Student).filter(Student.id == val_uuid).first()

        if not student:
            student = db.query(Student).filter(Student.roll_number == clean_id).first()

        if student:
            dept = getattr(student, "department_code", getattr(student, "branch", "CSE"))
            sem = getattr(student, "current_sem", getattr(student, "semester", 3))
            sec = getattr(student, "section", "A")
            batch = getattr(student, "batch", "2025-2029")
        else:
            # Fallback to User table
            user_query = db.query(User).filter(User.identifier == clean_id)
            if val_uuid is not None:
                user_query = db.query(User).filter((User.id == val_uuid) | (User.identifier == clean_id))
            user = user_query.first()
            if user:
                dept = "CSE"
                sem = 3
                sec = "A"

        # 2. Query matching slots from timetables table
        slots = (
            db.query(Timetable)
            .filter(
                (func.upper(Timetable.department_code) == dept.upper()) | 
                (func.upper(Timetable.department_code) == "CS") | 
                (func.upper(Timetable.department_code) == "CSE"),
                Timetable.semester == sem,
                func.upper(Timetable.section) == sec.upper()
            )
            .order_by(Timetable.start_time.asc())
            .all()
        )

        # 3. Day-wise grouping
        days_order = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"]
        schedule: Dict[str, List[Dict[str, Any]]] = {day: [] for day in days_order}

        for slot in slots:
            day_key = str(slot.day_of_week).upper()
            if day_key not in schedule:
                schedule[day_key] = []

            schedule[day_key].append({
                "start_time": slot.start_time,
                "end_time": slot.end_time,
                "subject_code": slot.subject_code,
                "subject_name": slot.subject_name,
                "faculty_name": slot.faculty_name,
                "room_number": slot.room_number,
                "course_type": slot.course_type
            })

        active_schedule = {day: slots_list for day, slots_list in schedule.items() if len(slots_list) > 0}

        return {
            "department_code": dept,
            "semester": sem,
            "section": sec,
            "batch": batch,
            "schedule": active_schedule if active_schedule else schedule
        }