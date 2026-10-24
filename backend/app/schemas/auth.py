from typing import Optional
from pydantic import BaseModel, EmailStr


class LoginRequest(BaseModel):
    role: str
    identifier: str
    email: EmailStr
    password: str


class UserProfileResponse(BaseModel):
    id: str
    email: str
    role: str
    identifier: Optional[str] = None
    roll_number: Optional[str] = None
    faculty_user_id: Optional[str] = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserProfileResponse