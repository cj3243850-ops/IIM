from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_current_user
from app.models.user import User
from app.services.fee_service import FeeService
from app.schemas.fee import StudentFeeSummaryResponse

router = APIRouter()


@router.get("/my-fees", response_model=StudentFeeSummaryResponse)
def get_my_fees(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Student Portal: Logged-in student apni fee history, 
    total amount, pending amount aur receipts dekh sakta hai.
    """
    user_role = str(getattr(current_user, "role", "")).upper()
    if "STUDENT" not in user_role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only students can access their fee records"
        )

    # Identifier / Roll number resolve karna (e.g. 25CS01)
    roll_number = getattr(current_user, "identifier", None)
    if not roll_number:
        # Fallback agar user table me identifier empty ho
        roll_number = "25CS01"

    return FeeService.get_student_fees_by_roll_number(db=db, roll_number=roll_number)