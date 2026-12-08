import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BASE_URL } from '../../config/apiConfig';

const { width } = Dimensions.get('window');
const isSmallDevice = width < 380;
const scale = (size) => (isSmallDevice ? Math.round(size * 0.9) : size);

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

// Dynamic time slot parser to handle backend "HH:MM:SS" or raw strings cleanly
const formatTimeSlot = (slot) => {
  if (slot?.time_slot) {
    const parts = slot.time_slot.split('-');
    if (parts.length === 2) {
      return {
        start: parts[0].trim(),
        end: parts[1].trim(),
      };
    }
  }

  const formatSingle = (t) => {
    if (!t) return '';
    if (t.includes('AM') || t.includes('PM') || t.includes('am') || t.includes('pm')) {
      return t.trim();
    }
    const [hStr, mStr] = t.split(':');
    let h = parseInt(hStr, 10);
    const m = mStr || '00';
    if (isNaN(h)) return t;
    const period = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${m} ${period}`;
  };

  const start = formatSingle(slot?.start_time) || '';
  const end = formatSingle(slot?.end_time) || '';

  return { start, end };
};

export const StudentTimetablePanel = ({ profile, theme, token }) => {
  const [timetable, setTimetable] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState('MONDAY');

  const studentId = profile?.roll_number || profile?.id || '';

  const fetchTimetable = useCallback(async () => {
    setLoading(true);
    try {
      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };

      let res = null;
      if (studentId) {
        res = await fetch(`${BASE_URL}/api/v1/timetable/${studentId}`, { headers }).catch(() => null);
      }

      if (!res || !res.ok) {
        const sem = profile?.semester;
        const sec = profile?.section;
        const dept = profile?.branch || profile?.department_code;
        if (sem && sec && dept) {
          res = await fetch(`${BASE_URL}/api/v1/timetable/class?department_code=${dept}&semester=${sem}&section=${sec}`, { headers }).catch(() => null);
        }
      }

      if (res && res.ok) {
        const data = await res.json();
        setTimetable(Array.isArray(data) ? data : data?.data || data?.items || []);
      } else {
        setTimetable([]);
      }
    } catch (e) {
      console.log('Error fetching timetable:', e);
      setTimetable([]);
    } finally {
      setLoading(false);
    }
  }, [studentId, token, profile?.semester, profile?.section, profile?.branch, profile?.department_code]);

  useEffect(() => {
    fetchTimetable();
  }, [fetchTimetable]);

  const daySchedule = useMemo(() => {
    return timetable.filter(
      (slot) => (slot.day_of_week || '').toUpperCase() === selectedDay
    );
  }, [timetable, selectedDay]);

  return (
    <View style={styles.wrapper}>
      {/* Context Card */}
      <View style={[styles.headerCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={[styles.title, { color: theme.text }]}>Weekly Routine</Text>
          <TouchableOpacity onPress={fetchTimetable} style={{ padding: 2 }}>
            <Ionicons name="refresh" size={scale(14)} color={theme.subText} />
          </TouchableOpacity>
        </View>
        <Text style={[styles.meta, { color: theme.subText }]}>
          {profile?.branch || profile?.department_code || ''}
          {profile?.semester ? ` • Sem ${profile.semester}` : ''}
          {profile?.section ? ` • Sec ${profile.section}` : ''}
        </Text>
      </View>

      {/* Day Selector Tabs */}
      <View style={styles.daySelectorContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayTabs}>
          {DAYS.map((day) => {
            const isActive = selectedDay === day;
            const count = timetable.filter((s) => (s.day_of_week || '').toUpperCase() === day).length;
            return (
              <TouchableOpacity
                key={day}
                style={[
                  styles.dayTab,
                  {
                    backgroundColor: isActive ? theme.text : theme.cardBg,
                    borderColor: isActive ? theme.text : theme.border,
                  },
                ]}
                onPress={() => setSelectedDay(day)}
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
                  {day.slice(0, 3)}
                </Text>
                {count > 0 && (
                  <View
                    style={[
                      styles.countBadge,
                      {
                        backgroundColor: isActive ? '#000000' : theme.tagBg,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: scale(8),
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

      {/* Timetable List */}
      {loading ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="small" color={theme.text} />
          <Text style={{ color: theme.subText, fontSize: scale(11), marginTop: scale(6) }}>
            Loading routine schedule...
          </Text>
        </View>
      ) : daySchedule.length === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          <Ionicons name="calendar-outline" size={scale(24)} color={theme.subText} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>No Classes on {selectedDay}</Text>
          <Text style={{ color: theme.subText, fontSize: scale(10.5), marginTop: 2 }}>
            No scheduled lectures or labs found.
          </Text>
        </View>
      ) : (
        <View style={{ gap: scale(6) }}>
          {daySchedule.map((slot, idx) => {
            const isBreak = (slot.course_type || '').toUpperCase() === 'BREAK' || (slot.subject_name || '').toLowerCase().includes('break');
            const timeObj = formatTimeSlot(slot);

            if (isBreak) {
              return (
                <View
                  key={slot.id || idx}
                  style={[
                    styles.breakCard,
                    { backgroundColor: theme.cardBg, borderColor: theme.border },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="cafe-outline" size={scale(14)} color="#eab308" />
                    <Text style={[styles.breakTitle, { color: theme.text }]}>
                      {slot.subject_name || 'Break'}
                    </Text>
                  </View>
                  <Text style={{ color: theme.subText, fontSize: scale(10), fontWeight: '600' }}>
                    {slot.time_slot || (timeObj.start ? `${timeObj.start} - ${timeObj.end}` : '')}
                  </Text>
                </View>
              );
            }

            return (
              <View
                key={slot.id || idx}
                style={[
                  styles.slotCard,
                  { backgroundColor: theme.cardBg, borderColor: theme.border },
                ]}
              >
                <View style={styles.timeColumn}>
                  <Text style={[styles.timeMain, { color: theme.text }]}>
                    {timeObj.start || slot.start_time || ''}
                  </Text>
                  <Text style={[styles.timeSub, { color: theme.subText }]}>
                    {timeObj.end || slot.end_time || ''}
                  </Text>
                </View>

                <View style={[styles.vDivider, { backgroundColor: theme.border }]} />

                <View style={{ flex: 1, paddingLeft: scale(8) }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                    <Text style={[styles.subjectName, { color: theme.text }]} numberOfLines={1}>
                      {slot.subject_name || slot.subject_code || ''}
                    </Text>
                    {slot.course_type ? (
                      <View style={[styles.typePill, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
                        <Text style={[styles.typePillText, { color: theme.text }]}>
                          {slot.course_type}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 }}>
                    {slot.faculty_name ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                        <Ionicons name="person-outline" size={scale(11)} color={theme.subText} />
                        <Text style={{ fontSize: scale(10), color: theme.subText }}>
                          {slot.faculty_name}
                        </Text>
                      </View>
                    ) : null}
                    {slot.room_number ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                        <Ionicons name="location-outline" size={scale(11)} color={theme.subText} />
                        <Text style={{ fontSize: scale(10), color: theme.subText }}>
                          {slot.room_number}
                        </Text>
                      </View>
                    ) : null}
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
  wrapper: { paddingBottom: scale(20) },
  headerCard: {
    padding: scale(11),
    borderRadius: 8,
    borderWidth: 1.2,
    marginBottom: scale(8),
  },
  title: {
    fontSize: scale(13.5),
    fontWeight: '800',
  },
  meta: {
    fontSize: scale(10),
    marginTop: 1,
  },
  daySelectorContainer: {
    marginBottom: scale(8),
  },
  dayTabs: {
    flexDirection: 'row',
    gap: scale(5),
  },
  dayTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: scale(9),
    paddingVertical: scale(5),
    borderRadius: 6,
    borderWidth: 1.2,
  },
  dayTabText: {
    fontSize: scale(10.5),
  },
  countBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  loaderBox: {
    paddingVertical: scale(28),
    alignItems: 'center',
  },
  emptyBox: {
    padding: scale(20),
    borderRadius: 8,
    borderWidth: 1.2,
    alignItems: 'center',
    marginTop: 4,
  },
  emptyTitle: {
    fontSize: scale(12.5),
    fontWeight: '700',
    marginTop: 6,
  },
  slotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: scale(9),
    borderRadius: 8,
    borderWidth: 1.2,
  },
  breakCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: scale(9),
    borderRadius: 8,
    borderWidth: 1.2,
    borderStyle: 'dashed',
  },
  breakTitle: {
    fontSize: scale(11.5),
    fontWeight: '700',
  },
  timeColumn: {
    minWidth: scale(62),
    alignItems: 'flex-start',
  },
  timeMain: {
    fontSize: scale(11),
    fontWeight: '800',
  },
  timeSub: {
    fontSize: scale(9),
    marginTop: 1,
  },
  vDivider: {
    width: 1,
    height: '80%',
    marginLeft: 4,
  },
  subjectName: {
    fontSize: scale(11.5),
    fontWeight: '700',
    flex: 1,
    paddingRight: 4,
  },
  typePill: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
  },
  typePillText: {
    fontSize: scale(7.5),
    fontWeight: '800',
  },
});

export default StudentTimetablePanel;