import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Dimensions,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BASE_URL } from '../../config/apiConfig';

const { width } = Dimensions.get('window');
const isSmallDevice = width < 380;
const scale = (size) => (isSmallDevice ? Math.round(size * 0.92) : size);

const DAYS = [
  { key: 'MONDAY', label: 'MON' },
  { key: 'TUESDAY', label: 'TUE' },
  { key: 'WEDNESDAY', label: 'WED' },
  { key: 'THURSDAY', label: 'THU' },
  { key: 'FRIDAY', label: 'FRI' },
  { key: 'SATURDAY', label: 'SAT' },
];

export const FacultyTimetablePanel = ({ profile, onBack, theme, token }) => {
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState('MONDAY');
  const [allBackendSlots, setAllBackendSlots] = useState([]);

  const dept = profile?.department_code || profile?.branch || 'ME';
  const sem = profile?.current_sem || profile?.semester || 3;
  const sec = profile?.section || 'A';
  const facName = String(profile?.full_name || '').trim();

  const parseDayKey = (rawKey) => {
    const k = String(rawKey || '').trim().toUpperCase();
    if (k.startsWith('MON')) return 'MONDAY';
    if (k.startsWith('TUE')) return 'TUESDAY';
    if (k.startsWith('WED')) return 'WEDNESDAY';
    if (k.startsWith('THU')) return 'THURSDAY';
    if (k.startsWith('FRI')) return 'FRIDAY';
    if (k.startsWith('SAT')) return 'SATURDAY';
    return null;
  };

  const fetchTimetable = useCallback(async () => {
    setLoading(true);

    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    const endpoints = [
      `${BASE_URL}/api/v1/timetable/class?department_code=${encodeURIComponent(dept)}&semester=${encodeURIComponent(sem)}&section=${encodeURIComponent(sec)}`,
      `${BASE_URL}/api/v1/timetable`,
    ];

    let liveData = [];

    for (const url of endpoints) {
      try {
        const res = await fetch(url, { headers });
        if (res.ok) {
          const json = await res.json();
          const list = Array.isArray(json)
            ? json
            : json?.timetable || json?.schedule || json?.data || json?.items || [];

          if (Array.isArray(list) && list.length > 0) {
            liveData = list;
            break;
          }
        }
      } catch (_) {}
    }

    setAllBackendSlots(liveData);

    const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    const todayKey = parseDayKey(todayName);
    if (todayKey) {
      setSelectedDay(todayKey);
    }

    setLoading(false);
  }, [dept, sem, sec, token]);

  useEffect(() => {
    fetchTimetable();
  }, [fetchTimetable]);

  // NO FILTER: Backend se jo bhi slots aaye hain seedha render karo
  const groupedTimetable = useMemo(() => {
    const map = {
      MONDAY: [],
      TUESDAY: [],
      WEDNESDAY: [],
      THURSDAY: [],
      FRIDAY: [],
      SATURDAY: [],
    };

    allBackendSlots.forEach((slot) => {
      const d = parseDayKey(slot.day_of_week || slot.day);
      if (d && map[d]) {
        map[d].push(slot);
      }
    });

    const parseHour = (timeVal) => {
      if (!timeVal) return 0;
      const clean = String(timeVal).split('-')[0].trim();
      const parts = clean.split(':').map(Number);
      const h = parts[0] || 0;
      const m = parts[1] || 0;
      return (h >= 1 && h <= 6 ? h + 12 : h) * 60 + m;
    };

    Object.keys(map).forEach((d) => {
      map[d].sort((a, b) => {
        const aStart = a.start_time || a.time;
        const bStart = b.start_time || b.time;
        return parseHour(aStart) - parseHour(bStart);
      });
    });

    return map;
  }, [allBackendSlots]);

  const currentDaySlots = groupedTimetable[selectedDay] || [];

  const formatDisplayTime = (slot) => {
    if (slot.start_time && slot.end_time) {
      const s = String(slot.start_time).slice(0, 5);
      const e = String(slot.end_time).slice(0, 5);
      return { start: s, end: e };
    }
    const parts = String(slot.time || '10:00 - 11:00').split('-');
    return {
      start: parts[0]?.trim() || '--:--',
      end: parts[1]?.trim() || '--:--',
    };
  };

  return (
    <View style={styles.wrapper}>
      {/* Top Header Card */}
      <View style={[styles.headerCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
        <View style={styles.topRow}>
          <TouchableOpacity
            onPress={() => (onBack ? onBack() : null)}
            style={styles.backBtn}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={scale(15)} color={theme.text} />
            <Text style={[styles.backText, { color: theme.text }]}>Dashboard</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.refreshBtn, { backgroundColor: theme.tagBg, borderColor: theme.border }]}
            onPress={fetchTimetable}
            disabled={loading}
          >
            <Ionicons name="refresh-outline" size={scale(14)} color={theme.text} />
          </TouchableOpacity>
        </View>

        <Text style={[styles.title, { color: theme.text }]}>Weekly Schedule</Text>
        <Text style={[styles.meta, { color: theme.subText }]}>
          {facName || 'Faculty Member'} • {dept}
        </Text>
      </View>

      {/* Weekdays Tabs with Counts */}
      <View style={styles.daySelectorContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayTabs}>
          {DAYS.map((d) => {
            const isActive = selectedDay === d.key;
            const count = (groupedTimetable[d.key] || []).length;

            return (
              <TouchableOpacity
                key={d.key}
                style={[
                  styles.dayTab,
                  {
                    backgroundColor: isActive ? theme.text : theme.cardBg,
                    borderColor: isActive ? theme.text : theme.border,
                  },
                ]}
                onPress={() => setSelectedDay(d.key)}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.dayTabText,
                    {
                      color: isActive ? theme.cardBg : theme.subText,
                      fontWeight: isActive ? '800' : '600',
                    },
                  ]}
                >
                  {d.label}
                </Text>
                {count > 0 && (
                  <View
                    style={[
                      styles.countBadge,
                      { backgroundColor: isActive ? '#27272a' : theme.tagBg },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: scale(8.5),
                        fontWeight: '800',
                        color: isActive ? '#ffffff' : theme.subText,
                      }}
                    >
                      {count}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Slots List */}
      {loading ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="small" color={theme.text} />
          <Text style={{ color: theme.subText, fontSize: scale(11), marginTop: scale(8) }}>
            Loading routine from database...
          </Text>
        </View>
      ) : currentDaySlots.length === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          <Ionicons name="calendar-outline" size={scale(28)} color={theme.subText} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>No Sessions Scheduled</Text>
          <Text style={[styles.emptySub, { color: theme.subText }]}>
            No timetable slots found for {selectedDay}.
          </Text>
        </View>
      ) : (
        <View style={{ gap: scale(8) }}>
          {currentDaySlots.map((slot, idx) => {
            const courseType = slot.course_type || slot.type || 'RTU_THEORY';
            const timeObj = formatDisplayTime(slot);

            return (
              <View
                key={slot.id || idx}
                style={[styles.slotCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
              >
                <View style={styles.timeColumn}>
                  <Text style={[styles.timeMain, { color: theme.text }]}>{timeObj.start}</Text>
                  <Text style={[styles.timeSub, { color: theme.subText }]}>{timeObj.end}</Text>
                </View>

                <View style={[styles.vDivider, { backgroundColor: theme.border }]} />

                <View style={{ flex: 1, paddingLeft: scale(8) }}>
                  <View style={styles.cardHeaderRow}>
                    <Text style={[styles.subjectName, { color: theme.text }]} numberOfLines={1}>
                      {slot.subject_name || slot.subject_code}
                    </Text>
                    <View style={[styles.typePill, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
                      <Text style={[styles.typePillText, { color: theme.text }]}>{courseType}</Text>
                    </View>
                  </View>

                  <View style={styles.metaRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <Ionicons name="code-slash-outline" size={scale(11)} color={theme.subText} />
                      <Text style={[styles.metaText, { color: theme.text, fontWeight: '800' }]}>
                        {slot.subject_code}
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <Ionicons name="person-outline" size={scale(11)} color={theme.subText} />
                      <Text style={[styles.metaText, { color: theme.subText }]}>
                        {slot.faculty_name || 'Faculty Member'}
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <Ionicons name="location-outline" size={scale(11)} color={theme.subText} />
                      <Text style={[styles.metaText, { color: theme.subText }]}>
                        {slot.room_number || slot.room || 'TBA'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { paddingBottom: scale(24) },
  headerCard: {
    padding: scale(12),
    borderRadius: 8,
    borderWidth: 1.2,
    marginBottom: scale(10),
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: scale(6),
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  backText: {
    fontSize: scale(11),
    fontWeight: '700',
  },
  refreshBtn: {
    padding: scale(5),
    borderRadius: 5,
    borderWidth: 1,
  },
  title: {
    fontSize: scale(15),
    fontWeight: '900',
  },
  meta: {
    fontSize: scale(10),
    marginTop: 2,
  },
  daySelectorContainer: {
    marginBottom: scale(10),
  },
  dayTabs: {
    flexDirection: 'row',
    gap: scale(6),
  },
  dayTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: scale(10),
    paddingVertical: scale(6),
    borderRadius: 6,
    borderWidth: 1.2,
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  dayTabText: {
    fontSize: scale(10.5),
  },
  countBadge: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 8,
  },
  loaderBox: {
    paddingVertical: scale(36),
    alignItems: 'center',
  },
  emptyBox: {
    padding: scale(22),
    borderRadius: 8,
    borderWidth: 1.2,
    alignItems: 'center',
    marginTop: scale(4),
  },
  emptyTitle: {
    fontSize: scale(13),
    fontWeight: '800',
    marginTop: scale(6),
  },
  emptySub: {
    fontSize: scale(10.5),
    textAlign: 'center',
    marginTop: scale(2),
  },
  slotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: scale(10),
    borderRadius: 8,
    borderWidth: 1.2,
  },
  timeColumn: {
    minWidth: scale(56),
    alignItems: 'flex-start',
  },
  timeMain: {
    fontSize: scale(11.5),
    fontWeight: '800',
  },
  timeSub: {
    fontSize: scale(9.5),
    marginTop: 1,
  },
  vDivider: {
    width: 1,
    height: '75%',
    marginLeft: scale(4),
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: scale(4),
  },
  subjectName: {
    fontSize: scale(12),
    fontWeight: '800',
    flex: 1,
    paddingRight: scale(6),
  },
  typePill: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
  },
  typePillText: {
    fontSize: scale(8),
    fontWeight: '800',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: scale(4),
  },
  metaText: {
    fontSize: scale(10),
    fontWeight: '500',
  },
});

export default FacultyTimetablePanel;