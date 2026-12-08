import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';

import { FacultyDashboardScreen as RawFacultyDashboardScreen } from './FacultyDashboardScreen';
import { FacultyAllocationsPanel as RawFacultyAllocationsPanel } from './FacultyAllocationsPanel';
import { FacultyPunchAttendancePanel as RawFacultyPunchAttendancePanel } from './FacultyPunchAttendancePanel';
import { FacultyAttendanceHistoryPanel as RawFacultyAttendanceHistoryPanel } from './FacultyAttendanceHistoryPanel';
import { FacultyDiscoverPanel as RawFacultyDiscoverPanel } from './FacultyDiscoverPanel';
import { FacultyAnnouncementsPanel as RawFacultyAnnouncementsPanel } from './FacultyAnnouncementsPanel';
import { FacultyProfilePanel as RawFacultyProfilePanel } from './FacultyProfilePanel';
import { FacultyTimetablePanel as RawFacultyTimetablePanel } from './FacultyTimetablePanel';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const isSmallDevice = SCREEN_WIDTH < 380;

// Universal Auto-Scale Wrapper for compact layout
const withCompactScale = (Component) => {
  return (props) => (
    <View style={[indexStyles.compactWrapper, isSmallDevice && indexStyles.smallScale]}>
      <Component {...props} />
    </View>
  );
};

export const FacultyDashboardScreen = withCompactScale(RawFacultyDashboardScreen);
export const FacultyAllocationsPanel = withCompactScale(RawFacultyAllocationsPanel);
export const FacultyPunchAttendancePanel = withCompactScale(RawFacultyPunchAttendancePanel);
export const FacultyAttendanceHistoryPanel = withCompactScale(RawFacultyAttendanceHistoryPanel);
export const FacultyDiscoverPanel = withCompactScale(RawFacultyDiscoverPanel);
export const FacultyAnnouncementsPanel = withCompactScale(RawFacultyAnnouncementsPanel);
export const FacultyProfilePanel = withCompactScale(RawFacultyProfilePanel);
export const FacultyTimetablePanel = withCompactScale(RawFacultyTimetablePanel);

const indexStyles = StyleSheet.create({
  compactWrapper: {
    flex: 1,
    width: '100%',
    backgroundColor: '#000000',
  },
  smallScale: {
    paddingHorizontal: 1,
  },
});