from datetime import date, datetime
from typing import Optional, List
from uuid import UUID
from pydantic import BaseModel, EmailStr, ConfigDict


# 1. Student Profile Details
class StudentProfileResponse(BaseModel):
    id: UUID
    user_id: Optional[UUID] = None
    roll_number: str
    full_name: str
    department_code: str
    batch: str
    email: EmailStr
    mobile_number: Optional[str] = None
    current_sem: int
    dob: Optional[date] = None
    section: str
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


# 2. Subject-wise & Overall Attendance Details
class SubjectAttendanceStat(BaseModel):
    subject_code: str
    subject_name: Optional[str] = None
    faculty_name: Optional[str] = None
    total_classes: int
    attended_classes: int
    percentage: float
    last_updated_at: Optional[datetime] = None


class StudentAttendanceReport(BaseModel):
    roll_number: str
    full_name: str
    total_classes: int
    attended_classes: int
    overall_percentage: float
    is_short_attendance: bool
    subject_wise: List[SubjectAttendanceStat]


# 3. Student Mid-Term Marks Details (Internal College Tests)
class StudentMidtermSubjectItem(BaseModel):
    subject_code: str
    subject_name: str
    semester: int
    midterm_1: Optional[float] = None
    midterm_2: Optional[float] = None
    midterm_3: Optional[float] = None
    best_avg: Optional[float] = None


# 4. Student End-Term Subject Breakdown (RTU University Exam)
class StudentEndtermSubjectItem(BaseModel):
    subject_code: str
    subject_name: str
    semester: int
    end_term: Optional[float] = None
    grade: Optional[str] = None
    credits: int = 3
    is_backlog: bool = False


# 5. Semester Marksheet Item (SGPA, CGPA, Backlogs & End-Term Subjects)
class SemesterAcademicItem(BaseModel):
    id: UUID
    roll_number: str
    semester: int
    sgpa: Optional[float] = None
    cgpa: Optional[float] = None
    total_backlogs: int = 0
    result_status: Optional[str] = "PASS"
    class_x_percentage: Optional[float] = None
    class_xii_percentage: Optional[float] = None
    subjects: List[StudentEndtermSubjectItem] = []
    created_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


# 6. Combined Full Academic Summary
class StudentAcademicSummary(BaseModel):
    roll_number: str
    full_name: str
    current_sem: int
    latest_cgpa: Optional[float] = None
    midterms: List[StudentMidtermSubjectItem] = []
    semester_records: List[SemesterAcademicItem] = []


# 7. Skills & Certifications
class StudentSkillItem(BaseModel):
    id: UUID
    student_id: Optional[UUID] = None
    title: str
    issuer: Optional[str] = None
    issue_date: Optional[date] = None
    certificate_url: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


# 8. Announcements for Student
class StudentAnnouncementItem(BaseModel):
    id: UUID
    title: str
    content: str
    target_role: str
    department_code: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)