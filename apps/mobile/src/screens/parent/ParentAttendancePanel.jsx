import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BASE_URL } from '../../config/apiConfig';

const { width } = Dimensions.get('window');
const isSmallDevice = width < 380;
const scale = (size) => (isSmallDevice ? Math.round(size * 0.9) : size);

export const ParentAttendancePanel = ({
  attendance,
  profile,
  theme,
  token,
  studentId,
  authPayload,
  userData,
}) => {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'subject' | 'punches'
  const [typeFilter, setTypeFilter] = useState('ALL'); // 'ALL' | 'CLASS' | 'LAB'
  const [liveRecords, setLiveRecords] = useState(
    Array.isArray(attendance)
      ? attendance
      : Array.isArray(attendance?.records)
      ? attendance.records
      : []
  );
  const [loading, setLoading] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);

  const rollNumber = (studentId || profile?.roll_number || profile?.identifier || '').trim();

  const effectiveToken =
    token ||
    authPayload?.access_token ||
    authPayload?.token ||
    userData?.token ||
    userData?.access_token;

  const fetchLiveAttendance = useCallback(async () => {
    if (!rollNumber) {
      setLiveRecords([]);
      return;
    }
    setLoading(true);
    try {
      const headers = {
        'Content-Type': 'application/json',
        ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
      };

      const endpoints = [
        `${BASE_URL}/api/v1/parents/wards/${encodeURIComponent(rollNumber)}/attendance`,
        `${BASE_URL}/api/v1/attendance/${encodeURIComponent(rollNumber)}`,
        `${BASE_URL}/api/v1/attendance/student/${encodeURIComponent(rollNumber)}`,
      ];

      let records = null;
      for (const url of endpoints) {
        try {
          const res = await fetch(url, { headers });
          if (res.ok) {
            const data = await res.json();
            const list = Array.isArray(data) ? data : data?.records || data?.items || [];
            records = list;
            break;
          }
        } catch (_) {}
      }

      setLiveRecords(records || []);
    } catch (e) {
      console.log('Parent ward attendance fetch error:', e);
      setLiveRecords([]);
    } finally {
      setLoading(false);
    }
  }, [rollNumber, effectiveToken]);

  useEffect(() => {
    fetchLiveAttendance();
  }, [fetchLiveAttendance]);

  // Overall Aggregate Calculations
  const stats = useMemo(() => {
    const list = Array.isArray(liveRecords) ? liveRecords : [];
    const total = list.length;
    const attended = list.filter(
      (r) => String(r?.status || '').trim().toUpperCase() === 'PRESENT'
    ).length;
    const missed = Math.max(0, total - attended);
    const percentage = total > 0 ? Number(((attended / total) * 100).toFixed(1)) : 0;

    const subjectMap = new Set();
    list.forEach((r) => {
      const sub = r.subject_code || r.subject_name;
      if (sub) subjectMap.add(sub);
    });

    return {
      total,
      attended,
      missed,
      percentage,
      enrolledSubjects: subjectMap.size,
      isShortage: percentage < 75 && total > 0,
    };
  }, [liveRecords]);

  // Subject-wise Detailed Breakdown
  const subjectBreakdown = useMemo(() => {
    const list = Array.isArray(liveRecords) ? liveRecords : [];
    const map = {};

    list.forEach((r) => {
      const key = r.subject_code || r.subject_name || 'General';
      const name = r.subject_name || r.subject_code || key;
      const cType = String(r.course_type || (name.toLowerCase().includes('lab') ? 'LAB' : 'RTU_THEORY')).toUpperCase();
      const fac = r.faculty_name || r.marked_by || r.faculty || '';

      if (!map[key]) {
        map[key] = {
          code: key,
          name: name,
          course_type: cType,
          faculty_name: fac,
          total: 0,
          attended: 0,
        };
      }
      map[key].total += 1;
      if (String(r.status || '').trim().toUpperCase() === 'PRESENT') {
        map[key].attended += 1;
      }
      if (!map[key].faculty_name && fac) {
        map[key].faculty_name = fac;
      }
    });

    return Object.values(map).map((s) => {
      const pct = s.total > 0 ? Number(((s.attended / s.total) * 100).toFixed(1)) : 0;
      return {
        ...s,
        percentage: pct,
        isShort: pct < 75,
      };
    });
  }, [liveRecords]);

  // Filtered Subject List
  const filteredSubjects = useMemo(() => {
    if (typeFilter === 'ALL') return subjectBreakdown;
    return subjectBreakdown.filter((s) => s.course_type.includes(typeFilter));
  }, [subjectBreakdown, typeFilter]);

  const formatDate = (dateStr) => {
    if (!dateStr) return 'Recent';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return String(dateStr).split('T')[0];
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return String(dateStr).split('T')[0];
    }
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <View style={localStyles.wrapper}>
      {/* 1. Header Overview Card */}
      <View
        style={[
          localStyles.card,
          {
            backgroundColor: theme.cardBg,
            borderColor: stats.isShortage ? '#ef4444' : theme.border,
          },
        ]}
      >
        <View style={localStyles.headerRow}>
          <Text style={[localStyles.titleLabel, { color: theme.subText }]}>
            OVERALL WARD ATTENDANCE
          </Text>
          <TouchableOpacity onPress={fetchLiveAttendance} activeOpacity={0.7} style={{ padding: 2 }}>
            <Ionicons name="refresh" size={scale(14)} color={theme.subText} />
          </TouchableOpacity>
        </View>

        <Text
          style={[
            localStyles.bigPercent,
            { color: stats.isShortage ? '#ef4444' : theme.text },
          ]}
        >
          {stats.percentage}%
        </Text>

        <View style={[localStyles.statsCounterRow, { borderTopColor: theme.border }]}>
          <View style={localStyles.counterItem}>
            <Text style={[localStyles.counterNum, { color: theme.text }]}>
              {stats.total}
            </Text>
            <Text style={[localStyles.counterSub, { color: theme.subText }]}>
              Across Courses
            </Text>
          </View>

          <View style={localStyles.counterItem}>
            <Text style={[localStyles.counterNum, { color: '#10b981' }]}>
              {stats.attended}
            </Text>
            <Text style={[localStyles.counterSub, { color: theme.subText }]}>
              Present
            </Text>
          </View>

          <View style={localStyles.counterItem}>
            <Text style={[localStyles.counterNum, { color: '#ef4444' }]}>
              {stats.missed}
            </Text>
            <Text style={[localStyles.counterSub, { color: theme.subText }]}>
              Absent
            </Text>
          </View>

          <View style={localStyles.counterItem}>
            <Text style={[localStyles.counterNum, { color: theme.text }]}>
              {stats.enrolledSubjects}
            </Text>
            <Text style={[localStyles.counterSub, { color: theme.subText }]}>
              Subjects
            </Text>
          </View>
        </View>
      </View>

      {/* 2. Switcher Tabs */}
      <View style={[localStyles.switchRow, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
        <TouchableOpacity
          style={[localStyles.tabBtn, activeTab === 'overview' && { backgroundColor: theme.text }]}
          activeOpacity={0.8}
          onPress={() => setActiveTab('overview')}
        >
          <Text
            style={[
              localStyles.tabBtnText,
              { color: activeTab === 'overview' ? theme.cardBg : theme.subText },
            ]}
          >
            Overview
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[localStyles.tabBtn, activeTab === 'subject' && { backgroundColor: theme.text }]}
          activeOpacity={0.8}
          onPress={() => setActiveTab('subject')}
        >
          <Text
            style={[
              localStyles.tabBtnText,
              { color: activeTab === 'subject' ? theme.cardBg : theme.subText },
            ]}
          >
            By Subject ({subjectBreakdown.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[localStyles.tabBtn, activeTab === 'punches' && { backgroundColor: theme.text }]}
          activeOpacity={0.8}
          onPress={() => setActiveTab('punches')}
        >
          <Text
            style={[
              localStyles.tabBtnText,
              { color: activeTab === 'punches' ? theme.cardBg : theme.subText },
            ]}
          >
            History ({liveRecords.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content Rendering based on Live State */}
      {loading ? (
        <View style={{ paddingVertical: scale(28), alignItems: 'center' }}>
          <ActivityIndicator size="small" color={theme.text} />
          <Text style={{ color: theme.subText, fontSize: scale(11), marginTop: scale(6) }}>
            Fetching ward attendance...
          </Text>
        </View>
      ) : liveRecords.length === 0 ? (
        <View style={[localStyles.emptyBox, { borderColor: theme.border, backgroundColor: theme.cardBg }]}>
          <Ionicons name="time-outline" size={scale(24)} color={theme.subText} />
          <Text style={{ color: theme.subText, fontSize: scale(11), marginTop: scale(5), fontWeight: '600' }}>
            No attendance records found for this ward.
          </Text>
        </View>
      ) : activeTab === 'overview' ? (
        <View style={[localStyles.analyticsCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          <Text style={[localStyles.analyticsTitle, { color: theme.text }]}>
            RTU Attendance Regulation (75% Minimum)
          </Text>
          <Text style={[localStyles.analyticsSub, { color: theme.subText }]}>
            Students must maintain at least 75% aggregate attendance to qualify for university endterm examinations.
          </Text>

          <View style={[localStyles.progressTrack, { backgroundColor: theme.tagBg }]}>
            <View
              style={[
                localStyles.progressBar,
                {
                  width: `${Math.min(100, stats.percentage)}%`,
                  backgroundColor: stats.isShortage ? '#ef4444' : '#10b981',
                },
              ]}
            />
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: scale(6) }}>
            <Text style={{ fontSize: scale(9.5), color: theme.subText, fontWeight: '600' }}>0%</Text>
            <Text style={{ fontSize: scale(9.5), color: stats.isShortage ? '#ef4444' : '#10b981', fontWeight: '800' }}>
              Current: {stats.percentage}% {stats.isShortage ? '(Shortage Warning)' : '(Eligible)'}
            </Text>
            <Text style={{ fontSize: scale(9.5), color: theme.subText, fontWeight: '600' }}>100%</Text>
          </View>
        </View>
      ) : activeTab === 'subject' ? (
        <View style={{ gap: scale(8) }}>
          <View style={localStyles.filterRow}>
            {['ALL', 'CLASS', 'LAB'].map((type) => (
              <TouchableOpacity
                key={type}
                style={[
                  localStyles.filterChip,
                  { backgroundColor: typeFilter === type ? theme.text : theme.tagBg, borderColor: theme.border },
                ]}
                onPress={() => setTypeFilter(type)}
              >
                <Text style={{ fontSize: scale(9), fontWeight: '800', color: typeFilter === type ? theme.cardBg : theme.subText }}>
                  {type}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {filteredSubjects.map((sub, idx) => (
            <View key={sub.code || idx} style={[localStyles.subjectCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1, paddingRight: scale(6) }}>
                  <Text style={[localStyles.subjectTitleText, { color: theme.text }]} numberOfLines={1}>
                    {sub.name}
                  </Text>
                  <Text style={{ fontSize: scale(9.5), color: theme.subText, marginTop: 1 }}>
                    {sub.code} • {sub.course_type}
                    {sub.faculty_name ? ` • Prof. ${sub.faculty_name}` : ''}
                  </Text>
                </View>
                <Text style={{ fontSize: scale(13.5), fontWeight: '900', color: sub.isShort ? '#ef4444' : '#10b981' }}>
                  {sub.percentage}%
                </Text>
              </View>

              <View style={[localStyles.subProgressTrack, { backgroundColor: theme.tagBg, marginTop: scale(8) }]}>
                <View
                  style={[
                    localStyles.progressBar,
                    {
                      width: `${Math.min(100, sub.percentage)}%`,
                      backgroundColor: sub.isShort ? '#ef4444' : '#10b981',
                    },
                  ]}
                />
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: scale(4) }}>
                <Text style={{ fontSize: scale(9), color: theme.subText }}>
                  {sub.attended}/{sub.total} lectures attended
                </Text>
                <Text style={{ fontSize: scale(9), color: sub.isShort ? '#ef4444' : '#10b981', fontWeight: '700' }}>
                  {sub.isShort ? 'Shortage Alert' : 'Normal'}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : (
        /* History Punches Log with Faculty & Subject Details */
        <View style={{ gap: scale(6) }}>
          {liveRecords.map((item, idx) => {
            const statusVal = String(item.status || '').trim().toUpperCase();
            const isPresent = statusVal === 'PRESENT';
            const itemId = item.id || String(idx);

            const classDate = formatDate(item.session_date || item.created_at || item.updated_at);
            const punchTime = formatTime(item.created_at || item.updated_at);
            
            // Exact Subject & Teacher Info
            const subCode = item.subject_code || '';
            const subName = item.subject_name || '';
            const displayTitle = subName || subCode || 'Lecture Session';
            const courseType = item.course_type || (displayTitle.toLowerCase().includes('lab') ? 'LAB' : 'THEORY');
            const facultyName = item.faculty_name || item.marked_by || item.teacher_name || 'Faculty';

            return (
              <TouchableOpacity
                key={itemId}
                style={[localStyles.punchRow, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
                activeOpacity={0.75}
                onPress={() => setSelectedRecord(item)}
              >
                <View style={{ flex: 1, paddingRight: scale(8) }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[localStyles.punchTitle, { color: theme.text }]} numberOfLines={1}>
                      {displayTitle}
                    </Text>
                    <View style={[localStyles.inlineBadge, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
                      <Text style={[localStyles.inlineBadgeText, { color: theme.subText }]}>
                        {subCode || courseType}
                      </Text>
                    </View>
                  </View>

                  <Text style={[localStyles.punchFaculty, { color: theme.subText }]}>
                    Marked by: <Text style={{ color: theme.text, fontWeight: '700' }}>{facultyName}</Text>
                  </Text>

                  <Text style={[localStyles.punchDate, { color: theme.subText }]}>
                    {classDate} {punchTime ? `• ${punchTime}` : ''} • Sec {item.section || profile?.section || 'A'}
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: scale(6) }}>
                  <View
                    style={[
                      localStyles.punchBadge,
                      {
                        backgroundColor: isPresent ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                        borderColor: isPresent ? '#10b981' : '#ef4444',
                      },
                    ]}
                  >
                    <Text style={[localStyles.punchBadgeText, { color: isPresent ? '#10b981' : '#ef4444' }]}>
                      {statusVal || 'PRESENT'}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={scale(14)} color={theme.subText} />
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Detail Punch Modal */}
      <Modal
        visible={!!selectedRecord}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedRecord(null)}
      >
        <View style={localStyles.modalOverlay}>
          <TouchableOpacity
            style={localStyles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setSelectedRecord(null)}
          />
          <View style={[localStyles.modalBox, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
            <View style={[localStyles.modalHeader, { borderBottomColor: theme.border }]}>
              <View style={{ flex: 1, paddingRight: scale(6) }}>
                <Text style={[localStyles.modalTitle, { color: theme.text }]} numberOfLines={1}>
                  {selectedRecord?.subject_name || selectedRecord?.subject_code || 'Lecture Session'}
                </Text>
                <Text style={[localStyles.modalSub, { color: theme.subText }]}>
                  {formatDate(selectedRecord?.session_date || selectedRecord?.created_at)}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedRecord(null)}>
                <Ionicons name="close" size={scale(16)} color={theme.text} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: scale(2), marginVertical: scale(6) }}>
              <View style={[localStyles.modalRow, { borderBottomColor: theme.border }]}>
                <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>Subject</Text>
                <Text style={[localStyles.modalRowVal, { color: theme.text }]}>
                  {selectedRecord?.subject_code || 'N/A'} {selectedRecord?.subject_name ? `(${selectedRecord.subject_name})` : ''}
                </Text>
              </View>

              <View style={[localStyles.modalRow, { borderBottomColor: theme.border }]}>
                <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>Faculty / Puncher</Text>
                <Text style={[localStyles.modalRowVal, { color: theme.text, fontWeight: '800' }]}>
                  {selectedRecord?.faculty_name || selectedRecord?.marked_by || selectedRecord?.teacher_name || 'Department Faculty'}
                </Text>
              </View>

              <View style={[localStyles.modalRow, { borderBottomColor: theme.border }]}>
                <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>Course Format</Text>
                <Text style={[localStyles.modalRowVal, { color: theme.text }]}>
                  {selectedRecord?.course_type || 'RTU_THEORY'}
                </Text>
              </View>

              <View style={[localStyles.modalRow, { borderBottomColor: theme.border }]}>
                <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>Time Logged</Text>
                <Text style={[localStyles.modalRowVal, { color: theme.text }]}>
                  {formatTime(selectedRecord?.created_at || selectedRecord?.updated_at) || 'Scheduled Slot'}
                </Text>
              </View>

              <View style={[localStyles.modalRow, { borderBottomColor: theme.border }]}>
                <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>Ward Roll</Text>
                <Text style={[localStyles.modalRowVal, { color: theme.text }]}>
                  {selectedRecord?.roll_number || rollNumber}
                </Text>
              </View>

              <View style={[localStyles.modalRow, { borderBottomWidth: 0 }]}>
                <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>Attendance Status</Text>
                <Text
                  style={[
                    localStyles.modalRowVal,
                    {
                      fontWeight: '900',
                      color:
                        String(selectedRecord?.status || '').toUpperCase() === 'PRESENT'
                          ? '#10b981'
                          : '#ef4444',
                    },
                  ]}
                >
                  {String(selectedRecord?.status || '').toUpperCase() === 'PRESENT'
                    ? 'PRESENT'
                    : 'ABSENT'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[localStyles.modalDoneBtn, { backgroundColor: theme.text }]}
              activeOpacity={0.85}
              onPress={() => setSelectedRecord(null)}
            >
              <Text style={[localStyles.modalDoneBtnText, { color: theme.cardBg }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const localStyles = StyleSheet.create({
  wrapper: { paddingBottom: scale(20) },
  card: { borderRadius: 8, borderWidth: 1.2, padding: scale(11), marginBottom: scale(8) },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titleLabel: { fontSize: scale(9), fontWeight: '800', letterSpacing: 0.6 },
  bigPercent: { fontSize: scale(26), fontWeight: '900', marginVertical: scale(2) },
  statsCounterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: scale(4),
    paddingTop: scale(6),
    borderTopWidth: 1,
  },
  counterItem: { alignItems: 'center' },
  counterNum: { fontSize: scale(13), fontWeight: '800' },
  counterSub: { fontSize: scale(8.5), marginTop: 1 },
  switchRow: { flexDirection: 'row', borderRadius: 6, borderWidth: 1, padding: 2, marginBottom: scale(8) },
  tabBtn: { flex: 1, paddingVertical: scale(5.5), alignItems: 'center', borderRadius: 5 },
  tabBtnText: { fontSize: scale(9.5), fontWeight: '700' },
  punchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1.2,
    padding: scale(10),
  },
  punchTitle: { fontSize: scale(12), fontWeight: '800' },
  punchFaculty: { fontSize: scale(9.5), marginTop: 2 },
  punchDate: { fontSize: scale(9), marginTop: 2 },
  inlineBadge: { paddingHorizontal: 4, paddingVertical: 1, borderRadius: 3, borderWidth: 1 },
  inlineBadgeText: { fontSize: scale(7.5), fontWeight: '800' },
  punchBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
  punchBadgeText: { fontSize: scale(8.5), fontWeight: '800' },
  emptyBox: {
    borderRadius: 8,
    borderWidth: 1,
    padding: scale(18),
    alignItems: 'center',
    justifyContent: 'center',
  },
  analyticsCard: {
    padding: scale(11),
    borderRadius: 8,
    borderWidth: 1.2,
  },
  analyticsTitle: { fontSize: scale(12), fontWeight: '800' },
  analyticsSub: { fontSize: scale(10), lineHeight: scale(14), marginTop: 3, marginBottom: scale(10) },
  progressTrack: {
    height: 5,
    borderRadius: 2.5,
    width: '100%',
    overflow: 'hidden',
  },
  subProgressTrack: {
    height: 4,
    borderRadius: 2,
    width: '100%',
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 2.5,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: scale(2),
  },
  filterChip: {
    paddingHorizontal: scale(10),
    paddingVertical: scale(4),
    borderRadius: 5,
    borderWidth: 1,
  },
  subjectCard: {
    borderRadius: 8,
    borderWidth: 1.2,
    padding: scale(10),
  },
  subjectTitleText: {
    fontSize: scale(12),
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scale(14),
    zIndex: 110,
  },
  modalBackdrop: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  modalBox: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 10,
    borderWidth: 1.2,
    padding: scale(12),
    zIndex: 115,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: scale(6),
    borderBottomWidth: 1,
    marginBottom: scale(6),
  },
  modalTitle: { fontSize: scale(13.5), fontWeight: '900' },
  modalSub: { fontSize: scale(9.5), marginTop: 1 },
  modalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: scale(7),
    borderBottomWidth: 1,
  },
  modalRowKey: { fontSize: scale(10.5), fontWeight: '500' },
  modalRowVal: { fontSize: scale(10.5), fontWeight: '700' },
  modalDoneBtn: {
    paddingVertical: scale(8),
    borderRadius: 6,
    alignItems: 'center',
    marginTop: scale(10),
  },
  modalDoneBtnText: { fontSize: scale(11), fontWeight: '800' },
});

export default ParentAttendancePanel;