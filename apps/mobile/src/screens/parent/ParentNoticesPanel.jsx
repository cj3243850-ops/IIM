import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useResponsiveLayout } from '../../utils/responsive';

export const ParentNoticesPanel = ({ notices, theme }) => {
  const { frameWidth, scale } = useResponsiveLayout();
  const localStyles = useMemo(() => createLocalStyles(scale, frameWidth), [scale, frameWidth]);
  const [activeNotice, setActiveNotice] = useState(null);

  // Strict Parent Filtering: Sirf PARENT, PARENTS, ALL, BOTH aur CAMPUS targets
  const parentNotices = (notices || []).filter((n) => {
    const target = String(n.target_audience || n.tag || n.category || '').trim().toUpperCase();
    if (!target || target === 'ALL' || target === 'CAMPUS' || target === 'BOTH') return true;
    if (target.includes('PARENT')) return true;
    return false;
  });

  return (
    <View style={localStyles.wrapper}>
      <Text style={[localStyles.sectionHeader, { color: theme.subText }]}>
        Guardian Circulars & Advisories
      </Text>

      {parentNotices.length === 0 ? (
        <View style={[localStyles.emptyBox, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
          <Ionicons name="notifications-off-outline" size={scale(24)} color={theme.subText} />
          <Text style={[localStyles.emptyTitle, { color: theme.text }]}>No Circulars Available</Text>
          <Text style={{ color: theme.subText, fontSize: scale(10.5), marginTop: 2 }}>
            No official circulars published for parents yet.
          </Text>
        </View>
      ) : (
        <View style={{ gap: scale(8) }}>
          {parentNotices.map((n, idx) => (
            <TouchableOpacity
              key={n.id || idx}
              style={[localStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}
              activeOpacity={0.75}
              onPress={() => setActiveNotice(n)}
            >
              <View style={localStyles.cardTop}>
                <View style={[localStyles.tag, { backgroundColor: theme.tagBg || '#18181b', borderColor: theme.border }]}>
                  <Text style={[localStyles.tagText, { color: theme.text }]}>
                    PARENT ADVISORY
                  </Text>
                </View>
                <Text style={[localStyles.dateText, { color: theme.subText }]}>
                  {n.posted_time_ago || n.date || 'Recent'}
                </Text>
              </View>

              <Text style={[localStyles.titleText, { color: theme.text }]} numberOfLines={1}>
                {n.title}
              </Text>

              {n.content || n.description ? (
                <Text style={[localStyles.noteText, { color: theme.subText }]} numberOfLines={2}>
                  {n.content || n.description}
                </Text>
              ) : null}

              <View style={[localStyles.cardFooter, { borderTopColor: theme.border }]}>
                <Text style={[localStyles.authText, { color: theme.subText }]}>
                  By: {n.author_name || n.authority || 'Administration'}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                  <Text style={[localStyles.viewText, { color: theme.text }]}>Read</Text>
                  <Ionicons name="chevron-forward" size={scale(11)} color={theme.text} />
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Notice Detail Modal */}
      <Modal
        visible={!!activeNotice}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setActiveNotice(null)}
      >
        <View style={localStyles.modalOverlay}>
          <TouchableOpacity
            style={localStyles.modalBackdropTap}
            activeOpacity={1}
            onPress={() => setActiveNotice(null)}
          />
          <View style={[localStyles.modalBox, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
            {activeNotice && (
              <>
                <View style={[localStyles.modalHeader, { borderBottomColor: theme.border }]}>
                  <View style={{ flex: 1, minWidth: 0, paddingRight: scale(6) }}>
                    <Text style={[localStyles.modalTitle, { color: theme.text }]} numberOfLines={1}>
                      {activeNotice.title}
                    </Text>
                    <Text style={{ color: theme.subText, fontSize: scale(9.5), marginTop: 1 }}>
                      {activeNotice.posted_time_ago || activeNotice.date || 'Recent'} • {activeNotice.author_name || 'Academic Office'}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setActiveNotice(null)}>
                    <Ionicons name="close" size={scale(16)} color={theme.text} />
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ maxHeight: scale(260), marginVertical: scale(8) }} showsVerticalScrollIndicator={false}>
                  <Text style={[localStyles.modalContent, { color: theme.text }]}>
                    {activeNotice.content || activeNotice.description || 'Official institutional communication for parents.'}
                  </Text>
                </ScrollView>

                <TouchableOpacity
                  style={[localStyles.closeBtn, { backgroundColor: theme.text }]}
                  activeOpacity={0.85}
                  onPress={() => setActiveNotice(null)}
                >
                  <Text style={[localStyles.closeBtnText, { color: theme.cardBg }]}>Close</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const createLocalStyles = (scale, frameWidth) => StyleSheet.create({
  wrapper: {
    paddingBottom: scale(20),
  },
  sectionHeader: {
    fontSize: scale(10.5),
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: scale(8),
    paddingHorizontal: 2,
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
    marginTop: 4,
  },
  card: {
    borderRadius: 8,
    borderWidth: 1.2,
    padding: scale(10),
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: scale(4),
  },
  tag: {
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
  titleText: {
    fontSize: scale(12.5),
    fontWeight: '700',
    marginBottom: 2,
  },
  noteText: {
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
  modalBackdropTap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
  modalBox: {
    width: '100%',
    maxWidth: Math.min(360, frameWidth - 28),
    borderRadius: 10,
    borderWidth: 1.2,
    padding: scale(12),
    zIndex: 115,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: scale(6),
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: scale(13.5),
    fontWeight: '800',
  },
  modalContent: {
    fontSize: scale(11),
    lineHeight: scale(16),
  },
  closeBtn: {
    paddingVertical: scale(8),
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: scale(2),
  },
  closeBtnText: {
    fontSize: scale(10.5),
    fontWeight: '800',
  },
});

export default ParentNoticesPanel;