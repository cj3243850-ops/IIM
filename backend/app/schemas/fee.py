from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel


class FeeRecordItem(BaseModel):
    id: str
    semester: int
    academic_year: str
    total_fee: float
    paid_amount: float
    due_amount: float
    status: str
    payment_mode: Optional[str] = None
    transaction_reference: Optional[str] = None
    last_payment_date: Optional[date] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class StudentFeeSummaryResponse(BaseModel):
    roll_number: str
    total_fees_overall: float
    total_paid_overall: float
    total_pending_overall: float
    overall_status: str
    records: List[FeeRecordItem]