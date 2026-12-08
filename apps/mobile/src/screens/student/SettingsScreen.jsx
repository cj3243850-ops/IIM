import React from 'react';
import { View, Text, TouchableOpacity, Switch, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export const SettingsScreen = ({ isDarkMode, setIsDarkMode, onLogout }) => {
  return (
    <View style={localStyles.container}>
      <Text style={localStyles.sectionTitle}>App Preferences</Text>

      {/* Theme Toggle Card */}
      <View style={localStyles.settingCard}>
        <View style={localStyles.settingLeft}>
          <View style={localStyles.iconWrapper}>
            <Ionicons
              name={isDarkMode ? 'moon-outline' : 'sunny-outline'}
              size={20}
              color="#ffffff"
            />
          </View>
          <View>
            <Text style={localStyles.settingTitle}>Dark Theme</Text>
            <Text style={localStyles.settingSub}>
              {isDarkMode ? 'Pure Black (#000000) active' : 'Light Theme active'}
            </Text>
          </View>
        </View>
        <Switch
          value={isDarkMode}
          onValueChange={(val) => setIsDarkMode(val)}
          trackColor={{ false: '#3f3f46', true: '#38bdf8' }}
          thumbColor="#ffffff"
        />
      </View>

      {/* Notification Preferences */}
      <Text style={[localStyles.sectionTitle, { marginTop: 24 }]}>Notifications</Text>
      <View style={localStyles.settingCard}>
        <View style={localStyles.settingLeft}>
          <View style={localStyles.iconWrapper}>
            <Ionicons name="notifications-outline" size={20} color="#ffffff" />
          </View>
          <View>
            <Text style={localStyles.settingTitle}>Attendance Alerts</Text>
            <Text style={localStyles.settingSub}>Real-time push notifications</Text>
          </View>
        </View>
        <Switch
          value={true}
          trackColor={{ false: '#3f3f46', true: '#38bdf8' }}
          thumbColor="#ffffff"
        />
      </View>

      {/* Institute Info Card */}
      <Text style={[localStyles.sectionTitle, { marginTop: 24 }]}>About Institute</Text>
      <View style={localStyles.settingCard}>
        <View style={localStyles.settingLeft}>
          <View style={localStyles.iconWrapper}>
            <Ionicons name="business-outline" size={20} color="#ffffff" />
          </View>
          <View>
            <Text style={localStyles.settingTitle}> </Text>
            <Text style={localStyles.settingSub}>RTU College Code: 1075 • Udaipur</Text>
          </View>
        </View>
      </View>

      {/* Log Out Button */}
      {onLogout && (
        <TouchableOpacity
          style={localStyles.logoutBtn}
          activeOpacity={0.8}
          onPress={onLogout}
        >
          <Ionicons name="log-out-outline" size={18} color="#ef4444" />
          <Text style={localStyles.logoutText}>Sign Out from App</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const localStyles = StyleSheet.create({
  container: {
    paddingBottom: 40,
  },
  sectionTitle: {
    color: '#71717a',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
    marginTop: 6,
  },
  settingCard: {
    backgroundColor: '#09090b',
    borderWidth: 1,
    borderColor: '#27272a',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  settingSub: {
    color: '#71717a',
    fontSize: 11,
    marginTop: 2,
  },
  logoutBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.25)',
    borderRadius: 10,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 28,
  },
  logoutText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '700',
  },
});