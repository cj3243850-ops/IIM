import uuid
from typing import List, Union
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.models.student import Student
from app.models.attendance import AttendanceRecord, AttendanceSession
from app.models.faculty import Faculty
from app.models.academic import Subject
from app.models.portal_models import SemesterAcademicRecord, SkillCertification, MidtermMark, EndtermMark
from app.models.announcement import Announcement
from app.schemas.student import (
    StudentProfileResponse,
    StudentAttendanceReport,
    SubjectAttendanceStat,
    StudentAcademicSummary,
    SemesterAcademicItem,
    StudentMidtermSubjectItem,
    StudentEndtermSubjectItem,
    StudentSkillItem,
    StudentAnnouncementItem,
)


class StudentPortalService:

    @staticmethod
    def _find_student(db: Session, identifier: Union[uuid.UUID, str]) -> Student:
        student = None
        id_str = str(identifier).strip()

        try:
            val_uuid = uuid.UUID(id_str)
            student = db.query(Student).filter(Student.id == val_uuid).first()
        except (ValueError, AttributeError):
            pass

        if not student:
            student = db.query(Student).filter(Student.roll_number == id_str).first()

        if not student:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Student '{identifier}' not found in database."
            )
        return student

    @staticmethod
    def calculate_midterm_average(m1: float | None, m2: float | None, m3: float | None) -> float | None:
        valid_marks = [m for m in [m1, m2, m3] if m is not None]
        if not valid_marks:
            return None
        if len(valid_marks) <= 2:
            return round(sum(valid_marks) / len(valid_marks), 2)
        valid_marks.sort(reverse=True)
        return round((valid_marks[0] + valid_marks[1]) / 2.0, 2)

    @staticmethod
    def get_profile(db: Session, student_id: Union[uuid.UUID, str]) -> StudentProfileResponse:
        student = StudentPortalService._find_student(db, student_id)
        return StudentProfileResponse.model_validate(student)

    @staticmethod
    def get_attendance_summary(db: Session, student_id: Union[uuid.UUID, str]) -> StudentAttendanceReport:
        student = StudentPortalService._find_student(db, student_id)

        # Record level join to fetch attendance_records.updated_at
        records = (
            db.query(
                AttendanceRecord.status,
                AttendanceRecord.updated_at.label("record_updated_at"),
                AttendanceRecord.created_at.label("record_created_at"),
                AttendanceSession.subject_code,
                Subject.name.label("subject_name"),
                Faculty.full_name.label("faculty_name"),
            )
            .join(AttendanceSession, AttendanceRecord.session_id == AttendanceSession.id)
            .outerjoin(Faculty, AttendanceSession.faculty_id == Faculty.id)
            .outerjoin(Subject, AttendanceSession.subject_code == Subject.code)
            .filter(AttendanceRecord.roll_number == student.roll_number)
            .order_by(AttendanceRecord.updated_at.desc())
            .all()
        )

        total_classes = len(records)
        present_count = sum(1 for r in records if r.status == "PRESENT")
        overall_percentage = round((present_count / total_classes * 100), 2) if total_classes > 0 else 0.0

        subject_buckets = {}
        for r in records:
            code = r.subject_code
            last_dt = r.record_updated_at or r.record_created_at

            if code not in subject_buckets:
                subject_buckets[code] = {
                    "subject_name": r.subject_name or code,
                    "faculty_name": r.faculty_name or "Faculty Not Assigned",
                    "total": 0,
                    "present": 0,
                    "last_updated_at": last_dt,
                }
            subject_buckets[code]["total"] += 1
            if r.status == "PRESENT":
                subject_buckets[code]["present"] += 1
            
            # Maintain latest individual record update time
            if last_dt and (not subject_buckets[code]["last_updated_at"] or last_dt > subject_buckets[code]["last_updated_at"]):
                subject_buckets[code]["last_updated_at"] = last_dt
                if r.faculty_name:
                    subject_buckets[code]["faculty_name"] = r.faculty_name

        subject_wise_list = []
        for code, data in subject_buckets.items():
            pct = round((data["present"] / data["total"] * 100), 2) if data["total"] > 0 else 0.0
            subject_wise_list.append(
                SubjectAttendanceStat(
                    subject_code=code,
                    subject_name=data["subject_name"],
                    faculty_name=data["faculty_name"],
                    total_classes=data["total"],
                    attended_classes=data["present"],
                    percentage=pct,
                    last_updated_at=data["last_updated_at"],
                )
            )

        return StudentAttendanceReport(
            roll_number=student.roll_number,
            full_name=student.full_name,
            total_classes=total_classes,
            attended_classes=present_count,
            overall_percentage=overall_percentage,
            is_short_attendance=overall_percentage < 75.0,
            subject_wise=subject_wise_list,
        )

    @staticmethod
    def get_academic_records(db: Session, student_id: Union[uuid.UUID, str]) -> StudentAcademicSummary:
        student = StudentPortalService._find_student(db, student_id)

        # 1. Internal Midterms
        raw_midterms = (
            db.query(MidtermMark, Subject.name)
            .outerjoin(Subject, MidtermMark.subject_code == Subject.code)
            .filter(MidtermMark.roll_number == student.roll_number)
            .order_by(MidtermMark.semester.asc(), MidtermMark.subject_code.asc())
            .all()
        )

        formatted_midterms: List[StudentMidtermSubjectItem] = []
        for mark, subj_name in raw_midterms:
            m1 = float(mark.midterm_1) if mark.midterm_1 is not None else None
            m2 = float(mark.midterm_2) if mark.midterm_2 is not None else None
            m3 = float(mark.midterm_3) if mark.midterm_3 is not None else None
            best_avg = StudentPortalService.calculate_midterm_average(m1, m2, m3)

            formatted_midterms.append(
                StudentMidtermSubjectItem(
                    subject_code=mark.subject_code,
                    subject_name=subj_name if subj_name else mark.subject_code,
                    semester=mark.semester,
                    midterm_1=m1,
                    midterm_2=m2,
                    midterm_3=m3,
                    best_avg=best_avg,
                )
            )

        # 2. RTU Endterm Marks
        raw_endterms = (
            db.query(EndtermMark, Subject.name)
            .outerjoin(Subject, EndtermMark.subject_code == Subject.code)
            .filter(EndtermMark.roll_number == student.roll_number)
            .order_by(EndtermMark.semester.asc(), EndtermMark.subject_code.asc())
            .all()
        )

        endterm_by_semester = {}
        for em, subj_name in raw_endterms:
            item = StudentEndtermSubjectItem(
                subject_code=em.subject_code,
                subject_name=subj_name if subj_name else em.subject_code,
                semester=em.semester,
                end_term=float(em.end_term) if em.end_term is not None else None,
                grade=em.grade,
                credits=em.credits if em.credits is not None else 3,
                is_backlog=bool(em.is_backlog),
            )
            endterm_by_semester.setdefault(em.semester, []).append(item)

        # 3. Semester Academic Summary Records
        sem_records = (
            db.query(SemesterAcademicRecord)
            .filter(SemesterAcademicRecord.roll_number == student.roll_number)
            .order_by(SemesterAcademicRecord.semester.asc())
            .all()
        )

        latest_cgpa = None
        if sem_records:
            latest_record = sorted(sem_records, key=lambda r: r.semester, reverse=True)[0]
            latest_cgpa = float(latest_record.cgpa) if latest_record.cgpa is not None else None

        formatted_sem_records: List[SemesterAcademicItem] = []
        for r in sem_records:
            formatted_sem_records.append(
                SemesterAcademicItem(
                    id=r.id,
                    roll_number=r.roll_number,
                    semester=r.semester,
                    sgpa=float(r.sgpa) if r.sgpa is not None else None,
                    cgpa=float(r.cgpa) if r.cgpa is not None else None,
                    total_backlogs=r.total_backlogs if r.total_backlogs is not None else 0,
                    result_status=r.result_status or "PASS",
                    class_x_percentage=float(r.class_x_percentage) if getattr(r, "class_x_percentage", None) is not None else None,
                    class_xii_percentage=float(r.class_xii_percentage) if getattr(r, "class_xii_percentage", None) is not None else None,
                    subjects=endterm_by_semester.get(r.semester, []),
                    created_at=getattr(r, "created_at", None),
                )
            )

        return StudentAcademicSummary(
            roll_number=student.roll_number,
            full_name=student.full_name,
            current_sem=student.current_sem,
            latest_cgpa=latest_cgpa,
            midterms=formatted_midterms,
            semester_records=formatted_sem_records,
        )

    @staticmethod
    def get_skills_and_certifications(db: Session, student_id: Union[uuid.UUID, str]) -> List[StudentSkillItem]:
        student = StudentPortalService._find_student(db, student_id)

        skills = (
            db.query(SkillCertification)
            .filter(SkillCertification.roll_number == student.roll_number)
            .order_by(desc(SkillCertification.issue_date))
            .all()
        )
        return [
            StudentSkillItem(
                id=s.id,
                student_id=student.id,
                title=s.title,
                issuer=s.issuing_organization,
                issue_date=s.issue_date,
                certificate_url=s.certificate_url,
            )
            for s in skills
        ]

    @staticmethod
    def get_announcements(db: Session, student_id: Union[uuid.UUID, str]) -> List[StudentAnnouncementItem]:
        student = StudentPortalService._find_student(db, student_id)

        announcements = (
            db.query(Announcement)
            .filter(
                Announcement.target_audience.in_(["STUDENTS", "ALL"]),
                (Announcement.department_code == student.department_code) | (Announcement.department_code.is_(None)),
                (Announcement.target_sem == student.current_sem) | (Announcement.target_sem.is_(None)),
            )
            .order_by(desc(Announcement.created_at))
            .all()
        )

        return [
            StudentAnnouncementItem(
                id=a.id,
                title=a.title,
                content=a.content,
                target_role=a.target_audience,
                department_code=a.department_code,
                created_at=a.created_at,
            )
            for a in announcements
        ]