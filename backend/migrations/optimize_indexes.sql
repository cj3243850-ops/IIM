-- Safe, idempotent SQL optimizations for Neon PostgreSQL.
-- Preserves all existing tables and columns intact.

CREATE TABLE IF NOT EXISTS public.announcement_read_receipts (
    id UUID PRIMARY KEY,
    announcement_id UUID NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
    user_id UUID NULL,
    roll_number VARCHAR(64) NOT NULL,
    read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_announcement_read_roll UNIQUE (announcement_id, roll_number)
);

-- attendance_sessions indexes
CREATE INDEX IF NOT EXISTS idx_att_sessions_faculty_created
    ON public.attendance_sessions (faculty_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_att_sessions_dept_sem_sec_date
    ON public.attendance_sessions (department_code, semester, section, session_date DESC);

CREATE INDEX IF NOT EXISTS idx_att_sessions_subject_date
    ON public.attendance_sessions (subject_code, session_date DESC);

-- attendance_records indexes (composite & partial)
CREATE INDEX IF NOT EXISTS idx_att_records_roll_created
    ON public.attendance_records (roll_number, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_att_records_session_status
    ON public.attendance_records (session_id, status);

CREATE INDEX IF NOT EXISTS idx_att_records_present_partial
    ON public.attendance_records (roll_number, session_id)
    WHERE status = 'PRESENT';

-- academic marks & semester records indexes (composite & partial)
CREATE INDEX IF NOT EXISTS idx_sem_acad_roll_sem_desc
    ON public.semester_academic_records (roll_number, semester DESC);

CREATE INDEX IF NOT EXISTS idx_midterm_roll_sem_subj
    ON public.midterm_marks (roll_number, semester, subject_code);

CREATE INDEX IF NOT EXISTS idx_endterm_roll_sem_subj
    ON public.endterm_marks (roll_number, semester, subject_code);

CREATE INDEX IF NOT EXISTS idx_endterm_backlogs_partial
    ON public.endterm_marks (roll_number, semester)
    WHERE is_backlog = true;

-- announcements & read receipts indexes
CREATE INDEX IF NOT EXISTS idx_announcements_created_desc
    ON public.announcements (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_announcements_audience_scope
    ON public.announcements (target_audience, department_code, target_batch, target_section, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ann_read_receipts_roll_ann
    ON public.announcement_read_receipts (roll_number, announcement_id);

CREATE INDEX IF NOT EXISTS idx_ann_read_receipts_ann
    ON public.announcement_read_receipts (announcement_id);

-- timetables indexes
CREATE INDEX IF NOT EXISTS idx_timetables_class_lookup
    ON public.timetables (department_code, semester, section, day_of_week, start_time);

CREATE INDEX IF NOT EXISTS idx_timetables_faculty_lookup
    ON public.timetables (faculty_name, day_of_week, start_time);

-- student-parent link indexes
CREATE INDEX IF NOT EXISTS idx_parents_parent_student
    ON public.parents (parent_identifier, student_roll_number);

CREATE INDEX IF NOT EXISTS idx_parents_student_roll
    ON public.parents (student_roll_number);

-- supporting fee, student lookup, and faculty allocation indexes
CREATE INDEX IF NOT EXISTS idx_fee_records_student_sem
    ON public.fee_records (student_id, semester);

CREATE INDEX IF NOT EXISTS idx_fee_records_pending_partial
    ON public.fee_records (student_id)
    WHERE status <> 'PAID';

CREATE INDEX IF NOT EXISTS idx_students_class_lookup
    ON public.students (department_code, current_sem, section, batch, roll_number);

CREATE INDEX IF NOT EXISTS idx_students_active_partial
    ON public.students (department_code, current_sem, section)
    WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_faculty_alloc_fac_id
    ON public.faculty_allocations (faculty_id, department_code, semester, section);

-- users lookup & active role partial indexes
CREATE INDEX IF NOT EXISTS idx_users_email_lower
    ON public.users (LOWER(TRIM(email)));

CREATE INDEX IF NOT EXISTS idx_users_identifier_upper
    ON public.users (UPPER(TRIM(identifier)));

CREATE INDEX IF NOT EXISTS idx_users_role_active_partial
    ON public.users (role, email)
    WHERE is_active = true;

-- Refresh planner statistics
ANALYZE public.announcements;
ANALYZE public.announcement_read_receipts;
ANALYZE public.attendance_sessions;
ANALYZE public.attendance_records;
ANALYZE public.semester_academic_records;
ANALYZE public.midterm_marks;
ANALYZE public.endterm_marks;
ANALYZE public.timetables;
ANALYZE public.parents;
ANALYZE public.fee_records;
ANALYZE public.students;
ANALYZE public.faculty_allocations;
ANALYZE public.faculty;
ANALYZE public.subjects;
ANALYZE public.users;
ANALYZE public.refresh_tokens;
ANALYZE public.auth_lockouts;
