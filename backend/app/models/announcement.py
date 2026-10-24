import uuid
from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import String, Text, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base


class Announcement(Base):
    __tablename__ = "announcements"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    author_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), nullable=True
    )
    author_name: Mapped[str] = mapped_column(String(128), nullable=False)
    author_role: Mapped[str] = mapped_column(String(32), nullable=False)  # ADMIN / FACULTY
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)

    # Universal default 'ALL' filters (target_sem dropped, batch and section added)
    target_audience: Mapped[str] = mapped_column(
        String(32), nullable=False, default="ALL"
    )  # STUDENT / PARENT / FACULTY / ALL
    target_batch: Mapped[str] = mapped_column(
        String(32), nullable=False, default="ALL"
    )  # e.g. '2025-2029', 'ALL'
    department_code: Mapped[str] = mapped_column(
        String(16), nullable=False, default="ALL"
    )  # e.g. 'CSE', 'BCA', 'ALL'
    target_section: Mapped[str] = mapped_column(
        String(16), nullable=False, default="ALL"
    )  # e.g. 'A', 'B', 'ALL'

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )