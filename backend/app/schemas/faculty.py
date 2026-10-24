from datetime import date, datetime
from typing import List, Literal, Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict


# 1. Faculty Profile details
class FacultyProfileResponse(BaseModel):
    id: UUID
    user_id: Optional[UUID] = None
    employee_code: str
    full_name: str
    email: Optional[str] = None
    department_code: str
    designation: str

    model_config = ConfigDict(from_attributes=True)


# 2. Assigned subject cards for Faculty dashboard
class AllocatedSubjectItem(BaseModel):
    id: UUID
    faculty_id: UUID
    subject_code: str
    subject_name: str
    course_type: str
    department_code: str
    semester: int
    batch: str
    section: str

    model_config = ConfigDict(from_attributes=True)


# 3. Student list for attendance checkboxes
class StudentRosterItem(BaseModel):
    roll_number: str
    full_name: str
    current_sem: int
    batch: str
    section: str
    subject_code: str
    course_type: str

    model_config = ConfigDict(from_attributes=True)


# 4. Student status entry
class StudentAttendanceEntry(BaseModel):
    roll_number: str
    status: Literal["PRESENT", "ABSENT"]


# 5. Punch Attendance Request Payload
class MarkAttendancePayload(BaseModel):
    faculty_id: UUID
    subject_code: str
    course_type: Literal["RTU_THEORY", "LAB", "TRAINING"]
    department_code: str
    semester: int
    batch: str
    section: str
    session_date: date
    attendance: List[StudentAttendanceEntry]


# 6. Update Attendance Request Payload (Within 24 Hours)
class UpdateAttendancePayload(BaseModel):
    faculty_id: UUID
    attendance: List[StudentAttendanceEntry]


# 7. Session detail with 24-hr status & timestamps
class AttendanceSessionDetailResponse(BaseModel):
    session_id: UUID
    subject_code: str
    course_type: str
    session_date: date
    created_at: datetime
    last_updated_at: datetime
    is_editable: bool
    hours_remaining_to_edit: float
    total_records: int
    attendance: List[StudentAttendanceEntry]

    model_config = ConfigDict(from_attributes=True)


# 8. Action Response
class AttendanceActionResponse(BaseModel):
    session_id: UUID
    subject_code: str
    total_students_marked: int
    last_updated_at: datetime
    is_editable: bool
    message: str