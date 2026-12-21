from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any, List
from uuid import UUID, uuid4
import jwt
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func, text

from app.core.config import settings
from app.core.rate_limit import rate_limiter
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_refresh_token,
    dummy_password_check,
    get_password_hash,
    hash_token,
    verify_password,
)
from app.models.user import User
from app.models.student import Student
from app.models.faculty import Faculty
from app.models.portal_models import Parent
from app.schemas.auth import (
    LoginRequest,
    TokenResponse,
    UserProfileResponse,
    ScopedChildSummary,
)

MAX_FAILED_ATTEMPTS = 5
BASE_LOCKOUT_SECONDS = 30
MAX_LOCKOUT_SECONDS = 900


class AuthService:

    @staticmethod
    def _extract_role_str(role_obj) -> str:
        if role_obj is None:
            return ""
        if hasattr(role_obj, "value"):
            return str(role_obj.value).strip().upper()
        return str(role_obj).split(".")[-1].strip().upper()

    @staticmethod
    def _account_lockout_keys(email: str, identifier: str) -> List[str]:
        keys = []
        if email:
            keys.append(f"email:{email.strip().lower()}")
        if identifier:
            keys.append(f"ident:{identifier.strip().upper()}")
        return keys

    @classmethod
    def _check_account_rate_and_lockout(cls, db: Session, account_keys: List[str]) -> None:
        # 1. Per-account in-process Token Bucket (throttles distributed-IP brute force)
        for key in account_keys:
            ok, retry_after, _ = rate_limiter.auth_account_bucket.consume(f"acct:{key}")
            if not ok:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many authentication attempts. Please try again later.",
                    headers={"Retry-After": str(retry_after)},
                )

        # 2. Persistent DB-backed lockout check
        now = datetime.now(timezone.utc)
        if account_keys:
            rows = db.execute(
                text("""
                    SELECT account_key, locked_until
                    FROM public.auth_lockouts
                    WHERE account_key = ANY(:keys)
                      AND locked_until IS NOT NULL
                      AND locked_until > :now
                    ORDER BY locked_until DESC
                    LIMIT 1
                """),
                {"keys": account_keys, "now": now},
            ).mappings().first()
            if rows and rows["locked_until"]:
                lu = rows["locked_until"]
                if lu.tzinfo is None:
                    lu = lu.replace(tzinfo=timezone.utc)
                retry_secs = max(1, int((lu - now).total_seconds()))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Account temporarily locked due to repeated failed attempts.",
                    headers={"Retry-After": str(retry_secs)},
                )

    @classmethod
    def _record_failed_attempt(cls, db: Session, account_keys: List[str]) -> None:
        if not account_keys:
            return
        now = datetime.now(timezone.utc)
        try:
            for key in account_keys:
                row = db.execute(
                    text("""
                        SELECT failed_attempts
                        FROM public.auth_lockouts
                        WHERE account_key = :k
                    """),
                    {"k": key},
                ).mappings().first()
                next_attempts = int(row["failed_attempts"]) + 1 if row else 1
                locked_until = None
                if next_attempts >= MAX_FAILED_ATTEMPTS:
                    exponent = next_attempts - MAX_FAILED_ATTEMPTS
                    lock_secs = min(MAX_LOCKOUT_SECONDS, BASE_LOCKOUT_SECONDS * (2 ** exponent))
                    locked_until = now + timedelta(seconds=lock_secs)

                db.execute(
                    text("""
                        INSERT INTO public.auth_lockouts (
                            account_key, failed_attempts, last_failed_at, locked_until, updated_at
                        ) VALUES (
                            :k, :attempts, :now, :locked_until, :now
                        )
                        ON CONFLICT (account_key) DO UPDATE SET
                            failed_attempts = EXCLUDED.failed_attempts,
                            last_failed_at = EXCLUDED.last_failed_at,
                            locked_until = EXCLUDED.locked_until,
                            updated_at = EXCLUDED.updated_at
                    """),
                    {
                        "k": key,
                        "attempts": next_attempts,
                        "now": now,
                        "locked_until": locked_until,
                    },
                )
            db.commit()
        except Exception:
            db.rollback()

    @classmethod
    def _clear_lockouts(cls, db: Session, account_keys: List[str]) -> None:
        if not account_keys:
            return
        try:
            db.execute(
                text("DELETE FROM public.auth_lockouts WHERE account_key = ANY(:keys)"),
                {"keys": account_keys},
            )
            db.commit()
        except Exception:
            db.rollback()

    @classmethod
    def build_user_profile(cls, db: Session, user: User) -> UserProfileResponse:
        role_upper = cls._extract_role_str(user.role)
        role_scope = role_upper.lower()
        user_uuid_str = str(user.id)
        identifier = (getattr(user, "identifier", None) or "").strip()

        full_name: Optional[str] = None
        department_code: Optional[str] = None
        roll_number: Optional[str] = None
        student_id: Optional[str] = None
        faculty_id: Optional[str] = None
        faculty_user_id: Optional[str] = None
        child_ids: List[str] = []
        child_roll_numbers: List[str] = []
        children: List[ScopedChildSummary] = []

        if role_upper == "STUDENT":
            student = (
                db.query(Student)
                .filter(
                    (func.upper(func.trim(Student.roll_number)) == identifier.upper())
                    | (Student.user_id == user.id)
                )
                .first()
            )
            if student:
                student_id = str(student.id)
                roll_number = student.roll_number
                full_name = student.full_name
                department_code = student.department_code
            else:
                roll_number = identifier or None

        elif role_upper == "FACULTY":
            faculty = (
                db.query(Faculty)
                .filter(
                    (Faculty.user_id == user.id)
                    | (func.upper(func.trim(Faculty.employee_code)) == identifier.upper())
                )
                .first()
            )
            if faculty:
                faculty_id = str(faculty.id)
                faculty_user_id = faculty.employee_code
                full_name = faculty.full_name
                department_code = faculty.department_code
            else:
                faculty_user_id = identifier or None

        elif role_upper == "PARENT":
            parent_links = (
                db.query(Parent)
                .filter(func.upper(func.trim(Parent.parent_identifier)) == identifier.upper())
                .all()
            )
            seen_rolls = set()
            ordered_rolls: List[str] = []
            for link in parent_links:
                r = (link.student_roll_number or "").strip()
                if r and r.upper() not in seen_rolls:
                    seen_rolls.add(r.upper())
                    ordered_rolls.append(r)

            if ordered_rolls:
                students = (
                    db.query(Student)
                    .filter(Student.roll_number.in_(ordered_rolls))
                    .order_by(Student.roll_number.asc())
                    .all()
                )
                for st in students:
                    sid = str(st.id)
                    child_ids.append(sid)
                    child_roll_numbers.append(st.roll_number)
                    children.append(
                        ScopedChildSummary(
                            student_id=sid,
                            roll_number=st.roll_number,
                            full_name=st.full_name,
                            department_code=st.department_code,
                            current_sem=st.current_sem,
                            section=st.section,
                            batch=st.batch,
                        )
                    )
            full_name = identifier.replace("_", " ").title() if identifier else "Parent"

        return UserProfileResponse(
            id=user_uuid_str,
            email=user.email,
            role=role_upper,
            role_scope=role_scope,
            identifier=identifier or None,
            full_name=full_name,
            department_code=department_code,
            roll_number=roll_number,
            student_id=student_id,
            faculty_id=faculty_id,
            faculty_user_id=faculty_user_id,
            child_ids=child_ids,
            child_roll_numbers=child_roll_numbers,
            children=children,
        )

    @classmethod
    def _issue_token_pair(
        cls,
        db: Session,
        user: User,
        family_id: Optional[str] = None,
    ) -> TokenResponse:
        profile = cls.build_user_profile(db, user)
        access_claims = {
            "sub": profile.id,
            "email": profile.email,
            "role": profile.role,
            "role_scope": profile.role_scope,
            "identifier": profile.identifier,
            "roll_number": profile.roll_number,
            "student_id": profile.student_id,
            "faculty_id": profile.faculty_id,
            "faculty_user_id": profile.faculty_user_id,
            "child_ids": profile.child_ids,
            "child_roll_numbers": profile.child_roll_numbers,
        }

        access_obj = create_access_token(data=access_claims)
        refresh_obj = create_refresh_token(data={"sub": profile.id, "role": profile.role}, family_id=family_id)

        try:
            db.execute(
                text("""
                    INSERT INTO public.refresh_tokens (
                        id, jti, family_id, user_id, token_hash, expires_at, created_at
                    ) VALUES (
                        :id, :jti, :family_id, :user_id, :token_hash, :expires_at, :created_at
                    )
                """),
                {
                    "id": uuid4(),
                    "jti": UUID(refresh_obj["jti"]),
                    "family_id": UUID(refresh_obj["family_id"]),
                    "user_id": user.id,
                    "token_hash": hash_token(refresh_obj["token"]),
                    "expires_at": refresh_obj["expires_at"],
                    "created_at": datetime.now(timezone.utc),
                },
            )
            db.commit()
        except Exception:
            db.rollback()
            raise

        return TokenResponse(
            access_token=access_obj["token"],
            refresh_token=refresh_obj["token"],
            token_type="bearer",
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            refresh_expires_in=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
            role=profile.role,
            user=profile,
        )

    @classmethod
    def authenticate_portal_user(cls, db: Session, payload: LoginRequest) -> TokenResponse:
        requested_role = payload.role.strip().upper() if payload.role else None
        clean_email = str(payload.email).strip().lower() if payload.email else ""
        clean_identifier = (payload.identifier or "").strip()
        raw_password = payload.password.strip()

        if not clean_email and not clean_identifier:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email or identifier is required.",
            )

        lock_keys = cls._account_lockout_keys(clean_email, clean_identifier)
        cls._check_account_rate_and_lockout(db, lock_keys)

        matched_user = None
        if clean_email:
            matched_user = (
                db.query(User)
                .filter(func.lower(func.trim(User.email)) == clean_email)
                .first()
            )
        elif clean_identifier:
            matched_user = (
                db.query(User)
                .filter(func.upper(func.trim(User.identifier)) == clean_identifier.upper())
                .first()
            )

        if not matched_user:
            dummy_password_check()
            cls._record_failed_attempt(db, lock_keys)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials.",
            )

        full_lock_keys = list(
            set(lock_keys + cls._account_lockout_keys(matched_user.email or "", matched_user.identifier or ""))
        )

        pw_ok = verify_password(raw_password, matched_user.hashed_password or "")
        db_role = cls._extract_role_str(matched_user.role)
        db_identifier = (getattr(matched_user, "identifier", None) or "").strip()
        role_ok = (requested_role is None) or (db_role == requested_role)
        ident_ok = not clean_identifier or not db_identifier or (db_identifier.upper() == clean_identifier.upper())

        if not pw_ok or not role_ok or not ident_ok:
            cls._record_failed_attempt(db, full_lock_keys)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials.",
            )

        if not getattr(matched_user, "is_active", True):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is inactive.",
            )

        cls._clear_lockouts(db, full_lock_keys)
        return cls._issue_token_pair(db, matched_user)

    @classmethod
    def refresh_session(cls, db: Session, raw_refresh_token: str) -> TokenResponse:
        cred_exc = HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

        try:
            claims = decode_refresh_token(raw_refresh_token)
            token_jti = UUID(str(claims["jti"]))
            family_id = UUID(str(claims["family_id"]))
            user_id = UUID(str(claims["sub"]))
        except (jwt.PyJWTError, ValueError, KeyError):
            raise cred_exc

        # Rate-limit refresh calls per user_id
        ok, retry_after, _ = rate_limiter.auth_account_bucket.consume(f"refresh:{user_id}")
        if not ok:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many refresh requests. Please retry later.",
                headers={"Retry-After": str(retry_after)},
            )

        token_digest = hash_token(raw_refresh_token)
        now = datetime.now(timezone.utc)

        try:
            row = db.execute(
                text("""
                    SELECT id, jti, family_id, user_id, token_hash, expires_at, revoked_at
                    FROM public.refresh_tokens
                    WHERE jti = :jti
                    FOR UPDATE
                """),
                {"jti": token_jti},
            ).mappings().first()

            if not row or row["token_hash"] != token_digest or row["user_id"] != user_id:
                raise cred_exc

            # Reuse detection: an already-revoked refresh token was presented!
            # Revoke the entire token family immediately to neutralize stolen tokens.
            if row["revoked_at"] is not None:
                db.execute(
                    text("""
                        UPDATE public.refresh_tokens
                        SET revoked_at = :now
                        WHERE family_id = :fid AND revoked_at IS NULL
                    """),
                    {"now": now, "fid": row["family_id"]},
                )
                db.commit()
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Refresh token reuse detected. Session family revoked.",
                    headers={"WWW-Authenticate": "Bearer"},
                )

            exp_at = row["expires_at"]
            if exp_at.tzinfo is None:
                exp_at = exp_at.replace(tzinfo=timezone.utc)
            if exp_at <= now:
                db.execute(
                    text("UPDATE public.refresh_tokens SET revoked_at = :now WHERE id = :id"),
                    {"now": now, "id": row["id"]},
                )
                db.commit()
                raise cred_exc

            user = db.query(User).filter(User.id == user_id).first()
            if not user or not getattr(user, "is_active", True):
                db.execute(
                    text("UPDATE public.refresh_tokens SET revoked_at = :now WHERE family_id = :fid"),
                    {"now": now, "fid": family_id},
                )
                db.commit()
                raise cred_exc

            profile = cls.build_user_profile(db, user)
            access_claims = {
                "sub": profile.id,
                "email": profile.email,
                "role": profile.role,
                "role_scope": profile.role_scope,
                "identifier": profile.identifier,
                "roll_number": profile.roll_number,
                "student_id": profile.student_id,
                "faculty_id": profile.faculty_id,
                "faculty_user_id": profile.faculty_user_id,
                "child_ids": profile.child_ids,
                "child_roll_numbers": profile.child_roll_numbers,
            }
            new_access = create_access_token(data=access_claims)
            new_refresh = create_refresh_token(
                data={"sub": profile.id, "role": profile.role},
                family_id=str(family_id),
            )
            new_jti = UUID(new_refresh["jti"])

            db.execute(
                text("""
                    UPDATE public.refresh_tokens
                    SET revoked_at = :now, replaced_by_jti = :new_jti
                    WHERE id = :old_id
                """),
                {"now": now, "new_jti": new_jti, "old_id": row["id"]},
            )
            db.execute(
                text("""
                    INSERT INTO public.refresh_tokens (
                        id, jti, family_id, user_id, token_hash, expires_at, created_at
                    ) VALUES (
                        :id, :jti, :family_id, :user_id, :token_hash, :expires_at, :created_at
                    )
                """),
                {
                    "id": uuid4(),
                    "jti": new_jti,
                    "family_id": family_id,
                    "user_id": user.id,
                    "token_hash": hash_token(new_refresh["token"]),
                    "expires_at": new_refresh["expires_at"],
                    "created_at": now,
                },
            )
            db.commit()

            return TokenResponse(
                access_token=new_access["token"],
                refresh_token=new_refresh["token"],
                token_type="bearer",
                expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
                refresh_expires_in=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
                role=profile.role,
                user=profile,
            )
        except HTTPException:
            raise
        except Exception:
            db.rollback()
            raise

    @classmethod
    def revoke_session(
        cls,
        db: Session,
        raw_refresh_token: Optional[str] = None,
        user_id: Optional[str] = None,
        revoke_all: bool = False,
    ) -> Dict[str, Any]:
        now = datetime.now(timezone.utc)
        revoked_count = 0
        try:
            if revoke_all and user_id:
                res = db.execute(
                    text("""
                        UPDATE public.refresh_tokens
                        SET revoked_at = :now
                        WHERE user_id = :uid AND revoked_at IS NULL
                    """),
                    {"now": now, "uid": UUID(str(user_id))},
                )
                revoked_count = res.rowcount or 0
            elif raw_refresh_token:
                try:
                    claims = decode_refresh_token(raw_refresh_token)
                    fam_id = UUID(str(claims["family_id"]))
                    res = db.execute(
                        text("""
                            UPDATE public.refresh_tokens
                            SET revoked_at = :now
                            WHERE family_id = :fid AND revoked_at IS NULL
                        """),
                        {"now": now, "fid": fam_id},
                    )
                    revoked_count = res.rowcount or 0
                except jwt.PyJWTError:
                    token_digest = hash_token(raw_refresh_token)
                    res = db.execute(
                        text("""
                            UPDATE public.refresh_tokens
                            SET revoked_at = :now
                            WHERE token_hash = :th AND revoked_at IS NULL
                        """),
                        {"now": now, "th": token_digest},
                    )
                    revoked_count = res.rowcount or 0
            db.commit()
        except Exception:
            db.rollback()
            raise

        return {"status": "logged_out", "revoked_tokens": revoked_count}

    @classmethod
    def change_password(
        cls,
        db: Session,
        user_id: str,
        current_password: str,
        new_password: str,
    ) -> Dict[str, Any]:
        user = db.query(User).filter(User.id == UUID(str(user_id))).first()
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

        if not verify_password(current_password, user.hashed_password or ""):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid current password.")

        now = datetime.now(timezone.utc)
        try:
            user.hashed_password = get_password_hash(new_password)
            db.execute(
                text("""
                    UPDATE public.refresh_tokens
                    SET revoked_at = :now
                    WHERE user_id = :uid AND revoked_at IS NULL
                """),
                {"now": now, "uid": user.id},
            )
            db.commit()
        except Exception:
            db.rollback()
            raise

        return {"status": "password_updated", "sessions_revoked": True}

    @classmethod
    def get_profile_by_user_id(cls, db: Session, user_id: str) -> UserProfileResponse:
        user = db.query(User).filter(User.id == UUID(str(user_id))).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Authenticated user record not found",
            )
        return cls.build_user_profile(db, user)

    @classmethod
    def authenticate_oauth2_swagger(cls, db: Session, username: str, password: str) -> Dict[str, Any]:
        clean_input = username.strip()
        lock_keys = cls._account_lockout_keys(clean_input.lower(), clean_input)
        cls._check_account_rate_and_lockout(db, lock_keys)

        user = (
            db.query(User)
            .filter(
                (func.lower(func.trim(User.email)) == clean_input.lower())
                | (func.upper(func.trim(User.identifier)) == clean_input.upper())
            )
            .first()
        )
        if not user:
            dummy_password_check()
            cls._record_failed_attempt(db, lock_keys)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials.",
                headers={"WWW-Authenticate": "Bearer"},
            )

        full_keys = list(set(lock_keys + cls._account_lockout_keys(user.email or "", user.identifier or "")))
        if not verify_password(password.strip(), user.hashed_password or ""):
            cls._record_failed_attempt(db, full_keys)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials.",
                headers={"WWW-Authenticate": "Bearer"},
            )

        cls._clear_lockouts(db, full_keys)
        token_resp = cls._issue_token_pair(db, user)
        return {
            "access_token": token_resp.access_token,
            "refresh_token": token_resp.refresh_token,
            "token_type": "bearer",
        }
