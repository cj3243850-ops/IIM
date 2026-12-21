import html
import re
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Union, Dict, Any
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import desc, or_, func, text

from app.models.announcement import Announcement
from app.models.faculty import Faculty
from app.schemas.announcement import (
    FacultyAnnouncementCreateRequest,
    AnnouncementCreateRequest,
    AnnouncementResponse,
)


class AnnouncementService:

    _SCRIPT_STYLE_RE = re.compile(r"<\s*(script|style)[^>]*>.*?<\s*/\s*\1\s*>", re.IGNORECASE | re.DOTALL)
    _HTML_TAG_RE = re.compile(r"<[^>]+>")
    _DANGEROUS_URI_RE = re.compile(r"(?i)\b(?:javascript|vbscript|data)\s*:")

    @classmethod
    def _sanitize_text(cls, raw: str) -> str:
        text_val = str(raw or "").replace("\x00", "")
        text_val = html.unescape(text_val)
        text_val = cls._SCRIPT_STYLE_RE.sub("", text_val)
        text_val = cls._HTML_TAG_RE.sub("", text_val)
        text_val = cls._DANGEROUS_URI_RE.sub("", text_val)
        return text_val.strip()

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
            posted_time_ago=cls._format_time_ago(created_at),
        )

    @classmethod
    def resolve_faculty_safe(cls, db: Session, identifier: Union[UUID, str]) -> Optional[Faculty]:
        id_str = str(identifier).strip()
        try:
            val_uuid = UUID(id_str)
        except (ValueError, TypeError):
            val_uuid = None

        faculty = None
        if val_uuid is not None and hasattr(Faculty, "user_id"):
            faculty = db.query(Faculty).filter(Faculty.user_id == val_uuid).first()
        if not faculty and val_uuid is not None:
            faculty = db.query(Faculty).filter(Faculty.id == val_uuid).first()
        if not faculty and id_str:
            faculty = (
                db.query(Faculty)
                .filter(func.upper(func.trim(Faculty.employee_code)) == id_str.upper())
                .first()
            )
        return faculty

    @classmethod
    def create_faculty_announcement(
        cls,
        db: Session,
        payload: FacultyAnnouncementCreateRequest,
    ) -> AnnouncementResponse:
        faculty = cls.resolve_faculty_safe(db, payload.faculty_id)
        now = datetime.now(timezone.utc)

        try:
            val_uuid = UUID(str(payload.faculty_id))
        except (ValueError, TypeError):
            val_uuid = getattr(faculty, "user_id", None) or getattr(faculty, "id", None)

        if faculty:
            author_name = getattr(faculty, "full_name", None) or "Faculty"
            candidate_user_id = getattr(faculty, "user_id", None) or val_uuid
        else:
            author_name = "Faculty"
            candidate_user_id = val_uuid

        actual_author_id = None
        if candidate_user_id is not None:
            user_exists = db.execute(
                text("SELECT 1 FROM public.users WHERE id = :uid"),
                {"uid": candidate_user_id},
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

        title_clean = cls._sanitize_text(payload.title)
        content_clean = cls._sanitize_text(payload.content)
        if not title_clean or not content_clean:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Announcement title and content cannot be empty.",
            )
        batch = (payload.target_batch or "ALL").strip()
        sec = (payload.target_section or "ALL").strip().upper()
        dept = (payload.department_code or "ALL").strip().upper() or "ALL"

        # Deduplicate rapid double-submits within a 15-second window for identical announcement payloads
        dedup_cutoff = now - timedelta(seconds=15)
        existing = db.execute(
            text("""
                SELECT id, title, content, author_name, author_role, target_audience,
                       target_batch, department_code, target_section, created_at
                FROM public.announcements
                WHERE author_name = :author_name
                  AND title = :title
                  AND content = :content
                  AND target_audience = :target_audience
                  AND target_batch = :target_batch
                  AND department_code = :department_code
                  AND target_section = :target_section
                  AND created_at >= :cutoff
                ORDER BY created_at DESC
                LIMIT 1
            """),
            {
                "author_name": author_name,
                "title": title_clean,
                "content": content_clean,
                "target_audience": aud,
                "target_batch": batch,
                "department_code": dept,
                "target_section": sec,
                "cutoff": dedup_cutoff,
            },
        ).mappings().first()

        if existing:
            return AnnouncementResponse(
                id=existing["id"],
                title=existing["title"],
                content=existing["content"],
                author_name=existing["author_name"],
                author_role=existing["author_role"],
                target_audience=existing["target_audience"],
                target_batch=existing["target_batch"],
                department_code=existing["department_code"],
                target_section=existing["target_section"],
                created_at=existing["created_at"],
                posted_time_ago=cls._format_time_ago(existing["created_at"]),
            )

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
                "title": title_clean,
                "content": content_clean,
                "target_audience": aud,
                "target_batch": batch,
                "department_code": dept,
                "target_section": sec,
                "created_at": now,
            })
            db.commit()
        except Exception:
            db.rollback()
            raise

        return AnnouncementResponse(
            id=new_id,
            title=title_clean,
            content=content_clean,
            author_name=author_name,
            author_role="FACULTY",
            target_audience=aud,
            target_batch=batch,
            department_code=dept,
            target_section=sec,
            created_at=now,
            posted_time_ago="Just now",
        )

    @classmethod
    def create_admin_announcement(
        cls,
        db: Session,
        payload: AnnouncementCreateRequest,
    ) -> AnnouncementResponse:
        now = datetime.now(timezone.utc)
        new_id = uuid4()
        author_uuid = UUID(str(payload.author_id))

        user_exists = db.execute(
            text("SELECT 1 FROM public.users WHERE id = :uid"),
            {"uid": author_uuid},
        ).scalar()
        actual_author_id = author_uuid if user_exists else None

        aud_raw = (payload.target_audience or "ALL").upper()
        if aud_raw in ["STUDENT", "STUDENTS"]:
            aud = "STUDENTS"
        elif aud_raw in ["PARENT", "PARENTS"]:
            aud = "PARENTS"
        else:
            aud = "ALL"

        batch = (payload.target_batch or "ALL").strip()
        dept = (payload.department_code or "ALL").strip().upper() or "ALL"
        sec = (payload.target_section or "ALL").strip().upper() or "ALL"

        title_clean = cls._sanitize_text(payload.title)
        content_clean = cls._sanitize_text(payload.content)
        if not title_clean or not content_clean:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Announcement title and content cannot be empty.",
            )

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
                "author_name": cls._sanitize_text(payload.author_name),
                "author_role": payload.author_role,
                "title": title_clean,
                "content": content_clean,
                "target_audience": aud,
                "target_batch": batch,
                "department_code": dept,
                "target_section": sec,
                "created_at": now,
            })
            db.commit()
        except Exception:
            db.rollback()
            raise

        return AnnouncementResponse(
            id=new_id,
            title=title_clean,
            content=content_clean,
            author_name=cls._sanitize_text(payload.author_name),
            author_role=payload.author_role,
            target_audience=aud,
            target_batch=batch,
            department_code=dept,
            target_section=sec,
            created_at=now,
            posted_time_ago="Just now",
        )

    @classmethod
    def get_announcements_for_students(
        cls,
        db: Session,
        department_code: Optional[str] = None,
        batch: Optional[str] = None,
        section: Optional[str] = None,
    ) -> List[AnnouncementResponse]:
        query = db.query(Announcement).filter(
            func.upper(func.trim(Announcement.target_audience)).in_(["STUDENTS", "STUDENT", "ALL"])
        )

        if department_code:
            dept_up = department_code.strip().upper()
            query = query.filter(
                or_(
                    func.upper(func.trim(Announcement.department_code)) == "ALL",
                    func.upper(func.trim(Announcement.department_code)) == dept_up,
                )
            )

        if batch:
            batch_up = batch.strip().upper()
            query = query.filter(
                or_(
                    func.upper(func.trim(Announcement.target_batch)) == "ALL",
                    func.upper(func.trim(Announcement.target_batch)) == batch_up,
                )
            )

        if section:
            sec_up = section.strip().upper()
            query = query.filter(
                or_(
                    func.upper(func.trim(Announcement.target_section)) == "ALL",
                    func.upper(func.trim(Announcement.target_section)) == sec_up,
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
        section: Optional[str] = None,
    ) -> List[AnnouncementResponse]:
        query = db.query(Announcement).filter(
            func.upper(func.trim(Announcement.target_audience)).in_(["PARENTS", "PARENT", "ALL"])
        )

        if department_code:
            dept_up = department_code.strip().upper()
            query = query.filter(
                or_(
                    func.upper(func.trim(Announcement.department_code)) == "ALL",
                    func.upper(func.trim(Announcement.department_code)) == dept_up,
                )
            )

        if batch:
            batch_up = batch.strip().upper()
            query = query.filter(
                or_(
                    func.upper(func.trim(Announcement.target_batch)) == "ALL",
                    func.upper(func.trim(Announcement.target_batch)) == batch_up,
                )
            )

        if section:
            sec_up = section.strip().upper()
            query = query.filter(
                or_(
                    func.upper(func.trim(Announcement.target_section)) == "ALL",
                    func.upper(func.trim(Announcement.target_section)) == sec_up,
                )
            )

        records = query.order_by(desc(Announcement.created_at)).all()
        return [cls._to_response_dto(a) for a in records]

    @classmethod
    def mark_announcement_read(
        cls,
        db: Session,
        announcement_id: UUID,
        roll_number: str,
        user_id: Optional[UUID] = None,
    ) -> Dict[str, Any]:
        exists = db.execute(
            text("SELECT 1 FROM public.announcements WHERE id = :aid"),
            {"aid": announcement_id},
        ).scalar()
        if not exists:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Announcement not found.",
            )

        clean_roll = roll_number.strip().upper()
        now = datetime.now(timezone.utc)
        new_id = uuid4()

        try:
            db.execute(
                text("""
                    INSERT INTO public.announcement_read_receipts (
                        id, announcement_id, user_id, roll_number, read_at
                    ) VALUES (
                        :id, :announcement_id, :user_id, :roll_number, :read_at
                    )
                    ON CONFLICT (announcement_id, roll_number) DO NOTHING
                """),
                {
                    "id": new_id,
                    "announcement_id": announcement_id,
                    "user_id": user_id,
                    "roll_number": clean_roll,
                    "read_at": now,
                },
            )
            db.commit()
        except Exception:
            db.rollback()
            raise

        row = db.execute(
            text("""
                SELECT announcement_id, roll_number, read_at
                FROM public.announcement_read_receipts
                WHERE announcement_id = :aid AND UPPER(TRIM(roll_number)) = :roll
                LIMIT 1
            """),
            {"aid": announcement_id, "roll": clean_roll},
        ).mappings().first()

        return {
            "status": "read",
            "announcement_id": str(row["announcement_id"]),
            "roll_number": row["roll_number"],
            "is_read": True,
            "read_at": row["read_at"].isoformat() if row["read_at"] else now.isoformat(),
        }

    @classmethod
    def get_announcements_by_faculty(
        cls,
        db: Session,
        faculty_id: Union[UUID, str],
    ) -> List[AnnouncementResponse]:
        records = db.query(Announcement).order_by(desc(Announcement.created_at)).all()
        return [cls._to_response_dto(a) for a in records]
