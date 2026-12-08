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

const resolveCategory = (rawCourseType, subjectLabel = '') => {
  const ct = String(rawCourseType || '').trim().toUpperCase();
  const sl = String(subjectLabel || '').trim().toUpperCase();
  if (ct.includes('LAB') || ct.includes('PRACTICAL') || sl.includes('LAB')) return 'LAB';
  if (ct.includes('TRAIN') || ct.includes('WORKSHOP') || sl.includes('TRAINING')) return 'TRAINING';
  return 'CLASS';
};

export const AttendancePanel = ({
  attendance,
  profile,
  theme,
  token,
  studentId,
  authPayload,
  userData,
}) => {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'records' | 'subject' | 'monthly'
  const [overviewFilter, setOverviewFilter] = useState('ALL'); // 'ALL' | 'CLASS' | 'LAB' | 'TRAINING'
  const [subjectTypeFilter, setSubjectTypeFilter] = useState('ALL'); // 'ALL' | 'CLASS' | 'LAB' | 'TRAINING'

  const [overviewDropdownOpen, setOverviewDropdownOpen] = useState(false);
  const [subjectDropdownOpen, setSubjectDropdownOpen] = useState(false);

  const [liveRecords, setLiveRecords] = useState(
    Array.isArray(attendance)
      ? attendance
      : Array.isArray(attendance?.records)
      ? attendance.records
      : []
  );
  const [loading, setLoading] = useState(false);

  const [selectedRecord, setSelectedRecord] = useState(null);
  const [selectedSubjectModal, setSelectedSubjectModal] = useState(null);

  const rollNumber = (studentId || profile?.roll_number || profile?.identifier || '').trim();

  const effectiveToken =
    token ||
    authPayload?.access_token ||
    authPayload?.token ||
    userData?.token ||
    userData?.access_token;

  const fetchLiveAttendance = useCallback(async () => {
    console.log('================== [ATTENDANCE DEBUG START] ==================');
    console.log('>>> [ATTENDANCE DEBUG] Target Roll Number:', JSON.stringify(rollNumber));
    console.log('>>> [ATTENDANCE DEBUG] Token Status:', effectiveToken ? 'PRESENT' : 'MISSING');
    console.log('>>> [ATTENDANCE DEBUG] Initial Prop attendance:', JSON.stringify(attendance));

    if (!rollNumber) {
      console.log('>>> [ATTENDANCE DEBUG] Aborting: Roll number is empty');
      console.log('================== [ATTENDANCE DEBUG END] ==================');
      setLiveRecords([]);
      return;
    }

    setLoading(true);
    try {
      const headers = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
      };

      const endpoints = [
        `${BASE_URL}/api/v1/students/attendance/${encodeURIComponent(rollNumber)}`,
        `${BASE_URL}/api/v1/attendance/${encodeURIComponent(rollNumber)}`,
      ];

      let fetchedAny = false;

      for (const url of endpoints) {
        try {
          console.log('>>> [ATTENDANCE DEBUG] Trying GET:', url);
          const res = await fetch(url, { headers });
          console.log(`>>> [ATTENDANCE DEBUG] Response Status from ${url}:`, res.status);

          const rawText = await res.text();
          console.log(`>>> [ATTENDANCE DEBUG] Raw Body from ${url}:`, rawText);

          if (res.ok) {
            let data = null;
            try {
              data = JSON.parse(rawText);
            } catch (parseErr) {
              console.log('>>> [ATTENDANCE DEBUG] JSON Parse Error:', parseErr.message);
            }

            const list = Array.isArray(data)
              ? data
              : Array.isArray(data?.records)
              ? data.records
              : Array.isArray(data?.items)
              ? data.items
              : null;

            console.log('>>> [ATTENDANCE DEBUG] Parsed Records Count:', list ? list.length : 'NULL');
            if (list && list.length > 0) {
              console.log('>>> [ATTENDANCE DEBUG] First Record Keys:', Object.keys(list[0]));
              console.log('>>> [ATTENDANCE DEBUG] First Record Sample:', JSON.stringify(list[0]));
            }

            if (list) {
              setLiveRecords(list);
              fetchedAny = true;
              break;
            }
          }
        } catch (err) {
          console.log(`>>> [ATTENDANCE DEBUG] Fetch Error on ${url}:`, err?.message || err);
        }
      }

      if (!fetchedAny) {
        console.log('>>> [ATTENDANCE DEBUG] WARNING: No endpoint returned valid attendance array');
      }
    } catch (e) {
      console.log('>>> [ATTENDANCE DEBUG] Unexpected Error:', e?.message || e);
    } finally {
      setLoading(false);
      console.log('================== [ATTENDANCE DEBUG END] ==================');
    }
  }, [rollNumber, effectiveToken, attendance]);

  useEffect(() => {
    fetchLiveAttendance();
  }, [fetchLiveAttendance]);

  // Normalize direct backend response fields
  const records = useMemo(() => {
    const normalized = (Array.isArray(liveRecords) ? liveRecords : []).map((r) => {
      const subCode = String(r.subject_code || '').trim().toUpperCase();
      const subName = String(r.subject_name || '').trim();
      const courseType = String(r.course_type || '').trim();
      const facultyName = String(r.faculty_name || r.teacher_name || r.marked_by || '').trim();
      const sectionVal = String(r.section || profile?.section || '').trim();
      const sessionDate = r.session_date || r.created_at || r.updated_at;

      return {
        ...r,
        subject_code: subCode,
        subject_name: subName,
        course_type: courseType,
        faculty_name: facultyName,
        section: sectionVal,
        session_date: sessionDate,
      };
    });

    console.log('>>> [ATTENDANCE DEBUG] Normalized Records:', JSON.stringify(normalized));
    return normalized;
  }, [liveRecords, profile?.section]);

  // Top Header Aggregate Stats
  const overallStats = useMemo(() => {
    const total = records.length;
    const attended = records.filter(
      (r) => String(r?.status || '').trim().toUpperCase() === 'PRESENT'
    ).length;
    const missed = Math.max(0, total - attended);
    const percentage = total > 0 ? Number(((attended / total) * 100).toFixed(1)) : 0;

    const subjectSet = new Set();
    records.forEach((r) => {
      const key = r.subject_code || r.subject_name || r.session_id;
      if (key) subjectSet.add(key);
    });

    return {
      total,
      attended,
      missed,
      percentage,
      enrolledSubjects: subjectSet.size,
      isShortage: percentage < 75 && total > 0,
    };
  }, [records]);

  // Overview Filtered Performance (All / Classes / Labs / Training)
  const overviewFilteredStats = useMemo(() => {
    const filtered =
      overviewFilter === 'ALL'
        ? records
        : records.filter(
            (r) =>
              resolveCategory(r.course_type, r.subject_name || r.subject_code) ===
              overviewFilter
          );

    const total = filtered.length;
    const present = filtered.filter(
      (r) => String(r?.status || '').trim().toUpperCase() === 'PRESENT'
    ).length;
    const absent = Math.max(0, total - present);
    const percentage = total > 0 ? Number(((present / total) * 100).toFixed(1)) : 0;

    return {
      total,
      present,
      absent,
      percentage,
      isShortage: percentage < 75 && total > 0,
    };
  }, [records, overviewFilter]);

  // Subject-wise Breakdown
  const subjectBreakdown = useMemo(() => {
    const map = {};

    records.forEach((r) => {
      const subCode = r.subject_code;
      const subName = r.subject_name;
      const key = subCode || subName || r.session_id || 'SESSION';
      const displayTitle = subName || subCode;
      const category = resolveCategory(r.course_type, displayTitle);
      const rawCourseType = r.course_type || category;

      if (!map[key]) {
        map[key] = {
          code: subCode,
          name: displayTitle,
          category,
          rawCourseType,
          facultyName: r.faculty_name,
          section: r.section,
          total: 0,
          attended: 0,
          records: [],
        };
      }

      map[key].total += 1;
      if (String(r.status || '').trim().toUpperCase() === 'PRESENT') {
        map[key].attended += 1;
      }
      if (!map[key].facultyName && r.faculty_name) {
        map[key].facultyName = r.faculty_name;
      }
      if (!map[key].section && r.section) {
        map[key].section = r.section;
      }
      map[key].records.push(r);
    });

    return Object.values(map).map((s) => {
      const pct = s.total > 0 ? Number(((s.attended / s.total) * 100).toFixed(1)) : 0;
      return {
        ...s,
        absent: Math.max(0, s.total - s.attended),
        percentage: pct,
        isShort: pct < 75,
      };
    });
  }, [records]);

  // Filtered Subjects for "By Subject" Tab
  const filteredSubjects = useMemo(() => {
    if (subjectTypeFilter === 'ALL') return subjectBreakdown;
    return subjectBreakdown.filter((s) => s.category === subjectTypeFilter);
  }, [subjectBreakdown, subjectTypeFilter]);

  // Monthly Breakdown
  const monthlyBreakdown = useMemo(() => {
    const map = {};

    records.forEach((r) => {
      const rawDate = r.session_date || r.created_at || r.updated_at;
      let monthKey = 'Unknown';
      let monthLabel = 'Recorded Sessions';
      let sortOrder = 0;

      if (rawDate) {
        const d = new Date(rawDate);
        if (!isNaN(d.getTime())) {
          monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          monthLabel = d.toLocaleDateString('en-IN', {
            month: 'long',
            year: 'numeric',
          });
          sortOrder = d.getFullYear() * 100 + d.getMonth();
        }
      }

      if (!map[monthKey]) {
        map[monthKey] = {
          key: monthKey,
          label: monthLabel,
          sortOrder,
          total: 0,
          attended: 0,
        };
      }
      map[monthKey].total += 1;
      if (String(r.status || '').trim().toUpperCase() === 'PRESENT') {
        map[monthKey].attended += 1;
      }
    });

    return Object.values(map)
      .sort((a, b) => b.sortOrder - a.sortOrder)
      .map((m) => ({
        ...m,
        absent: Math.max(0, m.total - m.attended),
        percentage: m.total > 0 ? Number(((m.attended / m.total) * 100).toFixed(1)) : 0,
      }));
  }, [records]);

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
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

  const FILTER_OPTIONS = [
    { key: 'ALL', label: 'All' },
    { key: 'CLASS', label: 'Classes' },
    { key: 'LAB', label: 'Labs' },
    { key: 'TRAINING', label: 'Training' },
  ];

  const getFilterLabel = (key) =>
    FILTER_OPTIONS.find((opt) => opt.key === key)?.label || 'All';

  return (
    <View style={localStyles.wrapper}>
      {/* Top Aggregate Card */}
      <View
        style={[
          localStyles.card,
          {
            backgroundColor: theme.cardBg,
            borderColor: overallStats.isShortage ? '#ef4444' : theme.border,
          },
        ]}
      >
        <View style={localStyles.headerRow}>
          <Text style={[localStyles.titleLabel, { color: theme.subText }]}>
            OVERALL ATTENDANCE
          </Text>
          <TouchableOpacity
            onPress={fetchLiveAttendance}
            activeOpacity={0.7}
            style={{ padding: 2 }}
          >
            <Ionicons name="refresh" size={scale(14)} color={theme.subText} />
          </TouchableOpacity>
        </View>

        <Text
          style={[
            localStyles.bigPercent,
            { color: overallStats.isShortage ? '#ef4444' : theme.text },
          ]}
        >
          {overallStats.percentage}%
        </Text>

        <View style={[localStyles.statsCounterRow, { borderTopColor: theme.border }]}>
          <View style={localStyles.counterItem}>
            <Text style={[localStyles.counterNum, { color: theme.text }]}>
              {overallStats.total}
            </Text>
            <Text style={[localStyles.counterSub, { color: theme.subText }]}>
              Total Sessions
            </Text>
          </View>

          <View style={localStyles.counterItem}>
            <Text style={[localStyles.counterNum, { color: '#10b981' }]}>
              {overallStats.attended}
            </Text>
            <Text style={[localStyles.counterSub, { color: theme.subText }]}>
              Present
            </Text>
          </View>

          <View style={localStyles.counterItem}>
            <Text style={[localStyles.counterNum, { color: '#ef4444' }]}>
              {overallStats.missed}
            </Text>
            <Text style={[localStyles.counterSub, { color: theme.subText }]}>
              Absent
            </Text>
          </View>

          <View style={localStyles.counterItem}>
            <Text style={[localStyles.counterNum, { color: theme.text }]}>
              {overallStats.enrolledSubjects}
            </Text>
            <Text style={[localStyles.counterSub, { color: theme.subText }]}>
              Subjects
            </Text>
          </View>
        </View>
      </View>

      {/* 4 Navigation Tabs */}
      <View
        style={[
          localStyles.switchRow,
          { backgroundColor: theme.cardBg, borderColor: theme.border },
        ]}
      >
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'records', label: 'Records' },
          { id: 'subject', label: 'By Subject' },
          { id: 'monthly', label: 'Monthly' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[localStyles.tabBtn, active && { backgroundColor: theme.text }]}
              activeOpacity={0.8}
              onPress={() => {
                setActiveTab(tab.id);
                setOverviewDropdownOpen(false);
                setSubjectDropdownOpen(false);
              }}
            >
              <Text
                style={[
                  localStyles.tabBtnText,
                  { color: active ? theme.cardBg : theme.subText },
                ]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Body Content */}
      {loading ? (
        <View style={{ paddingVertical: scale(28), alignItems: 'center' }}>
          <ActivityIndicator size="small" color={theme.text} />
          <Text
            style={{ color: theme.subText, fontSize: scale(11), marginTop: scale(6) }}
          >
            Syncing attendance records...
          </Text>
        </View>
      ) : records.length === 0 ? (
        <View
          style={[
            localStyles.emptyBox,
            { borderColor: theme.border, backgroundColor: theme.cardBg },
          ]}
        >
          <Ionicons name="calendar-outline" size={scale(24)} color={theme.subText} />
          <Text
            style={{
              color: theme.subText,
              fontSize: scale(11),
              marginTop: scale(5),
              fontWeight: '600',
            }}
          >
            No attendance records found in database.
          </Text>
        </View>
      ) : activeTab === 'overview' ? (
        /* TAB 1: OVERVIEW */
        <View
          style={[
            localStyles.perfCard,
            { backgroundColor: theme.cardBg, borderColor: theme.border },
          ]}
        >
          <View style={localStyles.perfHeaderRow}>
            <Ionicons name="pie-chart-outline" size={scale(15)} color={theme.text} />
            <Text style={[localStyles.perfTitle, { color: theme.text }]}>
              {overviewFilter === 'ALL'
                ? 'Overall Performance'
                : `${getFilterLabel(overviewFilter)} Performance`}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              localStyles.dropdownBox,
              { backgroundColor: theme.tagBg, borderColor: theme.border },
            ]}
            activeOpacity={0.8}
            onPress={() => setOverviewDropdownOpen((prev) => !prev)}
          >
            <Text style={[localStyles.dropdownText, { color: theme.text }]}>
              {getFilterLabel(overviewFilter)}
            </Text>
            <Ionicons
              name={overviewDropdownOpen ? 'chevron-up' : 'chevron-down'}
              size={scale(15)}
              color={theme.subText}
            />
          </TouchableOpacity>

          {overviewDropdownOpen && (
            <View
              style={[
                localStyles.dropdownMenu,
                { backgroundColor: theme.tagBg, borderColor: theme.border },
              ]}
            >
              {FILTER_OPTIONS.map((opt) => {
                const isSelected = overviewFilter === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      localStyles.dropdownOption,
                      { borderBottomColor: theme.border },
                      isSelected && { backgroundColor: theme.cardBg },
                    ]}
                    onPress={() => {
                      setOverviewFilter(opt.key);
                      setOverviewDropdownOpen(false);
                    }}
                  >
                    <Text
                      style={{
                        fontSize: scale(11),
                        fontWeight: isSelected ? '800' : '600',
                        color: isSelected ? theme.text : theme.subText,
                      }}
                    >
                      {opt.label}
                    </Text>
                    {isSelected && (
                      <Ionicons name="checkmark" size={scale(14)} color={theme.text} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Circular Percentage Ring */}
          <View style={localStyles.ringContainer}>
            <View
              style={[
                localStyles.ringOuter,
                {
                  borderColor:
                    overviewFilteredStats.total === 0
                      ? theme.border
                      : overviewFilteredStats.isShortage
                      ? '#ef4444'
                      : '#3b82f6',
                },
              ]}
            >
              <Text style={[localStyles.ringPercentText, { color: theme.text }]}>
                {overviewFilteredStats.percentage}%
              </Text>
              <Text style={[localStyles.ringSubText, { color: theme.subText }]}>
                {getFilterLabel(overviewFilter).toUpperCase()}
              </Text>
            </View>
          </View>

          {/* Present & Absent Split Cards */}
          <View style={localStyles.splitBoxesRow}>
            <View
              style={[
                localStyles.splitStatBox,
                { backgroundColor: theme.tagBg, borderColor: theme.border },
              ]}
            >
              <Text style={[localStyles.splitStatNum, { color: theme.text }]}>
                {overviewFilteredStats.present}
              </Text>
              <Text style={[localStyles.splitStatLabel, { color: theme.subText }]}>
                Present
              </Text>
            </View>

            <View
              style={[
                localStyles.splitStatBox,
                { backgroundColor: theme.tagBg, borderColor: theme.border },
              ]}
            >
              <Text style={[localStyles.splitStatNum, { color: theme.text }]}>
                {overviewFilteredStats.absent}
              </Text>
              <Text style={[localStyles.splitStatLabel, { color: theme.subText }]}>
                Absent
              </Text>
            </View>
          </View>
        </View>
      ) : activeTab === 'subject' ? (
        /* TAB 2: BY SUBJECT */
        <View
          style={[
            localStyles.perfCard,
            { backgroundColor: theme.cardBg, borderColor: theme.border },
          ]}
        >
          <View style={localStyles.perfHeaderRow}>
            <Ionicons name="book-outline" size={scale(15)} color={theme.text} />
            <Text style={[localStyles.perfTitle, { color: theme.text }]}>
              Subject-wise Performance
            </Text>
          </View>

          <View style={localStyles.filterInlineRow}>
            <Text style={[localStyles.filterInlineLabel, { color: theme.subText }]}>
              Filter by type
            </Text>
            <TouchableOpacity
              style={[
                localStyles.compactDropdown,
                { backgroundColor: theme.tagBg, borderColor: theme.border },
              ]}
              activeOpacity={0.8}
              onPress={() => setSubjectDropdownOpen((prev) => !prev)}
            >
              <Text style={[localStyles.compactDropdownText, { color: theme.text }]}>
                {getFilterLabel(subjectTypeFilter)}
              </Text>
              <Ionicons
                name={subjectDropdownOpen ? 'chevron-up' : 'chevron-down'}
                size={scale(13)}
                color={theme.subText}
              />
            </TouchableOpacity>
          </View>

          {subjectDropdownOpen && (
            <View
              style={[
                localStyles.dropdownMenu,
                { backgroundColor: theme.tagBg, borderColor: theme.border },
              ]}
            >
              {FILTER_OPTIONS.map((opt) => {
                const isSelected = subjectTypeFilter === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      localStyles.dropdownOption,
                      { borderBottomColor: theme.border },
                      isSelected && { backgroundColor: theme.cardBg },
                    ]}
                    onPress={() => {
                      setSubjectTypeFilter(opt.key);
                      setSubjectDropdownOpen(false);
                    }}
                  >
                    <Text
                      style={{
                        fontSize: scale(11),
                        fontWeight: isSelected ? '800' : '600',
                        color: isSelected ? theme.text : theme.subText,
                      }}
                    >
                      {opt.label}
                    </Text>
                    {isSelected && (
                      <Ionicons name="checkmark" size={scale(14)} color={theme.text} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {filteredSubjects.length === 0 ? (
            <Text
              style={{
                color: theme.subText,
                fontSize: scale(10.5),
                textAlign: 'center',
                paddingVertical: scale(16),
              }}
            >
              No subjects found for {getFilterLabel(subjectTypeFilter)}.
            </Text>
          ) : (
            <View style={{ gap: scale(9), marginTop: scale(6) }}>
              {filteredSubjects.map((sub, idx) => (
                <TouchableOpacity
                  key={sub.code || sub.name || idx}
                  activeOpacity={0.78}
                  onPress={() => setSelectedSubjectModal(sub)}
                  style={[
                    localStyles.subjectDetailCard,
                    {
                      backgroundColor: theme.tagBg,
                      borderColor: theme.border,
                      borderLeftColor: sub.isShort ? '#ef4444' : '#10b981',
                    },
                  ]}
                >
                  <View style={localStyles.subjectCardTop}>
                    <View style={{ flex: 1, paddingRight: scale(8) }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <Text
                          style={[localStyles.subjectNameBold, { color: theme.text }]}
                          numberOfLines={1}
                        >
                          {sub.name}
                        </Text>
                        <Ionicons
                          name="open-outline"
                          size={scale(11)}
                          color={theme.subText}
                        />
                      </View>

                      <Text style={[localStyles.subjectSubMeta, { color: theme.subText }]}>
                        {[
                          sub.code && sub.code !== sub.name ? sub.code : '',
                          sub.rawCourseType,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </Text>

                      {sub.facultyName ? (
                        <Text style={[localStyles.subjectSubMeta, { color: theme.subText }]}>
                          Faculty: {sub.facultyName}
                        </Text>
                      ) : null}

                      {sub.section ? (
                        <Text style={[localStyles.subjectSubMeta, { color: theme.subText }]}>
                          Section: {sub.section}
                        </Text>
                      ) : null}

                      <Text style={[localStyles.clickHintText, { color: theme.subText }]}>
                        Click to view detailed attendance records
                      </Text>
                    </View>

                    <View
                      style={[
                        localStyles.percentPill,
                        {
                          backgroundColor: sub.isShort
                            ? 'rgba(239, 68, 68, 0.16)'
                            : 'rgba(16, 185, 129, 0.16)',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          localStyles.percentPillText,
                          { color: sub.isShort ? '#ef4444' : '#10b981' },
                        ]}
                      >
                        {sub.percentage}%
                      </Text>
                    </View>
                  </View>

                  <View style={localStyles.subjectCountsRow}>
                    <View>
                      <Text style={[localStyles.countLabelSmall, { color: theme.subText }]}>
                        Total Classes
                      </Text>
                      <Text style={[localStyles.countValueBold, { color: theme.text }]}>
                        {sub.total}
                      </Text>
                    </View>

                    <View>
                      <Text style={[localStyles.countLabelSmall, { color: theme.subText }]}>
                        Attended
                      </Text>
                      <Text style={[localStyles.countValueBold, { color: theme.text }]}>
                        {sub.attended}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      localStyles.subProgressTrack,
                      { backgroundColor: theme.cardBg },
                    ]}
                  >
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
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      ) : activeTab === 'records' ? (
        /* TAB 3: RECORDS */
        <View style={{ gap: scale(6) }}>
          {records.map((item, idx) => {
            const statusVal = String(item.status || '').trim().toUpperCase();
            const isPresent = statusVal === 'PRESENT';
            const itemId = item.id || String(idx);

            const classDate = formatDate(
              item.session_date || item.created_at || item.updated_at
            );
            const punchTime = formatTime(item.created_at || item.updated_at);

            const subCode = item.subject_code;
            const subName = item.subject_name;
            const displayTitle = subName || subCode;
            const courseType = item.course_type;
            const facultyName = item.faculty_name;
            const sectionVal = item.section;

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
                <View style={{ flex: 1, paddingRight: scale(8) }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text
                      style={[localStyles.punchTitle, { color: theme.text }]}
                      numberOfLines={1}
                    >
                      {displayTitle}
                    </Text>

                    {subCode && subName && subCode !== subName ? (
                      <View
                        style={[
                          localStyles.inlineBadge,
                          { backgroundColor: theme.tagBg, borderColor: theme.border },
                        ]}
                      >
                        <Text
                          style={[localStyles.inlineBadgeText, { color: theme.subText }]}
                        >
                          {subCode}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {facultyName ? (
                    <Text style={[localStyles.punchFaculty, { color: theme.subText }]}>
                      Faculty:{' '}
                      <Text style={{ color: theme.text, fontWeight: '700' }}>
                        {facultyName}
                      </Text>
                    </Text>
                  ) : null}

                  <Text style={[localStyles.punchDate, { color: theme.subText }]}>
                    {[
                      classDate,
                      punchTime,
                      courseType,
                      sectionVal ? `Sec ${sectionVal}` : '',
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: scale(6) }}>
                  <View
                    style={[
                      localStyles.punchBadge,
                      {
                        backgroundColor: isPresent
                          ? 'rgba(16, 185, 129, 0.15)'
                          : 'rgba(239, 68, 68, 0.15)',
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
                      {statusVal || 'PRESENT'}
                    </Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={scale(14)}
                    color={theme.subText}
                  />
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : (
        /* TAB 4: MONTHLY BREAKDOWN */
        <View style={{ gap: scale(8) }}>
          {monthlyBreakdown.map((m) => {
            const isShort = m.percentage < 75;
            return (
              <View
                key={m.key}
                style={[
                  localStyles.subjectCard,
                  { backgroundColor: theme.cardBg, borderColor: theme.border },
                ]}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Text style={[localStyles.subjectTitleText, { color: theme.text }]}>
                    {m.label}
                  </Text>
                  <Text
                    style={{
                      fontSize: scale(13),
                      fontWeight: '900',
                      color: isShort ? '#ef4444' : '#10b981',
                    }}
                  >
                    {m.percentage}%
                  </Text>
                </View>

                <View
                  style={[
                    localStyles.subProgressTrack,
                    { backgroundColor: theme.tagBg, marginTop: scale(8) },
                  ]}
                >
                  <View
                    style={[
                      localStyles.progressBar,
                      {
                        width: `${Math.min(100, m.percentage)}%`,
                        backgroundColor: isShort ? '#ef4444' : '#10b981',
                      },
                    ]}
                  />
                </View>

                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    marginTop: scale(5),
                  }}
                >
                  <Text style={{ fontSize: scale(9), color: theme.subText }}>
                    Present: {m.attended} / {m.total}
                  </Text>
                  <Text style={{ fontSize: scale(9), color: theme.subText }}>
                    Absent: {m.absent}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Modal 1: Subject-Specific Detailed Records Modal */}
      <Modal
        visible={!!selectedSubjectModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setSelectedSubjectModal(null)}
      >
        <View style={localStyles.modalOverlay}>
          <TouchableOpacity
            style={localStyles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setSelectedSubjectModal(null)}
          />
          <View
            style={[
              localStyles.modalBox,
              { backgroundColor: theme.cardBg, borderColor: theme.border, maxHeight: '78%' },
            ]}
          >
            <View style={[localStyles.modalHeader, { borderBottomColor: theme.border }]}>
              <View style={{ flex: 1, paddingRight: scale(6) }}>
                <Text style={[localStyles.modalTitle, { color: theme.text }]}>
                  {selectedSubjectModal?.name}
                </Text>
                <Text style={[localStyles.modalSub, { color: theme.subText }]}>
                  {[
                    selectedSubjectModal?.code,
                    selectedSubjectModal?.rawCourseType,
                    selectedSubjectModal?.facultyName,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedSubjectModal(null)}>
                <Ionicons name="close" size={scale(18)} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {(selectedSubjectModal?.records || []).map((rec, i) => {
                const isPresent =
                  String(rec.status || '').trim().toUpperCase() === 'PRESENT';
                const dStr = formatDate(rec.session_date || rec.created_at);
                const tStr = formatTime(rec.created_at || rec.updated_at);

                return (
                  <View
                    key={rec.id || i}
                    style={[
                      localStyles.modalRow,
                      { borderBottomColor: theme.border },
                    ]}
                  >
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={[localStyles.modalRowVal, { color: theme.text }]}>
                        {dStr} {tStr ? `• ${tStr}` : ''}
                      </Text>
                      {rec.faculty_name ? (
                        <Text
                          style={{
                            fontSize: scale(9),
                            color: theme.subText,
                            marginTop: 2,
                          }}
                        >
                          Marked by: {rec.faculty_name}
                        </Text>
                      ) : null}
                    </View>
                    <Text
                      style={{
                        fontSize: scale(10),
                        fontWeight: '800',
                        color: isPresent ? '#10b981' : '#ef4444',
                      }}
                    >
                      {isPresent ? 'PRESENT' : 'ABSENT'}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={[localStyles.modalDoneBtn, { backgroundColor: theme.text }]}
              activeOpacity={0.85}
              onPress={() => setSelectedSubjectModal(null)}
            >
              <Text style={[localStyles.modalDoneBtnText, { color: theme.cardBg }]}>
                Close
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal 2: Single Punch Detail Modal */}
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
          <View
            style={[
              localStyles.modalBox,
              { backgroundColor: theme.cardBg, borderColor: theme.border },
            ]}
          >
            <View style={[localStyles.modalHeader, { borderBottomColor: theme.border }]}>
              <View style={{ flex: 1, paddingRight: scale(6) }}>
                <Text
                  style={[localStyles.modalTitle, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {selectedRecord?.subject_name || selectedRecord?.subject_code}
                </Text>
                <Text style={[localStyles.modalSub, { color: theme.subText }]}>
                  {formatDate(
                    selectedRecord?.session_date || selectedRecord?.created_at
                  )}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedRecord(null)}>
                <Ionicons name="close" size={scale(16)} color={theme.text} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: scale(2), marginVertical: scale(6) }}>
              {selectedRecord?.subject_code ? (
                <View
                  style={[localStyles.modalRow, { borderBottomColor: theme.border }]}
                >
                  <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>
                    Subject Code
                  </Text>
                  <Text style={[localStyles.modalRowVal, { color: theme.text }]}>
                    {selectedRecord.subject_code}
                  </Text>
                </View>
              ) : null}

              {selectedRecord?.subject_name ? (
                <View
                  style={[localStyles.modalRow, { borderBottomColor: theme.border }]}
                >
                  <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>
                    Subject Name
                  </Text>
                  <Text style={[localStyles.modalRowVal, { color: theme.text }]}>
                    {selectedRecord.subject_name}
                  </Text>
                </View>
              ) : null}

              {selectedRecord?.faculty_name ? (
                <View
                  style={[localStyles.modalRow, { borderBottomColor: theme.border }]}
                >
                  <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>
                    Faculty
                  </Text>
                  <Text
                    style={[
                      localStyles.modalRowVal,
                      { color: theme.text, fontWeight: '800' },
                    ]}
                  >
                    {selectedRecord.faculty_name}
                  </Text>
                </View>
              ) : null}

              {selectedRecord?.course_type ? (
                <View
                  style={[localStyles.modalRow, { borderBottomColor: theme.border }]}
                >
                  <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>
                    Course Type
                  </Text>
                  <Text style={[localStyles.modalRowVal, { color: theme.text }]}>
                    {selectedRecord.course_type}
                  </Text>
                </View>
              ) : null}

              {formatTime(
                selectedRecord?.created_at || selectedRecord?.updated_at
              ) ? (
                <View
                  style={[localStyles.modalRow, { borderBottomColor: theme.border }]}
                >
                  <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>
                    Time Logged
                  </Text>
                  <Text style={[localStyles.modalRowVal, { color: theme.text }]}>
                    {formatTime(
                      selectedRecord?.created_at || selectedRecord?.updated_at
                    )}
                  </Text>
                </View>
              ) : null}

              {selectedRecord?.section ? (
                <View
                  style={[localStyles.modalRow, { borderBottomColor: theme.border }]}
                >
                  <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>
                    Section
                  </Text>
                  <Text style={[localStyles.modalRowVal, { color: theme.text }]}>
                    {selectedRecord.section}
                  </Text>
                </View>
              ) : null}

              <View style={[localStyles.modalRow, { borderBottomWidth: 0 }]}>
                <Text style={[localStyles.modalRowKey, { color: theme.subText }]}>
                  Status
                </Text>
                <Text
                  style={[
                    localStyles.modalRowVal,
                    {
                      fontWeight: '900',
                      color:
                        String(selectedRecord?.status || '').toUpperCase() ===
                        'PRESENT'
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
              <Text style={[localStyles.modalDoneBtnText, { color: theme.cardBg }]}>
                Close
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const localStyles = StyleSheet.create({
  wrapper: { paddingBottom: scale(20) },
  card: {
    borderRadius: 8,
    borderWidth: 1.2,
    padding: scale(11),
    marginBottom: scale(8),
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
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
  switchRow: {
    flexDirection: 'row',
    borderRadius: 6,
    borderWidth: 1,
    padding: 2,
    marginBottom: scale(8),
  },
  tabBtn: {
    flex: 1,
    paddingVertical: scale(5.5),
    alignItems: 'center',
    borderRadius: 5,
  },
  tabBtnText: { fontSize: scale(9.5), fontWeight: '700' },
  perfCard: {
    borderRadius: 10,
    borderWidth: 1.2,
    padding: scale(12),
  },
  perfHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: scale(10),
  },
  perfTitle: {
    fontSize: scale(13),
    fontWeight: '800',
  },
  dropdownBox: {
    height: scale(38),
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: scale(12),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownText: {
    fontSize: scale(11.5),
    fontWeight: '700',
  },
  dropdownMenu: {
    marginTop: scale(4),
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  dropdownOption: {
    paddingHorizontal: scale(12),
    paddingVertical: scale(9),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  ringContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: scale(18),
  },
  ringOuter: {
    width: scale(108),
    height: scale(108),
    borderRadius: scale(54),
    borderWidth: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringPercentText: {
    fontSize: scale(18),
    fontWeight: '900',
  },
  ringSubText: {
    fontSize: scale(8.5),
    fontWeight: '800',
    marginTop: 2,
    letterSpacing: 0.4,
  },
  splitBoxesRow: {
    flexDirection: 'row',
    gap: scale(10),
  },
  splitStatBox: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    paddingVertical: scale(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitStatNum: {
    fontSize: scale(16),
    fontWeight: '900',
  },
  splitStatLabel: {
    fontSize: scale(10),
    fontWeight: '600',
    marginTop: 2,
  },
  filterInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: scale(6),
  },
  filterInlineLabel: {
    fontSize: scale(11),
    fontWeight: '600',
  },
  compactDropdown: {
    minWidth: scale(120),
    height: scale(32),
    borderRadius: 7,
    borderWidth: 1,
    paddingHorizontal: scale(10),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  compactDropdownText: {
    fontSize: scale(11),
    fontWeight: '700',
  },
  subjectDetailCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderLeftWidth: 3.5,
    padding: scale(11),
  },
  subjectCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  subjectNameBold: {
    fontSize: scale(12.5),
    fontWeight: '800',
  },
  subjectSubMeta: {
    fontSize: scale(9.5),
    marginTop: 2,
  },
  clickHintText: {
    fontSize: scale(9),
    marginTop: scale(4),
    fontStyle: 'italic',
  },
  percentPill: {
    paddingHorizontal: scale(8),
    paddingVertical: scale(3),
    borderRadius: 6,
  },
  percentPillText: {
    fontSize: scale(11),
    fontWeight: '800',
  },
  subjectCountsRow: {
    flexDirection: 'row',
    gap: scale(28),
    marginTop: scale(10),
    marginBottom: scale(8),
  },
  countLabelSmall: {
    fontSize: scale(9),
    fontWeight: '600',
  },
  countValueBold: {
    fontSize: scale(13),
    fontWeight: '900',
    marginTop: 1,
  },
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
  inlineBadge: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
    borderWidth: 1,
  },
  inlineBadgeText: { fontSize: scale(7.5), fontWeight: '800' },
  punchBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
  },
  punchBadgeText: { fontSize: scale(8.5), fontWeight: '800' },
  emptyBox: {
    borderRadius: 8,
    borderWidth: 1,
    padding: scale(18),
    alignItems: 'center',
    justifyContent: 'center',
  },
  subProgressTrack: {
    height: 5,
    borderRadius: 2.5,
    width: '100%',
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 2.5,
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

export default AttendancePanel;