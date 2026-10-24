from typing import List, Dict, Optional
from pydantic import BaseModel


class TimetableSlotResponse(BaseModel):
    start_time: str
    end_time: str
    subject_code: str
    subject_name: str
    faculty_name: Optional[str] = "Faculty Member"
    room_number: Optional[str] = "LT-101"
    course_type: Optional[str] = "RTU_THEORY"


class StudentTimetableResponse(BaseModel):
    department_code: str
    semester: int
    section: str
    batch: str
    schedule: Dict[str, List[TimetableSlotResponse]]