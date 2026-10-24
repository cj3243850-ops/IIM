from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import and_, case

from app.api.deps import get_db, get_current_user
from app.models.user import User
from app.models.student import Student
from app.models.portal_models import Parent, MidtermMark, EndtermMark
from app.schemas.parent import ParentWardsResponse, WardBasicInfo
from app.schemas.announcement import AnnouncementResponse
from app.services.announcement_service import AnnouncementService

# Existing database models identical to students.py
from app.models.attendance import AttendanceRecord, AttendanceSession
from app.models.timetable import Timetable
from app.models.fee import FeeRecord

router = APIRouter()


def verify_parent_access(current_user: User, db: Session, student_roll_number: str) -> Student:
    """
    Ensure current user has the PARENT role and the requested student is mapped to them.
    Returns the student object if verified.
    """
    if current_user.role != "PARENT":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access restricted to Parents only."
        )

    mapping = db.query(Parent).filter(
        and_(
            Parent.parent_identifier == current_user.identifier,
            Parent.student_roll_number == student_roll_number
        )
    ).first()

    if not mapping:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Unauthorized: This student is not registered as your ward."
        )

    student = db.query(Student).filter(Student.roll_number == student_roll_number).first()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student with roll number '{student_roll_number}' not found."
        )
    return student


@router.get("/my-wards", response_model=ParentWardsResponse)
def get_my_wards(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Fetch all wards associated with the logged-in parent identifier.
    """
    if current_user.role != "PARENT":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access restricted to Parents only."
        )

    parent_mappings = db.query(Parent).filter(
        Parent.parent_identifier == current_user.identifier
    ).all()

    ward_rolls = [pm.student_roll_number for pm in parent_mappings]

    if not ward_rolls:
        return ParentWardsResponse(
            parent_identifier=current_user.identifier,
            total_wards=0,
            wards=[]
        )

    wards_db = db.query(Student).filter(Student.roll_number.in_(ward_rolls)).all()

    wards_data = [
        WardBasicInfo(
            roll_number=st.roll_number,
            full_name=st.full_name,
            department_code=st.department_code,
            batch=st.batch,
            current_sem=st.current_sem,
            section=st.section,
            email=st.email,
            mobile_number=st.mobile_number
        )
        for st in wards_db
    ]

    return ParentWardsResponse(
        parent_identifier=current_user.identifier,
        total_wards=len(wards_data),
        wards=wards_data
    )


@router.get("/wards/{student_roll_number}/profile")
def get_ward_profile(
    student_roll_number: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Get profile data of a specific ward (mirroring student profile format).
    """
    student = verify_parent_access(current_user, db, student_roll_number)
    return {
        "roll_number": student.roll_number,
        "full_name": student.full_name,
        "email": student.email,
        "mobile_number": student.mobile_number,
        "department_code": student.department_code,
        "batch": student.batch,
        "current_sem": student.current_sem,
        "section": student.section,
        "admission_year": getattr(student, "admission_year", student.batch),
        "is_active": getattr(student, "is_active", True)
    }


@router.get("/wards/{student_roll_number}/attendance")
def get_ward_attendance(
    student_roll_number: str,
    semester: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Fetch complete attendance details of the selected ward.
    Uses exact query alignment with student attendance service.
    """
    student = verify_parent_access(current_user, db, student_roll_number)
    target_sem = semester or student.current_sem

    query = (
        db.query(AttendanceRecord, AttendanceSession)
        .join(AttendanceSession, AttendanceRecord.session_id == AttendanceSession.id)
        .filter(AttendanceRecord.roll_number == student_roll_number)
    )

    if target_sem:
        query = query.filter(AttendanceSession.semester == target_sem)

    results = query.all()

    total_classes = len(results)
    attended_classes = sum(1 for rec, _ in results if rec.status == "PRESENT")
    percentage = (attended_classes / total_classes * 100) if total_classes > 0 else 0.0

    records_data = []
    for rec, sess in results:
        records_data.append({
            "session_id": str(sess.id),
            "date": sess.session_date.isoformat() if hasattr(sess, "session_date") and sess.session_date else None,
            "subject_code": sess.subject_code,
            "semester": sess.semester,
            "section": sess.section,
            "status": rec.status,
            "remarks": getattr(rec, "remarks", None)
        })

    return {
        "roll_number": student_roll_number,
        "semester": target_sem,
        "total_classes": total_classes,
        "attended_classes": attended_classes,
        "attendance_percentage": round(percentage, 2),
        "records": records_data
    }


@router.get("/wards/{student_roll_number}/academics")
def get_ward_academics(
    student_roll_number: str,
    semester: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Fetch midterm and endterm marks for the ward matching student portal logic.
    """
    student = verify_parent_access(current_user, db, student_roll_number)
    target_sem = semester or student.current_sem

    midterm_query = db.query(MidtermMark).filter(MidtermMark.roll_number == student_roll_number)
    endterm_query = db.query(EndtermMark).filter(EndtermMark.roll_number == student_roll_number)

    if target_sem:
        midterm_query = midterm_query.filter(MidtermMark.semester == target_sem)
        endterm_query = endterm_query.filter(EndtermMark.semester == target_sem)

    midterm_marks = midterm_query.all()
    endterm_marks = endterm_query.all()

    return {
        "roll_number": student_roll_number,
        "semester": target_sem,
        "midterm_marks": midterm_marks,
        "endterm_marks": endterm_marks
    }


@router.get("/wards/{student_roll_number}/timetable")
def get_ward_timetable(
    student_roll_number: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Fetch ward's weekly timetable ordered properly by day of the week.
    """
    student = verify_parent_access(current_user, db, student_roll_number)

    day_order = case(
        (Timetable.day_of_week == "Monday", 1),
        (Timetable.day_of_week == "Tuesday", 2),
        (Timetable.day_of_week == "Wednesday", 3),
        (Timetable.day_of_week == "Thursday", 4),
        (Timetable.day_of_week == "Friday", 5),
        (Timetable.day_of_week == "Saturday", 6),
        else_=7
    )

    timetable_entries = db.query(Timetable).filter(
        and_(
            Timetable.department_code == student.department_code,
            Timetable.semester == student.current_sem,
            Timetable.section == student.section
        )
    ).order_by(day_order, Timetable.start_time).all()

    return {
        "roll_number": student.roll_number,
        "department": student.department_code,
        "semester": student.current_sem,
        "section": student.section,
        "total_periods": len(timetable_entries),
        "schedule": timetable_entries
    }


@router.get("/wards/{student_roll_number}/fees")
def get_ward_fees(
    student_roll_number: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Fetch fee status and history for the selected ward.
    """
    verify_parent_access(current_user, db, student_roll_number)

    fee_records = db.query(FeeRecord).filter(
        FeeRecord.roll_number == student_roll_number
    ).order_by(FeeRecord.semester.desc()).all()

    total_amount = sum(float(f.amount) for f in fee_records if getattr(f, "amount", None))
    paid_amount = sum(float(f.paid_amount) for f in fee_records if getattr(f, "paid_amount", None))
    due_amount = max(0.0, total_amount - paid_amount)

    return {
        "roll_number": student_roll_number,
        "total_fees": total_amount,
        "total_paid": paid_amount,
        "total_due": due_amount,
        "fee_records": fee_records
    }


# 7. Announcements Endpoint (Ward-Specific Precision Filtering)
@router.get(
    "/wards/{student_roll_number}/announcements",
    response_model=List[AnnouncementResponse],
    summary="Get Targeted Announcements For Parents By Ward Roll Number"
)
def get_ward_announcements(
    student_roll_number: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Fetches announcements targeted to PARENTS or ALL:
    Filters matching ward's department_code, batch, and section (or 'ALL').
    """
    student = verify_parent_access(current_user, db, student_roll_number)

    dept = getattr(student, "department_code", None)
    batch = getattr(student, "batch", None)
    sec = getattr(student, "section", None)

    return AnnouncementService.get_announcements_for_parents(
        db=db,
        department_code=dept,
        batch=batch,
        section=sec
    )