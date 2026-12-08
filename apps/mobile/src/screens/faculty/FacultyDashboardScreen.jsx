import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ScrollView,
  StatusBar,
  Text,
  TouchableOpacity,
  View,
  Animated,
  ActivityIndicator,
  StyleSheet,
  RefreshControl,
  Modal,
  Dimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BASE_URL } from '../../config/apiConfig';

import { FacultyAllocationsPanel } from './FacultyAllocationsPanel';
import { FacultyPunchAttendancePanel } from './FacultyPunchAttendancePanel';
import { FacultyAttendanceHistoryPanel } from './FacultyAttendanceHistoryPanel';
import { FacultyDiscoverPanel } from './FacultyDiscoverPanel';
import { FacultyAnnouncementsPanel } from './FacultyAnnouncementsPanel';
import { FacultyProfilePanel } from './FacultyProfilePanel';
import { FacultyTimetablePanel } from './FacultyTimetablePanel';

const { width } = Dimensions.get('window');
const isSmallDevice = width < 380;
const scale = (size) => (isSmallDevice ? Math.round(size * 0.92) : size);
const EMPTY_USER = {};

export const FacultyDashboardScreen = ({
  onLogout,
  isDarkMode = true,
  setIsDarkMode,
  authPayload,
  userData,
  token,
  facultyId,
  user: userProp,
}) => {
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? 24 : 12);
  const bottomInset = Math.max(insets.bottom, 12);

  const user = authPayload?.user || authPayload || userData || userProp || EMPTY_USER;
  const authToken = token || authPayload?.access_token || authPayload?.token || user?.token;

  const [currentView, setCurrentView] = useState('classes');
  const [selectedClassForPunch, setSelectedClassForPunch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [assignedClasses, setAssignedClasses] = useState([]);
  const [facultyProfile, setFacultyProfile] = useState(null);
  const [resolvedFacultyId, setResolvedFacultyId] = useState(null);
  const [recentNotices, setRecentNotices] = useState([]);
  const [noticesModalVisible, setNoticesModalVisible] = useState(false);
  const [connectionError, setConnectionError] = useState('');

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  const theme = {
    cardBg: '#09090b',
    border: '#27272a',
    text: '#ffffff',
    subText: '#a1a1aa',
    tagBg: '#18181b',
  };

  const debug = (label, value) => {
    console.log(`[FACULTY DASHBOARD DEBUG] >>> ${label}:`, value);
  };

  const fetchFreshData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setConnectionError('');

    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    };

    try {
      // 1. STEP 1: AUTHENTICATE & GET /auth/me
      let meData = null;
      try {
        const meUrl = `${BASE_URL}/api/v1/auth/me`;
        debug('GET /auth/me URL', meUrl);
        const meRes = await fetch(meUrl, { headers });
        debug('/auth/me Status', meRes.status);
        if (meRes.ok) {
          meData = await meRes.json();
          debug('/auth/me Payload', meData);
        } else {
          debug('/auth/me Failed Response', await meRes.text());
        }
      } catch (err) {
        debug('/auth/me Network Exception', err?.message || err);
      }

      // users.id (Authentication UUID) & employee identifier
      const authenticatedUserUuid = meData?.id || user?.id || null;
      const employeeIdentifier = meData?.identifier || user?.identifier || null;
      debug('Auth User UUID (users.id)', authenticatedUserUuid);
      debug('Employee Identifier', employeeIdentifier);

      const lookupId = authenticatedUserUuid || employeeIdentifier;
      if (!lookupId) {
        setFacultyProfile(null);
        setAssignedClasses([]);
        setRecentNotices([]);
        setConnectionError('Faculty login identity missing from token.');
        return;
      }

      // 2. STEP 2: RESOLVE PROFILE & GET FACULTY TABLE UUID
      let profileData = null;
      const profileEndpoints = [
        `${BASE_URL}/api/v1/faculty/profile/${lookupId}`,
        `${BASE_URL}/api/v1/profile/${lookupId}`,
      ];

      for (const pUrl of profileEndpoints) {
        try {
          debug('Attempting Profile URL', pUrl);
          const pRes = await fetch(pUrl, { headers });
          debug(`Profile Status from ${pUrl}`, pRes.status);
          if (pRes.ok) {
            const rawJson = await pRes.json();
            profileData = rawJson?.data || rawJson?.profile || rawJson;
            debug('Resolved Profile Data from Backend', profileData);
            break;
          }
        } catch (e) {
          debug('Profile Request Exception', e?.message || e);
        }
      }

      // actual faculty.id UUID (Used for allocations, timetable, attendance)
      const actualFacultyUuid =
        profileData?.id ||
        profileData?.fac_id ||
        profileData?.faculty_id ||
        meData?.faculty_id ||
        meData?.faculty_user_id ||
        authenticatedUserUuid;

      setResolvedFacultyId(actualFacultyUuid);
      debug('Final Resolved Faculty UUID (faculty.id)', actualFacultyUuid);

      const finalProfile = {
        id: actualFacultyUuid,
        faculty_id: actualFacultyUuid,
        user_id: profileData?.user_id || authenticatedUserUuid,
        full_name: profileData?.full_name || meData?.full_name || null,
        employee_code: profileData?.employee_code || employeeIdentifier || null,
        department_code: profileData?.department_code || meData?.department_code || null,
        designation: profileData?.designation || null,
        email: profileData?.email || meData?.email || null,
        mobile_number: profileData?.mobile_number || null,
      };

      setFacultyProfile(finalProfile);

      // 3. STEP 3: FETCH TEACHING ALLOCATIONS
      let allocations = [];
      if (actualFacultyUuid) {
        const allocEndpoints = [
          `${BASE_URL}/api/v1/faculty/allocations/${actualFacultyUuid}`,
          `${BASE_URL}/api/v1/allocations/${actualFacultyUuid}`,
        ];

        for (const aUrl of allocEndpoints) {
          try {
            debug('GET Allocations URL', aUrl);
            const aRes = await fetch(aUrl, { headers });
            debug(`Allocations Status from ${aUrl}`, aRes.status);
            if (aRes.ok) {
              const aJson = await aRes.json();
              const list = Array.isArray(aJson) ? aJson : aJson?.allocations || aJson?.items || aJson?.data || [];
              if (Array.isArray(list)) {
                allocations = list;
                debug('Allocations Received Count', allocations.length);
                break;
              }
            }
          } catch (e) {
            debug('Allocations Request Exception', e?.message || e);
          }
        }
      }

      setAssignedClasses(allocations);

      // 4. STEP 4: FETCH ANNOUNCEMENTS
      try {
        const notEndpoints = [
          `${BASE_URL}/api/v1/faculty/announcements`,
          `${BASE_URL}/api/v1/announcements`,
        ];

        for (const nUrl of notEndpoints) {
          const nRes = await fetch(nUrl, { headers });
          if (nRes.ok) {
            const nJson = await nRes.json();
            const nList = Array.isArray(nJson) ? nJson : nJson?.announcements || nJson?.items || nJson?.data || [];
            setRecentNotices(Array.isArray(nList) ? nList : []);
            debug('Announcements Count', nList.length);
            break;
          }
        }
      } catch (e) {
        debug('Announcements Request Exception', e?.message || e);
      }
    } catch (err) {
      console.warn('[FACULTY DASHBOARD DEBUG] Global Exception:', err);
      setConnectionError(err?.message || 'Unable to connect to server.');
    } finally {
      if (!silent) setLoading(false);
      setRefreshing(false);
    }
  }, [authToken, user]);

  useEffect(() => {
    fetchFreshData(false);
  }, [fetchFreshData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchFreshData(true);
  };

  const navigateTo = (viewId) => {
    if (currentView === viewId && !selectedClassForPunch) return;
    debug('Navigating To', viewId);

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 80,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(slideAnim, {
        toValue: 6,
        duration: 80,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start(() => {
      setSelectedClassForPunch(null);
      setCurrentView(viewId);
      slideAnim.setValue(-6);
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 150,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ]).start();
    });
  };

  const handleSelectClass = (cls) => {
    if (!cls) return;
    debug('Selected Allocation Class for Rollcall', cls);
    setSelectedClassForPunch(cls);
  };

  const renderActiveScreen = () => {
    if (selectedClassForPunch) {
      return (
        <FacultyPunchAttendancePanel
          selectedClass={selectedClassForPunch}
          onBack={() => {
            setSelectedClassForPunch(null);
            fetchFreshData(true);
          }}
          theme={theme}
          token={authToken}
          facultyId={resolvedFacultyId}
        />
      );
    }

    switch (currentView) {
      case 'timetable':
        return (
          <FacultyTimetablePanel
            onBack={() => navigateTo('classes')}
            theme={theme}
            profile={facultyProfile}
            token={authToken}
            facultyId={resolvedFacultyId}
          />
        );

      case 'rollcall':
        return (
          <View>
            <View style={{ marginBottom: scale(10) }}>
              <Text style={{ fontSize: scale(14), fontWeight: '800', color: theme.text }}>
                Mark Attendance
              </Text>
              <Text style={{ fontSize: scale(10), color: theme.subText, marginTop: 1 }}>
                Choose an allocated batch below to take roll call
              </Text>
            </View>

            <FacultyAllocationsPanel
              allocations={assignedClasses}
              onSelectClass={handleSelectClass}
              theme={theme}
            />

            <View style={{ marginTop: scale(14) }}>
              <Text style={{ fontSize: scale(11.5), fontWeight: '800', color: theme.text, marginBottom: scale(4) }}>
                Recent Attendance Sessions
              </Text>
              <FacultyAttendanceHistoryPanel
                theme={theme}
                token={authToken}
                facultyId={resolvedFacultyId}
                onSessionModified={() => fetchFreshData(true)}
              />
            </View>
          </View>
        );

      case 'discover':
        return (
          <FacultyDiscoverPanel
            theme={theme}
            token={authToken}
            facultyId={resolvedFacultyId}
            user={facultyProfile}
          />
        );

      case 'broadcast':
        return (
          <FacultyAnnouncementsPanel
            theme={theme}
            facultyProfile={facultyProfile}
            token={authToken}
            facultyId={resolvedFacultyId}
            onBack={() => navigateTo('classes')}
          />
        );

      case 'profile':
        return (
          <FacultyProfilePanel
            profile={facultyProfile}
            token={authToken}
            onLogout={onLogout}
            isDarkMode={isDarkMode}
            setIsDarkMode={setIsDarkMode}
            theme={theme}
          />
        );

      case 'classes':
      default:
        return (
          <>
            {/* FACULTY HEADER CARD */}
            <View style={[facStyles.welcomeCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[facStyles.welcomeSub, { color: theme.subText }]}>FACULTY DESK</Text>
                <View style={[facStyles.pillTag, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
                  <Text style={[facStyles.pillTagText, { color: theme.text }]}>ACTIVE</Text>
                </View>
              </View>

              <Text style={[facStyles.facultyName, { color: theme.text, marginTop: 4 }]}>
                {facultyProfile?.full_name || '--'}
              </Text>

              <View style={facStyles.metaRow}>
                <Ionicons name="briefcase-outline" size={scale(11)} color={theme.subText} />
                <Text style={[facStyles.metaText, { color: theme.subText }]}>
                  {facultyProfile?.designation || '--'}
                  {facultyProfile?.employee_code ? ` • ${facultyProfile.employee_code}` : ''}
                  {facultyProfile?.department_code ? ` (${facultyProfile.department_code})` : ''}
                </Text>
              </View>
            </View>

            {/* QUICK STATS */}
            <View style={facStyles.statsRow}>
              <TouchableOpacity
                style={[facStyles.statCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
                activeOpacity={0.7}
                onPress={() => navigateTo('rollcall')}
              >
                <View style={facStyles.statIconRow}>
                  <Ionicons name="checkbox-outline" size={scale(15)} color={theme.text} />
                  <Text style={[facStyles.statValue, { color: theme.text }]}>
                    {assignedClasses.length}
                  </Text>
                </View>
                <Text style={[facStyles.statLabel, { color: theme.text }]}>Assigned Batches</Text>
                <Text style={[facStyles.statSub, { color: theme.subText }]}>Mark Attendance ↗</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[facStyles.statCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
                activeOpacity={0.7}
                onPress={() => navigateTo('timetable')}
              >
                <View style={facStyles.statIconRow}>
                  <Ionicons name="calendar-outline" size={scale(15)} color={theme.text} />
                  <Text style={[facStyles.statValue, { color: theme.text }]}>Routine</Text>
                </View>
                <Text style={[facStyles.statLabel, { color: theme.text }]}>Timetable</Text>
                <Text style={[facStyles.statSub, { color: theme.subText }]}>View Schedule ↗</Text>
              </TouchableOpacity>
            </View>

            {connectionError ? (
              <View style={facStyles.errorBox}>
                <Ionicons name="alert-circle-outline" size={scale(14)} color="#f87171" />
                <Text style={facStyles.errorText}>{connectionError}</Text>
              </View>
            ) : null}

            {/* TEACHING ALLOCATIONS */}
            <View style={facStyles.sectionHeaderRow}>
              <Text style={[facStyles.sectionTitle, { color: theme.text }]}>
                TEACHING ALLOCATIONS ({assignedClasses.length})
              </Text>
            </View>

            <FacultyAllocationsPanel
              allocations={assignedClasses}
              onSelectClass={handleSelectClass}
              theme={theme}
            />

            {/* ATTENDANCE HISTORY SECTION */}
            <View style={{ marginTop: scale(10) }}>
              <FacultyAttendanceHistoryPanel
                theme={theme}
                token={authToken}
                facultyId={resolvedFacultyId}
                onSessionModified={() => fetchFreshData(true)}
              />
            </View>

            {/* BROADCAST BANNER */}
            <TouchableOpacity
              style={[facStyles.broadcastBanner, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
              activeOpacity={0.7}
              onPress={() => navigateTo('broadcast')}
            >
              <View style={{ flex: 1, paddingRight: 6 }}>
                <Text style={[facStyles.broadcastTitle, { color: theme.text }]}>Broadcast Announcement</Text>
                <Text style={[facStyles.broadcastSub, { color: theme.subText }]}>
                  Post circular to students and guardians
                </Text>
              </View>
              <View style={[facStyles.actionRoundBtn, { backgroundColor: theme.text }]}>
                <Ionicons name="megaphone-outline" size={scale(13)} color={theme.cardBg} />
              </View>
            </TouchableOpacity>
          </>
        );
    }
  };

  return (
    <View style={[facStyles.safeArea, { backgroundColor: '#000000', paddingTop: topInset }]}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />

      {/* TOP HEADER */}
      <View style={[facStyles.topBar, { backgroundColor: '#09090b', borderBottomColor: '#27272a' }]}>
        <TouchableOpacity style={facStyles.collegeBranding} activeOpacity={0.8} onPress={() => navigateTo('classes')}>
          <View style={facStyles.collegeNameRow}>
            <Text style={[facStyles.collegeNameBold, { color: '#ffffff' }]}>TECHNO NJR</Text>
            <View style={[facStyles.collegeTagBadge, { backgroundColor: '#18181b', borderColor: '#27272a' }]}>
              <Text style={[facStyles.collegeTagText, { color: '#a1a1aa' }]}>FACULTY</Text>
            </View>
          </View>
          <Text style={[facStyles.collegeSubtitle, { color: '#71717a' }]}>ACADEMIC PORTAL</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[facStyles.bellButton, { backgroundColor: '#09090b', borderColor: '#27272a' }]}
          activeOpacity={0.7}
          onPress={() => {
            fetchFreshData(true);
            setNoticesModalVisible(true);
          }}
        >
          <Ionicons name="notifications-outline" size={scale(16)} color="#ffffff" />
          {recentNotices.length > 0 && <View style={facStyles.unreadDot} />}
        </TouchableOpacity>
      </View>

      {/* SCROLLABLE MAIN CONTENT */}
      <View style={{ flex: 1 }}>
        {loading ? (
          <View style={facStyles.loaderContainer}>
            <ActivityIndicator size="small" color="#ffffff" />
            <Text style={{ marginTop: 6, color: '#71717a', fontSize: scale(10.5) }}>
              Syncing Faculty Records...
            </Text>
          </View>
        ) : (
          <Animated.View style={{ flex: 1, opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
            <ScrollView
              contentContainerStyle={facStyles.scrollContent}
              showsVerticalScrollIndicator={false}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#ffffff" />}
            >
              {renderActiveScreen()}
            </ScrollView>
          </Animated.View>
        )}
      </View>

      {/* BOTTOM NAVIGATION */}
      <View style={[facStyles.bottomNav, { backgroundColor: '#09090b', borderTopColor: '#27272a', paddingBottom: bottomInset }]}>
        {[
          { id: 'classes', label: 'Classes', icon: 'grid-outline', active: 'grid' },
          { id: 'rollcall', label: 'Roll Call', icon: 'checkbox-outline', active: 'checkbox' },
          { id: 'discover', label: 'Discover', icon: 'search-outline', active: 'search' },
          { id: 'broadcast', label: 'Broadcast', icon: 'megaphone-outline', active: 'megaphone' },
          { id: 'profile', label: 'Profile', icon: 'person-outline', active: 'person' },
        ].map((tab) => {
          const isActive = currentView === tab.id && !selectedClassForPunch;
          const color = isActive ? '#ffffff' : '#71717a';

          return (
            <TouchableOpacity
              key={tab.id}
              style={facStyles.navItem}
              onPress={() => navigateTo(tab.id)}
              activeOpacity={0.7}
            >
              <Ionicons name={isActive ? tab.active : tab.icon} size={scale(16)} color={color} />
              <Text style={[facStyles.navLabel, { color }, isActive && facStyles.navLabelActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* NOTICES MODAL */}
      <Modal
        visible={noticesModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setNoticesModalVisible(false)}
      >
        <View style={facStyles.modalOverlay}>
          <TouchableOpacity
            style={facStyles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setNoticesModalVisible(false)}
          />
          <View style={[facStyles.modalCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
            <View style={[facStyles.modalHeader, { borderBottomColor: theme.border }]}>
              <Text style={[facStyles.modalTitle, { color: theme.text }]}>
                Circulars ({recentNotices.length})
              </Text>
              <TouchableOpacity onPress={() => setNoticesModalVisible(false)} style={{ padding: 2 }}>
                <Ionicons name="close" size={scale(15)} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 280 }} showsVerticalScrollIndicator={false}>
              {recentNotices.length === 0 ? (
                <View style={{ paddingVertical: 18, alignItems: 'center' }}>
                  <Text style={{ color: theme.subText, fontSize: scale(11) }}>No circulars published.</Text>
                </View>
              ) : (
                <View style={{ gap: 6 }}>
                  {recentNotices.map((n, idx) => (
                    <View
                      key={n.id || idx}
                      style={[facStyles.noticeItem, { backgroundColor: theme.tagBg, borderColor: theme.border }]}
                    >
                      <Text style={[facStyles.noticeTitleText, { color: theme.text }]} numberOfLines={1}>
                        {n.title || 'Announcement'}
                      </Text>
                      <Text style={[facStyles.noticeBodyText, { color: theme.subText }]} numberOfLines={2}>
                        {n.content || ''}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>

            <TouchableOpacity
              style={[facStyles.closeBtn, { backgroundColor: theme.text }]}
              activeOpacity={0.85}
              onPress={() => setNoticesModalVisible(false)}
            >
              <Text style={[facStyles.closeBtnText, { color: theme.cardBg }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const facStyles = StyleSheet.create({
  safeArea: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  collegeBranding: { flex: 1 },
  collegeNameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  collegeNameBold: { fontSize: 13.5, fontWeight: '900', letterSpacing: 0.5 },
  collegeTagBadge: { paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 4, borderWidth: 1 },
  collegeTagText: { fontSize: 8, fontWeight: '800' },
  collegeSubtitle: { fontSize: 8.5, marginTop: 1, fontWeight: '600', letterSpacing: 0.4 },
  bellButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#ffffff',
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 22,
  },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  welcomeCard: {
    borderRadius: 8,
    borderWidth: 1.2,
    padding: 11,
    marginBottom: 8,
  },
  welcomeSub: { fontSize: 8.5, fontWeight: '800', letterSpacing: 0.6 },
  pillTag: { paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 4, borderWidth: 1 },
  pillTagText: { fontSize: 8, fontWeight: '800' },
  facultyName: { fontSize: 15, fontWeight: '900' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  metaText: { fontSize: 10.5, fontWeight: '500' },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  statCard: { flex: 1, borderRadius: 8, borderWidth: 1.2, padding: 9 },
  statIconRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statValue: { fontSize: 14, fontWeight: '900' },
  statLabel: { fontSize: 10, fontWeight: '700', marginTop: 3 },
  statSub: { fontSize: 8.5, marginTop: 1 },
  sectionHeaderRow: { marginBottom: 6, marginTop: 2 },
  sectionTitle: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.5 },
  broadcastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 8,
    borderWidth: 1.2,
    padding: 9,
    marginTop: 8,
  },
  broadcastTitle: { fontSize: 11, fontWeight: '800' },
  broadcastSub: { fontSize: 9, marginTop: 1 },
  actionRoundBtn: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 5,
    borderTopWidth: 1,
  },
  navItem: {
    alignItems: 'center',
    paddingVertical: 1,
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  navLabel: { fontSize: 9, fontWeight: '600', marginTop: 2 },
  navLabelActive: { fontWeight: '800' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 9,
    marginBottom: 9,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.3)',
    backgroundColor: 'rgba(248,113,113,0.08)',
  },
  errorText: { color: '#f87171', fontSize: 10, flex: 1 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  modalBackdrop: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  modalCard: { width: '100%', maxWidth: 340, borderRadius: 8, borderWidth: 1.2, padding: 12 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 6,
    borderBottomWidth: 1,
    marginBottom: 8,
  },
  modalTitle: { fontSize: 12, fontWeight: '800' },
  noticeItem: { padding: 8, borderRadius: 6, borderWidth: 1 },
  noticeTitleText: { fontSize: 11, fontWeight: '800' },
  noticeBodyText: { fontSize: 9.5, marginTop: 2 },
  closeBtn: { paddingVertical: 7, borderRadius: 5, alignItems: 'center', marginTop: 8 },
  closeBtnText: { fontSize: 11, fontWeight: '800' },
});

export default FacultyDashboardScreen;