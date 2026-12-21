from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import and_, case, func, text

from app.api.deps import get_db, get_current_user
from app.models.user import User
from app.models.student import Student
from app.models.portal_models import Parent, MidtermMark, EndtermMark, SemesterAcademicRecord, SkillCertification
from app.schemas.parent import ParentWardsResponse, WardBasicInfo
from app.schemas.announcement import AnnouncementResponse
from app.services.announcement_service import AnnouncementService
from app.models.timetable import Timetable

router = APIRouter()


def verify_parent_access(current_user: User, db: Session, student_roll_number: str) -> Student:
    if str(current_user.role).strip().upper() != "PARENT":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access restricted to Parents only.",
        )

    clean_roll = student_roll_number.strip().upper()
    parent_ident = (current_user.identifier or "").strip().upper()

    mapping = db.query(Parent).filter(
        and_(
            func.upper(func.trim(Parent.parent_identifier)) == parent_ident,
            func.upper(func.trim(Parent.student_roll_number)) == clean_roll,
        )
    ).first()

    if not mapping:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Unauthorized: This student is not registered as your ward.",
        )

    student = (
        db.query(Student)
        .filter(func.upper(func.trim(Student.roll_number)) == clean_roll)
        .first()
    )
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student with roll number '{student_roll_number}' not found.",
        )
    return student


@router.get("/my-wards", response_model=ParentWardsResponse)
def get_my_wards(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if str(current_user.role).strip().upper() != "PARENT":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access restricted to Parents only.",
        )

    parent_ident = (current_user.identifier or "").strip()
    parent_mappings = (
        db.query(Parent)
        .filter(func.upper(func.trim(Parent.parent_identifier)) == parent_ident.upper())
        .all()
    )

    seen_rolls = set()
    ward_rolls: List[str] = []
    for pm in parent_mappings:
        r = (pm.student_roll_number or "").strip()
        if r and r.upper() not in seen_rolls:
            seen_rolls.add(r.upper())
            ward_rolls.append(r)

    if not ward_rolls:
        return ParentWardsResponse(
            parent_identifier=parent_ident,
            total_wards=0,
            wards=[],
        )

    wards_db = (
        db.query(Student)
        .filter(Student.roll_number.in_(ward_rolls))
        .order_by(Student.roll_number.asc())
        .all()
    )

    wards_data = [
        WardBasicInfo(
            roll_number=st.roll_number,
            full_name=st.full_name,
            department_code=st.department_code,
            batch=st.batch,
            current_sem=st.current_sem,
            section=st.section,
            email=st.email,
            mobile_number=st.mobile_number,
        )
        for st in wards_db
    ]

    return ParentWardsResponse(
        parent_identifier=parent_ident,
        total_wards=len(wards_data),
        wards=wards_data,
    )


@router.get("/wards/{student_roll_number}/profile")
def get_ward_profile(
    student_roll_number: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = verify_parent_access(current_user, db, student_roll_number)
    return {
        "id": str(student.id),
        "roll_number": student.roll_number,
        "full_name": student.full_name,
        "email": student.email,
        "mobile_number": student.mobile_number,
        "department_code": student.department_code,
        "batch": student.batch,
        "current_sem": student.current_sem,
        "section": student.section,
        "admission_year": getattr(student, "batch", None),
        "is_active": getattr(student, "is_active", True),
    }


@router.get("/wards/{student_roll_number}/attendance")
def get_ward_attendance(
    student_roll_number: str,
    semester: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = verify_parent_access(current_user, db, student_roll_number)

    sem_filter_sql = "AND s.semester = :sem" if semester is not None else ""
    params: Dict[str, Any] = {"roll": student.roll_number}
    if semester is not None:
        params["sem"] = semester

    rows = db.execute(
        text(f"""
            SELECT
                ar.id,
                ar.session_id,
                ar.roll_number,
                ar.status,
                ar.created_at,
                ar.updated_at,
                s.subject_code,
                COALESCE(sub.name, s.subject_code) AS subject_name,
                s.semester,
                s.section,
                s.course_type,
                s.session_date,
                COALESCE(f.full_name, 'Faculty') AS faculty_name
            FROM public.attendance_records ar
            JOIN public.attendance_sessions s ON s.id = ar.session_id
            LEFT JOIN public.subjects sub ON UPPER(TRIM(sub.code)) = UPPER(TRIM(s.subject_code))
            LEFT JOIN public.faculty f ON f.id = s.faculty_id
            WHERE UPPER(TRIM(ar.roll_number)) = UPPER(TRIM(:roll))
            {sem_filter_sql}
            ORDER BY s.session_date DESC, ar.created_at DESC
        """),
        params,
    ).mappings().all()

    total_classes = len(rows)
    attended_classes = sum(1 for r in rows if str(r.get("status") or "").strip().upper() == "PRESENT")
    percentage = round((attended_classes / total_classes) * 100, 2) if total_classes > 0 else 0.0

    records_data = []
    for r in rows:
        records_data.append({
            "id": str(r["id"]),
            "session_id": str(r["session_id"]),
            "roll_number": r["roll_number"],
            "date": r["session_date"].isoformat() if r["session_date"] else None,
            "session_date": r["session_date"].isoformat() if r["session_date"] else None,
            "subject_code": r["subject_code"],
            "subject_name": r["subject_name"],
            "course_type": r["course_type"],
            "faculty_name": r["faculty_name"],
            "semester": r["semester"],
            "section": r["section"],
            "status": r["status"],
            "created_at": r["created_at"].isoformat() if r["created_at"] else None,
            "updated_at": r["updated_at"].isoformat() if r["updated_at"] else None,
        })

    return {
        "roll_number": student.roll_number,
        "semester": semester or student.current_sem,
        "total_classes": total_classes,
        "attended_classes": attended_classes,
        "classes_missed": max(0, total_classes - attended_classes),
        "attendance_percentage": percentage,
        "overall_percentage": percentage,
        "overallPercentage": percentage,
        "records": records_data,
    }


@router.get("/wards/{student_roll_number}/academics")
def get_ward_academics(
    student_roll_number: str,
    semester: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = verify_parent_access(current_user, db, student_roll_number)
    roll = student.roll_number

    sem_query = db.query(SemesterAcademicRecord).filter(SemesterAcademicRecord.roll_number == roll)
    mid_query = db.query(MidtermMark).filter(MidtermMark.roll_number == roll)
    end_query = db.query(EndtermMark).filter(EndtermMark.roll_number == roll)

    if semester is not None:
        sem_query = sem_query.filter(SemesterAcademicRecord.semester == semester)
        mid_query = mid_query.filter(MidtermMark.semester == semester)
        end_query = end_query.filter(EndtermMark.semester == semester)

    sem_rows = sem_query.order_by(SemesterAcademicRecord.semester.asc()).all()
    mid_rows = mid_query.order_by(MidtermMark.semester.asc(), MidtermMark.subject_code.asc()).all()
    end_rows = end_query.order_by(EndtermMark.semester.asc(), EndtermMark.subject_code.asc()).all()
    skills_rows = (
        db.query(SkillCertification)
        .filter(SkillCertification.roll_number == roll)
        .order_by(SkillCertification.issue_date.desc())
        .all()
    )

    subj_rows = db.execute(text("SELECT code, name FROM public.subjects")).fetchall()
    subj_map = {str(c).strip().upper(): n for c, n in subj_rows}

    endterms_by_sem: Dict[int, List[Dict[str, Any]]] = {}
    endterm_marks = []
    for em in end_rows:
        item = {
            "id": str(em.id),
            "subject_code": em.subject_code,
            "subject_name": subj_map.get(em.subject_code.strip().upper(), em.subject_code),
            "semester": em.semester,
            "end_term": float(em.end_term) if em.end_term is not None else None,
            "grade": em.grade,
            "credits": em.credits,
            "is_backlog": bool(em.is_backlog),
        }
        endterm_marks.append(item)
        endterms_by_sem.setdefault(em.semester, []).append(item)

    midterm_marks = []
    for mm in mid_rows:
        m1 = float(mm.midterm_1) if mm.midterm_1 is not None else None
        m2 = float(mm.midterm_2) if mm.midterm_2 is not None else None
        m3 = float(mm.midterm_3) if mm.midterm_3 is not None else None
        valid = sorted([x for x in (m1, m2, m3) if x is not None], reverse=True)
        best_avg = round(sum(valid[:2]) / len(valid[:2]), 2) if valid else None
        midterm_marks.append({
            "id": str(mm.id),
            "subject_code": mm.subject_code,
            "subject_name": subj_map.get(mm.subject_code.strip().upper(), mm.subject_code),
            "semester": mm.semester,
            "midterm_1": m1,
            "midterm_2": m2,
            "midterm_3": m3,
            "best_avg": best_avg,
        })

    semester_records = []
    for sr in sem_rows:
        semester_records.append({
            "id": str(sr.id),
            "roll_number": sr.roll_number,
            "semester": sr.semester,
            "sgpa": float(sr.sgpa) if sr.sgpa is not None else None,
            "cgpa": float(sr.cgpa) if sr.cgpa is not None else None,
            "total_backlogs": sr.total_backlogs,
            "result_status": sr.result_status,
            "class_x_percentage": float(sr.class_x_percentage) if sr.class_x_percentage is not None else None,
            "class_xii_percentage": float(sr.class_xii_percentage) if sr.class_xii_percentage is not None else None,
            "subjects": endterms_by_sem.get(sr.semester, []),
        })

    cgpa_val = next(
        (s["cgpa"] for s in reversed(semester_records) if s.get("cgpa") is not None),
        None,
    )
    sgpa_val = next(
        (s["sgpa"] for s in reversed(semester_records) if s.get("sgpa") is not None),
        None,
    )
    total_backlogs = sum(int(s.get("total_backlogs") or 0) for s in semester_records)

    return {
        "roll_number": roll,
        "semester": semester or student.current_sem,
        "cgpa": cgpa_val,
        "sgpa": sgpa_val,
        "backlogs": total_backlogs,
        "semester_records": semester_records,
        "midterm_marks": midterm_marks,
        "endterm_marks": endterm_marks,
        "skills": [
            {
                "id": str(sk.id),
                "title": sk.title,
                "issuing_organization": sk.issuing_organization,
                "issue_date": str(sk.issue_date) if sk.issue_date else None,
                "certificate_url": sk.certificate_url,
            }
            for sk in skills_rows
        ],
    }


@router.get("/wards/{student_roll_number}/timetable")
def get_ward_timetable(
    student_roll_number: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = verify_parent_access(current_user, db, student_roll_number)

    day_order = case(
        (func.upper(Timetable.day_of_week) == "MONDAY", 1),
        (func.upper(Timetable.day_of_week) == "TUESDAY", 2),
        (func.upper(Timetable.day_of_week) == "WEDNESDAY", 3),
        (func.upper(Timetable.day_of_week) == "THURSDAY", 4),
        (func.upper(Timetable.day_of_week) == "FRIDAY", 5),
        (func.upper(Timetable.day_of_week) == "SATURDAY", 6),
        else_=7,
    )

    timetable_entries = (
        db.query(Timetable)
        .filter(
            and_(
                func.upper(func.trim(Timetable.department_code)) == student.department_code.strip().upper(),
                Timetable.semester == student.current_sem,
                func.upper(func.trim(Timetable.section)) == student.section.strip().upper(),
            )
        )
        .order_by(day_order, Timetable.start_time)
        .all()
    )

    return {
        "roll_number": student.roll_number,
        "department": student.department_code,
        "semester": student.current_sem,
        "section": student.section,
        "total_periods": len(timetable_entries),
        "schedule": timetable_entries,
    }


@router.get("/wards/{student_roll_number}/fees")
def get_ward_fees(
    student_roll_number: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = verify_parent_access(current_user, db, student_roll_number)
    candidate_ids = [str(student.id), student.roll_number]
    if student.user_id:
        candidate_ids.append(str(student.user_id))

    rows = db.execute(
        text("""
            SELECT *
            FROM public.fee_records
            WHERE student_id = ANY(:ids)
               OR UPPER(TRIM(student_id)) = UPPER(TRIM(:roll))
            ORDER BY semester DESC, created_at DESC
        """),
        {"ids": candidate_ids, "roll": student.roll_number},
    ).mappings().all()

    fee_records = []
    for r in rows:
        item = dict(r)
        for k, v in item.items():
            if v is not None and not isinstance(v, (int, float, str, bool)):
                item[k] = str(v)
        fee_records.append(item)

    total_amount = sum(float(f.get("total_amount") or 0.0) for f in rows)
    paid_amount = sum(float(f.get("paid_amount") or 0.0) for f in rows)
    due_amount = sum(
        float(f["due_amount"])
        if f.get("due_amount") is not None
        else max(0.0, float(f.get("total_amount") or 0.0) - float(f.get("paid_amount") or 0.0))
        for f in rows
    )

    if not fee_records:
        overall_status = "NO_RECORDS"
    elif due_amount <= 0:
        overall_status = "PAID"
    elif paid_amount > 0:
        overall_status = "PARTIALLY_PAID"
    else:
        overall_status = "PENDING"

    return {
        "roll_number": student.roll_number,
        "has_records": len(fee_records) > 0,
        "status": overall_status,
        "total_fees": total_amount,
        "total_paid": paid_amount,
        "total_due": due_amount,
        "totalDue": due_amount,
        "fee_records": fee_records,
        "breakdown": fee_records,
    }


@router.get(
    "/wards/{student_roll_number}/announcements",
    response_model=List[AnnouncementResponse],
    summary="Get Targeted Announcements For Parents By Ward Roll Number",
)
def get_ward_announcements(
    student_roll_number: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = verify_parent_access(current_user, db, student_roll_number)
    return AnnouncementService.get_announcements_for_parents(
        db=db,
        department_code=student.department_code,
        batch=student.batch,
        section=student.section,
    )
