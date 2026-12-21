from datetime import datetime
from typing import Optional, Literal, Union
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field


# 1. Faculty Announcement Create Payload
class FacultyAnnouncementCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    faculty_id: Union[UUID, str] = Field(..., example="22222222-2222-2222-2222-222222222222")
    title: str = Field(..., min_length=1, max_length=255, example="DSA Lab Assignment 2")
    content: str = Field(..., min_length=1, max_length=5000, example="Complete Graph Traversal algorithms assignment and submit on portal by Monday.")
    target_audience: str = Field("STUDENT", max_length=32, example="STUDENT")
    target_batch: str = Field("ALL", max_length=32, example="2025-2029")
    department_code: str = Field("ALL", max_length=16, example="CSE")
    target_section: str = Field("ALL", max_length=16, example="A")
    idempotency_key: Optional[str] = Field(None, max_length=128)


# 2. General / Admin Announcement Create Payload
class AnnouncementCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    author_id: Union[UUID, str] = Field(..., example="11111111-1111-1111-1111-111111111111")
    author_name: str = Field(..., min_length=1, max_length=128, example="Admin Office")
    author_role: Literal["ADMIN", "FACULTY"] = "ADMIN"
    title: str = Field(..., min_length=1, max_length=255, example="Campus Maintenance Notice")
    content: str = Field(..., min_length=1, max_length=5000, example="Library will remain closed this Sunday.")
    target_audience: str = Field("ALL", max_length=32, example="ALL")
    target_batch: str = Field("ALL", max_length=32, example="ALL")
    department_code: str = Field("ALL", max_length=16, example="ALL")
    target_section: str = Field("ALL", max_length=16, example="ALL")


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