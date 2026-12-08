import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';

import { ParentDashboardScreen as RawParentDashboardScreen } from './ParentDashboardScreen';
import { ParentAttendancePanel as RawParentAttendancePanel } from './ParentAttendancePanel';
import { ParentAcademicsPanel as RawParentAcademicsPanel } from './ParentAcademicsPanel';
import { ParentFeesPanel as RawParentFeesPanel } from './ParentFeesPanel';
import { ParentNoticesPanel as RawParentNoticesPanel } from './ParentNoticesPanel';
import { ParentProfilePanel as RawParentProfilePanel } from './ParentProfilePanel';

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

export const ParentDashboardScreen = withCompactScale(RawParentDashboardScreen);
export const ParentAttendancePanel = withCompactScale(RawParentAttendancePanel);
export const ParentAcademicsPanel = withCompactScale(RawParentAcademicsPanel);
export const ParentFeesPanel = withCompactScale(RawParentFeesPanel);
export const ParentNoticesPanel = withCompactScale(RawParentNoticesPanel);
export const ParentProfilePanel = withCompactScale(RawParentProfilePanel);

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