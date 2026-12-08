import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  ScrollView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BASE_URL } from '../../config/apiConfig';

export const FacultyAttendanceHistoryPanel = ({
  theme,
  token,
  facultyId,
  userId,
  onSessionModified,
}) => {
  const insets = useSafeAreaInsets();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Full Screen Edit States
  const [editingSession, setEditingSession] = useState(null);
  const [editingRecords, setEditingRecords] = useState([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const targetId = facultyId || userId;

  const fetchSessions = useCallback(async () => {
    if (!token || !targetId) {
      console.log('[History DEBUG] Missing token or targetId:', { token: Boolean(token), targetId });
      setLoading(false);
      return;
    }

    setLoading(true);
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    };

    const endpoints = [
      `${BASE_URL}/api/v1/faculty/attendance/sessions/${targetId}`,
      `${BASE_URL}/api/v1/attendance/sessions/${targetId}`,
    ];

    let liveSessions = [];

    for (const url of endpoints) {
      try {
        console.log('[History DEBUG] Fetching sessions from:', url);
        const res = await fetch(url, { headers });
        console.log(`[History DEBUG] Status (${url}):`, res.status);

        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data)
            ? data
            : data?.sessions || data?.items || data?.data || [];
          if (Array.isArray(list)) {
            console.log('[History DEBUG] Loaded sessions count:', list.length);
            liveSessions = list;
            break;
          }
        }
      } catch (e) {
        console.log('[History DEBUG] Fetch failed for:', url, e?.message || e);
      }
    }

    setSessions(liveSessions);
    setLoading(false);
  }, [token, targetId]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // Handle Full-Screen Edit Open
  const handleOpenEdit = async (session) => {
    setStatusMessage('');
    setEditingSession(session);
    setLoadingDetails(true);
    setEditingRecords([]);

    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    };

    const targetSessionId = session.session_id || session.id;
    console.log('[EditSession DEBUG] Opening session:', { targetSessionId, userId, facultyId });

    try {
      let parsedRecords = [];

      // Try Endpoints: 1. By Session ID, 2. By User ID (24h Recent), 3. By Faculty ID
      const detailUrls = [
        `${BASE_URL}/api/v1/faculty/attendance/session/${targetSessionId}`,
        `${BASE_URL}/api/v1/attendance/session/${targetSessionId}`,
        ...(userId ? [`${BASE_URL}/api/v1/faculty/attendance/session/${userId}`] : []),
        ...(facultyId ? [`${BASE_URL}/api/v1/faculty/attendance/session/${facultyId}`] : []),
      ];

      for (const url of detailUrls) {
        try {
          console.log('[EditSession DEBUG] Trying detail url:', url);
          const res = await fetch(url, { headers });
          console.log(`[EditSession DEBUG] Detail status (${url}):`, res.status);

          if (res.ok) {
            const data = await res.json();
            const rawList =
              data?.records ||
              data?.attendance ||
              data?.students ||
              (Array.isArray(data) ? data : []);

            if (Array.isArray(rawList) && rawList.length > 0) {
              console.log('[EditSession DEBUG] Extracted records from API:', rawList.length);
              parsedRecords = rawList.map((r, i) => ({
                student_id: r.student_id || r.id || null,
                roll_number: String(r.roll_number || r.roll_no || `Roll-${i + 1}`).trim(),
                full_name: r.full_name || r.name || r.student_name || `Student ${r.roll_number || i + 1}`,
                status: String(r.status || 'PRESENT').toUpperCase(),
              }));
              break;
            }
          }
        } catch (fetchErr) {
          console.log('[EditSession DEBUG] Detail fetch failed for:', url, fetchErr?.message);
        }
      }

      // Fallback 1: Agar session payload mein pehle se records maujood hon
      if (parsedRecords.length === 0) {
        const localList = session.records || session.attendance || session.students || [];
        if (Array.isArray(localList) && localList.length > 0) {
          console.log('[EditSession DEBUG] Using local session payload records:', localList.length);
          parsedRecords = localList.map((r, i) => ({
            student_id: r.student_id || r.id || null,
            roll_number: String(r.roll_number || r.roll_no || `Roll-${i + 1}`).trim(),
            full_name: r.full_name || r.name || r.student_name || `Student ${r.roll_number || i + 1}`,
            status: String(r.status || 'PRESENT').toUpperCase(),
          }));
        }
      }

      // Fallback 2: Students roster fetch karo class context se
      if (parsedRecords.length === 0 && session.section) {
        const dept = session.department_code || 'CSE';
        const sem = session.semester || 3;
        const sec = session.section;
        const sub = session.subject_code || 'CS301';
        const batch = session.batch || '2025-2029';
        const courseType = session.course_type || 'RTU_THEORY';

        const rosterUrl = `${BASE_URL}/api/v1/faculty/students?department_code=${encodeURIComponent(
          dept
        )}&semester=${encodeURIComponent(sem)}&batch=${encodeURIComponent(
          batch
        )}&section=${encodeURIComponent(sec)}&subject_code=${encodeURIComponent(
          sub
        )}&course_type=${encodeURIComponent(courseType)}`;

        console.log('[EditSession DEBUG] Fetching live roster fallback:', rosterUrl);
        const rosterRes = await fetch(rosterUrl, { headers }).catch(() => null);

        if (rosterRes && rosterRes.ok) {
          const rData = await rosterRes.json();
          const rList = Array.isArray(rData) ? rData : rData?.students || rData?.items || [];
          console.log('[EditSession DEBUG] Roster students fetched:', rList.length);
          parsedRecords = rList.map((st) => ({
            student_id: st.id || st.student_id || null,
            roll_number: String(st.roll_number).trim(),
            full_name: st.full_name || st.name,
            status: 'PRESENT',
          }));
        }
      }

      console.log('[EditSession DEBUG] Total records ready for editor:', parsedRecords.length);
      setEditingRecords(parsedRecords);
    } catch (e) {
      console.log('[EditSession DEBUG] Exception while loading details:', e);
      setStatusMessage('Error loading student records.');
    } finally {
      setLoadingDetails(false);
    }
  };

  const toggleStudentStatus = (roll) => {
    setEditingRecords((prev) =>
      prev.map((r) =>
        r.roll_number === roll
          ? { ...r, status: r.status === 'PRESENT' ? 'ABSENT' : 'PRESENT' }
          : r
      )
    );
  };

  const markAll = (status) => {
    setEditingRecords((prev) => prev.map((r) => ({ ...r, status })));
  };

  const handleSaveUpdatedAttendance = async () => {
    if (!editingSession || editingRecords.length === 0) return;
    setSavingEdit(true);
    setStatusMessage('');

    const targetSessionId = editingSession.session_id || editingSession.id;

    const payload = {
      records: editingRecords.map((r) => ({
        student_id: r.student_id,
        roll_number: r.roll_number,
        full_name: r.full_name,
        status: r.status,
      })),
    };

    console.log('[EditSession DEBUG] Saving payload:', JSON.stringify(payload));

    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    };

    // Endpoints for saving modifications
    const updateEndpoints = [
      `${BASE_URL}/api/v1/faculty/attendance/session/${targetSessionId}`,
      `${BASE_URL}/api/v1/attendance/session/${targetSessionId}`,
      ...(userId ? [`${BASE_URL}/api/v1/faculty/attendance/session/${userId}`] : []),
      ...(facultyId ? [`${BASE_URL}/api/v1/faculty/attendance/session/${facultyId}`] : []),
    ];

    let savedSuccessfully = false;
    let serverErrorMessage = '';

    for (const url of updateEndpoints) {
      try {
        console.log('[EditSession DEBUG] Sending PUT to:', url);
        const res = await fetch(url, {
          method: 'PUT',
          headers,
          body: JSON.stringify(payload),
        });
        console.log(`[EditSession DEBUG] PUT status (${url}):`, res.status);

        if (res.ok) {
          savedSuccessfully = true;
          break;
        } else {
          const errData = await res.json().catch(() => null);
          serverErrorMessage = errData?.detail || errData?.message || serverErrorMessage;
          console.log('[EditSession DEBUG] PUT failed:', errData);
        }
      } catch (putErr) {
        console.log('[EditSession DEBUG] Network exception calling PUT:', url, putErr?.message);
      }
    }

    if (savedSuccessfully) {
      setStatusMessage('Attendance updated successfully in database!');
      setTimeout(() => {
        setEditingSession(null);
        fetchSessions();
        if (onSessionModified) onSessionModified();
      }, 700);
    } else {
      setStatusMessage(serverErrorMessage || 'Failed to update attendance session.');
    }

    setSavingEdit(false);
  };

  const topInset = Math.max(insets.top, Platform.OS === 'android' ? 24 : 12);
  const bottomInset = Math.max(insets.bottom, 14);

  const presentCount = editingRecords.filter((r) => r.status === 'PRESENT').length;
  const absentCount = editingRecords.filter((r) => r.status === 'ABSENT').length;

  return (
    <View style={styles.historySectionWrapper}>
      {/* Attendance Logs List Header */}
      <View style={styles.sectionHeaderRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            ATTENDANCE LOGS
          </Text>
          <View style={[styles.badgeTag, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
            <Text style={[styles.badgeTagText, { color: theme.subText }]}>
              {sessions.length}
            </Text>
          </View>
        </View>

        <TouchableOpacity onPress={fetchSessions} style={{ padding: 4 }}>
          <Ionicons name="refresh-outline" size={15} color={theme.subText} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="small" color="#ffffff" />
          <Text style={{ color: theme.subText, fontSize: 11, marginTop: 6 }}>
            Loading records...
          </Text>
        </View>
      ) : sessions.length === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          <Ionicons name="calendar-outline" size={24} color={theme.subText} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>No Sessions Logged</Text>
          <Text style={[styles.emptySub, { color: theme.subText }]}>
            Mark attendance above to see records here.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {sessions.map((sess, idx) => {
            const isEditable = Boolean(sess.is_editable ?? true);

            return (
              <View
                key={sess.session_id || sess.id || idx}
                style={[
                  styles.sessionCard,
                  { backgroundColor: theme.cardBg, borderColor: theme.border },
                ]}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[styles.sessionCode, { color: theme.text }]}>
                      {sess.subject_code || 'COURSE'}
                    </Text>
                    <View style={[styles.typePill, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
                      <Text style={[styles.typePillText, { color: theme.subText }]}>
                        {sess.course_type || 'THEORY'}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.sessionMeta, { color: theme.subText }]}>
                    {sess.session_date} • Sec {sess.section || 'A'}
                    {sess.total_records ? ` • ${sess.total_records} Students` : ''}
                  </Text>
                </View>

                {isEditable ? (
                  <TouchableOpacity
                    style={[styles.editActionBtn, { backgroundColor: theme.tagBg, borderColor: theme.border }]}
                    activeOpacity={0.7}
                    onPress={() => handleOpenEdit(sess)}
                  >
                    <Ionicons name="create-outline" size={13} color="#ffffff" />
                    <Text style={[styles.editActionBtnText, { color: '#ffffff' }]}>Edit</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={[styles.lockedPill, { borderColor: theme.border }]}>
                    <Text style={{ fontSize: 10, color: theme.subText, fontWeight: '600' }}>Closed</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}

      {/* FULL-SCREEN ATTENDANCE EDITOR */}
      <Modal
        visible={Boolean(editingSession)}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setEditingSession(null)}
      >
        <View style={[styles.fullScreenContainer, { backgroundColor: '#000000', paddingTop: topInset }]}>
          {/* Top Fullscreen Header with Back Button */}
          <View style={[styles.fullScreenHeader, { borderBottomColor: theme.border }]}>
            <TouchableOpacity
              style={styles.backButton}
              activeOpacity={0.7}
              onPress={() => setEditingSession(null)}
            >
              <Ionicons name="arrow-back" size={20} color="#ffffff" />
              <Text style={styles.backButtonText}>Dashboard</Text>
            </TouchableOpacity>

            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[styles.headerSubjectTitle, { color: theme.text }]}>
                {editingSession?.subject_code || 'Attendance'}
              </Text>
              <Text style={{ color: theme.subText, fontSize: 10, fontWeight: '600' }}>
                Sec {editingSession?.section || 'A'} • {editingSession?.session_date}
              </Text>
            </View>
          </View>

          {/* Quick Stats & Bulk Actions Bar */}
          <View style={[styles.metaActionStrip, { borderBottomColor: theme.border }]}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={[styles.statChip, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
                <Text style={{ color: '#10b981', fontSize: 11, fontWeight: '800' }}>P: {presentCount}</Text>
              </View>
              <View style={[styles.statChip, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
                <Text style={{ color: '#ef4444', fontSize: 11, fontWeight: '800' }}>A: {absentCount}</Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={[styles.smallActionBtn, { backgroundColor: theme.tagBg, borderColor: theme.border }]}
                onPress={() => markAll('PRESENT')}
              >
                <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '700' }}>All Present</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.smallActionBtn, { backgroundColor: theme.tagBg, borderColor: theme.border }]}
                onPress={() => markAll('ABSENT')}
              >
                <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '700' }}>All Absent</Text>
              </TouchableOpacity>
            </View>
          </View>

          {statusMessage ? (
            <View style={[styles.statusBanner, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
              <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '700' }}>{statusMessage}</Text>
            </View>
          ) : null}

          {/* Students Scrollable Roster */}
          {loadingDetails ? (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
              <ActivityIndicator size="small" color="#ffffff" />
              <Text style={{ color: theme.subText, fontSize: 11, marginTop: 8 }}>Loading student roster...</Text>
            </View>
          ) : editingRecords.length === 0 ? (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 }}>
              <Ionicons name="people-outline" size={32} color={theme.subText} />
              <Text style={{ color: theme.text, fontSize: 13, fontWeight: '800', marginTop: 8 }}>
                No Student Records Found
              </Text>
              <Text style={{ color: theme.subText, fontSize: 11, textAlign: 'center', marginTop: 4 }}>
                Check console log for database session payload.
              </Text>
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 90 }}
              showsVerticalScrollIndicator={false}
            >
              {editingRecords.map((st, index) => {
                const isPresent = st.status === 'PRESENT';
                return (
                  <View
                    key={st.roll_number || index}
                    style={[styles.studentCardRow, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
                  >
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={[styles.studentName, { color: theme.text }]} numberOfLines={1}>
                        {st.full_name || st.roll_number}
                      </Text>
                      <Text style={[styles.studentRoll, { color: theme.subText }]}>
                        {st.roll_number}
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.toggleStatusBtn,
                        isPresent
                          ? { backgroundColor: '#ffffff', borderColor: '#ffffff' }
                          : { backgroundColor: theme.tagBg, borderColor: theme.border },
                      ]}
                      activeOpacity={0.8}
                      onPress={() => toggleStudentStatus(st.roll_number)}
                    >
                      <Text
                        style={[
                          styles.toggleStatusText,
                          { color: isPresent ? '#000000' : '#ef4444' },
                        ]}
                      >
                        {isPresent ? 'PRESENT' : 'ABSENT'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </ScrollView>
          )}

          {/* Bottom Save Changes Bar */}
          <View
            style={[
              styles.bottomSaveBar,
              { backgroundColor: '#09090b', borderTopColor: theme.border, paddingBottom: bottomInset },
            ]}
          >
            <TouchableOpacity
              style={[styles.saveSubmitBtn, { backgroundColor: '#ffffff' }]}
              activeOpacity={0.85}
              disabled={savingEdit || loadingDetails || editingRecords.length === 0}
              onPress={handleSaveUpdatedAttendance}
            >
              {savingEdit ? (
                <ActivityIndicator size="small" color="#000000" />
              ) : (
                <Text style={styles.saveSubmitBtnText}>Save Updated Session</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  historySectionWrapper: { marginTop: 16, paddingBottom: 20 },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  badgeTag: { paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 4, borderWidth: 1 },
  badgeTagText: { fontSize: 9, fontWeight: '800' },
  loaderBox: { paddingVertical: 20, alignItems: 'center' },
  emptyBox: { borderRadius: 8, borderWidth: 1.2, padding: 18, alignItems: 'center' },
  emptyTitle: { fontSize: 12, fontWeight: '800', marginTop: 6 },
  emptySub: { fontSize: 10.5, textAlign: 'center', marginTop: 2 },
  sessionCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1.2,
    padding: 10,
  },
  sessionCode: { fontSize: 13, fontWeight: '800' },
  typePill: { paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 4, borderWidth: 1 },
  typePillText: { fontSize: 8.5, fontWeight: '700' },
  sessionMeta: { fontSize: 10.5, marginTop: 2 },
  editActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
  },
  editActionBtnText: { fontSize: 11, fontWeight: '700' },
  lockedPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, borderWidth: 1 },
  fullScreenContainer: { flex: 1 },
  fullScreenHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backButtonText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  headerSubjectTitle: { fontSize: 14, fontWeight: '900' },
  metaActionStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  statChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1 },
  smallActionBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderWidth: 1 },
  statusBanner: {
    marginHorizontal: 16,
    marginTop: 8,
    padding: 8,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
  },
  studentCardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1.2,
    marginBottom: 8,
  },
  studentName: { fontSize: 13, fontWeight: '800' },
  studentRoll: { fontSize: 10.5, marginTop: 2, fontWeight: '500' },
  toggleStatusBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleStatusText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  bottomSaveBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  saveSubmitBtn: {
    height: 46,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveSubmitBtnText: { color: '#000000', fontSize: 13, fontWeight: '900' },
});

export default FacultyAttendanceHistoryPanel;