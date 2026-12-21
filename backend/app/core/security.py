import hashlib
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional
import jwt
import bcrypt

from app.core.config import settings

# Precomputed dummy hash used when a user record does not exist so response
# timing stays uniform and does not leak account existence.
_DUMMY_BCRYPT_HASH: bytes = bcrypt.hashpw(b"timing-normalization-secret", bcrypt.gensalt(rounds=12))


def verify_password(plain_password: str, hashed_password: str) -> bool:
    if not plain_password or not hashed_password:
        bcrypt.checkpw(b"invalid", _DUMMY_BCRYPT_HASH)
        return False

    clean_plain = str(plain_password).strip()
    clean_hash = str(hashed_password).strip()

    try:
        if clean_hash.startswith("$2"):
            return bcrypt.checkpw(clean_plain.encode("utf-8"), clean_hash.encode("utf-8"))
    except Exception:
        return False

    bcrypt.checkpw(b"invalid", _DUMMY_BCRYPT_HASH)
    return False


def dummy_password_check() -> None:
    bcrypt.checkpw(b"invalid-login-attempt", _DUMMY_BCRYPT_HASH)


def get_password_hash(password: str) -> str:
    pwd_bytes = password.strip().encode("utf-8")
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(pwd_bytes, salt).decode("utf-8")


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def create_access_token(data: Dict[str, Any], expires_delta: Optional[timedelta] = None) -> Dict[str, Any]:
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    jti = str(uuid.uuid4())

    to_encode = data.copy()
    to_encode.update({
        "typ": "access",
        "jti": jti,
        "iat": int(now.timestamp()),
        "exp": expire,
    })

    encoded = jwt.encode(to_encode, settings.ACCESS_JWT_SECRET, algorithm=settings.ALGORITHM)
    token_str = encoded.decode("utf-8") if isinstance(encoded, bytes) else encoded
    return {"token": token_str, "jti": jti, "expires_at": expire}


def create_refresh_token(
    data: Dict[str, Any],
    family_id: Optional[str] = None,
    expires_delta: Optional[timedelta] = None,
) -> Dict[str, Any]:
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS))
    jti = str(uuid.uuid4())
    fam = family_id or str(uuid.uuid4())

    to_encode = {
        "sub": data["sub"],
        "role": data["role"],
        "typ": "refresh",
        "jti": jti,
        "family_id": fam,
        "iat": int(now.timestamp()),
        "exp": expire,
    }

    encoded = jwt.encode(to_encode, settings.REFRESH_JWT_SECRET, algorithm=settings.ALGORITHM)
    token_str = encoded.decode("utf-8") if isinstance(encoded, bytes) else encoded
    return {
        "token": token_str,
        "jti": jti,
        "family_id": fam,
        "expires_at": expire,
    }


def decode_access_token(token: str) -> Dict[str, Any]:
    payload = jwt.decode(
        token,
        settings.ACCESS_JWT_SECRET,
        algorithms=[settings.ALGORITHM],
        options={"require": ["sub", "role", "typ", "jti", "exp", "iat"]},
    )
    if payload.get("typ") != "access":
        raise jwt.InvalidTokenError("Invalid token type; expected access token.")
    return payload


def decode_refresh_token(token: str) -> Dict[str, Any]:
    payload = jwt.decode(
        token,
        settings.REFRESH_JWT_SECRET,
        algorithms=[settings.ALGORITHM],
        options={"require": ["sub", "role", "typ", "jti", "family_id", "exp", "iat"]},
    )
    if payload.get("typ") != "refresh":
        raise jwt.InvalidTokenError("Invalid token type; expected refresh token.")
    return payload
