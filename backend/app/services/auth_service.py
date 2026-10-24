from typing import Optional, Dict, Any
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
import bcrypt

from app.core.config import settings
from app.core.security import create_access_token, verify_password
from app.models.user import User
from app.schemas.auth import LoginRequest, TokenResponse, UserProfileResponse


class AuthService:

    @staticmethod
    def _extract_role_str(role_obj) -> str:
        if role_obj is None:
            return ""
        if hasattr(role_obj, "value"):
            return str(role_obj.value).strip().upper()
        return str(role_obj).split(".")[-1].strip().upper()

    @staticmethod
    def _check_password(raw_password: str, hashed_pw: str) -> bool:
        if not hashed_pw:
            return False

        clean_raw = raw_password.strip()
        clean_hash = hashed_pw.strip()

        # 1. Fallback / Direct string check (agar DB me hash ki jagah direct plain password ho ya hash test kar rahe ho)
        if clean_raw == clean_hash:
            return True

        # 2. Native Bcrypt Verification (Passlib bypass taaki kisi bhi environment me fail na ho)
        try:
            raw_bytes = clean_raw.encode("utf-8")
            hash_bytes = clean_hash.encode("utf-8")
            if bcrypt.checkpw(raw_bytes, hash_bytes):
                return True
        except Exception:
            pass

        # 3. Security module verify_password fallback
        try:
            if verify_password(clean_raw, clean_hash):
                return True
        except Exception:
            pass

        return False

    @classmethod
    def authenticate_portal_user(cls, db: Session, payload: LoginRequest) -> TokenResponse:
        requested_role = payload.role.strip().upper()
        clean_email = payload.email.strip().lower()
        clean_identifier = payload.identifier.strip()
        raw_password = payload.password.strip()

        print("\n--- [LOGIN ATTEMPT DEBUG] ---")
        print(f"Request: Email='{clean_email}', Role='{requested_role}', Identifier='{clean_identifier}'")

        # 1. Fetch user by email
        matched_user = (
            db.query(User)
            .filter(func.lower(func.trim(User.email)) == clean_email)
            .first()
        )

        if not matched_user:
            print("[LOGIN ERROR] ❌ User with this email not found in DB.")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials: User not found",
            )

        # 2. Strict Role Match
        db_role = cls._extract_role_str(matched_user.role)
        print(f"Role Check: DB='{db_role}' vs Requested='{requested_role}'")
        if db_role != requested_role:
            print(f"[LOGIN ERROR] ❌ Role mismatch! DB has '{db_role}', request sent '{requested_role}'")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid role selection for this account",
            )

        # 3. Active Account Status Check
        if not getattr(matched_user, "is_active", True):
            print("[LOGIN ERROR] ❌ User account is marked inactive.")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is inactive",
            )

        # 4. Password Verification Fix
        hashed_pw = matched_user.hashed_password or ""
        pw_matches = cls._check_password(raw_password, hashed_pw)

        if not pw_matches:
            print("[LOGIN ERROR] ❌ Password does not match!")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid password",
            )

        # 5. Identifier Match
        db_identifier = getattr(matched_user, "identifier", None)
        print(f"Identifier Check: DB='{db_identifier}' vs Requested='{clean_identifier}'")
        if db_identifier and str(db_identifier).strip().upper() != clean_identifier.upper():
            print(f"[LOGIN ERROR] ❌ Identifier mismatch! DB has '{db_identifier}'")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Identifier mismatch",
            )

        print("[LOGIN SUCCESS] ✅ All checks passed! Generating JWT token...\n")

        user_uuid_str = str(matched_user.id)
        final_identifier = clean_identifier or db_identifier or ""
        roll_number: Optional[str] = final_identifier if requested_role == "STUDENT" else None
        faculty_user_id: Optional[str] = final_identifier if requested_role == "FACULTY" else None

        expire_minutes = getattr(settings, "ACCESS_TOKEN_EXPIRE_MINUTES", 60 * 24 * 365)
        jwt_claims = {
            "sub": user_uuid_str,
            "email": matched_user.email,
            "role": requested_role,
            "identifier": final_identifier,
            "roll_number": roll_number,
            "faculty_user_id": faculty_user_id,
        }

        access_token = create_access_token(data=jwt_claims)

        return TokenResponse(
            access_token=access_token,
            token_type="bearer",
            expires_in=expire_minutes * 60,
            user=UserProfileResponse(
                id=user_uuid_str,
                email=matched_user.email,
                role=requested_role,
                identifier=final_identifier,
                roll_number=roll_number,
                faculty_user_id=faculty_user_id,
            ),
        )

    @classmethod
    def authenticate_oauth2_swagger(cls, db: Session, username: str, password: str) -> Dict[str, Any]:
        clean_email = username.strip().lower()
        raw_password = password.strip()

        user = (
            db.query(User)
            .filter(func.lower(func.trim(User.email)) == clean_email)
            .first()
        )
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password",
                headers={"WWW-Authenticate": "Bearer"},
            )

        hashed_pw = user.hashed_password or ""
        if not cls._check_password(raw_password, hashed_pw):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password",
                headers={"WWW-Authenticate": "Bearer"},
            )

        role_str = cls._extract_role_str(user.role)
        user_uuid_str = str(user.id)
        db_identifier = getattr(user, "identifier", None) or ("25CS01" if role_str == "STUDENT" else "FAC01")

        access_token = create_access_token(
            data={
                "sub": user_uuid_str,
                "email": user.email,
                "role": role_str,
                "identifier": db_identifier,
                "roll_number": db_identifier if role_str == "STUDENT" else None,
                "faculty_user_id": db_identifier if role_str == "FACULTY" else None,
            }
        )
        return {"access_token": access_token, "token_type": "bearer"}