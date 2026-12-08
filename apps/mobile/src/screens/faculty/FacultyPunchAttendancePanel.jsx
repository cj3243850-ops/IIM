import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BASE_URL } from '../../config/apiConfig';
import { FacultyAttendanceHistoryPanel } from './FacultyAttendanceHistoryPanel';

export const FacultyPunchAttendancePanel = ({
  selectedClass,
  onBack,
  theme,
  token,
  facultyId,
  user,
}) => {
  const [showHistoryMode, setShowHistoryMode] = useState(false);
  const [roster, setRoster] = useState([]);
  const [fetchingRoster, setFetchingRoster] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [submissionStats, setSubmissionStats] = useState({ present: 0, absent: 0, total: 0 });

  const modalScale = useRef(new Animated.Value(0.75)).current;
  const modalOpacity = useRef(new Animated.Value(0)).current;

  const triggerSuccessAnimation = (stats) => {
    setSubmissionStats(stats);
    setSuccessModalVisible(true);

    modalScale.setValue(0.75);
    modalOpacity.setValue(0);

    Animated.parallel([
      Animated.timing(modalOpacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.spring(modalScale, { toValue: 1, friction: 6, tension: 70, useNativeDriver: true }),
    ]).start();

    setTimeout(() => {
      Animated.timing(modalOpacity, { toValue: 0, duration: 140, useNativeDriver: true }).start(() => {
        setSuccessModalVisible(false);
        if (onBack) onBack();
      });
    }, 1500);
  };

  const loadClassRoster = useCallback(async () => {
    if (!selectedClass) return;

    setFetchingRoster(true);
    setErrorMessage('');
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    const dept = String(selectedClass.department_code || 'CSE').trim();
    const sem = String(selectedClass.semester || 3).trim();
    const sec = String(selectedClass.section || 'A').trim();
    const batch = String(selectedClass.batch || '2025-2029').trim();
    const sub = String(selectedClass.subject_code || 'CS301').trim();
    const ctype = String(selectedClass.course_type || 'RTU_THEORY').trim();

    console.log('[ROLLCALL DEBUG] Selected Class Scope:', { dept, sem, sec, batch, sub, ctype });

    // Try multiple possible batch variations because allocation might have typos
    const batchCandidates = [batch, '2025-2029', '2026-2030', '2024-2028', 'ALL'];

    let liveStudents = [];

    for (const b of batchCandidates) {
      const url = `${BASE_URL}/api/v1/faculty/students?department_code=${encodeURIComponent(dept)}&semester=${encodeURIComponent(sem)}&batch=${encodeURIComponent(b)}&section=${encodeURIComponent(sec)}&subject_code=${encodeURIComponent(sub)}&course_type=${encodeURIComponent(ctype)}`;

      try {
        console.log(`[ROLLCALL DEBUG] Trying with batch '${b}':`, url);
        const res = await fetch(url, { headers });
        console.log(`[ROLLCALL DEBUG] Status for batch '${b}':`, res.status);

        if (res.ok) {
          const json = await res.json();
          const list = Array.isArray(json)
            ? json
            : json?.students || json?.items || json?.data || [];

          if (Array.isArray(list) && list.length > 0) {
            console.log(`[ROLLCALL DEBUG] Found ${list.length} students with batch '${b}'!`);
            liveStudents = list;
            break;
          }
        }
      } catch (err) {
        console.log('[ROLLCALL DEBUG] Error fetching roster:', err?.message);
      }
    }

    if (liveStudents.length > 0) {
      const initializedRoster = liveStudents.map((s, idx) => ({
        student_id: s.student_id || s.id || `st-${idx}`,
        roll_number: String(s.roll_number || s.roll_no || `Roll-${idx + 1}`).trim(),
        full_name: s.full_name || s.name || `Student ${s.roll_number || idx + 1}`,
        status: 'PRESENT',
      }));
      setRoster(initializedRoster);
    } else {
      console.log('[ROLLCALL DEBUG] No students returned from any batch variant.');
      setRoster([]);
      setErrorMessage(`No students found for [${dept} Sem-${sem} Sec-${sec}].`);
    }

    setFetchingRoster(false);
  }, [selectedClass, token]);

  useEffect(() => {
    loadClassRoster();
  }, [loadClassRoster]);

  if (showHistoryMode) {
    return (
      <FacultyAttendanceHistoryPanel
        theme={theme}
        token={token}
        facultyId={facultyId}
        userId={user?.user_id || user?.id}
        onSessionModified={() => loadClassRoster()}
      />
    );
  }

  const toggleStatus = (roll) => {
    setRoster((prev) =>
      prev.map((item) =>
        item.roll_number === roll
          ? { ...item, status: item.status === 'PRESENT' ? 'ABSENT' : 'PRESENT' }
          : item
      )
    );
  };

  const markAll = (status) => {
    setRoster((prev) => prev.map((item) => ({ ...item, status })));
  };

  const presentCount = roster.filter((r) => r.status === 'PRESENT').length;

  const handleSubmit = async () => {
    if (roster.length === 0) return;

    setLoading(true);
    setErrorMessage('');

    const todayDate = new Date().toISOString().split('T')[0];

    const payload = {
      faculty_id: facultyId,
      department_code: selectedClass.department_code || 'CSE',
      semester: Number(selectedClass.semester || 3),
      section: selectedClass.section || 'A',
      batch: selectedClass.batch || '2025-2029',
      subject_code: selectedClass.subject_code,
      course_type: selectedClass.course_type || 'RTU_THEORY',
      session_date: todayDate,
      attendance: roster.map((s) => ({
        roll_number: s.roll_number,
        status: s.status,
      })),
    };

    console.log('[ROLLCALL DEBUG] Submitting Attendance Payload:', JSON.stringify(payload));

    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    };

    const submitUrls = [
      `${BASE_URL}/api/v1/faculty/attendance/mark`,
      `${BASE_URL}/api/v1/attendance/mark`,
    ];

    let saved = false;
    let errorDetail = '';

    for (const url of submitUrls) {
      try {
        console.log('[ROLLCALL DEBUG] Sending mark attendance to:', url);
        const res = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        console.log(`[ROLLCALL DEBUG] Status (${url}):`, res.status);

        if (res.ok) {
          saved = true;
          break;
        } else {
          const data = await res.json().catch(() => null);
          errorDetail = data?.detail?.message || data?.detail || errorDetail;
        }
      } catch (err) {
        console.log('[ROLLCALL DEBUG] POST attendance error:', err?.message);
      }
    }

    if (saved) {
      triggerSuccessAnimation({
        present: presentCount,
        absent: roster.length - presentCount,
        total: roster.length,
      });
    } else {
      setErrorMessage(errorDetail || 'Failed to submit attendance.');
    }

    setLoading(false);
  };

  return (
    <View style={localStyles.wrapper}>
      {/* Header Context Card */}
      <View style={[localStyles.headerCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
        <View style={localStyles.navRow}>
          <TouchableOpacity onPress={onBack} style={localStyles.backLink} activeOpacity={0.7}>
            <Ionicons name="arrow-back" size={14} color={theme.text} />
            <Text style={[localStyles.backText, { color: theme.text }]}>Back</Text>
          </TouchableOpacity>

          <View style={[localStyles.typeBadge, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
            <Text style={[localStyles.typeBadgeText, { color: theme.text }]}>
              {selectedClass?.course_type || 'RTU_THEORY'}
            </Text>
          </View>
        </View>

        <Text style={[localStyles.classTitle, { color: theme.text }]}>
          {selectedClass?.subject_name || selectedClass?.subject_code}
        </Text>
        <Text style={[localStyles.classMeta, { color: theme.subText }]}>
          {selectedClass?.subject_code} • Sem {selectedClass?.semester} • Sec {selectedClass?.section}
        </Text>

        <View style={[localStyles.summaryRow, { borderTopColor: theme.border }]}>
          <Text style={[localStyles.summaryText, { color: theme.text }]}>
            Present: <Text style={{ fontWeight: '800' }}>{presentCount}</Text> / {roster.length}
          </Text>

          <View style={localStyles.fastActions}>
            <TouchableOpacity onPress={() => markAll('PRESENT')} activeOpacity={0.7}>
              <Text style={[localStyles.actionLink, { color: theme.text }]}>All P</Text>
            </TouchableOpacity>
            <Text style={{ color: theme.subText }}>•</Text>
            <TouchableOpacity onPress={() => markAll('ABSENT')} activeOpacity={0.7}>
              <Text style={[localStyles.actionLink, { color: theme.subText }]}>All A</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Edit Session Action */}
      <TouchableOpacity
        onPress={() => setShowHistoryMode(true)}
        style={[localStyles.actionStrip, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
        activeOpacity={0.75}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="time-outline" size={15} color={theme.text} />
          <Text style={[localStyles.actionStripText, { color: theme.text }]}>Edit Recent Sessions (24h)</Text>
        </View>
        <Ionicons name="chevron-forward" size={13} color={theme.subText} />
      </TouchableOpacity>

      {errorMessage ? (
        <View style={[localStyles.msgBanner, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
          <Text style={{ color: '#ef4444', fontSize: 10.5, fontWeight: '700', textAlign: 'center' }}>
            {errorMessage}
          </Text>
        </View>
      ) : null}

      <Text style={[localStyles.sectionLabel, { color: theme.subText }]}>
        STUDENTS ({roster.length})
      </Text>

      {fetchingRoster ? (
        <View style={localStyles.loaderContainer}>
          <ActivityIndicator size="small" color={theme.text} />
          <Text style={{ color: theme.subText, fontSize: 11, marginTop: 6 }}>
            Fetching enrolled student roster...
          </Text>
        </View>
      ) : roster.length === 0 ? (
        <View style={[localStyles.emptyBox, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          <Ionicons name="people-outline" size={26} color={theme.subText} />
          <Text style={[localStyles.emptyText, { color: theme.text, marginTop: 6 }]}>No Students Found</Text>
          <Text style={{ color: theme.subText, fontSize: 10, textAlign: 'center', marginTop: 3 }}>
            Check the assigned subject, semester, batch and section.
          </Text>
          <TouchableOpacity
            style={[localStyles.retryBtn, { borderColor: theme.border }]}
            onPress={loadClassRoster}
          >
            <Text style={{ color: theme.text, fontSize: 10, fontWeight: '800' }}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={[localStyles.rosterCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          {roster.map((student, idx) => {
            const isPresent = student.status === 'PRESENT';
            const isLast = idx === roster.length - 1;

            return (
              <View
                key={student.roll_number || idx}
                style={[
                  localStyles.studentRow,
                  { borderBottomColor: theme.border },
                  isLast && { borderBottomWidth: 0 },
                ]}
              >
                <View style={localStyles.studentInfo}>
                  <Text style={[localStyles.studentName, { color: theme.text }]} numberOfLines={1}>
                    {student.full_name}
                  </Text>
                  <Text style={[localStyles.rollNumber, { color: theme.subText }]}>
                    {student.roll_number}
                  </Text>
                </View>

                <TouchableOpacity
                  style={[
                    localStyles.paButton,
                    {
                      backgroundColor: isPresent ? theme.text : theme.tagBg,
                      borderColor: theme.border,
                    },
                  ]}
                  activeOpacity={0.7}
                  onPress={() => toggleStatus(student.roll_number)}
                >
                  <Text
                    style={[
                      localStyles.paText,
                      { color: isPresent ? theme.cardBg : theme.subText },
                    ]}
                  >
                    {isPresent ? 'P' : 'A'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      )}

      {roster.length > 0 && (
        <TouchableOpacity
          style={[localStyles.submitBtn, { backgroundColor: theme.text }]}
          activeOpacity={0.85}
          disabled={loading}
          onPress={handleSubmit}
        >
          {loading ? (
            <ActivityIndicator size="small" color={theme.cardBg} />
          ) : (
            <Text style={[localStyles.submitBtnText, { color: theme.cardBg }]}>
              Submit Attendance
            </Text>
          )}
        </TouchableOpacity>
      )}

      {/* Success Modal */}
      <Modal visible={successModalVisible} transparent={true} animationType="none">
        <Animated.View style={[localStyles.modalOverlay, { opacity: modalOpacity }]}>
          <Animated.View
            style={[
              localStyles.modalCard,
              { backgroundColor: theme.cardBg, borderColor: theme.border, transform: [{ scale: modalScale }] },
            ]}
          >
            <Ionicons name="checkmark-circle-outline" size={28} color={theme.text} />
            <Text style={[localStyles.modalTitle, { color: theme.text }]}>Attendance Saved</Text>
            <Text style={{ fontSize: 10.5, color: theme.subText, marginTop: 3 }}>
              Present: {submissionStats.present} / {submissionStats.total}
            </Text>
          </Animated.View>
        </Animated.View>
      </Modal>
    </View>
  );
};

const localStyles = StyleSheet.create({
  wrapper: { paddingBottom: 32 },
  headerCard: { borderRadius: 8, borderWidth: 1.2, padding: 11, marginBottom: 8 },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  backText: { fontSize: 10.5, fontWeight: '700' },
  typeBadge: { paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 4, borderWidth: 1 },
  typeBadgeText: { fontSize: 8, fontWeight: '800' },
  classTitle: { fontSize: 14.5, fontWeight: '900', marginTop: 4 },
  classMeta: { fontSize: 10.5, marginTop: 2, marginBottom: 8 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, paddingTop: 6 },
  summaryText: { fontSize: 10.5 },
  fastActions: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionLink: { fontSize: 10.5, fontWeight: '800' },
  actionStrip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10, borderRadius: 8, borderWidth: 1.2, marginBottom: 10 },
  actionStripText: { fontSize: 11, fontWeight: '700' },
  msgBanner: { padding: 8, borderRadius: 6, borderWidth: 1, marginBottom: 8, alignItems: 'center' },
  sectionLabel: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.6, marginBottom: 5, paddingHorizontal: 2 },
  loaderContainer: { paddingVertical: 20, alignItems: 'center' },
  emptyBox: { borderRadius: 8, borderWidth: 1.2, padding: 16, alignItems: 'center', marginBottom: 10 },
  emptyText: { fontSize: 11, fontWeight: '700' },
  retryBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 5, borderWidth: 1, marginTop: 8 },
  rosterCard: { borderRadius: 8, borderWidth: 1.2, paddingHorizontal: 10, marginBottom: 12 },
  studentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1 },
  studentInfo: { flex: 1, paddingRight: 6 },
  studentName: { fontSize: 12, fontWeight: '700' },
  rollNumber: { fontSize: 9.5, marginTop: 1 },
  paButton: { width: 30, height: 30, borderRadius: 5, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  paText: { fontSize: 12.5, fontWeight: '900' },
  submitBtn: { paddingVertical: 10, borderRadius: 6, alignItems: 'center' },
  submitBtnText: { fontSize: 12, fontWeight: '800' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.75)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 18 },
  modalCard: { width: '100%', maxWidth: 260, borderRadius: 10, borderWidth: 1.2, padding: 16, alignItems: 'center' },
  modalTitle: { fontSize: 14.5, fontWeight: '900', marginTop: 6 },
});

export default FacultyPunchAttendancePanel;