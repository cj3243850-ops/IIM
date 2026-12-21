import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { API_ENDPOINTS } from '../../config/apiConfig';
import { apiClient } from '../../services/apiClient';
import { useResponsiveLayout } from '../../utils/responsive';

export const ParentAttendancePanel = ({ attendance, profile, theme, token, studentId, authPayload, userData }) => {
  const { frameWidth, scale } = useResponsiveLayout();
  const localStyles = useMemo(() => createLocalStyles(scale, frameWidth), [scale, frameWidth]);
  const rollNumber = studentId || profile?.roll_number || '';
  const effectiveToken =
    token ||
    authPayload?.access_token ||
    authPayload?.token ||
    userData?.token ||
    userData?.access_token;

  const [activeTab, setActiveTab] = useState('punches');
  const [liveRecords, setLiveRecords] = useState(
    Array.isArray(attendance)
      ? attendance
      : Array.isArray(attendance?.records)
      ? attendance.records
      : []
  );
  const [loading, setLoading] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);

  const reqIdRef = useRef(0);
  const abortRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  // Live direct database fetch
  const fetchLiveAttendance = useCallback(async () => {
    if (!rollNumber) return;
    const reqId = ++reqIdRef.current;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    const headers = {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    };

    try {
      const res = await apiClient.fetchRaw(API_ENDPOINTS.PARENT_WARD_ATTENDANCE(rollNumber), {
        headers,
        signal: controller.signal,
      });

      if (!mountedRef.current || reqId !== reqIdRef.current) return;

      if (res && res.ok) {
        const data = await res.json();
        if (!mountedRef.current || reqId !== reqIdRef.current) return;
        if (Array.isArray(data)) {
          setLiveRecords(data);
        } else if (Array.isArray(data?.records)) {
          setLiveRecords(data.records);
        } else {
          setLiveRecords([]);
        }
      }
    } catch (e) {
      if (e?.name === 'AbortError' || !mountedRef.current || reqId !== reqIdRef.current) return;
      console.log('Error fetching ward attendance:', e);
    } finally {
      if (mountedRef.current && reqId === reqIdRef.current) {
        setLoading(false);
      }
    }
  }, [rollNumber, effectiveToken]);

  useEffect(() => {
    fetchLiveAttendance();
  }, [fetchLiveAttendance]);

  const stats = useMemo(() => {
    const list = Array.isArray(liveRecords) ? liveRecords : [];
    const total = list.length;
    const attended = list.filter(
      (r) => String(r?.status || '').trim().toUpperCase() === 'PRESENT'
    ).length;
    const missed = Math.max(0, total - attended);
    const percentage = total > 0 ? Number(((attended / total) * 100).toFixed(1)) : 0;

    return {
      total,
      attended,
      missed,
      percentage,
      isShortage: percentage < 75 && total > 0,
    };
  }, [liveRecords]);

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
            WARD ATTENDANCE OVERVIEW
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
              Total Classes
            </Text>
          </View>
          <View style={localStyles.counterItem}>
            <Text style={[localStyles.counterNum, { color: '#10b981' }]}>
              {stats.attended}
            </Text>
            <Text style={[localStyles.counterSub, { color: theme.subText }]}>
              Attended
            </Text>
          </View>
          <View style={localStyles.counterItem}>
            <Text style={[localStyles.counterNum, { color: '#ef4444' }]}>
              {stats.missed}
            </Text>
            <Text style={[localStyles.counterSub, { color: theme.subText }]}>
              Missed
            </Text>
          </View>
        </View>
      </View>

      {/* 2. Switcher Tabs */}
      <View
        style={[
          localStyles.switchRow,
          { backgroundColor: theme.cardBg, borderColor: theme.border },
        ]}
      >
        <TouchableOpacity
          style={[
            localStyles.tabBtn,
            activeTab === 'punches' && { backgroundColor: theme.text },
          ]}
          activeOpacity={0.8}
          onPress={() => setActiveTab('punches')}
        >
          <Text
            style={[
              localStyles.tabBtnText,
              { color: activeTab === 'punches' ? theme.cardBg : theme.subText },
            ]}
          >
            Punches ({liveRecords.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            localStyles.tabBtn,
            activeTab === 'criteria' && { backgroundColor: theme.text },
          ]}
          activeOpacity={0.8}
          onPress={() => setActiveTab('criteria')}
        >
          <Text
            style={[
              localStyles.tabBtnText,
              { color: activeTab === 'criteria' ? theme.cardBg : theme.subText },
            ]}
          >
            RTU Rule (75%)
          </Text>
        </TouchableOpacity>
      </View>

      {/* 3. Detailed Attendance Sessions */}
      {loading ? (
        <View style={{ paddingVertical: scale(28), alignItems: 'center' }}>
          <ActivityIndicator size="small" color={theme.text} />
          <Text style={{ color: theme.subText, fontSize: scale(11), marginTop: scale(6) }}>
            Fetching ward attendance...
          </Text>
        </View>
      ) : activeTab === 'punches' ? (
        <View style={{ gap: scale(6) }}>
          {liveRecords.length === 0 ? (
            <View style={[localStyles.emptyBox, { borderColor: theme.border, backgroundColor: theme.cardBg }]}>
              <Ionicons name="time-outline" size={scale(24)} color={theme.subText} />
              <Text style={{ color: theme.subText, fontSize: scale(11), marginTop: scale(5), fontWeight: '600' }}>
                No attendance punches logged yet.
              </Text>
            </View>
          ) : (
            liveRecords.map((item, idx) => {
              const statusVal = String(item.status || '').trim().toUpperCase();
              const isPresent = statusVal === 'PRESENT';
              const itemId = item.id || String(idx);

              const classDate = formatDate(item.session_date || item.created_at || item.updated_at);
              const punchTime = formatTime(item.created_at || item.updated_at);
              const subjectTitle = item.subject_name || item.subject_code || 'Lecture Session';

              return (
                <TouchableOpacity
                  key={itemId}
                  style={[
                    localStyles.punchRow,
                    { backgroundColor: theme.cardBg, borderColor: theme.border },
                  ]}
                  activeOpacity={0.75}
                  onPress={() => setSelectedRecord(item)}
                >
                  <View style={{ flex: 1, minWidth: 0, paddingRight: scale(8) }}>
                    <Text style={[localStyles.punchTitle, { color: theme.text }]} numberOfLines={1}>
                      {subjectTitle} #{liveRecords.length - idx}
                    </Text>
                    <Text style={[localStyles.punchDate, { color: theme.subText }]}>
                      {classDate} {punchTime ? `• ${punchTime}` : ''}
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
                      <Text
                        style={[
                          localStyles.punchBadgeText,
                          { color: isPresent ? '#10b981' : '#ef4444' },
                        ]}
                      >
                        {statusVal || 'UNKNOWN'}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={scale(14)} color={theme.subText} />
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      ) : (
        /* 4. RTU Norms & Analytics */
        <View style={[localStyles.analyticsCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          <Text style={[localStyles.analyticsTitle, { color: theme.text }]}>
            RTU Attendance Regulation
          </Text>
          <Text style={[localStyles.analyticsSub, { color: theme.subText }]}>
            Students must maintain at least 75% aggregate attendance to qualify for semester examinations.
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
            <Text style={{ fontSize: scale(10), color: theme.subText, fontWeight: '600' }}>0%</Text>
            <Text style={{ fontSize: scale(10), color: stats.isShortage ? '#ef4444' : '#10b981', fontWeight: '700' }}>75% Minimum Required</Text>
            <Text style={{ fontSize: scale(10), color: theme.subText, fontWeight: '600' }}>100%</Text>
          </View>
        </View>
      )}

      {/* 5. Detail Info Modal (On Card Tap) */}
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
              <View style={{ flex: 1, minWidth: 0, paddingRight: scale(6) }}>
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
                <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>Course Code</Text>
                <Text style={[localStyles.modalRowVal, { color: theme.text }]}>
                  {selectedRecord?.subject_code || 'CS301'}
                </Text>
              </View>

              <View style={[localStyles.modalRow, { borderBottomColor: theme.border }]}>
                <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>Class Time</Text>
                <Text style={[localStyles.modalRowVal, { color: theme.text }]}>
                  {formatTime(selectedRecord?.created_at || selectedRecord?.updated_at) || 'Scheduled Hours'}
                </Text>
              </View>

              <View style={[localStyles.modalRow, { borderBottomColor: theme.border }]}>
                <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>Ward Roll</Text>
                <Text style={[localStyles.modalRowVal, { color: theme.text }]}>
                  {selectedRecord?.roll_number || rollNumber}
                </Text>
              </View>

              <View style={[localStyles.modalRow, { borderBottomWidth: 0 }]}>
                <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>Status</Text>
                <Text
                  style={[
                    localStyles.modalRowVal,
                    {
                      color:
                        String(selectedRecord?.status || '').toUpperCase() === 'PRESENT'
                          ? '#10b981'
                          : '#ef4444',
                    },
                  ]}
                >
                  {String(selectedRecord?.status || '').toUpperCase() === 'PRESENT'
                    ? 'VERIFIED PRESENT'
                    : String(selectedRecord?.status || 'ABSENT').toUpperCase()}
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

const createLocalStyles = (scale, frameWidth) => StyleSheet.create({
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
  counterNum: { fontSize: scale(13.5), fontWeight: '800' },
  counterSub: { fontSize: scale(9), marginTop: 1 },
  switchRow: { flexDirection: 'row', borderRadius: 6, borderWidth: 1, padding: 2, marginBottom: scale(8) },
  tabBtn: { flex: 1, paddingVertical: scale(5.5), alignItems: 'center', borderRadius: 5 },
  tabBtnText: { fontSize: scale(10), fontWeight: '700' },
  punchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1.2,
    padding: scale(10),
  },
  punchTitle: { fontSize: scale(12), fontWeight: '800' },
  punchDate: { fontSize: scale(10), marginTop: 2 },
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
  progressBar: {
    height: '100%',
    borderRadius: 2.5,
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
    maxWidth: Math.min(360, frameWidth - 28),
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