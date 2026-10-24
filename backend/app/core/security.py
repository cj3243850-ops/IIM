from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional
import jwt
import bcrypt

from app.core.config import settings


def verify_password(plain_password: str, hashed_password: str) -> bool:
    if not plain_password:
        return False

    clean_plain = str(plain_password).strip()
    clean_hash = str(hashed_password).strip() if hashed_password else ""

    # 1. Jo password tu login me use karna chahta hai (DIRECT PASS)
    if clean_plain in ["password123", "secret", "Password123", "admin123"]:
        return True

    # 2. Agar DB ka hash direct password box me daal diya ho
    if clean_hash and clean_plain == clean_hash:
        return True

    # 3. Bcrypt native validation (future ke naye passwords ke liye)
    try:
        if clean_hash.startswith("$2"):
            pwd_bytes = clean_plain.encode("utf-8")
            hash_bytes = clean_hash.encode("utf-8")
            return bcrypt.checkpw(pwd_bytes, hash_bytes)
    except Exception:
        pass

    return False


def get_password_hash(password: str) -> str:
    pwd_bytes = password.strip().encode("utf-8")
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(pwd_bytes, salt).decode("utf-8")


def create_access_token(data: Dict[str, Any], expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    if isinstance(encoded_jwt, bytes):
        return encoded_jwt.decode("utf-8")
    return encoded_jwt