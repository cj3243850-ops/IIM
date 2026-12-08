import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');
const isSmallDevice = width < 380;
const scale = (size) => (isSmallDevice ? Math.round(size * 0.92) : size);

export const FacultyAllocationsPanel = ({ allocations = [], onSelectClass, theme }) => {
  if (!allocations || allocations.length === 0) {
    return (
      <View style={[styles.emptyCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
        <Ionicons name="folder-open-outline" size={scale(18)} color={theme.subText} />
        <Text style={[styles.emptyTitle, { color: theme.text }]}>No Classes Assigned</Text>
      </View>
    );
  }

  return (
    <View style={styles.listWrapper}>
      {allocations.map((item, idx) => {
        const typeLabel =
          item.course_type ||
          (item.subject_code?.includes('LAB') || item.subject_code === 'EC302'
            ? 'LAB'
            : 'RTU_THEORY');
        const sem = item.semester || 3;
        const sec = item.section || 'A';

        return (
          <View
            key={item.id || `${item.subject_code}-${sec}-${idx}`}
            style={[styles.classCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
          >
            {/* Top Row: Type Pill + Quick Meta */}
            <View style={styles.cardTopRow}>
              <View style={[styles.monoPill, { backgroundColor: theme.tagBg || '#18181b', borderColor: theme.border }]}>
                <Text style={[styles.monoPillText, { color: theme.text }]}>{typeLabel}</Text>
              </View>

              <Text style={[styles.metaSummary, { color: theme.subText }]}>
                Sem {sem} • Sec {sec}
              </Text>
            </View>

            {/* Subject Details */}
            <Text style={[styles.subjectTitle, { color: theme.text }]} numberOfLines={1}>
              {item.subject_name || `${item.subject_code} Course`}
            </Text>

            <Text style={[styles.subjectCode, { color: theme.subText }]}>
              {item.subject_code}
            </Text>

            {/* Action Row */}
            <View style={[styles.actionRow, { borderTopColor: theme.border }]}>
              <View style={styles.secBadge}>
                <Ionicons name="people-outline" size={scale(11)} color={theme.subText} />
                <Text style={[styles.secText, { color: theme.subText }]}>Sec {sec}</Text>
              </View>

              <TouchableOpacity
                style={styles.attendanceBtn}
                activeOpacity={0.85}
                onPress={() => onSelectClass && onSelectClass(item)}
              >
                <Text style={styles.attendanceBtnText}>Attendance</Text>
                <Ionicons name="chevron-forward" size={scale(11)} color="#000000" />
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  listWrapper: {
    gap: scale(6),
  },
  classCard: {
    borderRadius: 7,
    borderWidth: 1.2,
    padding: scale(9),
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: scale(3),
  },
  monoPill: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
  },
  monoPillText: {
    fontSize: scale(7.5),
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  metaSummary: {
    fontSize: scale(9),
    fontWeight: '600',
  },
  subjectTitle: {
    fontSize: scale(13),
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subjectCode: {
    fontSize: scale(9.5),
    fontWeight: '600',
    marginTop: 1,
    marginBottom: scale(6),
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: scale(6),
  },
  secBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  secText: {
    fontSize: scale(9.5),
    fontWeight: '600',
  },
  attendanceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#ffffff',
    paddingVertical: scale(4),
    paddingHorizontal: scale(8),
    borderRadius: 5,
  },
  attendanceBtnText: {
    color: '#000000',
    fontSize: scale(9.5),
    fontWeight: '800',
  },
  emptyCard: {
    padding: scale(15),
    borderRadius: 7,
    borderWidth: 1.2,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: scale(11),
    fontWeight: '700',
    marginTop: scale(3),
  },
});

export default FacultyAllocationsPanel;