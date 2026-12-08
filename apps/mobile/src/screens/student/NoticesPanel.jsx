import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  TouchableOpacity,
  Modal,
  Platform,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BASE_URL } from '../../config/apiConfig';

const { width } = Dimensions.get('window');
const isSmallDevice = width < 380;
const scale = (size) => (isSmallDevice ? Math.round(size * 0.9) : size);

const formatNoticeDate = (rawDate) => {
  if (!rawDate) return 'Recent';
  try {
    const d = new Date(rawDate);
    if (isNaN(d.getTime())) return String(rawDate).split('T')[0];
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(rawDate).split('T')[0];
  }
};

export const NoticesPanel = ({ theme, token, profile, authPayload, userData }) => {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedNotice, setSelectedNotice] = useState(null);

  const studentId = profile?.roll_number || profile?.id || '25CS01';

  const effectiveToken =
    token ||
    authPayload?.access_token ||
    authPayload?.token ||
    userData?.token ||
    userData?.access_token;

  const fetchNotices = useCallback(async () => {
    setLoading(true);
    try {
      const headers = {
        'Content-Type': 'application/json',
        ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
      };

      let res = await fetch(`${BASE_URL}/api/v1/announcements/${studentId}`, { headers }).catch(() => null);
      
      if (!res || !res.ok) {
        res = await fetch(`${BASE_URL}/api/v1/announcements`, { headers }).catch(() => null);
      }

      if (res && res.ok) {
        const data = await res.json();
        const rawList = Array.isArray(data) ? data : [];
        
        // Strict Student-only filtering: Parent ya Faculty-only notices hide rahenge
        const studentRelevant = rawList.filter((item) => {
          const target = String(item.target_audience || item.tag || '').trim().toUpperCase();
          if (!target || target === 'ALL' || target === 'CAMPUS' || target === 'BOTH') return true;
          if (target.includes('STUDENT')) return true;
          return false;
        });

        setNotices(studentRelevant);
      } else {
        setNotices([]);
      }
    } catch (e) {
      console.log('Error fetching student notices:', e);
      setNotices([]);
    } finally {
      setLoading(false);
    }
  }, [studentId, effectiveToken]);

  useEffect(() => {
    fetchNotices();
  }, [fetchNotices]);

  return (
    <View style={styles.wrapper}>
      {/* Header Row */}
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.mainHeading, { color: theme.text }]}>Circulars & Notices</Text>
          <Text style={[styles.subHeading, { color: theme.subText }]}>Official announcements for your batch</Text>
        </View>
        <TouchableOpacity
          style={[styles.refreshBtn, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
          onPress={fetchNotices}
          activeOpacity={0.7}
        >
          <Ionicons name="refresh-outline" size={scale(14)} color={theme.text} />
        </TouchableOpacity>
      </View>

      {/* Notices Feed */}
      {loading ? (
        <View style={styles.loaderBox}>
          <ActivityIndicator size="small" color={theme.text} />
          <Text style={{ color: theme.subText, fontSize: scale(10.5), marginTop: scale(6) }}>Loading circulars...</Text>
        </View>
      ) : notices.length === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          <Ionicons name="notifications-off-outline" size={scale(24)} color={theme.subText} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>No Circulars Available</Text>
          <Text style={{ color: theme.subText, fontSize: scale(10.5), marginTop: 2 }}>No announcements published for students yet.</Text>
        </View>
      ) : (
        <View style={{ gap: scale(8) }}>
          {notices.map((n, idx) => (
            <TouchableOpacity
              key={n.id || idx}
              style={[styles.noticeCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
              activeOpacity={0.75}
              onPress={() => setSelectedNotice(n)}
            >
              <View style={styles.cardHeader}>
                <View style={[styles.tagBadge, { backgroundColor: theme.tagBg || '#18181b', borderColor: theme.border }]}>
                  <Text style={[styles.tagText, { color: theme.text }]}>
                    CIRCULAR
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Ionicons name="time-outline" size={scale(11)} color={theme.subText} />
                  <Text style={[styles.dateText, { color: theme.subText }]}>
                    {n.posted_time_ago || formatNoticeDate(n.created_at || n.date)}
                  </Text>
                </View>
              </View>

              <Text style={[styles.noticeTitle, { color: theme.text }]} numberOfLines={1}>
                {n.title}
              </Text>

              {n.content ? (
                <Text style={[styles.noticeBody, { color: theme.subText }]} numberOfLines={2}>
                  {n.content}
                </Text>
              ) : null}

              <View style={[styles.cardFooter, { borderTopColor: theme.border }]}>
                <Text style={[styles.authText, { color: theme.subText }]}>
                  By: {n.author_name || 'Academic Office'}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                  <Text style={[styles.viewText, { color: theme.text }]}>Read</Text>
                  <Ionicons name="chevron-forward" size={scale(11)} color={theme.text} />
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Notice Detail Modal */}
      <Modal
        visible={!!selectedNotice}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedNotice(null)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.backdropTap}
            activeOpacity={1}
            onPress={() => setSelectedNotice(null)}
          />

          <View style={[styles.dialogCard, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
            {selectedNotice && (
              <>
                <View style={[styles.dialogHeader, { borderBottomColor: theme.border }]}>
                  <View style={[styles.tagBadge, { backgroundColor: theme.tagBg || '#18181b', borderColor: theme.border }]}>
                    <Text style={[styles.tagText, { color: theme.text }]}>CIRCULAR</Text>
                  </View>
                  <TouchableOpacity onPress={() => setSelectedNotice(null)} style={{ padding: 2 }}>
                    <Ionicons name="close" size={scale(16)} color={theme.text} />
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ maxHeight: scale(260), marginVertical: scale(8) }} showsVerticalScrollIndicator={false}>
                  <Text style={[styles.modalTitle, { color: theme.text }]}>
                    {selectedNotice.title}
                  </Text>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: scale(8) }}>
                    <Ionicons name="calendar-outline" size={scale(11)} color={theme.subText} />
                    <Text style={[styles.dateText, { color: theme.subText }]}>
                      {selectedNotice.posted_time_ago || formatNoticeDate(selectedNotice.created_at || selectedNotice.date)} • {selectedNotice.author_name || 'Academic Office'}
                    </Text>
                  </View>

                  <Text style={[styles.modalBody, { color: theme.subText }]}>
                    {selectedNotice.content || 'Official announcement.'}
                  </Text>
                </ScrollView>

                <TouchableOpacity
                  style={[styles.closeBtn, { backgroundColor: theme.text }]}
                  activeOpacity={0.8}
                  onPress={() => setSelectedNotice(null)}
                >
                  <Text style={[styles.closeBtnText, { color: theme.cardBg }]}>Close</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    paddingBottom: scale(20),
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: scale(10),
  },
  mainHeading: {
    fontSize: scale(14),
    fontWeight: '800',
  },
  subHeading: {
    fontSize: scale(10),
    marginTop: 1,
  },
  refreshBtn: {
    width: scale(28),
    height: scale(28),
    borderRadius: 6,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { outlineStyle: 'none' } }),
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
  },
  emptyTitle: {
    fontSize: scale(12.5),
    fontWeight: '700',
    marginTop: 4,
  },
  noticeCard: {
    borderRadius: 8,
    borderWidth: 1.2,
    padding: scale(10),
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: scale(4),
  },
  tagBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
  },
  tagText: {
    fontSize: scale(7.5),
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  dateText: {
    fontSize: scale(9.5),
    fontWeight: '500',
  },
  noticeTitle: {
    fontSize: scale(12.5),
    fontWeight: '700',
    marginBottom: 2,
  },
  noticeBody: {
    fontSize: scale(10.5),
    lineHeight: scale(15),
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: scale(5),
    marginTop: scale(6),
  },
  authText: {
    fontSize: scale(9.5),
    fontWeight: '500',
  },
  viewText: {
    fontSize: scale(9.5),
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scale(14),
    zIndex: 110,
  },
  backdropTap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 10,
    borderWidth: 1.2,
    padding: scale(12),
    zIndex: 115,
  },
  dialogHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: scale(6),
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: scale(13.5),
    fontWeight: '800',
    marginBottom: 3,
  },
  modalBody: {
    fontSize: scale(11),
    lineHeight: scale(16),
  },
  closeBtn: {
    paddingVertical: scale(8),
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: scale(2),
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  closeBtnText: {
    fontSize: scale(10.5),
    fontWeight: '800',
  },
});

export default NoticesPanel;