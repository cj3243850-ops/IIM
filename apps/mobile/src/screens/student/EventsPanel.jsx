import React from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { dashboardStyles as styles } from '../../styles/dashboardStyles';

export const EventsPanel = () => {
  const events = [
    { name: 'Campus Hackathon 2026', type: 'Technical', date: 'Oct 20, 2026', status: 'Registered' },
    { name: 'AI & Machine Learning Seminar', type: 'Workshop', date: 'Oct 24, 2026', status: 'Open' },
    { name: 'Annual Sports League', type: 'Sports', date: 'Nov 05, 2026', status: 'Open' },
  ];

  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <View style={styles.panelBanner}>
        <Text style={styles.panelBannerTitle}>Institute Calendar</Text>
        <Text style={styles.panelBannerDesc}>
          Upcoming student hackathons, workshops and technical conferences.
        </Text>
      </View>

      {events.map((ev, idx) => (
        <View key={idx} style={styles.detailRow}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '600' }}>{ev.name}</Text>
            <Text style={{ color: '#71717a', fontSize: 11 }}>{ev.type} • {ev.date}</Text>
          </View>
          <Text style={{ color: ev.status === 'Registered' ? '#10b981' : '#38bdf8', fontWeight: '700', fontSize: 12 }}>
            {ev.status}
          </Text>
        </View>
      ))}

      <TouchableOpacity style={styles.actionButton} activeOpacity={0.8}>
        <Text style={styles.actionButtonText}>Register For New Event</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};