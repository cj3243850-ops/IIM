import uuid
from datetime import date, datetime, timezone
from typing import Optional
from sqlalchemy import String, Integer, Date, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base


class Student(Base):
    __tablename__ = "students"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[Optional[uuid.UUID]] = mapped_column(UUID(as_uuid=True), nullable=True)
    roll_number: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(128), nullable=False)
    department_code: Mapped[str] = mapped_column(String(16), nullable=False)
    batch: Mapped[str] = mapped_column(String(32), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    mobile_number: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    current_sem: Mapped[int] = mapped_column(Integer, nullable=False)
    dob: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    section: Mapped[str] = mapped_column(String(8), default="A", nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )