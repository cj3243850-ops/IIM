import { Platform } from 'react-native';
import Constants from 'expo-constants';

export const DEFAULT_PRODUCTION_URL = 'https://iim-vjfh.onrender.com';
export const SERVER_PORT = '8000';

const stripTrailingSlash = (url) => String(url || '').trim().replace(/\/+$/, '');

const resolveHost = () => {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
    const hostname = window.location.hostname;
    if (hostname) {
      return hostname;
    }
  }

  const hostUri =
    Constants?.expoConfig?.hostUri ||
    Constants?.manifest?.debuggerHost ||
    Constants?.manifest2?.extra?.expoGo?.debuggerHost;

  if (hostUri) {
    const detectedIp = String(hostUri).split(':')[0];
    if (detectedIp && detectedIp !== 'localhost' && detectedIp !== '127.0.0.1') {
      return detectedIp;
    }
  }

  return '';
};

const normalizeBaseUrl = (url) => {
  const clean = String(url || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\/[^/\s]+/i.test(clean)) {
    return clean;
  }
  return '';
};

const envApiUrl = normalizeBaseUrl(process.env.EXPO_PUBLIC_API_URL);

export const SERVER_IP = resolveHost();
export const BASE_URL = envApiUrl || DEFAULT_PRODUCTION_URL;

export const API_ENDPOINTS = {
  LOGIN: `${BASE_URL}/api/v1/auth/login`,
  ME: `${BASE_URL}/api/v1/auth/me`,
  HEALTH: `${BASE_URL}/health`,

  // Student Endpoints
  STUDENT_DASHBOARD: (roll) => `${BASE_URL}/api/v1/students/${roll}/dashboard`,
  STUDENT_PROFILE: (roll) => `${BASE_URL}/api/v1/profile/${roll}`,
  STUDENT_ATTENDANCE: (roll) => `${BASE_URL}/api/v1/attendance/${roll}`,
  STUDENT_ACADEMICS: (roll) => `${BASE_URL}/api/v1/academics/${roll}`,
  STUDENT_SKILLS: (roll) => `${BASE_URL}/api/v1/skills/${roll}`,
  STUDENT_TIMETABLE: (roll) => `${BASE_URL}/api/v1/timetable/${roll}`,
  STUDENT_FEES: (roll) => `${BASE_URL}/api/v1/fees/${roll}`,
  STUDENT_NOTICES: (roll) => `${BASE_URL}/api/v1/announcements/${roll}`,
  ANNOUNCEMENT_READ: (id) => `${BASE_URL}/api/v1/announcements/${id}/read`,

  // Faculty Endpoints
  FACULTY_PROFILE: (id) => `${BASE_URL}/api/v1/faculty/profile/${id}`,
  FACULTY_ALLOCATIONS: (id) => `${BASE_URL}/api/v1/faculty/allocations/${id}`,
  FACULTY_STUDENTS: `${BASE_URL}/api/v1/faculty/students`,
  FACULTY_TIMETABLE: (id) => `${BASE_URL}/api/v1/timetable/faculty/${id}`,
  FACULTY_ATTENDANCE_HISTORY: (id) => `${BASE_URL}/api/v1/faculty/attendance/sessions/${id}`,
  FACULTY_SESSION_DETAIL: (sessionId) => `${BASE_URL}/api/v1/faculty/attendance/session-detail/${sessionId}`,
  FACULTY_MARK_ATTENDANCE: `${BASE_URL}/api/v1/faculty/attendance/mark`,
  FACULTY_ANNOUNCEMENTS: `${BASE_URL}/api/v1/faculty/announcements`,
  FACULTY_SEND_ANNOUNCEMENT: `${BASE_URL}/api/v1/faculty/announcements/send`,

  // Parent Endpoints
  PARENT_MY_WARDS: `${BASE_URL}/api/v1/parents/my-wards`,
  PARENT_WARD_PROFILE: (roll) => `${BASE_URL}/api/v1/parents/wards/${roll}/profile`,
  PARENT_WARD_ATTENDANCE: (roll) => `${BASE_URL}/api/v1/parents/wards/${roll}/attendance`,
  PARENT_WARD_ACADEMICS: (roll) => `${BASE_URL}/api/v1/parents/wards/${roll}/academics`,
  PARENT_WARD_FEES: (roll) => `${BASE_URL}/api/v1/parents/wards/${roll}/fees`,
  PARENT_WARD_ANNOUNCEMENTS: (roll) => `${BASE_URL}/api/v1/parents/wards/${roll}/announcements`,
  PARENT_WARD_TIMETABLE: (roll) => `${BASE_URL}/api/v1/parents/wards/${roll}/timetable`,
};

export default BASE_URL;
