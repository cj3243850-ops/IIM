import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BASE_URL } from '../../config/apiConfig';

const showValue = (val) => {
  if (val === null || val === undefined || String(val).trim() === '') {
    return '--';
  }
  return String(val).trim();
};

export const FacultyProfilePanel = ({ profile, token, onLogout, theme }) => {
  const [liveProfile, setLiveProfile] = useState(profile || null);
  const [loading, setLoading] = useState(false);

  const debug = (label, data) => {
    console.log(`[FACULTY PROFILE DEBUG] >>> ${label}:`, data);
  };

  const fetchLiveProfile = useCallback(async () => {
    const targetLookup = profile?.id || profile?.user_id || profile?.faculty_id;
    if (!token || !targetLookup) {
      debug('Missing token or lookup ID, skipping live fetch', { targetLookup, hasToken: Boolean(token) });
      return;
    }

    setLoading(true);
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    };

    const endpoints = [
      `${BASE_URL}/api/v1/faculty/profile/${targetLookup}`,
      `${BASE_URL}/api/v1/profile/${targetLookup}`,
    ];

    for (const url of endpoints) {
      try {
        debug('GET Profile API', url);
        const res = await fetch(url, { headers });
        debug('Profile Status', res.status);
        if (res.ok) {
          const raw = await res.json();
          const p = raw?.data || raw?.profile || raw;
          debug('Live Profile Data Loaded from DB', p);
          setLiveProfile((prev) => ({
            ...prev,
            ...p,
          }));
          break;
        }
      } catch (err) {
        debug('Profile Fetch Network Error', err?.message || err);
      }
    }
    setLoading(false);
  }, [profile, token]);

  useEffect(() => {
    fetchLiveProfile();
  }, [fetchLiveProfile]);

  const openWebsite = async () => {
    try {
      await Linking.openURL('https://www.technonjr.org');
    } catch (e) {
      console.warn('[FACULTY PROFILE] Website Linking Failed:', e?.message);
    }
  };

  const activeProfile = liveProfile || profile;

  const rows = [
    ['Faculty Name', activeProfile?.full_name],
    ['Designation', activeProfile?.designation],
    ['Employee Code', activeProfile?.employee_code],
    ['Department', activeProfile?.department_code],
    ['Official Email', activeProfile?.email],
    ['Mobile Number', activeProfile?.mobile_number],
  ];

  return (
    <View style={styles.wrapper}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <View>
          <Text style={styles.pageTitle}>Faculty Profile</Text>
          <Text style={styles.pageSubtitle}>Verified institutional profile from database</Text>
        </View>
        <TouchableOpacity
          onPress={fetchLiveProfile}
          disabled={loading}
          style={styles.refreshBtn}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Ionicons name="refresh-outline" size={16} color="#a1a1aa" />
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        {rows.map(([label, val], idx) => (
          <View
            key={label}
            style={[styles.detailRow, idx === rows.length - 1 && styles.lastRow]}
          >
            <Text style={styles.detailLabel}>{label}</Text>
            <Text style={styles.detailValue} numberOfLines={2}>
              {showValue(val)}
            </Text>
          </View>
        ))}
      </View>

      <Text style={styles.sectionHeader}>INSTITUTIONAL INFORMATION</Text>

      <View style={styles.card}>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Institution</Text>
          <Text style={styles.detailValue}>Techno India NJR Institute of Technology</Text>
        </View>

        <TouchableOpacity style={styles.detailRow} activeOpacity={0.7} onPress={openWebsite}>
          <Text style={styles.detailLabel}>Official Portal</Text>
          <Text style={styles.linkValue}>technonjr.org ↗</Text>
        </TouchableOpacity>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Campus Location</Text>
          <Text style={styles.detailValue}>Kaladwas, Udaipur (Rajasthan)</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Affiliation</Text>
          <Text style={styles.detailValue}>RTU Kota • AICTE</Text>
        </View>

        <View style={[styles.detailRow, styles.lastRow]}>
          <Text style={styles.detailLabel}>ERP Support</Text>
          <Text style={styles.detailValue}>erp@technonjr.org</Text>
        </View>
      </View>

      {onLogout && (
        <TouchableOpacity
          style={styles.logoutButton}
          activeOpacity={0.8}
          onPress={onLogout}
        >
          <Ionicons name="log-out-outline" size={17} color="#ef4444" />
          <Text style={styles.logoutText}>Sign Out Faculty Portal</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { paddingBottom: 24 },
  pageTitle: { color: '#ffffff', fontSize: 16, fontWeight: '900', marginBottom: 2 },
  pageSubtitle: { color: '#a1a1aa', fontSize: 10 },
  refreshBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  sectionHeader: {
    color: '#a1a1aa',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginBottom: 6,
    marginTop: 5,
  },
  card: {
    backgroundColor: '#09090b',
    borderColor: '#27272a',
    borderWidth: 1.2,
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#27272a',
  },
  lastRow: { borderBottomWidth: 0 },
  detailLabel: { color: '#a1a1aa', fontSize: 10.5, fontWeight: '500', flex: 1 },
  detailValue: { color: '#ffffff', fontSize: 10.5, fontWeight: '700', maxWidth: '60%', textAlign: 'right' },
  linkValue: { color: '#38bdf8', fontSize: 10.5, fontWeight: '700' },
  logoutButton: {
    backgroundColor: 'rgba(239, 68, 68, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 8,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 4,
  },
  logoutText: { color: '#ef4444', fontSize: 11.5, fontWeight: '800' },
});

export default FacultyProfilePanel;