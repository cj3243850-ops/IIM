import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  ScrollView,
  StatusBar,
  Text,
  TouchableOpacity,
  View,
  Animated,
  StyleSheet,
  ActivityIndicator,
  PanResponder,
  Modal,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { API_ENDPOINTS } from '../../config/apiConfig';
import { apiClient } from '../../services/apiClient';
import { USE_NATIVE_DRIVER, useResponsiveLayout } from '../../utils/responsive';

import { ParentAttendancePanel } from './ParentAttendancePanel';
import { ParentAcademicsPanel } from './ParentAcademicsPanel';
import { ParentFeesPanel } from './ParentFeesPanel';
import { ParentNoticesPanel } from './ParentNoticesPanel';
import { ParentProfilePanel } from './ParentProfilePanel';

export const ParentDashboardScreen = ({
  onLogout,
  isDarkMode = true,
  setIsDarkMode,
  authPayload,
  userData,
  token,
  route,
}) => {
  const { frameWidth, insets, scale, isCompactWidth } = useResponsiveLayout();
  const frameWidthRef = useRef(frameWidth);
  frameWidthRef.current = frameWidth;

  const { dashboardStyles, stackedStyles } = useMemo(
    () => createParentStyles(scale, frameWidth, insets, isCompactWidth),
    [scale, frameWidth, insets, isCompactWidth]
  );

  const params = route?.params || {};
  const effectiveAuth = authPayload || params.authPayload || userData || params.userData || {};
  const effectiveToken =
    token ||
    params.token ||
    effectiveAuth?.access_token ||
    effectiveAuth?.token ||
    effectiveAuth?.user?.token;

  const user = effectiveAuth?.user || effectiveAuth || {};

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [children, setChildren] = useState([]);
  const [selectedChild, setSelectedChild] = useState(effectiveAuth?.selected_ward || null);
  const [activeCardIndex, setActiveCardIndex] = useState(0);

  const [currentView, setCurrentView] = useState('home');
  const [notifModalOpen, setNotifModalOpen] = useState(false);

  const cardPan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const wardsReqIdRef = useRef(0);
  const wardsAbortRef = useRef(null);
  const childReqIdRef = useRef(0);
  const childAbortRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (wardsAbortRef.current) wardsAbortRef.current.abort();
      if (childAbortRef.current) childAbortRef.current.abort();
    };
  }, []);

  const [childData, setChildData] = useState({
    profile: {},
    attendance: { overallPercentage: 0, attendedClasses: 0, totalClasses: 0, records: [] },
    academics: { cgpa: '-', sgpa: '-', backlogs: 0, semesters: [], midterms: [], skills: [] },
    fees: { has_records: false, status: 'NO_RECORDS', totalFees: 0, totalPaid: 0, totalDue: 0, breakdown: [] },
    notices: [],
  });

  const theme = {
    cardBg: '#09090b',
    border: '#27272a',
    text: '#ffffff',
    subText: '#a1a1aa',
    tagBg: '#18181b',
  };

  const fetchChildren = useCallback(async () => {
    const reqId = ++wardsReqIdRef.current;
    if (wardsAbortRef.current) wardsAbortRef.current.abort();
    const controller = new AbortController();
    wardsAbortRef.current = controller;

    setLoading(true);
    setErrorMsg('');
    try {
      const headers = {
        'Content-Type': 'application/json',
        ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
      };

      const res = await apiClient.fetchRaw(API_ENDPOINTS.PARENT_MY_WARDS, {
        headers,
        signal: controller.signal,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.detail || 'Failed to load linked wards.');
      }

      const data = await res.json();
      if (!mountedRef.current || reqId !== wardsReqIdRef.current) return;

      const wardsList = data?.wards || (Array.isArray(data) ? data : []);
      const formatted = wardsList.map((w) => ({
        roll_number: w.roll_number,
        name: w.full_name || w.name || 'Student',
        branch: w.department_code || w.branch || 'CSE',
        semester: w.current_sem || w.semester || 1,
        section: w.section || 'A',
        batch: w.batch || '',
      }));
      setChildren(formatted);

      if (formatted.length >= 1) {
        const preSelectedRoll = effectiveAuth?.selected_ward?.roll_number;
        const matched = preSelectedRoll
          ? formatted.find((c) => c.roll_number === preSelectedRoll)
          : null;
        setSelectedChild(matched || formatted[0]);
      }
    } catch (e) {
      if (e?.name === 'AbortError' || !mountedRef.current || reqId !== wardsReqIdRef.current) return;
      console.log('Error fetching parent wards:', e);
      setErrorMsg(e.message || 'Unable to load linked children.');
    } finally {
      if (mountedRef.current && reqId === wardsReqIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [effectiveToken, effectiveAuth?.selected_ward?.roll_number]);

  useEffect(() => {
    fetchChildren();
  }, [fetchChildren]);

  // Swipe gesture for stacked ward cards
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 15,
      onPanResponderMove: (_, gesture) => {
        cardPan.setValue({ x: gesture.dx, y: 0 });
      },
      onPanResponderRelease: (_, gesture) => {
        const swipeW = frameWidthRef.current || 390;
        if (gesture.dx > 80) {
          Animated.timing(cardPan, {
            toValue: { x: swipeW, y: 0 },
            duration: 160,
            useNativeDriver: USE_NATIVE_DRIVER,
          }).start(() => {
            setActiveCardIndex((prev) => (prev > 0 ? prev - 1 : children.length - 1));
            cardPan.setValue({ x: -swipeW, y: 0 });
            Animated.spring(cardPan, { toValue: { x: 0, y: 0 }, useNativeDriver: USE_NATIVE_DRIVER }).start();
          });
        } else if (gesture.dx < -80) {
          Animated.timing(cardPan, {
            toValue: { x: -swipeW, y: 0 },
            duration: 160,
            useNativeDriver: USE_NATIVE_DRIVER,
          }).start(() => {
            setActiveCardIndex((prev) => (prev < children.length - 1 ? prev + 1 : 0));
            cardPan.setValue({ x: swipeW, y: 0 });
            Animated.spring(cardPan, { toValue: { x: 0, y: 0 }, useNativeDriver: USE_NATIVE_DRIVER }).start();
          });
        } else {
          Animated.spring(cardPan, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: USE_NATIVE_DRIVER }).start();
        }
      },
    })
  ).current;

  // Fetch Child Records
  const fetchSelectedChildDetails = useCallback(async (roll, silent = false) => {
    if (!roll) return;
    const reqId = ++childReqIdRef.current;
    if (childAbortRef.current) childAbortRef.current.abort();
    const controller = new AbortController();
    childAbortRef.current = controller;

    if (!silent) setRefreshing(true);
    setErrorMsg('');

    const headers = {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    };

    try {
      const [profRes, attRes, acadRes, feeRes, noticesRes] = await Promise.all([
        apiClient.fetchRaw(API_ENDPOINTS.PARENT_WARD_PROFILE(roll), { headers, signal: controller.signal }).catch(() => null),
        apiClient.fetchRaw(API_ENDPOINTS.PARENT_WARD_ATTENDANCE(roll), { headers, signal: controller.signal }).catch(() => null),
        apiClient.fetchRaw(API_ENDPOINTS.PARENT_WARD_ACADEMICS(roll), { headers, signal: controller.signal }).catch(() => null),
        apiClient.fetchRaw(API_ENDPOINTS.PARENT_WARD_FEES(roll), { headers, signal: controller.signal }).catch(() => null),
        apiClient.fetchRaw(API_ENDPOINTS.PARENT_WARD_ANNOUNCEMENTS(roll), { headers, signal: controller.signal }).catch(() => null),
      ]);

      if (!mountedRef.current || reqId !== childReqIdRef.current || controller.signal.aborted) return;

      const responses = [profRes, attRes, acadRes, feeRes, noticesRes];
      if (responses.every((r) => !r || !r.ok)) {
        throw new Error('Unable to sync ward records from server.');
      }

      const profJson = profRes && profRes.ok ? await profRes.json().catch(() => null) : null;
      const attJson = attRes && attRes.ok ? await attRes.json().catch(() => null) : null;
      const acadJson = acadRes && acadRes.ok ? await acadRes.json().catch(() => null) : null;
      const feeJson = feeRes && feeRes.ok ? await feeRes.json().catch(() => null) : null;
      const noticesJson = noticesRes && noticesRes.ok ? await noticesRes.json().catch(() => []) : [];

      if (!mountedRef.current || reqId !== childReqIdRef.current) return;

      const rawAtt = Array.isArray(attJson?.records)
        ? attJson.records
        : Array.isArray(attJson)
        ? attJson
        : [];
      const totalCls = attJson?.total_classes ?? rawAtt.length;
      const attendedCls =
        attJson?.attended_classes ??
        rawAtt.filter((r) => String(r.status || '').trim().toUpperCase() === 'PRESENT').length;
      const pct =
        attJson?.attendance_percentage ??
        attJson?.overall_percentage ??
        (totalCls > 0 ? Math.round((attendedCls / totalCls) * 100) : 0);

      const semList = Array.isArray(acadJson?.semester_records) ? acadJson.semester_records : [];
      const latestSem = semList.length > 0 ? semList[semList.length - 1] : null;
      const cgpaVal = acadJson?.cgpa ?? latestSem?.cgpa ?? null;
      const sgpaVal = acadJson?.sgpa ?? latestSem?.sgpa ?? null;

      const feeList = Array.isArray(feeJson?.fee_records)
        ? feeJson.fee_records
        : Array.isArray(feeJson?.breakdown)
        ? feeJson.breakdown
        : [];

      setChildData({
        profile: {
          roll_number: profJson?.roll_number || roll,
          name: profJson?.full_name || profJson?.name || selectedChild?.name || 'Student',
          branch: profJson?.department_code || selectedChild?.branch || '-',
          semester: profJson?.current_sem || profJson?.semester || selectedChild?.semester || '-',
          section: profJson?.section || selectedChild?.section || '-',
        },
        attendance: {
          overallPercentage: Number(pct) || 0,
          attendedClasses: attendedCls,
          totalClasses: totalCls,
          records: rawAtt,
        },
        academics: {
          cgpa: cgpaVal !== null && cgpaVal !== undefined ? String(cgpaVal) : '-',
          sgpa: sgpaVal !== null && sgpaVal !== undefined ? String(sgpaVal) : '-',
          backlogs: acadJson?.backlogs ?? latestSem?.total_backlogs ?? 0,
          semesters: semList,
          midterms: Array.isArray(acadJson?.midterm_marks) ? acadJson.midterm_marks : [],
          skills: Array.isArray(acadJson?.skills) ? acadJson.skills : [],
        },
        fees: {
          has_records: Boolean(feeJson?.has_records ?? feeList.length > 0),
          status: feeJson?.status || (feeList.length > 0 ? 'PENDING' : 'NO_RECORDS'),
          totalFees: Number(feeJson?.total_fees ?? 0),
          totalPaid: Number(feeJson?.total_paid ?? 0),
          totalDue: Number(feeJson?.total_due ?? 0),
          breakdown: feeList,
        },
        notices: Array.isArray(noticesJson) ? noticesJson : [],
      });
    } catch (e) {
      if (e?.name === 'AbortError' || !mountedRef.current || reqId !== childReqIdRef.current) return;
      console.log('Error syncing child records:', e);
      setErrorMsg(e.message || 'Failed to sync ward records.');
    } finally {
      if (mountedRef.current && reqId === childReqIdRef.current) {
        setRefreshing(false);
      }
    }
  }, [effectiveToken, selectedChild]);

  useEffect(() => {
    if (selectedChild) {
      fetchSelectedChildDetails(selectedChild.roll_number, true);
    }
  }, [selectedChild, fetchSelectedChildDetails]);

  const onRefresh = () => {
    setRefreshing(true);
    if (selectedChild) {
      fetchSelectedChildDetails(selectedChild.roll_number);
    } else {
      fetchChildren();
    }
  };

  const navigateTo = (viewId) => {
    setNotifModalOpen(false);
    if (currentView === viewId) return;

    if (selectedChild) {
      fetchSelectedChildDetails(selectedChild.roll_number, true);
    }

    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 0, duration: 80, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.timing(slideAnim, { toValue: 6, duration: 80, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start(() => {
      setCurrentView(viewId);
      slideAnim.setValue(-6);
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 150, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(slideAnim, { toValue: 0, duration: 150, useNativeDriver: USE_NATIVE_DRIVER }),
      ]).start();
    });
  };

  const { profile, attendance, academics, fees, notices } = childData;
  const isAttendanceShort = attendance.totalClasses > 0 && (attendance.overallPercentage || 0) < 75;
  const isFeesPaid = (fees?.status || '').toUpperCase() === 'PAID';
  const hasFeeRecords = Boolean(fees?.has_records);

  if (loading) {
    return (
      <SafeAreaView style={[dashboardStyles.safeArea, { backgroundColor: '#000000', justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="small" color="#ffffff" />
        <Text style={{ marginTop: scale(8), color: '#71717a', fontSize: scale(11) }}>
          Loading Records...
        </Text>
      </SafeAreaView>
    );
  }

  if (children.length === 0) {
    return (
      <SafeAreaView style={[dashboardStyles.safeArea, { backgroundColor: '#000000' }]}>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />
        <View style={[dashboardStyles.topBar, { backgroundColor: '#09090b', borderBottomColor: '#27272a' }]}>
          <View style={dashboardStyles.collegeNameRow}>
            <Text style={[dashboardStyles.collegeNameBold, { color: '#ffffff' }]}>TECHNO NJR</Text>
            <View style={[dashboardStyles.collegeTagBadge, { backgroundColor: '#18181b', borderColor: '#27272a' }]}>
              <Text style={[dashboardStyles.collegeTagText, { color: '#a1a1aa' }]}>PARENT</Text>
            </View>
          </View>
          <TouchableOpacity onPress={onLogout} style={{ padding: scale(4) }}>
            <Ionicons name="log-out-outline" size={scale(18)} color="#ffffff" />
          </TouchableOpacity>
        </View>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: scale(20) }}>
          <Ionicons name="people-outline" size={scale(32)} color="#71717a" />
          <Text style={{ color: '#ffffff', fontSize: scale(14), fontWeight: '800', marginTop: scale(8) }}>No Wards Linked</Text>
          <Text style={{ color: '#71717a', fontSize: scale(10.5), textAlign: 'center', marginTop: 2, lineHeight: scale(15) }}>
            {errorMsg || 'No student profile found linked to this account.'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // Multi-Ward Stack Selector
  if (!selectedChild && children.length > 0) {
    const curChild = children[activeCardIndex] || children[0];
    const nextChild = children[(activeCardIndex + 1) % children.length];

    return (
      <SafeAreaView style={[dashboardStyles.safeArea, { backgroundColor: '#000000' }]}>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />

        <View style={[dashboardStyles.topBar, { backgroundColor: '#09090b', borderBottomColor: '#27272a' }]}>
          <View style={dashboardStyles.collegeNameRow}>
            <Text style={[dashboardStyles.collegeNameBold, { color: '#ffffff' }]}>TECHNO NJR</Text>
            <View style={[dashboardStyles.collegeTagBadge, { backgroundColor: '#18181b', borderColor: '#27272a' }]}>
              <Text style={[dashboardStyles.collegeTagText, { color: '#a1a1aa' }]}>PARENT</Text>
            </View>
          </View>
          <TouchableOpacity onPress={onLogout} style={{ padding: scale(4) }}>
            <Ionicons name="log-out-outline" size={scale(17)} color="#ffffff" />
          </TouchableOpacity>
        </View>

        <View style={stackedStyles.container}>
          <View style={stackedStyles.headerBox}>
            <View style={stackedStyles.pillBadge}>
              <Text style={stackedStyles.pillBadgeText}>{children.length} WARDS LINKED</Text>
            </View>
            <Text style={stackedStyles.titleText}>Select Student</Text>
            <Text style={stackedStyles.subText}>Swipe to switch between linked students</Text>
          </View>

          <View style={stackedStyles.cardStackContainer}>
            {children.length > 1 && (
              <View style={stackedStyles.underlayCard}>
                <View style={stackedStyles.underlayCardInner}>
                  <Text style={stackedStyles.underlayTitle}>{nextChild?.name || 'Next Ward'}</Text>
                  <Text style={stackedStyles.underlaySub}>{nextChild?.roll_number}</Text>
                </View>
              </View>
            )}

            <Animated.View
              {...panResponder.panHandlers}
              style={[
                stackedStyles.activeCard,
                {
                  transform: [
                    { translateX: cardPan.x },
                    {
                      rotate: cardPan.x.interpolate({
                        inputRange: [-frameWidth, 0, frameWidth],
                        outputRange: ['-6deg', '0deg', '6deg'],
                      }),
                    },
                  ],
                },
              ]}
            >
              <View style={stackedStyles.cardHeaderRow}>
                <View style={{ flex: 1 }}>
                  <Text style={stackedStyles.activeName}>{curChild.name}</Text>
                  <Text style={stackedStyles.activeMeta}>
                    {curChild.branch} • Sem {curChild.semester} • Sec {curChild.section}
                  </Text>
                  <Text style={stackedStyles.activeRoll}>{curChild.roll_number}</Text>
                </View>
                <View style={stackedStyles.tagStatus}>
                  <Text style={stackedStyles.tagStatusText}>
                    {activeCardIndex + 1}/{children.length}
                  </Text>
                </View>
              </View>

              <View style={stackedStyles.metricsDivider} />

              <TouchableOpacity
                style={stackedStyles.viewBtn}
                activeOpacity={0.85}
                onPress={() => setSelectedChild(curChild)}
              >
                <Text style={stackedStyles.viewBtnText}>Open Dashboard</Text>
                <Ionicons name="arrow-forward" size={scale(13)} color="#000000" />
              </TouchableOpacity>
            </Animated.View>
          </View>

          <View style={stackedStyles.controlsRow}>
            <TouchableOpacity
              style={stackedStyles.arrowBtn}
              activeOpacity={0.7}
              onPress={() => {
                cardPan.setValue({ x: 0, y: 0 });
                setActiveCardIndex((prev) => (prev > 0 ? prev - 1 : children.length - 1));
              }}
            >
              <Ionicons name="arrow-back" size={scale(15)} color="#ffffff" />
            </TouchableOpacity>

            <View style={stackedStyles.dotsContainer}>
              {children.map((_, i) => (
                <View
                  key={i}
                  style={[
                    stackedStyles.dot,
                    activeCardIndex === i ? stackedStyles.activeDot : null,
                  ]}
                />
              ))}
            </View>

            <TouchableOpacity
              style={stackedStyles.arrowBtn}
              activeOpacity={0.7}
              onPress={() => {
                cardPan.setValue({ x: 0, y: 0 });
                setActiveCardIndex((prev) => (prev < children.length - 1 ? prev + 1 : 0));
              }}
            >
              <Ionicons name="arrow-forward" size={scale(15)} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // Dashboard Renderer
  const renderActiveScreen = () => {
    switch (currentView) {
      case 'attendance':
        return (
          <ParentAttendancePanel
            attendance={attendance}
            profile={profile}
            theme={theme}
            token={effectiveToken}
            authPayload={effectiveAuth}
            userData={user}
            studentId={selectedChild?.roll_number}
          />
        );
      case 'academics':
        return (
          <ParentAcademicsPanel
            academics={academics}
            profile={profile}
            theme={theme}
            token={effectiveToken}
            authPayload={effectiveAuth}
            userData={user}
            studentId={selectedChild?.roll_number}
          />
        );
      case 'fees':
        return (
          <ParentFeesPanel
            fees={fees}
            profile={profile}
            theme={theme}
            token={effectiveToken}
            authPayload={effectiveAuth}
            userData={user}
            studentId={selectedChild?.roll_number}
          />
        );
      case 'circulars':
        return (
          <ParentNoticesPanel
            notices={notices}
            theme={theme}
            token={effectiveToken}
            profile={profile}
            authPayload={effectiveAuth}
            userData={user}
          />
        );
      case 'profile':
        return (
          <ParentProfilePanel
            profile={profile}
            onLogout={onLogout}
            isDarkMode={isDarkMode}
            setIsDarkMode={setIsDarkMode}
            theme={theme}
          />
        );
      case 'home':
      default:
        return (
          <>
            {/* Context Card */}
            <View style={[dashboardStyles.welcomeCard, { backgroundColor: '#09090b', borderColor: '#27272a' }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[dashboardStyles.welcomeSub, { color: '#a1a1aa' }]}>WARD OVERVIEW</Text>
                {children.length > 1 && (
                  <TouchableOpacity
                    style={[stackedStyles.switchPill, { backgroundColor: '#18181b', borderColor: '#27272a' }]}
                    activeOpacity={0.7}
                    onPress={() => setSelectedChild(null)}
                  >
                    <Ionicons name="swap-horizontal" size={scale(10)} color="#ffffff" />
                    <Text style={{ color: '#ffffff', fontSize: scale(9.5), fontWeight: '800' }}>Switch Ward</Text>
                  </TouchableOpacity>
                )}
              </View>

              <Text style={[dashboardStyles.studentName, { color: '#ffffff', marginTop: 2 }]}>
                {profile.name}
              </Text>

              <View style={dashboardStyles.studentMetaPill}>
                <Ionicons name="person-circle-outline" size={scale(11)} color="#a1a1aa" />
                <Text style={[dashboardStyles.studentMetaText, { color: '#a1a1aa' }]}>
                  {profile.branch} • Sem {profile.semester} • {profile.roll_number}
                </Text>
              </View>
            </View>

            {/* Metrics Grid */}
            <View style={dashboardStyles.statsRow}>
              <TouchableOpacity
                style={[dashboardStyles.statCard, { backgroundColor: '#09090b', borderColor: isAttendanceShort ? '#ef4444' : '#27272a' }]}
                activeOpacity={0.7}
                onPress={() => navigateTo('attendance')}
              >
                <Text style={[dashboardStyles.statLabel, { color: '#a1a1aa' }]}>Attendance</Text>
                <Text style={[dashboardStyles.statValue, { color: isAttendanceShort ? '#ef4444' : '#ffffff' }]}>
                  {attendance.overallPercentage}%
                </Text>
                <Text style={[dashboardStyles.statSub, { color: '#71717a' }]}>
                  {attendance.attendedClasses}/{attendance.totalClasses} Classes
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[dashboardStyles.statCard, { backgroundColor: '#09090b', borderColor: '#27272a' }]}
                activeOpacity={0.7}
                onPress={() => navigateTo('academics')}
              >
                <Text style={[dashboardStyles.statLabel, { color: '#a1a1aa' }]}>CGPA</Text>
                <Text style={[dashboardStyles.statValue, { color: '#ffffff' }]}>{academics.cgpa}</Text>
                <Text style={[dashboardStyles.statSub, { color: '#71717a' }]}>
                  SGPA: {academics.sgpa}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Fees Banner */}
            <TouchableOpacity
              style={[dashboardStyles.feeBanner, { backgroundColor: '#09090b', borderColor: '#27272a' }]}
              activeOpacity={0.7}
              onPress={() => navigateTo('fees')}
            >
              <View>
                <Text style={[dashboardStyles.feeLabel, { color: '#a1a1aa' }]}>Fee Balance</Text>
                <Text style={[dashboardStyles.feeValue, { color: '#ffffff' }]}>
                  {!hasFeeRecords ? 'No Fee Records' : isFeesPaid ? 'Cleared' : `₹${(fees?.totalDue || 0).toLocaleString()} Due`}
                </Text>
              </View>
              <View style={[dashboardStyles.badgePaid, { backgroundColor: '#18181b', borderColor: '#27272a' }]}>
                <Text style={[dashboardStyles.badgePaidText, { color: '#ffffff' }]}>
                  {!hasFeeRecords ? 'NONE' : isFeesPaid ? 'PAID' : fees.status}
                </Text>
              </View>
            </TouchableOpacity>

            {/* Services Grid */}
            <View style={dashboardStyles.sectionHeader}>
              <Text style={[dashboardStyles.sectionTitle, { color: '#ffffff' }]}>Ward Services</Text>
            </View>
            <View style={dashboardStyles.moduleGrid}>
              {[
                { id: 'academics', title: 'Academics', icon: 'school-outline' },
                { id: 'attendance', title: 'Attendance Log', icon: 'stats-chart-outline' },
                { id: 'fees', title: 'Fee Ledger', icon: 'card-outline' },
                { id: 'circulars', title: 'Circulars', icon: 'megaphone-outline' },
              ].map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={[dashboardStyles.moduleCard, { backgroundColor: '#09090b', borderColor: '#27272a' }]}
                  activeOpacity={0.7}
                  onPress={() => navigateTo(m.id)}
                >
                  <View style={[dashboardStyles.moduleIconWrapper, { backgroundColor: '#18181b', borderColor: '#27272a' }]}>
                    <Ionicons name={m.icon} size={scale(14)} color="#ffffff" />
                  </View>
                  <Text style={[dashboardStyles.moduleCardTitle, { color: '#ffffff' }]}>{m.title}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Circulars Section */}
            <View style={[dashboardStyles.sectionHeader, { marginTop: scale(10) }]}>
              <Text style={[dashboardStyles.sectionTitle, { color: '#ffffff' }]}>Official Circulars</Text>
              <TouchableOpacity onPress={() => navigateTo('circulars')}>
                <Text style={{ fontSize: scale(9.5), fontWeight: '700', color: '#a1a1aa' }}>View All</Text>
              </TouchableOpacity>
            </View>

            {notices.length > 0 ? (
              notices.slice(0, 2).map((item, idx) => (
                <TouchableOpacity
                  key={item.id || idx}
                  style={[stackedStyles.noticeCard, { backgroundColor: '#09090b', borderColor: '#27272a' }]}
                  activeOpacity={0.7}
                  onPress={() => navigateTo('circulars')}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={stackedStyles.noticeBadge}>PARENT ADVISORY</Text>
                    <Text style={stackedStyles.noticeDate}>{item.posted_time_ago || item.date || 'Recent'}</Text>
                  </View>
                  <Text style={stackedStyles.noticeTitle}>{item.title}</Text>
                  <Text numberOfLines={2} style={stackedStyles.noticeDesc}>
                    {item.content || item.description || 'Institutional communication.'}
                  </Text>
                </TouchableOpacity>
              ))
            ) : (
              <View style={[stackedStyles.emptyNoticeCard, { backgroundColor: '#09090b', borderColor: '#27272a' }]}>
                <Ionicons name="notifications-off-outline" size={scale(16)} color="#71717a" />
                <Text style={{ color: '#71717a', fontSize: scale(10.5), marginTop: 2 }}>No circulars published</Text>
              </View>
            )}
          </>
        );
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[dashboardStyles.safeArea, { backgroundColor: '#000000' }]}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />

      {/* Top Header */}
      <View style={[dashboardStyles.topBar, { backgroundColor: '#09090b', borderBottomColor: '#27272a' }]}>
        <TouchableOpacity style={dashboardStyles.collegeBranding} activeOpacity={0.8} onPress={() => navigateTo('home')}>
          <View style={dashboardStyles.collegeNameRow}>
            <Text style={[dashboardStyles.collegeNameBold, { color: '#ffffff' }]}>TECHNO NJR</Text>
            <View style={[dashboardStyles.collegeTagBadge, { backgroundColor: '#18181b', borderColor: '#27272a' }]}>
              <Text style={[dashboardStyles.collegeTagText, { color: '#a1a1aa' }]}>PARENT</Text>
            </View>
          </View>
          <Text style={[dashboardStyles.collegeSubtitle, { color: '#71717a' }]}>GUARDIAN PORTAL</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[dashboardStyles.bellButton, { backgroundColor: '#09090b', borderColor: '#27272a' }]}
          activeOpacity={0.7}
          onPress={() => setNotifModalOpen(true)}
        >
          <Ionicons name="notifications-outline" size={scale(17)} color="#ffffff" />
          {notices.length > 0 && <View style={[dashboardStyles.unreadDot, { backgroundColor: '#ffffff' }]} />}
        </TouchableOpacity>
      </View>

      {/* Main Body */}
      <View style={{ flex: 1, width: '100%', minHeight: 0 }}>
        <Animated.View style={{ flex: 1, width: '100%', minHeight: 0, opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
          <ScrollView
            style={{ flex: 1, width: '100%', minHeight: 0 }}
            contentContainerStyle={dashboardStyles.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#ffffff" />}
          >
            {renderActiveScreen()}
          </ScrollView>
        </Animated.View>
      </View>

      {/* Bottom Navigation Bar */}
      <View style={[dashboardStyles.bottomNav, { backgroundColor: '#09090b', borderTopColor: '#27272a' }]}>
        {[
          { id: 'home', label: 'Home', icon: 'home-outline', active: 'home' },
          { id: 'attendance', label: 'Attendance', icon: 'stats-chart-outline', active: 'stats-chart' },
          { id: 'academics', label: 'Academics', icon: 'book-outline', active: 'book' },
          { id: 'circulars', label: 'Circulars', icon: 'megaphone-outline', active: 'megaphone' },
          { id: 'profile', label: 'Profile', icon: 'person-outline', active: 'person' },
        ].map((tab) => {
          const isActive = currentView === tab.id;
          const color = isActive ? '#ffffff' : '#71717a';
          return (
            <TouchableOpacity
              key={tab.id}
              style={dashboardStyles.navItem}
              onPress={() => navigateTo(tab.id)}
              activeOpacity={0.7}
            >
              <Ionicons name={isActive ? tab.active : tab.icon} size={scale(17)} color={color} />
              <Text style={[dashboardStyles.navLabel, { color }, isActive && dashboardStyles.navLabelActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Circulars Modal */}
      <Modal visible={notifModalOpen} animationType="fade" transparent={true} onRequestClose={() => setNotifModalOpen(false)}>
        <View style={stackedStyles.modalBackdrop}>
          <View style={stackedStyles.modalContainer}>
            <View style={stackedStyles.modalHeader}>
              <Text style={stackedStyles.modalTitle}>Alerts ({notices.length})</Text>
              <TouchableOpacity onPress={() => setNotifModalOpen(false)} style={stackedStyles.closeModalBtn}>
                <Ionicons name="close" size={scale(15)} color="#ffffff" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: scale(280) }} showsVerticalScrollIndicator={false}>
              {notices.length > 0 ? (
                notices.map((n, i) => (
                  <View key={n.id || i} style={stackedStyles.notifItem}>
                    <Text style={stackedStyles.notifCategory}>{n.target_audience || n.category || 'COMMUNICATION'}</Text>
                    <Text style={stackedStyles.notifItemTitle}>{n.title}</Text>
                    <Text style={stackedStyles.notifItemDesc}>{n.content || n.description}</Text>
                  </View>
                ))
              ) : (
                <View style={{ paddingVertical: scale(18), alignItems: 'center' }}>
                  <Text style={{ color: '#71717a', fontSize: scale(10.5) }}>No alerts right now</Text>
                </View>
              )}
            </ScrollView>

            <TouchableOpacity style={stackedStyles.notifAllBtn} onPress={() => { setNotifModalOpen(false); navigateTo('circulars'); }}>
              <Text style={stackedStyles.notifAllBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const createParentStyles = (scale, frameWidth, insets, isCompactWidth = false) => ({
  dashboardStyles: StyleSheet.create({
    safeArea: { flex: 1, width: '100%', minHeight: 0 },
    topBar: {
      width: '100%',
      flexShrink: 0,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: scale(14),
      paddingVertical: scale(8),
      borderBottomWidth: 1,
    },
    collegeBranding: { flex: 1, minWidth: 0 },
    collegeNameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    collegeNameBold: { fontSize: scale(14), fontWeight: '900', letterSpacing: 0.5 },
    collegeTagBadge: { paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 4, borderWidth: 1 },
    collegeTagText: { fontSize: scale(7.5), fontWeight: '800' },
    collegeSubtitle: { fontSize: scale(8.5), marginTop: 1, fontWeight: '600', letterSpacing: 0.4 },
    bellButton: {
      width: scale(30),
      height: scale(30),
      borderRadius: scale(15),
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    unreadDot: {
      position: 'absolute',
      top: 4,
      right: 4,
      width: scale(5),
      height: scale(5),
      borderRadius: scale(2.5),
    },
    scrollContent: {
      paddingHorizontal: scale(14),
      paddingTop: scale(10),
      paddingBottom: scale(24) + Math.max(insets?.bottom || 0, 8),
    },
    welcomeCard: {
      borderRadius: 8,
      borderWidth: 1.2,
      padding: scale(10),
      marginBottom: scale(8),
    },
    welcomeSub: { fontSize: scale(8.5), fontWeight: '800', letterSpacing: 0.6 },
    studentName: { fontSize: scale(16), fontWeight: '900' },
    studentMetaPill: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
    studentMetaText: { fontSize: scale(10.5), fontWeight: '500' },
    statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: scale(8), marginBottom: scale(8) },
    statCard: { flex: 1, minWidth: isCompactWidth ? 120 : 130, borderRadius: 8, borderWidth: 1.2, padding: scale(9) },
    statValue: { fontSize: scale(15), fontWeight: '900', marginTop: 1 },
    statLabel: { fontSize: scale(9.5), fontWeight: '700' },
    statSub: { fontSize: scale(8.5), marginTop: 1 },
    feeBanner: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderRadius: 8,
      borderWidth: 1.2,
      padding: scale(9),
      marginBottom: scale(8),
    },
    feeLabel: { fontSize: scale(9), fontWeight: '700' },
    feeValue: { fontSize: scale(12), fontWeight: '900', marginTop: 1 },
    badgePaid: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
    badgePaidText: { fontSize: scale(8), fontWeight: '800' },
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: scale(5),
      marginTop: 2,
    },
    sectionTitle: { fontSize: scale(10), fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
    moduleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: scale(6) },
    moduleCard: {
      width: isCompactWidth ? '100%' : '48.6%',
      borderRadius: 8,
      borderWidth: 1.2,
      padding: scale(8),
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    moduleIconWrapper: {
      width: scale(26),
      height: scale(26),
      borderRadius: 6,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    moduleCardTitle: { fontSize: scale(10.5), fontWeight: '700', flex: 1 },
    bottomNav: {
      width: '100%',
      flexShrink: 0,
      flexDirection: 'row',
      justifyContent: 'space-around',
      paddingTop: scale(6),
      paddingBottom: Math.max(insets?.bottom || 0, scale(6)),
      borderTopWidth: 1,
    },
    navItem: { alignItems: 'center', paddingVertical: 1 },
    navLabel: { fontSize: scale(8.5), fontWeight: '600', marginTop: 2 },
    navLabelActive: { fontWeight: '800' },
  }),
  stackedStyles: StyleSheet.create({
    container: { flex: 1, paddingHorizontal: scale(14), justifyContent: 'center', alignItems: 'center' },
    headerBox: { alignItems: 'center', marginBottom: scale(12) },
    pillBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: '#27272a', backgroundColor: '#18181b', marginBottom: 4 },
    pillBadgeText: { color: '#ffffff', fontSize: scale(8), fontWeight: '800' },
    titleText: { fontSize: scale(17), fontWeight: '900', color: '#ffffff' },
    subText: { fontSize: scale(9.5), color: '#71717a', textAlign: 'center', marginTop: 1 },
    cardStackContainer: { width: '100%', maxWidth: Math.min(340, frameWidth - 28), minHeight: scale(140), justifyContent: 'center', alignItems: 'center', marginVertical: scale(8) },
    underlayCard: { position: 'absolute', top: -6, width: '94%', height: scale(120), backgroundColor: '#18181b', borderRadius: 10, borderWidth: 1, borderColor: '#27272a', zIndex: 1, opacity: 0.6 },
    underlayCardInner: { padding: scale(10) },
    underlayTitle: { fontSize: scale(11), fontWeight: '800', color: '#a1a1aa' },
    underlaySub: { fontSize: scale(8.5), color: '#71717a' },
    activeCard: { width: '100%', backgroundColor: '#09090b', borderRadius: 10, borderWidth: 1.2, borderColor: '#27272a', padding: scale(12), zIndex: 10 },
    cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    activeName: { fontSize: scale(14.5), fontWeight: '900', color: '#ffffff' },
    activeMeta: { fontSize: scale(9.5), color: '#a1a1aa', marginTop: 1 },
    activeRoll: { fontSize: scale(9.5), fontWeight: '700', color: '#ffffff', marginTop: 1 },
    tagStatus: { paddingHorizontal: 5, paddingVertical: 1.5, backgroundColor: '#18181b', borderRadius: 4, borderWidth: 1, borderColor: '#27272a' },
    tagStatusText: { color: '#a1a1aa', fontSize: scale(8), fontWeight: '800' },
    metricsDivider: { height: 1, backgroundColor: '#27272a', marginVertical: scale(8) },
    viewBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: '#ffffff', paddingVertical: scale(8), borderRadius: 5, width: '100%' },
    viewBtnText: { color: '#000000', fontSize: scale(10.5), fontWeight: '800' },
    controlsRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: scale(8) },
    arrowBtn: { width: scale(28), height: scale(28), borderRadius: scale(14), backgroundColor: '#18181b', borderWidth: 1, borderColor: '#27272a', justifyContent: 'center', alignItems: 'center' },
    dotsContainer: { flexDirection: 'row', gap: 4 },
    dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#27272a' },
    activeDot: { width: 12, backgroundColor: '#ffffff' },
    switchPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
    noticeCard: { borderRadius: 8, borderWidth: 1, padding: scale(8), marginBottom: scale(5) },
    noticeBadge: { fontSize: scale(7.5), fontWeight: '800', color: '#a1a1aa' },
    noticeDate: { fontSize: scale(8.5), color: '#71717a' },
    noticeTitle: { fontSize: scale(11.5), fontWeight: '700', color: '#ffffff', marginTop: 2 },
    noticeDesc: { fontSize: scale(10), color: '#a1a1aa', marginTop: 1 },
    emptyNoticeCard: { borderRadius: 8, borderWidth: 1, borderStyle: 'dashed', padding: scale(12), alignItems: 'center', justifyContent: 'center' },
    modalBackdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.75)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: scale(14) },
    modalContainer: { backgroundColor: '#09090b', borderRadius: 8, padding: scale(12), borderWidth: 1.2, borderColor: '#27272a', width: '100%', maxWidth: Math.min(360, frameWidth - 28) },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: scale(8), paddingBottom: scale(5), borderBottomWidth: 1, borderBottomColor: '#27272a' },
    modalTitle: { fontSize: scale(12), fontWeight: '800', color: '#ffffff' },
    closeModalBtn: { width: scale(22), height: scale(22), borderRadius: scale(11), backgroundColor: '#18181b', alignItems: 'center', justifyContent: 'center' },
    notifItem: { backgroundColor: '#121215', borderRadius: 6, padding: scale(7), marginBottom: scale(5), borderWidth: 1, borderColor: '#27272a' },
    notifCategory: { fontSize: scale(7.5), fontWeight: '800', color: '#a1a1aa' },
    notifItemTitle: { fontSize: scale(10.5), fontWeight: '700', color: '#ffffff' },
    notifItemDesc: { fontSize: scale(9.5), color: '#a1a1aa', marginTop: 1 },
    notifAllBtn: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff', paddingVertical: scale(7), borderRadius: 5, marginTop: scale(6) },
    notifAllBtnText: { color: '#000000', fontSize: scale(10.5), fontWeight: '800' },
  }),
});

export default ParentDashboardScreen;