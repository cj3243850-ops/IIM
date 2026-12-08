// Render Cloud Backend URL (Live Production API)
export const BASE_URL = 'https://smart-campus-erp-qwkg.onrender.com';

export const API_ENDPOINTS = {
  LOGIN: `${BASE_URL}/api/v1/auth/login`,
  ME: `${BASE_URL}/api/v1/auth/me`,

  // Student Endpoints
  STUDENT_PROFILE: (roll) => `${BASE_URL}/api/v1/profile/${roll}`,
  STUDENT_ATTENDANCE: (roll) => `${BASE_URL}/api/v1/attendance/${roll}`,
  STUDENT_ACADEMICS: (roll) => `${BASE_URL}/api/v1/academics/${roll}`,
  STUDENT_FEES: (roll) => `${BASE_URL}/api/v1/fees/${roll}`,
  STUDENT_NOTICES: (roll) => `${BASE_URL}/api/v1/announcements/${roll}`,

  // Faculty Endpoints
  FACULTY_PROFILE: (id) => `${BASE_URL}/api/v1/faculty/profile/${id}`,
  FACULTY_ALLOCATIONS: (id) => `${BASE_URL}/api/v1/faculty/allocations/${id}`,
  FACULTY_STUDENTS: `${BASE_URL}/api/v1/faculty/students`,
  FACULTY_ATTENDANCE_HISTORY: (id) => `${BASE_URL}/api/v1/faculty/attendance/sessions/${id}`,
  FACULTY_MARK_ATTENDANCE: `${BASE_URL}/api/v1/faculty/attendance/mark`,
  FACULTY_ANNOUNCEMENTS: `${BASE_URL}/api/v1/faculty/announcements`,
  FACULTY_SEND_ANNOUNCEMENT: `${BASE_URL}/api/v1/faculty/announcements/send`,

  // Parent Endpoints
  PARENT_PROFILE: (id) => `${BASE_URL}/api/v1/parents/profile/${id}`,
  PARENT_WARDS: (id) => `${BASE_URL}/api/v1/parents/wards/${id}`,
  PARENT_WARD_FEES: (roll) => `${BASE_URL}/api/v1/parents/wards/${roll}/fees`,
};

export default BASE_URL;