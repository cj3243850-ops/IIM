import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';

import { AttendancePanel as RawAttendancePanel } from './AttendancePanel';
import { AcademicsPanel as RawAcademicsPanel } from './AcademicsPanel';
import { FeesPanel as RawFeesPanel } from './FeesPanel';
import { PlacementsPanel as RawPlacementsPanel } from './PlacementsPanel';
import { HostelPanel as RawHostelPanel } from './HostelPanel';
import { EventsPanel as RawEventsPanel } from './EventsPanel';
import { NoticesPanel as RawNoticesPanel } from './NoticesPanel';
import { ProfilePanel as RawProfilePanel } from './ProfilePanel';
import { StudentDashboardScreen as RawStudentDashboardScreen } from './StudentDashboardScreen';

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

export const AttendancePanel = withCompactScale(RawAttendancePanel);
export const AcademicsPanel = withCompactScale(RawAcademicsPanel);
export const FeesPanel = withCompactScale(RawFeesPanel);
export const PlacementsPanel = withCompactScale(RawPlacementsPanel);
export const HostelPanel = withCompactScale(RawHostelPanel);
export const EventsPanel = withCompactScale(RawEventsPanel);
export const NoticesPanel = withCompactScale(RawNoticesPanel);
export const ProfilePanel = withCompactScale(RawProfilePanel);
export const StudentDashboardScreen = withCompactScale(RawStudentDashboardScreen);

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