from datetime import datetime, timezone
from typing import List, Optional, Union
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import desc, or_, text

from app.models.announcement import Announcement
from app.models.faculty import Faculty
from app.schemas.announcement import (
    FacultyAnnouncementCreateRequest,
    AnnouncementCreateRequest,
    AnnouncementResponse
)


class AnnouncementService:

    @staticmethod
    def _format_time_ago(created_at: datetime) -> str:
        if created_at is None:
            return "Recently"
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
        now = datetime.now(timezone.utc)
        diff = (now - created_at).total_seconds()

        if diff < 60:
            return "Just now"
        elif diff < 3600:
            minutes = int(diff // 60)
            return f"{minutes} min ago" if minutes == 1 else f"{minutes} mins ago"
        elif diff < 86400:
            hours = int(diff // 3600)
            return f"{hours} hour ago" if hours == 1 else f"{hours} hours ago"
        else:
            days = int(diff // 86400)
            return f"{days} day ago" if days == 1 else f"{days} days ago"

    @classmethod
    def _to_response_dto(cls, ann: Announcement) -> AnnouncementResponse:
        created_at = getattr(ann, "created_at", None) or datetime.now(timezone.utc)
        author_name = getattr(ann, "author_name", None) or "Authority"

        return AnnouncementResponse(
            id=ann.id,
            title=getattr(ann, "title", ""),
            content=getattr(ann, "content", ""),
            author_name=author_name,
            author_role=str(getattr(ann, "author_role", "FACULTY")),
            target_audience=str(getattr(ann, "target_audience", "ALL")),
            department_code=str(getattr(ann, "department_code", "ALL")),
            target_batch=str(getattr(ann, "target_batch", "ALL")),
            target_section=str(getattr(ann, "target_section", "ALL")),
            created_at=created_at,
            posted_time_ago=cls._format_time_ago(created_at)
        )

    @classmethod
    def resolve_faculty_safe(cls, db: Session, identifier: Union[UUID, str]) -> Optional[Faculty]:
        try:
            val_uuid = UUID(str(identifier))
        except (ValueError, TypeError):
            return None

        # 1. Match by user_id first (sent by frontend)
        faculty = None
        if hasattr(Faculty, "user_id"):
            faculty = db.query(Faculty).filter(Faculty.user_id == val_uuid).first()

        # 2. Match by primary key id
        if not faculty:
            faculty = db.query(Faculty).filter(Faculty.id == val_uuid).first()

        return faculty

    @classmethod
    def create_faculty_announcement(
        cls,
        db: Session,
        payload: FacultyAnnouncementCreateRequest
    ) -> AnnouncementResponse:
        try:
            val_uuid = UUID(str(payload.faculty_id))
        except (ValueError, TypeError):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid UUID: {payload.faculty_id}"
            )

        faculty = cls.resolve_faculty_safe(db, val_uuid)
        now = datetime.now(timezone.utc)

        if faculty:
            author_name = getattr(faculty, "full_name", None) or getattr(faculty, "name", "Dr. Rajesh Sharma")
            candidate_user_id = getattr(faculty, "user_id", None) or val_uuid
        else:
            author_name = "Faculty"
            candidate_user_id = val_uuid

        # Foreign key validation check for users
        user_exists = db.execute(
            text("SELECT 1 FROM public.users WHERE id = :uid"), 
            {"uid": candidate_user_id}
        ).scalar()
        actual_author_id = candidate_user_id if user_exists else None

        new_id = uuid4()
        aud_raw = (payload.target_audience or "ALL").strip().upper()
        if aud_raw in ["STUDENT", "STUDENTS"]:
            aud = "STUDENTS"
        elif aud_raw in ["PARENT", "PARENTS"]:
            aud = "PARENTS"
        elif aud_raw in ["FACULTY"]:
            aud = "FACULTY"
        else:
            aud = "ALL"

        batch = (payload.target_batch or "ALL").strip()
        sec = (payload.target_section or "ALL").strip()

        # Department handling: agar empty/null/ALL aaye toh seedha 'ALL' set hoga
        dept = (payload.department_code or "").strip().upper()
        if not dept or dept == "ALL":
            dept = "ALL"

        query = text("""
            INSERT INTO public.announcements (
                id, author_id, author_name, author_role, title, content, 
                target_audience, target_batch, department_code, target_section, created_at
            ) VALUES (
                :id, :author_id, :author_name, :author_role, :title, :content, 
                :target_audience, :target_batch, :department_code, :target_section, :created_at
            )
        """)
        try:
            db.execute(query, {
                "id": new_id,
                "author_id": actual_author_id,
                "author_name": author_name,
                "author_role": "FACULTY",
                "title": payload.title,
                "content": payload.content,
                "target_audience": aud,
                "target_batch": batch,
                "department_code": dept,  # <-- Seedha 'ALL' save hoga, NULL nahi
                "target_section": sec,
                "created_at": now
            })
            db.commit()
        except Exception:
            db.rollback()
            raise

        return AnnouncementResponse(
            id=new_id,
            title=payload.title,
            content=payload.content,
            author_name=author_name,
            author_role="FACULTY",
            target_audience=aud,
            target_batch=batch,
            department_code=dept,
            target_section=sec,
            created_at=now,
            posted_time_ago="Just now"
        )

    @classmethod
    def create_admin_announcement(
        cls,
        db: Session,
        payload: AnnouncementCreateRequest
    ) -> AnnouncementResponse:
        now = datetime.now(timezone.utc)
        new_id = uuid4()
        author_uuid = UUID(str(payload.author_id))

        user_exists = db.execute(
            text("SELECT 1 FROM public.users WHERE id = :uid"), 
            {"uid": author_uuid}
        ).scalar()
        actual_author_id = author_uuid if user_exists else None

        aud = (payload.target_audience or "ALL").upper()
        if aud in ["STUDENT", "STUDENTS"]:
            aud = "STUDENTS"
        elif aud in ["PARENT", "PARENTS"]:
            aud = "PARENTS"
        else:
            aud = "ALL"

        batch = (payload.target_batch or "ALL").strip()
        dept = (payload.department_code or "ALL").strip()
        sec = (payload.target_section or "ALL").strip()

        query = text("""
            INSERT INTO public.announcements (
                id, author_id, author_name, author_role, title, content, 
                target_audience, target_batch, department_code, target_section, created_at
            ) VALUES (
                :id, :author_id, :author_name, :author_role, :title, :content, 
                :target_audience, :target_batch, :department_code, :target_section, :created_at
            )
        """)
        try:
            db.execute(query, {
                "id": new_id,
                "author_id": actual_author_id,
                "author_name": payload.author_name,
                "author_role": payload.author_role,
                "title": payload.title,
                "content": payload.content,
                "target_audience": aud,
                "target_batch": batch,
                "department_code": dept,
                "target_section": sec,
                "created_at": now
            })
            db.commit()
        except Exception:
            db.rollback()
            raise

        return AnnouncementResponse(
            id=new_id,
            title=payload.title,
            content=payload.content,
            author_name=payload.author_name,
            author_role=payload.author_role,
            target_audience=aud,
            target_batch=batch,
            department_code=dept,
            target_section=sec,
            created_at=now,
            posted_time_ago="Just now"
        )

    @classmethod
    def get_announcements_for_students(
        cls,
        db: Session,
        department_code: Optional[str] = None,
        batch: Optional[str] = None,
        section: Optional[str] = None
    ) -> List[AnnouncementResponse]:
        query = db.query(Announcement).filter(
            Announcement.target_audience.in_(["STUDENTS", "STUDENT", "ALL"])
        )

        if department_code and hasattr(Announcement, "department_code"):
            query = query.filter(
                or_(
                    Announcement.department_code == "ALL",
                    Announcement.department_code == department_code
                )
            )

        if batch and hasattr(Announcement, "target_batch"):
            query = query.filter(
                or_(
                    Announcement.target_batch == "ALL",
                    Announcement.target_batch == batch
                )
            )

        if section and hasattr(Announcement, "target_section"):
            query = query.filter(
                or_(
                    Announcement.target_section == "ALL",
                    Announcement.target_section == section
                )
            )

        records = query.order_by(desc(Announcement.created_at)).all()
        return [cls._to_response_dto(a) for a in records]

    @classmethod
    def get_announcements_for_parents(
        cls,
        db: Session,
        department_code: Optional[str] = None,
        batch: Optional[str] = None,
        section: Optional[str] = None
    ) -> List[AnnouncementResponse]:
        query = db.query(Announcement).filter(
            Announcement.target_audience.in_(["PARENTS", "PARENT", "ALL"])
        )

        if department_code and hasattr(Announcement, "department_code"):
            query = query.filter(
                or_(
                    Announcement.department_code == "ALL",
                    Announcement.department_code == department_code
                )
            )

        if batch and hasattr(Announcement, "target_batch"):
            query = query.filter(
                or_(
                    Announcement.target_batch == "ALL",
                    Announcement.target_batch == batch
                )
            )

        if section and hasattr(Announcement, "target_section"):
            query = query.filter(
                or_(
                    Announcement.target_section == "ALL",
                    Announcement.target_section == section
                )
            )

        records = query.order_by(desc(Announcement.created_at)).all()
        return [cls._to_response_dto(a) for a in records]

    @classmethod
    def get_announcements_by_faculty(
        cls,
        db: Session,
        faculty_id: Union[UUID, str]
    ) -> List[AnnouncementResponse]:
        """
        Faculty ko database me available SAARI announcements bina kisi author ya audience filter ke return karega.
        """
        records = (
            db.query(Announcement)
            .order_by(desc(Announcement.created_at))
            .all()
        )
        return [cls._to_response_dto(a) for a in records]