import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, DateTime
from sqlalchemy.dialects.postgresql import UUID

from app.db.base import Base


class Timetable(Base):
    __tablename__ = "timetables"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    department_code = Column(String(20), nullable=False, default="CSE", index=True)
    semester = Column(Integer, nullable=False, default=3, index=True)
    section = Column(String(10), nullable=False, default="A", index=True)
    batch = Column(String(20), nullable=False, default="2025-2029")
    day_of_week = Column(String(15), nullable=False, index=True)
    start_time = Column(String(10), nullable=False)
    end_time = Column(String(10), nullable=False)
    subject_code = Column(String(20), nullable=False)
    subject_name = Column(String(150), nullable=False)
    faculty_name = Column(String(100), default="Faculty Member")
    room_number = Column(String(50), default="LT-101")
    course_type = Column(String(20), default="RTU_THEORY")
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))