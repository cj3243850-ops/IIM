from fastapi import APIRouter, Depends, status, Body
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user_payload
from app.schemas.auth import LoginRequest, TokenResponse, UserProfileResponse
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/login",
    response_model=TokenResponse,
    response_model_exclude_none=True,
    status_code=status.HTTP_200_OK,
    summary="4-Portal Login"
)
def login(payload: LoginRequest = Body(...), db: Session = Depends(get_db)):
    return AuthService.authenticate_portal_user(db=db, payload=payload)


@router.post(
    "/token",
    summary="OAuth2 Swagger Authorize Lock"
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
    summary="Get Logged-in Profile (Requires Bearer Token)",
    response_model=UserProfileResponse,
    response_model_exclude_none=True
)
def get_my_profile(token_data: dict = Depends(get_current_user_payload)):
    return UserProfileResponse(
        id=token_data.get("sub"),
        email=token_data.get("email"),
        role=token_data.get("role"),
        identifier=token_data.get("identifier"),
        roll_number=token_data.get("roll_number"),
        faculty_user_id=token_data.get("faculty_user_id")
    )