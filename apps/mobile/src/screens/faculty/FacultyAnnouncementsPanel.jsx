import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Platform,
  ActivityIndicator,
  Modal,
  Animated,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BASE_URL } from '../../config/apiConfig';

const { width } = Dimensions.get('window');
const isSmallDevice = width < 380;
const scale = (size) => (isSmallDevice ? Math.round(size * 0.9) : size);

export const FacultyAnnouncementsPanel = ({ theme, facultyProfile, token, facultyId, onBack }) => {
  const [scope, setScope] = useState('CLASS');
  const [department, setDepartment] = useState('CSE');
  const [semester, setSemester] = useState(3);
  const [section, setSection] = useState('A');
  const [batch, setBatch] = useState('2025-2029');
  const [audienceTarget, setAudienceTarget] = useState('STUDENTS');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  // Success Popup & Animation States
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const modalScale = useRef(new Animated.Value(0.75)).current;
  const modalOpacity = useRef(new Animated.Value(0)).current;
  const checkmarkScale = useRef(new Animated.Value(0)).current;

  const targetSummary =
    scope === 'CAMPUS'
      ? `ALL CAMPUS • ${audienceTarget}`
      : `${department} Sem ${semester} (Sec ${section}) • ${audienceTarget}`;

  const triggerSuccessAnimation = () => {
    setSuccessModalVisible(true);

    modalScale.setValue(0.75);
    modalOpacity.setValue(0);
    checkmarkScale.setValue(0);

    Animated.parallel([
      Animated.timing(modalOpacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(modalScale, {
        toValue: 1,
        friction: 6,
        tension: 70,
        useNativeDriver: true,
      }),
    ]).start(() => {
      Animated.spring(checkmarkScale, {
        toValue: 1,
        friction: 4,
        tension: 80,
        useNativeDriver: true,
      }).start();
    });

    setTimeout(() => {
      Animated.parallel([
        Animated.timing(modalOpacity, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(modalScale, {
          toValue: 0.9,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setSuccessModalVisible(false);
        if (onBack) onBack();
      });
    }, 2000);
  };

  const handlePublish = async () => {
    setErrorBanner('');

    if (!title.trim()) {
      setErrorBanner('Please enter an announcement heading/title.');
      return;
    }

    setLoading(true);

    const activeFacId = facultyId || facultyProfile?.id || facultyProfile?.fac_id;

    let mappedAudience = audienceTarget;
    if (scope === 'CAMPUS') {
      mappedAudience = audienceTarget === 'BOTH' ? 'ALL' : audienceTarget;
    }

    const payload = {
      faculty_id: activeFacId,
      title: title.trim(),
      content: body.trim() || 'Official academic communication published by faculty.',
      target_audience: mappedAudience,
      target_batch: scope === 'CAMPUS' ? 'ALL' : batch,
      department_code: scope === 'CAMPUS' ? 'ALL' : department,
      target_section: scope === 'CAMPUS' ? 'ALL' : section,
    };

    try {
      const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };

      let res = await fetch(`${BASE_URL}/api/v1/announcements`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      if (res.status === 404 || res.status === 405) {
        res = await fetch(`${BASE_URL}/api/v1/announcements/send`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
      }

      if (res.ok) {
        setTitle('');
        setBody('');
        triggerSuccessAnimation();
      } else {
        const resData = await res.json().catch(() => null);
        const msg =
          typeof resData?.detail === 'object'
            ? JSON.stringify(resData.detail)
            : resData?.detail || 'Failed to publish announcement.';
        setErrorBanner(msg);
      }
    } catch (err) {
      console.log('Error publishing announcement:', err);
      setErrorBanner('Could not connect to backend server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={localStyles.wrapper}>
      {/* Top Header Row with Navigation */}
      <View style={localStyles.topNavigationRow}>
        {onBack && (
          <TouchableOpacity
            style={[localStyles.backButton, { backgroundColor: theme.tagBg, borderColor: theme.border }]}
            activeOpacity={0.7}
            onPress={onBack}
          >
            <Ionicons name="arrow-back" size={scale(14)} color={theme.text} />
            <Text style={[localStyles.backButtonText, { color: theme.text }]}>Back to Desk</Text>
          </TouchableOpacity>
        )}
        <Text style={[localStyles.sectionLabel, { color: theme.subText }]}>
          Broadcast Circular
        </Text>
      </View>

      <View style={[localStyles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
        {errorBanner ? (
          <View style={[localStyles.msgBanner, { backgroundColor: 'rgba(239, 68, 68, 0.15)', borderColor: '#ef4444' }]}>
            <Ionicons name="alert-circle" size={scale(15)} color="#ef4444" />
            <Text style={{ color: '#ef4444', fontSize: scale(11), fontWeight: '700', flex: 1 }}>{errorBanner}</Text>
          </View>
        ) : null}

        {/* 1. Target Scope Switch */}
        <Text style={[localStyles.inputLabel, { color: theme.subText }]}>Target Scope</Text>
        <View style={localStyles.typeRow}>
          {[
            { id: 'CLASS', label: 'Specific Class', icon: 'git-branch-outline' },
            { id: 'CAMPUS', label: 'All Campus', icon: 'business-outline' },
          ].map((item) => {
            const isSelected = scope === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                style={[
                  localStyles.typeBtn,
                  {
                    backgroundColor: isSelected ? theme.text : theme.tagBg,
                    borderColor: isSelected ? theme.text : theme.border,
                  },
                ]}
                activeOpacity={0.7}
                onPress={() => setScope(item.id)}
              >
                <Ionicons
                  name={item.icon}
                  size={scale(13)}
                  color={isSelected ? theme.cardBg : theme.subText}
                />
                <Text
                  style={[
                    localStyles.typeBtnText,
                    { color: isSelected ? theme.cardBg : theme.subText },
                    isSelected && { fontWeight: '800' },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Class Specific Filter Box */}
        {scope === 'CLASS' && (
          <View style={[localStyles.subFilterCard, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
            {/* Semester Horizontal Scroll */}
            <Text style={[localStyles.subFilterLabel, { color: theme.subText }]}>Semester</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={localStyles.scrollRow}
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[
                    localStyles.pillBtn,
                    {
                      backgroundColor: semester === s ? theme.text : theme.cardBg,
                      borderColor: semester === s ? theme.text : theme.border,
                    },
                  ]}
                  onPress={() => {
                    setSemester(s);
                    if (s <= 2) setBatch('2025-2029');
                    else if (s <= 4) setBatch('2024-2028');
                    else setBatch('2023-2027');
                  }}
                >
                  <Text
                    style={[
                      localStyles.pillBtnText,
                      { color: semester === s ? theme.cardBg : theme.text },
                    ]}
                  >
                    Sem {s}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Department Horizontal Scroll */}
            <Text style={[localStyles.subFilterLabel, { color: theme.subText, marginTop: scale(10) }]}>Department</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={localStyles.scrollRow}
            >
              {['CSE', 'ECE', 'ME', 'CE'].map((d) => (
                <TouchableOpacity
                  key={d}
                  style={[
                    localStyles.pillBtn,
                    {
                      backgroundColor: department === d ? theme.text : theme.cardBg,
                      borderColor: department === d ? theme.text : theme.border,
                      minWidth: scale(54),
                    },
                  ]}
                  onPress={() => setDepartment(d)}
                >
                  <Text
                    style={[
                      localStyles.pillBtnText,
                      { color: department === d ? theme.cardBg : theme.text },
                    ]}
                  >
                    {d}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Section Row */}
            <Text style={[localStyles.subFilterLabel, { color: theme.subText, marginTop: scale(10) }]}>Section</Text>
            <View style={localStyles.fixedGridRow}>
              {['ALL', 'A', 'B', 'C'].map((sec) => (
                <TouchableOpacity
                  key={sec}
                  style={[
                    localStyles.gridPill,
                    {
                      backgroundColor: section === sec ? theme.text : theme.cardBg,
                      borderColor: section === sec ? theme.text : theme.border,
                    },
                  ]}
                  onPress={() => setSection(sec)}
                >
                  <Text
                    style={[
                      localStyles.pillBtnText,
                      { color: section === sec ? theme.cardBg : theme.text },
                    ]}
                  >
                    {sec === 'ALL' ? 'All' : sec}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* 2. Target Audience Grid */}
        <Text style={[localStyles.inputLabel, { color: theme.subText, marginTop: scale(12) }]}>
          Audience Target
        </Text>
        <View style={localStyles.audienceGrid}>
          {[
            { id: 'STUDENTS', label: 'Students', icon: 'school-outline' },
            { id: 'PARENTS', label: 'Parents', icon: 'people-circle-outline' },
            { id: 'BOTH', label: 'Students + Parents', icon: 'globe-outline' },
            { id: 'FACULTY', label: 'Faculty', icon: 'briefcase-outline' },
          ].map((item) => {
            const isSelected = audienceTarget === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                style={[
                  localStyles.audienceCard,
                  {
                    backgroundColor: isSelected ? theme.text : theme.tagBg,
                    borderColor: isSelected ? theme.text : theme.border,
                  },
                ]}
                activeOpacity={0.7}
                onPress={() => setAudienceTarget(item.id)}
              >
                <Ionicons
                  name={item.icon}
                  size={scale(14)}
                  color={isSelected ? theme.cardBg : theme.text}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    localStyles.audienceText,
                    { color: isSelected ? theme.cardBg : theme.text },
                    isSelected && { fontWeight: '800' },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Routing Indicator Summary */}
        <View style={[localStyles.indicatorPill, { backgroundColor: theme.tagBg, borderColor: theme.border }]}>
          <Ionicons name="paper-plane" size={scale(12)} color="#10b981" />
          <Text style={[localStyles.indicatorText, { color: theme.text }]} numberOfLines={1}>
            Delivering to: <Text style={{ color: '#10b981', fontWeight: '800' }}>{targetSummary}</Text>
          </Text>
        </View>

        {/* Notice Title Input */}
        <Text style={[localStyles.inputLabel, { color: theme.subText, marginTop: scale(12) }]}>
          Announcement Title
        </Text>
        <TextInput
          style={[localStyles.textInput, { backgroundColor: theme.tagBg, borderColor: theme.border, color: theme.text }]}
          placeholder="e.g. Midterm Assessment Slot"
          placeholderTextColor={theme.subText}
          value={title}
          onChangeText={(t) => { setTitle(t); setErrorBanner(''); }}
        />

        {/* Content Input */}
        <Text style={[localStyles.inputLabel, { color: theme.subText, marginTop: scale(10) }]}>
          Detailed Message
        </Text>
        <TextInput
          style={[localStyles.textArea, { backgroundColor: theme.tagBg, borderColor: theme.border, color: theme.text }]}
          placeholder="Write official circular content here..."
          placeholderTextColor={theme.subText}
          multiline
          numberOfLines={4}
          value={body}
          onChangeText={setBody}
        />

        {/* Publish Action Button */}
        <TouchableOpacity
          style={[localStyles.publishBtn, { backgroundColor: theme.text }]}
          activeOpacity={0.85}
          disabled={loading}
          onPress={handlePublish}
        >
          {loading ? (
            <ActivityIndicator size="small" color={theme.cardBg} />
          ) : (
            <>
              <Ionicons name="megaphone" size={scale(14)} color={theme.cardBg} />
              <Text style={[localStyles.publishBtnText, { color: theme.cardBg }]}>
                Publish Broadcast
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Success Modal */}
      <Modal
        visible={successModalVisible}
        transparent={true}
        animationType="none"
        onRequestClose={() => {
          setSuccessModalVisible(false);
          if (onBack) onBack();
        }}
      >
        <Animated.View style={[localStyles.modalOverlay, { opacity: modalOpacity }]}>
          <Animated.View
            style={[
              localStyles.modalCard,
              {
                backgroundColor: theme.cardBg,
                borderColor: '#10b981',
                transform: [{ scale: modalScale }],
              },
            ]}
          >
            <Animated.View
              style={[
                localStyles.modalIconCircle,
                { transform: [{ scale: checkmarkScale }] },
              ]}
            >
              <Ionicons name="checkmark" size={scale(28)} color="#10b981" />
            </Animated.View>

            <Text style={[localStyles.modalTitle, { color: theme.text }]}>Broadcast Published</Text>
            <Text style={[localStyles.modalSub, { color: theme.subText }]}>
              Notice successfully published to {targetSummary}.
            </Text>

            <TouchableOpacity
              style={[localStyles.modalDoneBtn, { backgroundColor: theme.text }]}
              activeOpacity={0.85}
              onPress={() => {
                setSuccessModalVisible(false);
                if (onBack) onBack();
              }}
            >
              <Text style={[localStyles.modalDoneBtnText, { color: theme.cardBg }]}>Back to Desk</Text>
              <Ionicons name="arrow-forward" size={scale(13)} color={theme.cardBg} />
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>
      </Modal>
    </View>
  );
};

const localStyles = StyleSheet.create({
  wrapper: { paddingBottom: scale(20) },
  topNavigationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: scale(8),
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: scale(8),
    paddingVertical: scale(4.5),
    borderRadius: 6,
    borderWidth: 1,
  },
  backButtonText: {
    fontSize: scale(10.5),
    fontWeight: '700',
  },
  sectionLabel: {
    fontSize: scale(10.5),
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  card: {
    borderRadius: 10,
    borderWidth: 1.2,
    padding: scale(12),
  },
  inputLabel: {
    fontSize: scale(10.5),
    fontWeight: '700',
    marginBottom: scale(4),
  },
  msgBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: scale(8),
    borderRadius: 6,
    borderWidth: 1,
    marginBottom: scale(10),
  },
  typeRow: {
    flexDirection: 'row',
    gap: scale(6),
  },
  typeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: scale(8),
    paddingHorizontal: scale(6),
    borderRadius: 6,
    borderWidth: 1.2,
  },
  typeBtnText: {
    fontSize: scale(10.5),
    fontWeight: '600',
  },
  subFilterCard: {
    borderRadius: 8,
    borderWidth: 1,
    padding: scale(10),
    marginTop: scale(8),
  },
  subFilterLabel: {
    fontSize: scale(9),
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: scale(5),
  },
  scrollRow: {
    flexDirection: 'row',
    gap: scale(6),
    paddingVertical: 1,
  },
  fixedGridRow: {
    flexDirection: 'row',
    gap: scale(6),
  },
  gridPill: {
    flex: 1,
    paddingVertical: scale(5.5),
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillBtn: {
    paddingVertical: scale(5),
    paddingHorizontal: scale(10),
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillBtnText: {
    fontSize: scale(10.5),
    fontWeight: '700',
  },
  audienceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: scale(6),
  },
  audienceCard: {
    width: '48.8%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: scale(8),
    paddingHorizontal: scale(8),
    borderRadius: 6,
    borderWidth: 1.2,
  },
  audienceText: {
    fontSize: scale(10.5),
    fontWeight: '600',
    flexShrink: 1,
  },
  indicatorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: scale(8),
    paddingVertical: scale(6),
    borderRadius: 5,
    borderWidth: 1,
    marginTop: scale(10),
  },
  indicatorText: {
    fontSize: scale(10),
    fontWeight: '600',
    flex: 1,
  },
  textInput: {
    height: scale(38),
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: scale(10),
    fontSize: scale(11.5),
    fontWeight: '500',
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  textArea: {
    height: scale(72),
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: scale(10),
    paddingTop: scale(8),
    fontSize: scale(11.5),
    fontWeight: '500',
    textAlignVertical: 'top',
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  publishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: scale(10),
    borderRadius: 6,
    marginTop: scale(12),
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  publishBtnText: {
    fontSize: scale(11.5),
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scale(16),
    zIndex: 999,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 12,
    borderWidth: 1.5,
    padding: scale(18),
    alignItems: 'center',
  },
  modalIconCircle: {
    width: scale(52),
    height: scale(52),
    borderRadius: scale(26),
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1.5,
    borderColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: scale(10),
  },
  modalTitle: {
    fontSize: scale(16),
    fontWeight: '900',
    marginBottom: 4,
  },
  modalSub: {
    fontSize: scale(11),
    textAlign: 'center',
    lineHeight: scale(15),
    marginBottom: scale(14),
  },
  modalDoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
    paddingVertical: scale(10),
    borderRadius: 6,
  },
  modalDoneBtnText: {
    fontSize: scale(11.5),
    fontWeight: '800',
  },
});

export default FacultyAnnouncementsPanel;