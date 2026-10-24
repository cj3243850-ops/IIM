from typing import List
from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.fee import FeeRecord
from app.schemas.fee import FeeRecordItem, StudentFeeSummaryResponse


class FeeService:

    @classmethod
    def get_student_fees_by_roll_number(cls, db: Session, roll_number: str) -> StudentFeeSummaryResponse:
        clean_roll = roll_number.strip().upper()

        records: List[FeeRecord] = (
            db.query(FeeRecord)
            .filter(FeeRecord.roll_number == clean_roll)
            .order_by(FeeRecord.semester.asc())
            .all()
        )

        if not records:
            return StudentFeeSummaryResponse(
                roll_number=clean_roll,
                total_fees_overall=0.0,
                total_paid_overall=0.0,
                total_pending_overall=0.0,
                overall_status="NO_RECORDS",
                records=[]
            )

        total_fee = sum(float(r.total_fee or 0.0) for r in records)
        total_paid = sum(float(r.paid_amount or 0.0) for r in records)
        total_due = sum(float(r.due_amount or 0.0) for r in records)

        if total_due <= 0:
            overall_status = "PAID"
        elif total_paid > 0:
            overall_status = "PARTIALLY_PAID"
        else:
            overall_status = "PENDING"

        items = [
            FeeRecordItem(
                id=str(r.id),
                semester=r.semester,
                academic_year=r.academic_year,
                total_fee=float(r.total_fee),
                paid_amount=float(r.paid_amount),
                due_amount=float(r.due_amount),
                status=r.status,
                payment_mode=r.payment_mode,
                transaction_reference=r.transaction_reference,
                last_payment_date=r.last_payment_date,
                created_at=r.created_at
            )
            for r in records
        ]

        return StudentFeeSummaryResponse(
            roll_number=clean_roll,
            total_fees_overall=total_fee,
            total_paid_overall=total_paid,
            total_pending_overall=total_due,
            overall_status=overall_status,
            records=items
        )