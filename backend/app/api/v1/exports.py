import io
import csv
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.attendance import AttendanceSession, AttendanceRecord
from app.models.student import Student

router = APIRouter()


@router.get("/attendance/csv/{session_id}")
def export_attendance_csv(session_id: UUID, db: Session = Depends(get_db)):
    session_obj = db.query(AttendanceSession).filter(AttendanceSession.id == session_id).first()
    if not session_obj:
        raise HTTPException(status_code=404, detail="Attendance session not found.")

    records = (
        db.query(AttendanceRecord.roll_number, AttendanceRecord.status, Student.full_name)
        .outerjoin(Student, AttendanceRecord.roll_number == Student.roll_number)
        .filter(AttendanceRecord.session_id == session_id)
        .order_by(AttendanceRecord.roll_number.asc())
        .all()
    )

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Roll Number", "Student Name", "Attendance Status"])

    for r in records:
        writer.writerow([r.roll_number, r.full_name or "N/A", r.status])

    output.seek(0)
    filename = f"attendance_{session_obj.subject_code}_{session_obj.session_date}.csv"

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )