import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_ENDPOINTS } from '../config/apiConfig';
import { apiClient } from './apiClient';

const SAVED_ACCOUNTS_KEY = '@icms_saved_accounts_v2';

export function formatLoginTime(isoString) {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export async function loadSavedAccounts() {
  try {
    const raw = await AsyncStorage.getItem(SAVED_ACCOUNTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveAccountMetadata(user) {
  if (!user?.email) return [];
  const existing = await loadSavedAccounts();
  const cleanEmail = String(user.email).trim().toLowerCase();
  const nowIso = new Date().toISOString();
  const matched = existing.find((a) => String(a.email || '').toLowerCase() === cleanEmail);
  const entry = {
    id: user.id || matched?.id || cleanEmail,
    name: user.name || matched?.name || cleanEmail.split('@')[0],
    role: user.role || matched?.role || 'student',
    email: cleanEmail,
    loginCount: (matched?.loginCount || 0) + 1,
    lastLoginAt: nowIso,
  };
  const next = [entry, ...existing.filter((a) => String(a.email || '').toLowerCase() !== cleanEmail)].slice(0, 8);
  try {
    await AsyncStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore local hint storage failure
  }
  return next;
}

export async function removeSavedAccountMetadata(emailOrId) {
  const target = String(emailOrId || '').trim().toLowerCase();
  const existing = await loadSavedAccounts();
  const next = existing.filter(
    (a) =>
      String(a.email || '').toLowerCase() !== target &&
      String(a.id || '').toLowerCase() !== target
  );
  try {
    await AsyncStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage cleanup error
  }
  return next;
}

export function normalizeSessionUser(rawUser, rawAuthPayload = null) {
  if (!rawUser && !rawAuthPayload) return null;
  const u = rawUser || rawAuthPayload?.user || rawAuthPayload || {};
  const roleUpper = String(u.role || rawAuthPayload?.role || u.role_scope || '').trim().toUpperCase();
  const roleLower = roleUpper.toLowerCase();

  return {
    id: u.id || u.sub || '',
    role: roleLower,
    roleUpper,
    name: u.full_name || u.name || u.identifier || u.email || 'ICMS User',
    email: u.email || '',
    identifier: u.identifier || u.roll_number || u.faculty_user_id || '',
    rollNo: u.roll_number || u.rollNo || (roleLower === 'student' ? u.identifier || '' : ''),
    studentId: u.student_id || null,
    employeeId: u.faculty_user_id || u.employee_code || (roleLower === 'faculty' ? u.identifier || '' : ''),
    facultyId: u.faculty_id || null,
    department: u.department_code || u.department || '',
    childrenIds: Array.isArray(u.child_ids) ? u.child_ids : [],
    childRollNumbers: Array.isArray(u.child_roll_numbers) ? u.child_roll_numbers : [],
    children: Array.isArray(u.children) ? u.children : [],
    rawAuthPayload: rawAuthPayload || { user: u, role: roleUpper },
  };
}

function formatDayShort(dayStr = '') {
  const clean = String(dayStr || '').trim();
  if (!clean) return 'Mon';
  return clean.charAt(0).toUpperCase() + clean.slice(1, 3).toLowerCase();
}

function formatShortDate(dateVal) {
  if (!dateVal) return 'Recent';
  try {
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return String(dateVal).split('T')[0];
    return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
  } catch {
    return String(dateVal).split('T')[0];
  }
}

function formatTimeStamp(tsVal) {
  if (!tsVal) return '';
  try {
    const d = new Date(tsVal);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function mapMidtermScale(marks) {
  return Number(marks) > 30 ? 100 : 30;
}

export function normalizeStudentDashboardPayload(dash, timetableRows, user) {
  const profileJson = dash?.profile || {};
  const attJson = dash?.attendance || {};
  const acadJson = dash?.academics || {};
  const feesJson = dash?.fees || {};
  const annRows = Array.isArray(dash?.announcements) ? dash.announcements : [];

  const rollNo = profileJson.roll_number || user?.rollNo || user?.identifier || '';
  const currentSemNum = Number(profileJson.current_sem ?? acadJson.current_sem ?? 0) || null;
  const semesterLabel = currentSemNum ? `Sem ${currentSemNum}` : '-';

  const subjects = (Array.isArray(attJson.subject_wise) ? attJson.subject_wise : []).map((s, idx) => ({
    id: `${rollNo}_${s.subject_code || idx}`,
    code: s.subject_code || 'SUB',
    name: s.subject_name || s.subject_code || 'Subject',
    facultyName: s.faculty_name || 'Faculty',
    type: String(s.subject_code || '').toUpperCase().includes('LAB') ? 'lab' : 'classes',
    attended: Number(s.attended_classes ?? 0),
    total: Number(s.total_classes ?? 0),
    percentage: Math.round(Number(s.percentage ?? 0)),
  }));

  const history = (Array.isArray(attJson.records) ? attJson.records : []).map((r, idx) => {
    const rawSt = String(r.status || 'ABSENT').trim().toUpperCase();
    const shortCode = rawSt === 'PRESENT' ? 'P' : rawSt === 'LATE' ? 'L' : 'A';
    return {
      id: r.id || `att_${idx}`,
      sessionId: r.session_id || null,
      status: shortCode,
      rawStatus: rawSt,
      code: r.subject_code || '',
      subject: r.subject_code ? `${r.subject_code} • ${r.subject_name || r.subject_code}` : (r.subject_name || 'Session'),
      date: formatShortDate(r.session_date || r.created_at),
      rawDate: r.session_date || null,
      time: formatTimeStamp(r.updated_at || r.created_at) || 'Session logged',
      section: r.section ? `Sec ${r.section}` : '',
      markedBy: r.faculty_name || 'Faculty',
    };
  });

  const semestersMap = {};
  const exams = [];
  const semRecords = Array.isArray(acadJson.semester_records) ? acadJson.semester_records : [];
  const midRows = Array.isArray(acadJson.midterm_marks) ? acadJson.midterm_marks : [];

  semRecords.forEach((sr) => {
    const semNum = Number(sr.semester);
    if (!semNum) return;
    semestersMap[semNum] = {
      semester: semNum,
      sgpa: sr.sgpa !== null && sr.sgpa !== undefined ? Number(sr.sgpa) : null,
      cgpa: sr.cgpa !== null && sr.cgpa !== undefined ? Number(sr.cgpa) : null,
      backlogs: Number(sr.total_backlogs ?? 0),
      resultStatus: sr.result_status || '',
      exams: [],
      endtermSubjects: Array.isArray(sr.subjects) ? sr.subjects : [],
    };
  });

  midRows.forEach((m, idx) => {
    const semNum = Number(m.semester) || currentSemNum || 1;
    if (!semestersMap[semNum]) {
      semestersMap[semNum] = {
        semester: semNum,
        sgpa: null,
        cgpa: null,
        backlogs: 0,
        exams: [],
        endtermSubjects: [],
      };
    }

    const subjTitle = m.subject_name || m.subject_code || `Subject ${idx + 1}`;
    const pairs = [
      { key: 'midterm_1', label: 'Mid 1', val: m.midterm_1 },
      { key: 'midterm_2', label: 'Mid 2', val: m.midterm_2 },
      { key: 'midterm_3', label: 'Mid 3', val: m.midterm_3 },
    ];
    pairs.forEach(({ key, label, val }) => {
      if (val === null || val === undefined) return;
      const numMarks = Number(val);
      const item = {
        id: `${m.id || m.subject_code || idx}_${key}`,
        semester: semNum,
        code: m.subject_code || '',
        subject: subjTitle,
        type: label,
        marks: numMarks,
        maxMarks: mapMidtermScale(numMarks),
        date: `Sem ${semNum}`,
      };
      exams.push(item);
      semestersMap[semNum].exams.push(item);
    });
  });

  const timetable = (Array.isArray(timetableRows) ? timetableRows : []).map((slot, idx) => ({
    id: slot.id || `tt_${idx}`,
    day: formatDayShort(slot.day_of_week),
    fullDay: slot.day_of_week || '',
    time: slot.time_slot || `${String(slot.start_time || '').slice(0, 5)} - ${String(slot.end_time || '').slice(0, 5)}`,
    code: slot.subject_code || 'SUB',
    subject: slot.subject_name || slot.subject_code || 'Class',
    room: slot.room_number || 'TBD',
    facultyName: slot.faculty_name || '',
    section: slot.section ? `Sec ${slot.section}` : '',
    kind: String(slot.course_type || 'CLASS').toUpperCase().includes('LAB') ? 'LAB' : 'CLASS',
  }));

  const notifications = annRows.map((a) => ({
    id: String(a.id),
    title: a.title || 'Announcement',
    message: a.content || '',
    content: a.content || '',
    sender: a.author_name || 'ICMS Office',
    authorRole: a.author_role || 'FACULTY',
    targetAudience: a.target_audience || 'ALL',
    targetBatch: a.target_batch || 'ALL',
    departmentCode: a.department_code || 'ALL',
    targetSection: a.target_section || 'ALL',
    date: a.posted_time_ago || formatShortDate(a.created_at),
    createdAt: a.posted_time_ago || formatShortDate(a.created_at),
    is_read: Boolean(a.is_read),
    read_at: a.read_at || null,
    readByUserIds: a.is_read && user?.id ? [user.id] : [],
  }));

  const feeRecords = Array.isArray(feesJson.records) ? feesJson.records : [];
  const nextDueRecord = feeRecords.find((f) => String(f.status || '').toUpperCase() !== 'PAID') || feeRecords[0] || null;

  const studentRecord = {
    userId: user?.id || profileJson.user_id || '',
    id: profileJson.id || '',
    name: profileJson.full_name || user?.name || 'Student',
    rollNo,
    roll_number: rollNo,
    email: profileJson.email || user?.email || '',
    mobileNumber: profileJson.mobile_number || '',
    department: profileJson.department_code || user?.department || '-',
    batch: profileJson.batch || '',
    semester: semesterLabel,
    currentSem: currentSemNum,
    section: profileJson.section || '-',
    attendance: {
      overallPercentage: Math.round(Number(attJson.overall_percentage ?? 0)),
      attendedClasses: Number(attJson.attended_classes ?? 0),
      totalClasses: Number(attJson.total_classes ?? 0),
      classesMissed: Number(attJson.classes_missed ?? 0),
      subjects,
      history,
    },
    academics: {
      cgpa: acadJson.cgpa !== null && acadJson.cgpa !== undefined ? Number(acadJson.cgpa) : 0,
      sgpa: acadJson.sgpa !== null && acadJson.sgpa !== undefined ? Number(acadJson.sgpa) : 0,
      backlogs: Number(acadJson.backlogs ?? 0),
      semesters: semestersMap,
      exams,
      semesterRecords: semRecords,
      midtermMarks: midRows,
      endtermMarks: Array.isArray(acadJson.endterm_marks) ? acadJson.endterm_marks : [],
    },
    timetable,
    feeSummary: {
      hasRecords: Boolean(feesJson.has_records),
      totalFee: Number(feesJson.total_fees ?? 0),
      paidAmount: Number(feesJson.total_paid ?? 0),
      pendingAmount: Number(feesJson.total_due ?? 0),
      dueDate: nextDueRecord?.due_date ? String(nextDueRecord.due_date).split('T')[0] : '-',
      status: feesJson.status || 'NO_RECORDS',
      records: feeRecords,
    },
  };

  return {
    studentRecord,
    notifications,
  };
}

export async function fetchStudentPortalData(user, signal) {
  const roll = user?.rollNo || user?.identifier || '';
  if (!roll) {
    throw new Error('Student roll number missing from session.');
  }

  const [dash, timetableRows] = await Promise.all([
    apiClient.get(API_ENDPOINTS.STUDENT_DASHBOARD(encodeURIComponent(roll)), { signal }),
    apiClient.get(API_ENDPOINTS.STUDENT_TIMETABLE(encodeURIComponent(roll)), { signal }).catch(() => []),
  ]);

  return normalizeStudentDashboardPayload(dash, timetableRows, user);
}

export async function markStudentNoticeRead(announcementId, rollNo) {
  if (!announcementId || !rollNo) return null;
  return apiClient.post(API_ENDPOINTS.ANNOUNCEMENT_READ(announcementId), {
    roll_number: rollNo,
  });
}

export async function fetchFacultyPortalData(user, signal) {
  const facId = user?.facultyId || user?.employeeId || user?.id;
  if (!facId) {
    throw new Error('Faculty identifier missing from session.');
  }

  const [profile, allocations, timetableRows, sessions, announcements] = await Promise.all([
    apiClient.get(API_ENDPOINTS.FACULTY_PROFILE(encodeURIComponent(facId)), { signal }),
    apiClient.get(API_ENDPOINTS.FACULTY_ALLOCATIONS(encodeURIComponent(facId)), { signal }),
    apiClient.get(API_ENDPOINTS.FACULTY_TIMETABLE(encodeURIComponent(facId)), { signal }).catch(() => []),
    apiClient.get(API_ENDPOINTS.FACULTY_ATTENDANCE_HISTORY(encodeURIComponent(facId)), { signal }).catch(() => []),
    apiClient.get(API_ENDPOINTS.FACULTY_ANNOUNCEMENTS, { signal }).catch(() => []),
  ]);

  const classes = (Array.isArray(allocations) ? allocations : []).map((a) => ({
    id: String(a.id),
    facultyId: String(a.faculty_id),
    code: String(a.subject_code || '').trim(),
    name: a.subject_name || a.subject_code || 'Assigned Subject',
    department: a.department_code || 'CSE',
    semester: Number(a.semester || 3),
    semesterLabel: `Sem ${a.semester || 3}`,
    batch: a.batch || 'ALL',
    section: String(a.section || 'A').trim(),
    room: '',
    courseType: a.course_type || 'RTU_THEORY',
    kind: String(a.course_type || '').toUpperCase().includes('LAB') ? 'LAB' : 'CLASS',
  }));

  const timetable = (Array.isArray(timetableRows) ? timetableRows : []).map((slot, idx) => ({
    id: String(slot.id || `ftt_${idx}`),
    day: formatDayShort(slot.day_of_week),
    fullDay: slot.day_of_week || '',
    time: slot.time_slot || `${String(slot.start_time || '').slice(0, 5)} - ${String(slot.end_time || '').slice(0, 5)}`,
    code: String(slot.subject_code || '').toUpperCase(),
    subject: slot.subject_name || slot.subject_code || 'Assigned Class',
    room: slot.room_number || 'TBD',
    section: slot.section ? `Sec ${slot.section}` : '',
    department: slot.department_code || '',
    semester: slot.semester,
    kind: String(slot.course_type || '').toUpperCase().includes('LAB') ? 'LAB' : 'CLASS',
  }));

  // Attach room from timetable to classes when available
  classes.forEach((cls) => {
    const matchedSlot = timetable.find(
      (t) => t.code === cls.code.toUpperCase() && t.section.replace(/^Sec\s+/i, '') === cls.section
    );
    cls.room = matchedSlot?.room || 'Campus Room';
  });

  const normalizedSessions = (Array.isArray(sessions) ? sessions : []).map((s) => ({
    key: String(s.session_id),
    sessionId: String(s.session_id),
    code: s.subject_code,
    subject: `${s.subject_code} • ${s.subject_name || s.subject_code}`,
    subjectName: s.subject_name || s.subject_code,
    department: s.department_code,
    semester: Number(s.semester),
    batch: s.batch,
    section: `Sec ${s.section}`,
    rawSection: s.section,
    courseType: s.course_type || 'RTU_THEORY',
    date: s.session_date,
    time: formatTimeStamp(s.created_at),
    presentCount: Number(s.total_present ?? 0),
    absentCount: Number(s.total_absent ?? 0),
    totalRecords: Number(s.total_records ?? 0),
    isEditable: Boolean(s.is_editable),
    hoursRemainingToEdit: Number(s.hours_remaining_to_edit ?? 0),
    markedBy: profile?.full_name || user?.name || 'Faculty',
  }));

  const normalizedNotices = (Array.isArray(announcements) ? announcements : []).map((a) => ({
    id: String(a.id),
    title: a.title || 'Announcement',
    message: a.content || '',
    content: a.content || '',
    sender: a.author_name || 'Faculty',
    createdByName: a.author_name || 'Faculty',
    audience: String(a.target_audience || 'ALL').toLowerCase(),
    targetAudience: a.target_audience || 'ALL',
    batchScope: `${a.department_code || 'ALL'} • ${a.target_batch || 'ALL'} • Sec ${a.target_section || 'ALL'}`,
    tag: a.author_role || 'FACULTY',
    date: a.posted_time_ago || formatShortDate(a.created_at),
    createdAt: a.posted_time_ago || formatShortDate(a.created_at),
    readByUserIds: [],
  }));

  return {
    profile: {
      id: String(profile.id || facId),
      userId: String(profile.user_id || user?.id || ''),
      employeeId: profile.employee_code || user?.employeeId || '',
      name: profile.full_name || user?.name || 'Faculty',
      email: profile.email || user?.email || '',
      department: profile.department_code || user?.department || '',
      designation: profile.designation || 'Faculty',
      mobileNumber: profile.mobile_number || '',
    },
    classes,
    timetable,
    sessions: normalizedSessions,
    notifications: normalizedNotices,
  };
}

export async function fetchFacultyClassRoster(cls, search = '', signal) {
  if (!cls) return [];
  const params = new URLSearchParams();
  params.set('department_code', cls.department || 'CSE');
  params.set('semester', String(cls.semester || 3));
  params.set('section', String(cls.section || 'A').replace(/^Sec\s+/i, ''));
  if (cls.batch && cls.batch !== 'ALL') {
    params.set('batch', cls.batch);
  }
  if (cls.code) {
    params.set('subject_code', cls.code);
  }
  if (cls.courseType) {
    params.set('course_type', cls.courseType);
  }
  if (search && search.trim()) {
    params.set('search', search.trim());
  }

  const rows = await apiClient.get(`${API_ENDPOINTS.FACULTY_STUDENTS}?${params.toString()}`, { signal });
  return (Array.isArray(rows) ? rows : []).map((r) => ({
    id: String(r.student_id || r.roll_number),
    studentId: String(r.student_id || ''),
    rollNo: r.roll_number,
    name: r.full_name,
    email: r.email || '',
    department: r.department_code,
    semester: `Sem ${r.current_sem}`,
    currentSem: r.current_sem,
    section: r.section,
    batch: r.batch,
    overallPct: Math.round(Number(r.overall_percentage ?? 0)),
    pct: Math.round(Number(r.subject_percentage ?? r.overall_percentage ?? 0)),
  }));
}

export async function fetchFacultySessionDetail(sessionId, signal) {
  return apiClient.get(API_ENDPOINTS.FACULTY_SESSION_DETAIL(sessionId), { signal });
}

export async function submitFacultyAttendance({
  mode,
  sessionId,
  facultyId,
  cls,
  records,
  idempotencyKey,
}) {
  if (mode === 'edit' && sessionId) {
    return apiClient.put(
      API_ENDPOINTS.FACULTY_SESSION_DETAIL(sessionId),
      {
        records: records.map((r) => ({
          roll_number: r.rollNo,
          full_name: r.name,
          status: r.mark === 'A' ? 'ABSENT' : 'PRESENT',
        })),
      },
      {
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      }
    );
  }

  const todayIso = new Date().toISOString().split('T')[0];
  return apiClient.post(
    API_ENDPOINTS.FACULTY_MARK_ATTENDANCE,
    {
      faculty_id: facultyId,
      subject_code: cls.code,
      course_type: cls.courseType || 'RTU_THEORY',
      department_code: cls.department || 'CSE',
      semester: Number(cls.semester || 3),
      batch: cls.batch || '2025-2029',
      section: String(cls.section || 'A').replace(/^Sec\s+/i, ''),
      session_date: todayIso,
      attendance: records.map((r) => ({
        roll_number: r.rollNo,
        status: r.mark === 'A' ? 'ABSENT' : 'PRESENT',
      })),
    },
    {
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    }
  );
}

export async function fetchStudentDetailForFaculty(rollNumber, signal) {
  return apiClient.get(API_ENDPOINTS.STUDENT_DASHBOARD(encodeURIComponent(rollNumber)), { signal });
}

export async function publishFacultyAnnouncement({
  facultyId,
  title,
  content,
  targetAudience,
  departmentCode,
  targetBatch,
  targetSection,
  idempotencyKey,
}) {
  return apiClient.post(
    API_ENDPOINTS.FACULTY_SEND_ANNOUNCEMENT,
    {
      faculty_id: facultyId,
      title,
      content,
      target_audience: targetAudience || 'ALL',
      department_code: departmentCode || 'ALL',
      target_batch: targetBatch || 'ALL',
      target_section: targetSection || 'ALL',
      idempotency_key: idempotencyKey || undefined,
    },
    {
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    }
  );
}
