from datetime import datetime
from typing import Optional, Literal, Union
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


# 1. Faculty Announcement Create Payload
class FacultyAnnouncementCreateRequest(BaseModel):
    faculty_id: Union[UUID, str] = Field(..., example="22222222-2222-2222-2222-222222222222")
    title: str = Field(..., max_length=255, example="DSA Lab Assignment 2")
    content: str = Field(..., example="Complete Graph Traversal algorithms assignment and submit on portal by Monday.")
    target_audience: str = Field("STUDENT", example="STUDENT")  # STUDENT / PARENT / FACULTY / ALL
    target_batch: str = Field("ALL", example="2025-2029")       # e.g. "2025-2029" or "ALL"
    department_code: str = Field("ALL", example="CSE")          # e.g. "CSE" or "ALL"
    target_section: str = Field("ALL", example="A")             # e.g. "A", "B" or "ALL"


# 2. General / Admin Announcement Create Payload
class AnnouncementCreateRequest(BaseModel):
    author_id: Union[UUID, str] = Field(..., example="11111111-1111-1111-1111-111111111111")
    author_name: str = Field(..., example="Admin Office")
    author_role: Literal["ADMIN", "FACULTY"] = "ADMIN"
    title: str = Field(..., max_length=255, example="Campus Maintenance Notice")
    content: str = Field(..., example="Library will remain closed this Sunday.")
    target_audience: str = Field("ALL", example="ALL")
    target_batch: str = Field("ALL", example="ALL")
    department_code: str = Field("ALL", example="ALL")
    target_section: str = Field("ALL", example="ALL")


# 3. Student/Parent/Faculty View Response
class AnnouncementResponse(BaseModel):
    id: UUID
    title: str
    content: str
    author_name: str
    author_role: str
    target_audience: str
    target_batch: str
    department_code: str
    target_section: str
    created_at: datetime
    posted_time_ago: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)