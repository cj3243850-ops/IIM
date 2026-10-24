import uuid
from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict


# 1. Single Record Item
class AttendanceRecordItem(BaseModel):
    roll_number: str
    status: str  # 'PRESENT', 'ABSENT', 'LATE'

    model_config = ConfigDict(from_attributes=True)


# 2. Mark Attendance Payload (Request)
class AttendanceMarkRequest(BaseModel):
    faculty_id: uuid.UUID
    subject_code: str
    course_type: str = "RTU_THEORY"
    department_code: str
    semester: int
    batch: str
    section: str
    session_date: date = date.today()
    attendance: List[AttendanceRecordItem]


# 3. Update Attendance Payload (Request)
class AttendanceUpdateRequest(BaseModel):
    faculty_id: uuid.UUID
    attendance: List[AttendanceRecordItem]


# 4. Response Output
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