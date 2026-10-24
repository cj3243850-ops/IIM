import uuid
from datetime import datetime, timezone, date
from typing import Optional
from sqlalchemy import String, Integer, Numeric, Boolean, DateTime, Date, ForeignKey, UniqueConstraint, Column, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base


class Parent(Base):
    __tablename__ = "parents"

    id = Column(Integer, primary_key=True, index=True)
    parent_identifier = Column(String, ForeignKey("users.identifier"), nullable=False)
    student_roll_number = Column(String, ForeignKey("students.roll_number"), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class MidtermMark(Base):
    __tablename__ = "midterm_marks"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    roll_number: Mapped[str] = mapped_column(String(64), ForeignKey("students.roll_number", ondelete="CASCADE"), index=True, nullable=False)
    subject_code: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    semester: Mapped[int] = mapped_column(Integer, nullable=False)
    midterm_1: Mapped[Optional[float]] = mapped_column(Numeric(5, 2), nullable=True)
    midterm_2: Mapped[Optional[float]] = mapped_column(Numeric(5, 2), nullable=True)
    midterm_3: Mapped[Optional[float]] = mapped_column(Numeric(5, 2), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        UniqueConstraint("roll_number", "subject_code", "semester", name="uq_student_subject_semester"),
    )


class EndtermMark(Base):
    __tablename__ = "endterm_marks"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    roll_number: Mapped[str] = mapped_column(String(64), ForeignKey("students.roll_number", ondelete="CASCADE"), index=True, nullable=False)
    subject_code: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    semester: Mapped[int] = mapped_column(Integer, nullable=False)
    end_term: Mapped[Optional[float]] = mapped_column(Numeric(5, 2), nullable=True)
    grade: Mapped[Optional[str]] = mapped_column(String(8), nullable=True)
    credits: Mapped[int] = mapped_column(Integer, default=3)
    is_backlog: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        UniqueConstraint("roll_number", "subject_code", "semester", name="uq_endterm_student_subj_sem"),
    )


class SemesterAcademicRecord(Base):
    __tablename__ = "semester_academic_records"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    roll_number: Mapped[str] = mapped_column(String(64), ForeignKey("students.roll_number", ondelete="CASCADE"), index=True, nullable=False)
    semester: Mapped[int] = mapped_column(Integer, nullable=False)
    sgpa: Mapped[Optional[float]] = mapped_column(Numeric(4, 2), nullable=True)
    cgpa: Mapped[Optional[float]] = mapped_column(Numeric(4, 2), nullable=True)
    total_backlogs: Mapped[int] = mapped_column(Integer, default=0)
    result_status: Mapped[Optional[str]] = mapped_column(String(32), default="PASS")
    class_x_percentage: Mapped[Optional[float]] = mapped_column(Numeric(5, 2), nullable=True)
    class_xii_percentage: Mapped[Optional[float]] = mapped_column(Numeric(5, 2), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        UniqueConstraint("roll_number", "semester", name="uq_sem_record_roll_sem"),
    )


class SkillCertification(Base):
    __tablename__ = "skills_certifications"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    roll_number: Mapped[str] = mapped_column(String(64), ForeignKey("students.roll_number", ondelete="CASCADE"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    issuing_organization: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    issue_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    certificate_url: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))