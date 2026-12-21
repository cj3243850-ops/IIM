import uuid
from typing import Dict, Any, List, Optional
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.user import User
from app.models.student import Student
from app.models.portal_models import Parent

__all__ = [
    "get_db",
    "get_current_user_payload",
    "get_current_user",
    "RoleChecker",
    "assert_student_access",
    "oauth2_scheme",
]

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl=f"{getattr(settings, 'API_V1_STR', '/api/v1')}/auth/token",
    scheme_name="JWT",
)


def get_current_user_payload(token: str = Depends(oauth2_scheme)) -> Dict[str, Any]:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials or token expired",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = decode_access_token(token)
        user_id: str = payload.get("sub")
        role: str = payload.get("role")
        if user_id is None or role is None:
            raise credentials_exception
        return payload
    except jwt.PyJWTError:
        raise credentials_exception


def get_current_user(
    payload: Dict[str, Any] = Depends(get_current_user_payload),
    db: Session = Depends(get_db),
) -> User:
    user_id = payload.get("sub")
    try:
        uid = uuid.UUID(str(user_id))
    except (ValueError, TypeError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token subject")

    user = db.query(User).filter(User.id == uid).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Authenticated user record not found",
        )
    if not getattr(user, "is_active", True):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user account",
        )
    return user


def resolve_student_record(db: Session, student_identifier: str) -> Optional[Student]:
    clean_id = str(student_identifier).strip()
    student = (
        db.query(Student)
        .filter(func.upper(func.trim(Student.roll_number)) == clean_id.upper())
        .first()
    )
    if student:
        return student
    try:
        uid = uuid.UUID(clean_id)
        return (
            db.query(Student)
            .filter((Student.id == uid) | (Student.user_id == uid))
            .first()
        )
    except (ValueError, TypeError):
        return None


def assert_student_access(
    db: Session,
    auth_user: Dict[str, Any],
    student_identifier: str,
) -> Student:
    """
    Enforces role-based scoping for student-scoped endpoints:
      - STUDENT: may access only their own record.
      - PARENT: may access only wards linked in public.parents.
      - FACULTY / ADMIN: may access student records for academic/lookup workflows.
    """
    role = str(auth_user.get("role", "")).strip().upper()
    clean_target = str(student_identifier).strip()
    student = resolve_student_record(db, clean_target)

    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student record not found.",
        )

    if role == "STUDENT":
        token_roll = str(auth_user.get("roll_number") or auth_user.get("identifier") or "").strip().upper()
        token_sub = str(auth_user.get("sub") or "").strip()
        if (
            student.roll_number.strip().upper() != token_roll
            and str(student.id) != token_sub
            and str(student.user_id or "") != token_sub
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: You can only access your own student records.",
            )
    elif role == "PARENT":
        parent_ident = str(auth_user.get("identifier") or "").strip()
        link = (
            db.query(Parent)
            .filter(
                func.upper(func.trim(Parent.parent_identifier)) == parent_ident.upper(),
                func.upper(func.trim(Parent.student_roll_number)) == student.roll_number.strip().upper(),
            )
            .first()
        )
        if not link:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Forbidden: This student is not linked to your parent account.",
            )
    elif role not in ("FACULTY", "ADMIN"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Insufficient role permissions.",
        )

    return student


class RoleChecker:
    def __init__(self, allowed_roles: List[str]):
        self.allowed_roles = [r.upper() for r in allowed_roles]

    def __call__(self, payload: Dict[str, Any] = Depends(get_current_user_payload)) -> Dict[str, Any]:
        user_role = payload.get("role", "").upper()
        if user_role not in self.allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Operation not permitted.",
            )
        return payload
