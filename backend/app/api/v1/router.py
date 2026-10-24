from fastapi import APIRouter
from app.api.v1 import (
    auth,
    students,
    faculty,
    academics,
    attendance,
    timetable,
    fees,
    announcements,
    exports,
    placements,
    welfare,
    parents,
)

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Auth"])
api_router.include_router(students.router, prefix="/students", tags=["Students"])
api_router.include_router(faculty.router, prefix="/faculty", tags=["Faculty"])
api_router.include_router(academics.router, prefix="/academics", tags=["Academics"])
api_router.include_router(attendance.router, prefix="/attendance", tags=["Attendance"])
api_router.include_router(timetable.router, prefix="/timetable", tags=["Timetable"])
api_router.include_router(fees.router, prefix="/fees", tags=["Fees"])
api_router.include_router(announcements.router, prefix="/announcements", tags=["Announcements"])
api_router.include_router(exports.router, prefix="/exports", tags=["Exports"])
api_router.include_router(placements.router, prefix="/placements", tags=["Placements"])
api_router.include_router(welfare.router, prefix="/welfare", tags=["Welfare"])
api_router.include_router(parents.router, prefix="/parents", tags=["Parents"])