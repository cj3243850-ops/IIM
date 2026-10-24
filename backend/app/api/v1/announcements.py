from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.services.announcement_service import AnnouncementService
from app.schemas.announcement import (
    FacultyAnnouncementCreateRequest,
    AnnouncementCreateRequest,
    AnnouncementResponse
)

router = APIRouter(tags=["Announcements"])


# 1. Faculty Announcement Bhejne Ka Endpoint
@router.post(
    "/faculty/send",
    response_model=AnnouncementResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Send Announcement (Faculty)"
)
def send_faculty_announcement(
    payload: FacultyAnnouncementCreateRequest,
    db: Session = Depends(get_db)
):
    """
    Faculty yahan se apne students ya unke parents ke liye announcement bhejti hai.
    Faculty ka naam DB se auto-fetch hokar record me save hota hai.
    """
    return AnnouncementService.create_faculty_announcement(db=db, payload=payload)


# 2. Admin Announcement Bhejne Ka Endpoint
@router.post(
    "/admin/send",
    response_model=AnnouncementResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Send Announcement (Admin)"
)
def send_admin_announcement(
    payload: AnnouncementCreateRequest,
    db: Session = Depends(get_db)
):
    """
    Admin office broad circulars ya fee notifications bhejta hai.
    """
    return AnnouncementService.create_admin_announcement(db=db, payload=payload)


# 3. Student Recieve Feed (Kis Faculty ne kab bheja - sab dikhega)
@router.get(
    "/student",
    response_model=List[AnnouncementResponse],
    summary="Receive Announcements (Student Feed)"
)
def get_student_announcements(
    department_code: Optional[str] = Query(None, description="e.g. CSE"),
    semester: Optional[int] = Query(None, description="e.g. 3"),
    db: Session = Depends(get_db)
):
    """
    Student circulars receive karega jisme kis teacher ne kab bheja wo saaf dikhega.
    """
    return AnnouncementService.get_announcements_for_students(
        db=db,
        department_code=department_code,
        semester=semester
    )


# 4. Parent Recieve Feed
@router.get(
    "/parent",
    response_model=List[AnnouncementResponse],
    summary="Receive Announcements (Parent Feed)"
)
def get_parent_announcements(
    db: Session = Depends(get_db)
):
    """
    Parents ke liye targeted circulars receive karta hai.
    """
    return AnnouncementService.get_announcements_for_parents(db=db)


# 5. Faculty Ki Bheji Hui Announcements Ki History
@router.get(
    "/faculty/{faculty_id}",
    response_model=List[AnnouncementResponse],
    summary="Get Announcements Sent By Specific Faculty"
)
def get_faculty_sent_announcements(
    faculty_id: UUID,
    db: Session = Depends(get_db)
):
    """
    Faculty dekh sakti hai ki usne kaun-kaun se circulars bhej rakhe hain.
    """
    return AnnouncementService.get_announcements_by_faculty(
        db=db,
        faculty_id=faculty_id
    )