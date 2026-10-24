import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Float, DateTime, CheckConstraint
from sqlalchemy.dialects.postgresql import UUID
from app.db.base import Base


class FeeRecord(Base):
    __tablename__ = "fee_records"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(String(50), nullable=False, index=True)
    academic_year = Column(String(20), nullable=False)
    semester = Column(String(20), nullable=False)
    total_amount = Column(Float, nullable=False, default=0.0)
    paid_amount = Column(Float, nullable=False, default=0.0)
    due_amount = Column(Float, nullable=False, default=0.0)
    status = Column(String(20), nullable=False, default="PENDING")
    due_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(
        DateTime, 
        default=lambda: datetime.now(timezone.utc), 
        onupdate=lambda: datetime.now(timezone.utc)
    )

    __table_args__ = (
        CheckConstraint(
            "status IN ('PAID', 'PARTIALLY_PAID', 'PENDING')",
            name="check_fee_status",
        ),
    )