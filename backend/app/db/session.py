from typing import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from app.models.student import Base

# IMPORTANT: Saare models ko import karein taaki Base.metadata unhe register kar sake
import app.models  # Agar models/__init__.py mein sab import hain
# ya specific files:
try:
    from app.models.user import User  # Ya jo bhi user model ka path hai
except ImportError:
    pass

DATABASE_URL = "postgresql://neondb_owner:npg_NMoevl0hd7iE@ep-damp-brook-b55g5zoc-pooler.c-7.us-east-2.aws.neon.tech/neondb?sslmode=require"

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def init_db():
    """Application start hote hi saari tables create kar dega."""
    # Sabhi models import hone ke baad create_all chalayein
    Base.metadata.create_all(bind=engine)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()