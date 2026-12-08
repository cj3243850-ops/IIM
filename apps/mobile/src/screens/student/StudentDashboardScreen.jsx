import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  ScrollView,
  StatusBar,
  Text,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
  Modal,
  StyleSheet,
  RefreshControl,
  Dimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BASE_URL } from '../../config/apiConfig';

import { AttendancePanel } from './AttendancePanel';
import { AcademicsPanel } from './AcademicsPanel';
import { FeesPanel } from './FeesPanel';
import { NoticesPanel } from './NoticesPanel';
import { ProfilePanel } from './ProfilePanel';
import { StudentTimetablePanel } from './StudentTimetablePanel';

const { width } = Dimensions.get('window');
const isSmallDevice = width < 380;
const scale = (size) => (isSmallDevice ? Math.round(size * 0.9) : size);

export const StudentDashboardScreen = ({
  onLogout,
  isDarkMode = true,
  setIsDarkMode,
  authPayload,
  userData,
  token,
  route,
}) => {
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? 24 : 12);
  const bottomInset = Math.max(insets.bottom, 12);

  const params = route?.params || {};
  const effectiveAuth = authPayload || params.authPayload || userData || params.userData || {};
  const effectiveToken =
    token ||
    params.token ||
    effectiveAuth?.access_token ||
    effectiveAuth?.token ||
    effectiveAuth?.user?.token;

  const user = effectiveAuth?.user || effectiveAuth || {};

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentView, setCurrentView] = useState('home');
  const [notifModalOpen, setNotifModalOpen] = useState(false);

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  // Pure Database State (Zero Hardcoded Values)
  const [studentData, setStudentData] = useState({
    profile: {
      roll_number: '',
      name: '',
      branch: '',
      semester: '',
      section: '',
    },
    attendance: {
      overallPercentage: 0,
      attendedClasses: 0,
      totalClasses: 0,
      classesMissed: 0,
      records: [],
    },
    academics: {
      cgpa: '--',
      sgpa: '--',
      backlogs: 0,
      semesters: [],
      midtermMarks: [],
      endtermMarks: [],
      skills: [],
    },
    fees: {
      has_records: false,
      status: 'No Pending Dues',
      totalDue: 0,
      breakdown: [],
    },
    notices: [],
  });

  const theme = {
    cardBg: '#09090b',
    border: '#27272a',
    text: '#ffffff',
    subText: '#a1a1aa',
    tagBg: '#18181b',
  };

  const fetchStudentData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);

    const headers = {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    };

    try {
      let sessionUser = user;
      try {
        const meRes = await fetch(`${BASE_URL}/api/v1/auth/me`, { headers });
        if (meRes.ok) {
          const meData = await meRes.json();
          sessionUser = { ...(sessionUser || {}), ...meData };
        }
      } catch (_) {}

      const resolvedRoll =
        sessionUser?.identifier ||
        sessionUser?.roll_number ||
        sessionUser?.username ||
        params?.identifier ||
        '';

      const resolvedId = sessionUser?.id || sessionUser?.user_id || '';

      const safeFetch = async (endpoints) => {
        for (const url of endpoints) {
          if (!url) continue;
          try {
            const res = await fetch(url, { headers });
            if (res.ok) {
              return await res.json();
            }
          } catch (_) {}
        }
        return null;
      };

      const [profJson, attJson, acadJson, feeJson, annJson, skillsJson] = await Promise.all([
        safeFetch([
          resolvedRoll ? `${BASE_URL}/api/v1/profile/${resolvedRoll}` : null,
          resolvedId ? `${BASE_URL}/api/v1/profile/${resolvedId}` : null,
          resolvedRoll ? `${BASE_URL}/api/v1/students/${resolvedRoll}` : null,
        ]),
        safeFetch([
          resolvedRoll ? `${BASE_URL}/api/v1/attendance/${resolvedRoll}` : null,
          resolvedId ? `${BASE_URL}/api/v1/attendance/student/${resolvedId}` : null,
        ]),
        safeFetch([
          resolvedRoll ? `${BASE_URL}/api/v1/academics/${resolvedRoll}` : null,
          resolvedId ? `${BASE_URL}/api/v1/academics/student/${resolvedId}` : null,
        ]),
        safeFetch([
          resolvedRoll ? `${BASE_URL}/api/v1/fees/${resolvedRoll}` : null,
          resolvedId ? `${BASE_URL}/api/v1/fees/student/${resolvedId}` : null,
        ]),
        safeFetch([
          resolvedRoll ? `${BASE_URL}/api/v1/announcements/${resolvedRoll}` : null,
          `${BASE_URL}/api/v1/announcements`,
        ]),
        safeFetch([
          resolvedRoll ? `${BASE_URL}/api/v1/skills/${resolvedRoll}` : null,
          resolvedId ? `${BASE_URL}/api/v1/skills/student/${resolvedId}` : null,
        ]),
      ]);

      // 1. Attendance Logic
      let attStats = {
        overallPercentage: 0,
        attendedClasses: 0,
        totalClasses: 0,
        classesMissed: 0,
        records: [],
      };

      const attList = Array.isArray(attJson)
        ? attJson
        : attJson?.records || attJson?.items || [];

      if (attList.length > 0) {
        const total = attList.length;
        const present = attList.filter((r) => String(r.status).trim().toUpperCase() === 'PRESENT').length;
        const pct = total > 0 ? Math.round((present / total) * 100) : 0;
        attStats = {
          overallPercentage: pct,
          attendedClasses: present,
          totalClasses: total,
          classesMissed: Math.max(0, total - present),
          records: attList,
        };
      }

      // 2. Direct Academics Extraction (Raw from DB)
      const sems = Array.isArray(acadJson?.semester_records)
        ? acadJson.semester_records
        : Array.isArray(acadJson?.semesters)
        ? acadJson.semesters
        : [];

      const midterms = Array.isArray(acadJson?.midterm_marks) ? acadJson.midterm_marks : [];
      const endterms = Array.isArray(acadJson?.endterm_marks) ? acadJson.endterm_marks : [];
      const skills = Array.isArray(skillsJson) ? skillsJson : acadJson?.skills || [];

      let realCgpa = '--';
      let realSgpa = '--';
      let realBacklogs = 0;

      if (sems.length > 0) {
        const latest = sems[sems.length - 1];
        if (latest.cgpa !== undefined && latest.cgpa !== null) realCgpa = String(latest.cgpa);
        if (latest.sgpa !== undefined && latest.sgpa !== null) realSgpa = String(latest.sgpa);
        if (latest.total_backlogs !== undefined) realBacklogs = Number(latest.total_backlogs);
      }

      // 3. Fees Processing
      const feeList = Array.isArray(feeJson)
        ? feeJson
        : feeJson?.breakdown || feeJson?.records || [];

      const totalFeeDue = feeList.length > 0
        ? feeList.reduce((sum, item) => sum + (Number(item.amount) || Number(item.due_amount) || 0), 0)
        : Number(feeJson?.totalDue || feeJson?.total_due || 0);

      const feeStatus = feeList.length > 0
        ? (totalFeeDue > 0 ? 'DUE' : 'CLEARED')
        : (totalFeeDue > 0 ? 'DUE' : 'CLEARED');

      setStudentData({
        profile: {
          roll_number: profJson?.roll_number || resolvedRoll,
          name: profJson?.full_name || sessionUser?.full_name || resolvedRoll,
          branch: profJson?.department_code || '',
          semester: profJson?.current_sem || '',
          section: profJson?.section || '',
        },
        attendance: attStats,
        academics: {
          cgpa: realCgpa,
          sgpa: realSgpa,
          backlogs: realBacklogs,
          semesters: sems,
          midtermMarks: midterms,
          endtermMarks: endterms,
          skills: skills,
        },
        fees: {
          has_records: feeList.length > 0 || totalFeeDue > 0,
          status: feeStatus,
          totalDue: totalFeeDue,
          breakdown: feeList,
        },
        notices: Array.isArray(annJson) ? annJson : annJson?.announcements || annJson?.items || [],
      });
    } catch (e) {
      console.log('>>> [STUDENT DASHBOARD] Fatal Fetch Error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [effectiveToken]);

  useEffect(() => {
    fetchStudentData(false);
  }, [fetchStudentData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchStudentData(true);
  };

  const navigateTo = (viewId) => {
    setNotifModalOpen(false);
    if (currentView === viewId) return;

    fetchStudentData(true);

    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 0, duration: 80, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(slideAnim, { toValue: 6, duration: 80, useNativeDriver: Platform.OS !== 'web' }),
    ]).start(() => {
      setCurrentView(viewId);
      slideAnim.setValue(-6);
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 150, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(slideAnim, { toValue: 0, duration: 150, useNativeDriver: Platform.OS !== 'web' }),
      ]).start();
    });
  };

  const { profile, attendance, academics, fees, notices } = studentData;
  const isAttendanceShort = (attendance.overallPercentage || 0) < 75 && attendance.totalClasses > 0;
  const isFeesDue = (fees?.totalDue || 0) > 0;

  if (loading) {
    return (
      <View style={[dashStyles.safeArea, { backgroundColor: '#000000', paddingTop: topInset, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="small" color="#ffffff" />
        <Text style={{ marginTop: scale(8), color: '#71717a', fontSize: scale(11) }}>
          Loading Portal...
        </Text>
      </View>
    );
  }

  const renderActiveScreen = () => {
    switch (currentView) {
      case 'attendance':
        return (
          <AttendancePanel
            attendance={attendance}
            profile={profile}
            theme={theme}
            token={effectiveToken}
            studentId={profile.roll_number}
          />
        );
      case 'academics':
        return (
          <AcademicsPanel
            academics={academics}
            profile={profile}
            theme={theme}
            token={effectiveToken}
          />
        );
      case 'fees':
        return (
          <FeesPanel
            fees={fees}
            profile={profile}
            theme={theme}
          />
        );
      case 'timetable':
        return (
          <StudentTimetablePanel
            profile={profile}
            theme={theme}
            token={effectiveToken}
          />
        );
      case 'announcements':
        return (
          <NoticesPanel
            notices={notices}
            theme={theme}
            token={effectiveToken}
            profile={profile}
          />
        );
      case 'profile':
        return (
          <ProfilePanel
            profile={profile}
            onLogout={onLogout}
            isDarkMode={isDarkMode}
            setIsDarkMode={setIsDarkMode}
            theme={theme}
          />
        );
      case 'home':
      default:
        return (
          <>
            {/* Student ID Card */}
            <View style={[dashStyles.welcomeCard, { backgroundColor: '#09090b', borderColor: '#27272a' }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[dashStyles.welcomeSub, { color: '#a1a1aa' }]}>STUDENT PORTAL</Text>
                <View style={[dashStyles.pillTag, { backgroundColor: '#18181b', borderColor: '#27272a' }]}>
                  <Text style={[dashStyles.pillTagText, { color: '#ffffff' }]}>ENROLLED</Text>
                </View>
              </View>

              <Text style={[dashStyles.studentName, { color: '#ffffff', marginTop: 2 }]}>
                {profile.name || profile.roll_number || 'Student'}
              </Text>

              <View style={dashStyles.studentMetaPill}>
                <Ionicons name="person-circle-outline" size={scale(11)} color="#a1a1aa" />
                <Text style={[dashStyles.studentMetaText, { color: '#a1a1aa' }]}>
                  {profile.branch ? `${profile.branch}` : 'STUDENT'}
                  {profile.semester ? ` • Sem ${profile.semester}` : ''}
                  {profile.section ? ` • Sec ${profile.section}` : ''}
                  {profile.roll_number ? ` • ${profile.roll_number}` : ''}
                </Text>
              </View>
            </View>

            {/* Quick Metrics */}
            <View style={dashStyles.statsRow}>
              <TouchableOpacity
                style={[dashStyles.statCard, { backgroundColor: '#09090b', borderColor: isAttendanceShort ? '#ef4444' : '#27272a' }]}
                activeOpacity={0.7}
                onPress={() => navigateTo('attendance')}
              >
                <Text style={[dashStyles.statLabel, { color: '#a1a1aa' }]}>Attendance</Text>
                <Text style={[dashStyles.statValue, { color: isAttendanceShort ? '#ef4444' : '#ffffff' }]}>
                  {attendance.overallPercentage}%
                </Text>
                <Text style={[dashStyles.statSub, { color: '#71717a' }]}>
                  {attendance.attendedClasses}/{attendance.totalClasses} Classes
                </Text>
              </TouchableOpacity>

              {/* Exact CGPA or Midterm Status from Database */}
              <TouchableOpacity
                style={[dashStyles.statCard, { backgroundColor: '#09090b', borderColor: '#27272a' }]}
                activeOpacity={0.7}
                onPress={() => navigateTo('academics')}
              >
                <Text style={[dashStyles.statLabel, { color: '#a1a1aa' }]}>
                  {academics.cgpa !== '--' ? 'CGPA' : 'Midterm'}
                </Text>
                <Text style={[dashStyles.statValue, { color: '#ffffff' }]}>
                  {academics.cgpa !== '--'
                    ? academics.cgpa
                    : academics.midtermMarks.length > 0
                    ? `${academics.midtermMarks.length} Subjects`
                    : '--'}
                </Text>
                <Text style={[dashStyles.statSub, { color: '#71717a' }]}>
                  {academics.cgpa !== '--'
                    ? `SGPA: ${academics.sgpa}`
                    : academics.midtermMarks.length > 0
                    ? 'Evaluated'
                    : 'No Results'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Fees Strip */}
            <TouchableOpacity
              style={[dashStyles.feeBanner, { backgroundColor: '#09090b', borderColor: '#27272a' }]}
              activeOpacity={0.7}
              onPress={() => navigateTo('fees')}
            >
              <View>
                <Text style={[dashStyles.feeLabel, { color: '#a1a1aa' }]}>Academic Dues</Text>
                <Text style={[dashStyles.feeValue, { color: '#ffffff' }]}>
                  {isFeesDue ? `₹${(fees?.totalDue || 0).toLocaleString()} Due` : 'No Pending Dues'}
                </Text>
              </View>
              <View style={[dashStyles.badgePaid, { backgroundColor: '#18181b', borderColor: '#27272a' }]}>
                <Text style={[dashStyles.badgePaidText, { color: isFeesDue ? '#ef4444' : '#10b981' }]}>
                  {isFeesDue ? 'DUE' : 'CLEARED'}
                </Text>
              </View>
            </TouchableOpacity>

            {/* Modules Grid */}
            <View style={dashStyles.sectionHeader}>
              <Text style={[dashStyles.sectionTitle, { color: '#ffffff' }]}>Academic Modules</Text>
            </View>
            <View style={dashStyles.moduleGrid}>
              {[
                { id: 'academics', title: 'Academics', icon: 'school-outline' },
                { id: 'attendance', title: 'Attendance', icon: 'stats-chart-outline' },
                { id: 'timetable', title: 'Timetable', icon: 'calendar-outline' },
                { id: 'fees', title: 'Fee Ledger', icon: 'card-outline' },
              ].map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={[dashStyles.moduleCard, { backgroundColor: '#09090b', borderColor: '#27272a' }]}
                  activeOpacity={0.7}
                  onPress={() => navigateTo(m.id)}
                >
                  <View style={[dashStyles.moduleIconWrapper, { backgroundColor: '#18181b', borderColor: '#27272a' }]}>
                    <Ionicons name={m.icon} size={scale(14)} color="#ffffff" />
                  </View>
                  <Text style={[dashStyles.moduleCardTitle, { color: '#ffffff' }]}>{m.title}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Notices List */}
            <View style={[dashStyles.sectionHeader, { marginTop: scale(10) }]}>
              <Text style={[dashStyles.sectionTitle, { color: '#ffffff' }]}>Circulars</Text>
              <TouchableOpacity onPress={() => navigateTo('announcements')}>
                <Text style={{ fontSize: scale(9.5), fontWeight: '700', color: '#a1a1aa' }}>View All</Text>
              </TouchableOpacity>
            </View>

            {notices.length > 0 ? (
              notices.slice(0, 2).map((item, idx) => (
                <TouchableOpacity
                  key={item.id || idx}
                  style={[dashStyles.noticeCard, { backgroundColor: '#09090b', borderColor: '#27272a' }]}
                  activeOpacity={0.7}
                  onPress={() => navigateTo('announcements')}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={dashStyles.noticeBadge}>{item.target_audience || 'ALL'}</Text>
                    <Text style={dashStyles.noticeDate}>{item.posted_time_ago || 'Recent'}</Text>
                  </View>
                  <Text style={dashStyles.noticeTitle}>{item.title}</Text>
                  <Text numberOfLines={2} style={dashStyles.noticeDesc}>
                    {item.content || 'Campus announcement.'}
                  </Text>
                </TouchableOpacity>
              ))
            ) : (
              <View style={[dashStyles.emptyNoticeCard, { backgroundColor: '#09090b', borderColor: '#27272a' }]}>
                <Ionicons name="notifications-off-outline" size={scale(16)} color="#71717a" />
                <Text style={{ color: '#71717a', fontSize: scale(10.5), marginTop: 2 }}>No circulars published</Text>
              </View>
            )}
          </>
        );
    }
  };

  return (
    <View style={[dashStyles.safeArea, { backgroundColor: '#000000', paddingTop: topInset }]}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />

      {/* Top Header */}
      <View style={[dashStyles.topBar, { backgroundColor: '#09090b', borderBottomColor: '#27272a' }]}>
        <TouchableOpacity style={dashStyles.collegeBranding} activeOpacity={0.8} onPress={() => navigateTo('home')}>
          <View style={dashStyles.collegeNameRow}>
            <Text style={[dashStyles.collegeNameBold, { color: '#ffffff' }]}>Techno NJR</Text>
            <View style={[dashStyles.collegeTagBadge, { backgroundColor: '#18181b', borderColor: '#27272a' }]}>
              <Text style={[dashStyles.collegeTagText, { color: '#a1a1aa' }]}>STUDENT</Text>
            </View>
          </View>
          <Text style={[dashStyles.collegeSubtitle, { color: '#71717a' }]}>STUDENT PORTAL</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[dashStyles.bellButton, { backgroundColor: '#09090b', borderColor: '#27272a' }]}
          activeOpacity={0.7}
          onPress={() => setNotifModalOpen(true)}
        >
          <Ionicons name="notifications-outline" size={scale(17)} color="#ffffff" />
          {notices.length > 0 && <View style={[dashStyles.unreadDot, { backgroundColor: '#ffffff' }]} />}
        </TouchableOpacity>
      </View>

      {/* Main Body */}
      <View style={{ flex: 1 }}>
        <Animated.View style={{ flex: 1, opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
          <ScrollView
            contentContainerStyle={dashStyles.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#ffffff" />}
          >
            {renderActiveScreen()}
          </ScrollView>
        </Animated.View>
      </View>

      {/* Bottom Nav */}
      <View style={[dashStyles.bottomNav, { backgroundColor: '#09090b', borderTopColor: '#27272a', paddingBottom: bottomInset }]}>
        {[
          { id: 'home', label: 'Home', icon: 'home-outline', active: 'home' },
          { id: 'attendance', label: 'Attendance', icon: 'stats-chart-outline', active: 'stats-chart' },
          { id: 'academics', label: 'Academics', icon: 'book-outline', active: 'book' },
          { id: 'announcements', label: 'Announce', icon: 'megaphone-outline', active: 'megaphone' },
          { id: 'profile', label: 'Profile', icon: 'person-outline', active: 'person' },
        ].map((tab) => {
          const isActive = currentView === tab.id;
          const color = isActive ? '#ffffff' : '#71717a';
          return (
            <TouchableOpacity
              key={tab.id}
              style={dashStyles.navItem}
              onPress={() => navigateTo(tab.id)}
              activeOpacity={0.7}
            >
              <Ionicons name={isActive ? tab.active : tab.icon} size={scale(17)} color={color} />
              <Text style={[dashStyles.navLabel, { color }, isActive && dashStyles.navLabelActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Notifications Modal */}
      <Modal
        visible={notifModalOpen}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setNotifModalOpen(false)}
      >
        <View style={dashStyles.modalBackdrop}>
          <View style={dashStyles.modalContainer}>
            <View style={dashStyles.modalHeader}>
              <Text style={dashStyles.modalTitle}>Announcements ({notices.length})</Text>
              <TouchableOpacity onPress={() => setNotifModalOpen(false)} style={dashStyles.closeBtn}>
                <Ionicons name="close" size={scale(15)} color="#ffffff" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: scale(280) }} showsVerticalScrollIndicator={false}>
              {notices.length > 0 ? (
                notices.map((n, i) => (
                  <View key={n.id || i} style={dashStyles.notifItem}>
                    <Text style={dashStyles.notifTag}>{n.target_audience || 'ALL'}</Text>
                    <Text style={dashStyles.notifItemTitle}>{n.title}</Text>
                    <Text style={dashStyles.notifItemDesc}>{n.content}</Text>
                  </View>
                ))
              ) : (
                <View style={{ paddingVertical: scale(18), alignItems: 'center' }}>
                  <Text style={{ color: '#71717a', fontSize: scale(10.5) }}>No circulars found</Text>
                </View>
              )}
            </ScrollView>

            <TouchableOpacity style={dashStyles.viewAllBtn} onPress={() => { setNotifModalOpen(false); navigateTo('announcements'); }}>
              <Text style={dashStyles.viewAllBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const dashStyles = StyleSheet.create({
  safeArea: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: scale(14),
    paddingVertical: scale(8),
    borderBottomWidth: 1,
  },
  collegeBranding: { flex: 1 },
  collegeNameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  collegeNameBold: { fontSize: scale(14), fontWeight: '900', letterSpacing: 0.5 },
  collegeTagBadge: { paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 4, borderWidth: 1 },
  collegeTagText: { fontSize: scale(7.5), fontWeight: '800' },
  collegeSubtitle: { fontSize: scale(8.5), marginTop: 1, fontWeight: '600', letterSpacing: 0.4 },
  bellButton: {
    width: scale(30),
    height: scale(30),
    borderRadius: scale(15),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: scale(5),
    height: scale(5),
    borderRadius: scale(2.5),
  },
  scrollContent: {
    paddingHorizontal: scale(14),
    paddingTop: scale(10),
    paddingBottom: scale(24),
  },
  welcomeCard: {
    borderRadius: 8,
    borderWidth: 1.2,
    padding: scale(10),
    marginBottom: scale(8),
  },
  welcomeSub: { fontSize: scale(8.5), fontWeight: '800', letterSpacing: 0.6 },
  pillTag: { paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 4, borderWidth: 1 },
  pillTagText: { fontSize: scale(7.5), fontWeight: '800' },
  studentName: { fontSize: scale(16), fontWeight: '900' },
  studentMetaPill: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  studentMetaText: { fontSize: scale(10.5), fontWeight: '500' },
  statsRow: { flexDirection: 'row', gap: scale(8), marginBottom: scale(8) },
  statCard: { flex: 1, borderRadius: 8, borderWidth: 1.2, padding: scale(9) },
  statValue: { fontSize: scale(15), fontWeight: '900', marginTop: 1 },
  statLabel: { fontSize: scale(9.5), fontWeight: '700' },
  statSub: { fontSize: scale(8.5), marginTop: 1 },
  feeBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1.2,
    padding: scale(9),
    marginBottom: scale(8),
  },
  feeLabel: { fontSize: scale(9), fontWeight: '700' },
  feeValue: { fontSize: scale(12), fontWeight: '900', marginTop: 1 },
  badgePaid: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
  badgePaidText: { fontSize: scale(8), fontWeight: '800' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: scale(5),
    marginTop: 2,
  },
  sectionTitle: { fontSize: scale(10), fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  moduleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: scale(6) },
  moduleCard: {
    width: '48.8%',
    borderRadius: 8,
    borderWidth: 1.2,
    padding: scale(8),
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  moduleIconWrapper: {
    width: scale(26),
    height: scale(26),
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moduleCardTitle: { fontSize: scale(10.5), fontWeight: '700', flex: 1 },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: scale(5),
    borderTopWidth: 1,
  },
  navItem: {
    alignItems: 'center',
    paddingVertical: 1,
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  navLabel: { fontSize: scale(8.5), fontWeight: '600', marginTop: 2 },
  navLabelActive: { fontWeight: '800' },
  noticeCard: { borderRadius: 8, borderWidth: 1, padding: scale(8), marginBottom: scale(5) },
  noticeBadge: { fontSize: scale(7.5), fontWeight: '800', color: '#a1a1aa' },
  noticeDate: { fontSize: scale(8.5), color: '#71717a' },
  noticeTitle: { fontSize: scale(11.5), fontWeight: '700', color: '#ffffff', marginTop: 2 },
  noticeDesc: { fontSize: scale(10), color: '#a1a1aa', marginTop: 1 },
  emptyNoticeCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: scale(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scale(14),
  },
  modalContainer: {
    backgroundColor: '#09090b',
    borderRadius: 8,
    padding: scale(12),
    borderWidth: 1.2,
    borderColor: '#27272a',
    width: '100%',
    maxWidth: 340,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: scale(8),
    paddingBottom: scale(5),
    borderBottomWidth: 1,
    borderBottomColor: '#27272a',
  },
  modalTitle: { fontSize: scale(12), fontWeight: '800', color: '#ffffff' },
  closeBtn: {
    width: scale(22),
    height: scale(22),
    borderRadius: scale(11),
    backgroundColor: '#18181b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifItem: {
    backgroundColor: '#121215',
    borderRadius: 6,
    padding: scale(7),
    marginBottom: scale(5),
    borderWidth: 1,
    borderColor: '#27272a',
  },
  notifTag: { fontSize: scale(7.5), fontWeight: '800', color: '#a1a1aa' },
  notifItemTitle: { fontSize: scale(10.5), fontWeight: '700', color: '#ffffff' },
  notifItemDesc: { fontSize: scale(9.5), color: '#a1a1aa', marginTop: 1 },
  viewAllBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    paddingVertical: scale(7),
    borderRadius: 5,
    marginTop: scale(6),
  },
  viewAllBtnText: { color: '#000000', fontSize: scale(10.5), fontWeight: '800' },
});

export default StudentDashboardScreen;