import uuid
from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator

ALLOWED_ATTENDANCE_STATUSES = {"PRESENT", "ABSENT", "LATE"}


class AttendanceRecordItem(BaseModel):
    roll_number: str
    status: str  # 'PRESENT', 'ABSENT', 'LATE'

    model_config = ConfigDict(from_attributes=True)

    @field_validator("roll_number")
    @classmethod
    def validate_roll_number(cls, v: str) -> str:
        clean = str(v or "").strip()
        if not clean:
            raise ValueError("roll_number cannot be empty")
        return clean

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str) -> str:
        clean = str(v or "").strip().upper()
        if clean not in ALLOWED_ATTENDANCE_STATUSES:
            raise ValueError(f"Invalid status '{v}'. Allowed: {sorted(ALLOWED_ATTENDANCE_STATUSES)}")
        return clean


class AttendanceMarkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    faculty_id: uuid.UUID
    subject_code: str
    course_type: str = "RTU_THEORY"
    department_code: str
    semester: int
    batch: str
    section: str
    session_date: date = date.today()
    attendance: List[AttendanceRecordItem] = Field(..., min_length=1)


class AttendanceUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    faculty_id: uuid.UUID
    attendance: List[AttendanceRecordItem] = Field(..., min_length=1)


class AttendanceSessionResponse(BaseModel):
    session_id: uuid.UUID
    subject_code: str
    course_type: str
    session_date: date
    created_at: datetime
    last_updated_at: Optional[datetime] = None
    is_editable: bool = True
    hours_remaining_to_edit: float = 24.0
    total_records: int
    attendance: List[AttendanceRecordItem] = []

    model_config = ConfigDict(from_attributes=True)
