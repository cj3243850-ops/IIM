from typing import List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Optional[str] = Field(None, min_length=3, max_length=32)
    identifier: Optional[str] = Field(None, max_length=128)
    email: Optional[EmailStr] = None
    password: str = Field(..., min_length=1, max_length=256)


class RefreshTokenRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    refresh_token: str = Field(..., min_length=20, max_length=4096)


class LogoutRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    refresh_token: Optional[str] = Field(None, max_length=4096)
    revoke_all: bool = False


class ChangePasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_password: str = Field(..., min_length=1, max_length=256)
    new_password: str = Field(..., min_length=8, max_length=256)


class ScopedChildSummary(BaseModel):
    student_id: str
    roll_number: str
    full_name: str
    department_code: Optional[str] = None
    current_sem: Optional[int] = None
    section: Optional[str] = None
    batch: Optional[str] = None


class UserProfileResponse(BaseModel):
    id: str
    email: str
    role: str
    role_scope: str
    identifier: Optional[str] = None
    full_name: Optional[str] = None
    department_code: Optional[str] = None
    roll_number: Optional[str] = None
    student_id: Optional[str] = None
    faculty_id: Optional[str] = None
    faculty_user_id: Optional[str] = None
    child_ids: List[str] = Field(default_factory=list)
    child_roll_numbers: List[str] = Field(default_factory=list)
    children: List[ScopedChildSummary] = Field(default_factory=list)


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    refresh_expires_in: int
    role: str
    user: UserProfileResponse
