from typing import Optional
from fastapi import APIRouter, Depends, status, Body
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user_payload
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    LogoutRequest,
    RefreshTokenRequest,
    TokenResponse,
    UserProfileResponse,
)
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/login",
    response_model=TokenResponse,
    response_model_exclude_none=True,
    status_code=status.HTTP_200_OK,
    summary="Portal Login (Double-JWT Access + Refresh)",
)
def login(payload: LoginRequest = Body(...), db: Session = Depends(get_db)):
    return AuthService.authenticate_portal_user(db=db, payload=payload)


@router.post(
    "/refresh",
    response_model=TokenResponse,
    response_model_exclude_none=True,
    status_code=status.HTTP_200_OK,
    summary="Rotate Refresh JWT & Issue New Access + Refresh Pair",
)
def refresh_token(payload: RefreshTokenRequest = Body(...), db: Session = Depends(get_db)):
    return AuthService.refresh_session(db=db, raw_refresh_token=payload.refresh_token)


@router.post(
    "/logout",
    status_code=status.HTTP_200_OK,
    summary="Revoke Refresh Token / Family",
)
def logout(
    payload: Optional[LogoutRequest] = Body(default=None),
    token_data: dict = Depends(get_current_user_payload),
    db: Session = Depends(get_db),
):
    return AuthService.revoke_session(
        db=db,
        raw_refresh_token=payload.refresh_token if payload else None,
        user_id=str(token_data.get("sub")),
        revoke_all=bool(payload.revoke_all) if payload else False,
    )


@router.post(
    "/change-password",
    status_code=status.HTTP_200_OK,
    summary="Change Password & Revoke All Refresh Sessions",
)
def change_password(
    payload: ChangePasswordRequest = Body(...),
    token_data: dict = Depends(get_current_user_payload),
    db: Session = Depends(get_db),
):
    return AuthService.change_password(
        db=db,
        user_id=str(token_data.get("sub")),
        current_password=payload.current_password,
        new_password=payload.new_password,
    )


@router.post(
    "/token",
    summary="OAuth2 Swagger Authorize Lock",
)
def login_for_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    return AuthService.authenticate_oauth2_swagger(
        db=db,
        username=form_data.username,
        password=form_data.password,
    )


@router.get(
    "/me",
    summary="Get Logged-in Scoped Session Profile",
    response_model=UserProfileResponse,
    response_model_exclude_none=True,
)
def get_my_profile(
    token_data: dict = Depends(get_current_user_payload),
    db: Session = Depends(get_db),
):
    return AuthService.get_profile_by_user_id(db=db, user_id=str(token_data.get("sub")))
