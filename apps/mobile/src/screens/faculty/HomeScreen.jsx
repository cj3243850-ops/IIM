import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  Modal,
  PanResponder,
} from "react-native";
import Svg, {
  Defs,
  LinearGradient,
  Path,
  Circle,
  Rect,
  Polygon,
  Stop,
} from "react-native-svg";
import AttendanceScreen from "./AttendanceScreen";
import AnnouncementScreen from "./AnnouncementScreen";
import DiscoverScreen from "./DiscoverScreen";
import NotificationScreen from "./NotificationScreen";
import ProfileScreen from "./ProfileScreen";
import TimetableScreen from "./TimetableScreen";
import { USE_NATIVE_DRIVER, useResponsiveLayout } from "../../utils/responsive";

const NAV_ITEMS = [
  { key: "home", label: "Home" },
  { key: "attendance", label: "Attendance" },
  { key: "timetable", label: "Timetable" },
  { key: "discover", label: "Discover" },
  { key: "announcement", label: "Announce" },
  { key: "profile", label: "Profile" },
];

const SLOT_SIZE = 42;
const SLOT_GAP = 6;
const SLOT_PITCH = SLOT_SIZE + SLOT_GAP;

function extractSubjectCode(h) {
  const directCode = String(h?.code || "").trim().toUpperCase();
  if (directCode) return directCode;
  const subjectText = String(h?.subject || "").trim();
  const match = subjectText.match(/\b[A-Z]{2,5}\d{2,3}[A-Z]?\b/i);
  return match ? match[0].toUpperCase() : "";
}

function IcmsMark() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Polygon
        points="12,2.5 20.5,7.4 20.5,16.6 12,21.5 3.5,16.6 3.5,7.4"
        fill="#ECE2FB"
        stroke="#09090B"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Circle cx="12" cy="12" r="3.3" fill="#09090B" />
    </Svg>
  );
}

function BellGlyph({ count = 0 }) {
  return (
    <View style={styles.bellRow}>
      <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
        <Path
          d="M18 9.5C18 6.46 15.31 4 12 4C8.69 4 6 6.46 6 9.5C6 14.5 3.8 16 3.8 16H20.2C20.2 16 18 14.5 18 9.5Z"
          stroke="#09090B"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <Path
          d="M10 19C10.5 20 11.2 20.5 12 20.5C12.8 20.5 13.5 20 14 19"
          stroke="#09090B"
          strokeWidth={2}
          strokeLinecap="round"
        />
      </Svg>
      {count > 0 && <Text style={styles.bellCountText}>{count}</Text>}
    </View>
  );
}

function DockTriggerGlyph({ expanded }) {
  if (expanded) {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 19V5M12 5L6.5 10.5M12 5L17.5 10.5"
          stroke="#FFFFFF"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }

  return (
    <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
      <Rect x="4" y="4" width="6.5" height="6.5" rx="2.2" stroke="#FFFFFF" strokeWidth={2} />
      <Rect x="13.5" y="4" width="6.5" height="6.5" rx="2.2" stroke="#FFFFFF" strokeWidth={2} />
      <Rect x="4" y="13.5" width="6.5" height="6.5" rx="2.2" stroke="#FFFFFF" strokeWidth={2} />
      <Circle cx="16.75" cy="16.75" r="3.1" stroke="#FFFFFF" strokeWidth={2} />
    </Svg>
  );
}

function NavGlyph({ name, active, size = 18 }) {
  const stroke = active ? "#09090B" : "#FFFFFF";

  switch (name) {
    case "home":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M3 10.5L12 3L21 10.5V20C21 20.55 20.55 21 20 21H15V14.5H9V21H4C3.45 21 3 20.55 3 20V10.5Z"
            stroke={stroke}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </Svg>
      );
    case "attendance":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="4" y="5" width="16" height="15" rx="4" stroke={stroke} strokeWidth={2} />
          <Path d="M8.5 12.5L11 15L15.8 10" stroke={stroke} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case "timetable":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="8.5" stroke={stroke} strokeWidth={2} />
          <Path d="M12 7.5V12L15.2 13.8" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case "discover":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="11" cy="11" r="6.5" stroke={stroke} strokeWidth={2} />
          <Path d="M16 16L20 20" stroke={stroke} strokeWidth={2.1} strokeLinecap="round" />
        </Svg>
      );
    case "announcement":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 11V14C4 14.55 4.45 15 5 15H7L14 19V5L7 9H5C4.45 9 4 9.45 4 10V11Z"
            stroke={stroke}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Path d="M17.5 8.5C18.8 9.8 18.8 14.2 17.5 15.5" stroke={stroke} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
    case "profile":
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="8.5" r="3.8" stroke={stroke} strokeWidth={2} />
          <Path d="M5 19.5C5.6 16.4 8.5 14.5 12 14.5C15.5 14.5 18.4 16.4 19 19.5" stroke={stroke} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      );
  }
}

export function FacultyDock({ activeTab = "home", onNavigateTab, onBack }) {
  const { frameWidth, dockBottomInset, isCompactWidth } = useResponsiveLayout();
  const [expanded, setExpanded] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const activeTabRef = useRef(activeTab);
  const navigateRef = useRef(onNavigateTab);
  const backRef = useRef(onBack);
  const expandedRef = useRef(false);
  const draggingRef = useRef(false);
  const indexRef = useRef(0);
  const holdTimerRef = useRef(null);

  const stretchAnim = useRef(new Animated.Value(0)).current;
  const puckY = useRef(new Animated.Value(0)).current;
  const flowWave = useRef(new Animated.Value(0)).current;

  activeTabRef.current = activeTab;
  navigateRef.current = onNavigateTab;
  backRef.current = onBack;
  expandedRef.current = expanded;

  const expandedHeight =
    NAV_ITEMS.length * SLOT_SIZE + (NAV_ITEMS.length - 1) * SLOT_GAP + 14;
  const collapsedHeight = 58;

  const clearHold = useCallback(() => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(flowWave, {
        toValue: 1,
        duration: 2400,
        useNativeDriver: false,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [flowWave]);

  useEffect(() => {
    Animated.spring(stretchAnim, {
      toValue: expanded ? 1 : 0,
      damping: 16,
      stiffness: 230,
      mass: 0.8,
      useNativeDriver: false,
    }).start();
  }, [expanded, stretchAnim]);

  useEffect(() => {
    const visualRowFromTop = NAV_ITEMS.length - 1 - selectedIndex;
    Animated.spring(puckY, {
      toValue: visualRowFromTop * SLOT_PITCH,
      damping: 16,
      stiffness: 280,
      mass: 0.7,
      useNativeDriver: false,
    }).start();
  }, [selectedIndex, puckY]);

  useEffect(() => {
    clearHold();
    draggingRef.current = false;
    setExpanded(false);
    const normalizedDockTab = activeTab === "notification" ? "home" : activeTab;
    const idx = Math.max(0, NAV_ITEMS.findIndex((item) => item.key === normalizedDockTab));
    indexRef.current = idx;
    setSelectedIndex(idx);
  }, [activeTab, clearHold]);

  useEffect(() => () => clearHold(), [clearHold]);

  const openTray = useCallback((startIdx = 0) => {
    const safeIdx = Math.max(0, Math.min(NAV_ITEMS.length - 1, startIdx));
    indexRef.current = safeIdx;
    setSelectedIndex(safeIdx);
    setExpanded(true);
  }, []);

  const triggerTab = useCallback(
    (key) => {
      clearHold();
      draggingRef.current = false;
      setExpanded(false);
      if (typeof navigateRef.current === "function") {
        navigateRef.current(key);
      } else if (key === "home" && typeof backRef.current === "function") {
        backRef.current();
      }
    },
    [clearHold]
  );

  const selectIndex = useCallback(
    (idx) => {
      const target = NAV_ITEMS[idx] || NAV_ITEMS[0];
      triggerTab(target.key);
    },
    [triggerTab]
  );

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 3 || Math.abs(g.dx) > 3,
      onPanResponderGrant: () => {
        clearHold();
        draggingRef.current = false;
        const currentIdx = Math.max(0, NAV_ITEMS.findIndex((item) => item.key === activeTabRef.current));
        indexRef.current = currentIdx;
        setSelectedIndex(currentIdx);
        holdTimerRef.current = setTimeout(() => {
          draggingRef.current = true;
          openTray(currentIdx);
        }, 200);
      },
      onPanResponderMove: (_, gesture) => {
        if (gesture.dy < -6 && !draggingRef.current) {
          clearHold();
          draggingRef.current = true;
          openTray(indexRef.current);
        }
        if (draggingRef.current) {
          const stepsUp = Math.max(0, -gesture.dy / SLOT_PITCH);
          const nextIdx = Math.min(NAV_ITEMS.length - 1, Math.max(0, Math.round(stepsUp)));
          if (nextIdx !== indexRef.current) {
            indexRef.current = nextIdx;
            setSelectedIndex(nextIdx);
          }
        }
      },
      onPanResponderRelease: () => {
        clearHold();
        if (draggingRef.current) {
          selectIndex(indexRef.current);
        } else if (!expandedRef.current) {
          const currentIdx = Math.max(0, NAV_ITEMS.findIndex((item) => item.key === activeTabRef.current));
          openTray(currentIdx);
        } else {
          setExpanded(false);
        }
      },
      onPanResponderTerminate: () => {
        clearHold();
        draggingRef.current = false;
        setExpanded(false);
      },
    })
  ).current;

  const animatedPillHeight = stretchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [collapsedHeight, expandedHeight],
  });

  const animatedPillWidth = stretchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [58, 56],
  });

  const w = Math.max(300, frameWidth || 390);
  const ledgeHeight = 62 + dockBottomInset;
  const flowSweepX = flowWave.interpolate({
    inputRange: [0, 1],
    outputRange: [-120, w + 40],
  });

  const holdLiftY = stretchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -14],
  });

  const activeItem = NAV_ITEMS[selectedIndex] || NAV_ITEMS[0];
  const visualItems = [...NAV_ITEMS].reverse();

  const joinX = w - 74;
  const centerX = w - 45;
  const rightEdge = w - 16;
  const mergedLedgePath =
    `M 0 24 L ${joinX - 24} 24 C ${joinX - 4} 24, ${joinX + 2} 46, ${centerX} 46 ` +
    `C ${rightEdge + 6} 46, ${w} 36, ${w} 24 L ${w} ${ledgeHeight} L 0 ${ledgeHeight} Z`;

  return (
    <View style={styles.dockOverlayRoot} pointerEvents="box-none">
      <Animated.View
        style={[styles.mergedLedgeLayer, { height: ledgeHeight, transform: [{ translateY: holdLiftY }] }]}
        pointerEvents="none"
      >
        <Svg width="100%" height={ledgeHeight} viewBox={`0 0 ${w} ${ledgeHeight}`} preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="facMergedLedgeGrad" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#ECE2FB" stopOpacity="0.82" />
              <Stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.92" />
              <Stop offset="84%" stopColor="#D8F7E2" stopOpacity="0.82" />
              <Stop offset="100%" stopColor="#14141A" stopOpacity="0.92" />
            </LinearGradient>
          </Defs>
          <Path d={mergedLedgePath} fill="url(#facMergedLedgeGrad)" stroke="rgba(255, 255, 255, 0.9)" strokeWidth={1.4} />
        </Svg>
        <Animated.View style={[styles.flowBeam, { transform: [{ translateX: flowSweepX }] }]} />
      </Animated.View>

      {expanded && (
        <TouchableOpacity style={styles.tapDismiss} activeOpacity={1} onPress={() => setExpanded(false)} />
      )}

      {expanded && (
        <View
          style={[
            styles.scrubCaption,
            { bottom: 31 + dockBottomInset, right: isCompactWidth ? 78 : 82 },
          ]}
          pointerEvents="none"
        >
          <Text style={styles.scrubCaptionText}>{activeItem.label}</Text>
        </View>
      )}

      <Animated.View
        style={[
          styles.glassCapsule,
          {
            bottom: 14 + dockBottomInset,
            right: isCompactWidth ? 12 : 16,
            height: animatedPillHeight,
            width: animatedPillWidth,
          },
        ]}
        {...panResponder.panHandlers}
      >
        <View style={styles.glassRim} pointerEvents="none" />
        <View style={styles.glassTopArc} pointerEvents="none" />

        {!expanded ? (
          <View style={styles.singleIconCenter}>
            <View style={styles.idleGlassPuck}>
              <DockTriggerGlyph expanded={false} />
            </View>
          </View>
        ) : (
          <View style={styles.slotsColumn}>
            <Animated.View pointerEvents="none" style={[styles.activePuck, { transform: [{ translateY: puckY }] }]} />
            {visualItems.map((item) => {
              const realIdx = NAV_ITEMS.findIndex((n) => n.key === item.key);
              const isSelected = realIdx === selectedIndex;
              return (
                <TouchableOpacity
                  key={item.key}
                  style={styles.slotButton}
                  onPress={() => selectIndex(realIdx)}
                  activeOpacity={0.85}
                >
                  <NavGlyph name={item.key} active={isSelected} size={18} />
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </Animated.View>
    </View>
  );
}

export default function HomeScreen({
  user,
  facultyStore,
  setFacultyStore,
  campusStore,
  setCampusStore,
  extraStore,
  setExtraStore,
  onRefreshPortal,
  activeTab: externalTab,
  onNavigateTab,
  onMarkRead,
  onLogout,
}) {
  const { topBarPadding, dockBottomClearance, isCompactWidth } = useResponsiveLayout();
  const [tab, setTab] = useState(externalTab || "home");
  const [logOpen, setLogOpen] = useState(false);
  const [editSessionTarget, setEditSessionTarget] = useState(null);

  useEffect(() => {
    if (externalTab) setTab(externalTab);
  }, [externalTab]);

  const navigate = useCallback((nextTab) => {
    if (!nextTab) return;
    if (nextTab !== "attendance") setEditSessionTarget(null);
    setTab(nextTab);
    if (typeof onNavigateTab === "function") onNavigateTab(nextTab);
  }, [onNavigateTab]);

  const goHome = useCallback(() => {
    setEditSessionTarget(null);
    navigate("home");
  }, [navigate]);

  const classes = useMemo(
    () => (Array.isArray(facultyStore?.classes) ? facultyStore.classes : []),
    [facultyStore?.classes]
  );

  const subjects = useMemo(() => {
    const seen = new Set();
    return classes.filter((c) => {
      const code = String(c.code || "").toUpperCase();
      if (!code || seen.has(code)) return false;
      seen.add(code);
      return true;
    });
  }, [classes]);

  const upcomingClasses = useMemo(
    () => (Array.isArray(facultyStore?.timetable) ? facultyStore.timetable.slice(0, 3) : []),
    [facultyStore?.timetable]
  );

  const facultySessions = useMemo(
    () => (Array.isArray(facultyStore?.sessions) ? facultyStore.sessions : []),
    [facultyStore?.sessions]
  );

  const lastSession = facultySessions[0] || null;

  const normalizedHistory = useMemo(
    () =>
      facultySessions.slice(0, 12).map((ses) => ({
        id: ses.key || ses.sessionId,
        code: ses.absentCount > ses.presentCount ? "A" : "P",
        statusLabel: `${ses.presentCount} P / ${ses.absentCount} A`,
        subject: ses.subject,
        date: ses.date,
        time: ses.time,
        markedBy: ses.markedBy || user?.name || "Faculty",
        session: ses,
      })),
    [facultySessions, user?.name]
  );

  const notifications = Array.isArray(extraStore?.notifications)
    ? extraStore.notifications
    : [];
  const recentAnnouncements = notifications.slice(0, 2);
  const unreadCount = notifications.filter(
    (n) => !n.is_read && !(n.readByUserIds || []).includes(user?.id)
  ).length;

  const openEditAttendance = (session) => {
    setEditSessionTarget(session || null);
    setTab("attendance");
    if (typeof onNavigateTab === "function") onNavigateTab("attendance");
  };

  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(10)).current;
  const metalSheenX = useRef(new Animated.Value(-260)).current;

  useEffect(() => {
    if (tab !== "home") return;
    fade.setValue(0);
    slide.setValue(10);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.spring(slide, { toValue: 0, damping: 18, stiffness: 190, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();
  }, [tab, fade, slide]);

  useEffect(() => {
    if (tab !== "home") return;
    metalSheenX.setValue(-260);
    const sheenLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(metalSheenX, {
          toValue: 460,
          duration: 2600,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.delay(1400),
        Animated.timing(metalSheenX, {
          toValue: -260,
          duration: 0,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    sheenLoop.start();
    return () => sheenLoop.stop();
  }, [tab, metalSheenX]);

  const renderActiveContent = () => {
    if (tab === "announcement") {
      return (
        <AnnouncementScreen
          user={user}
          facultyStore={facultyStore}
          extraStore={extraStore}
          setExtraStore={setExtraStore}
          onRefreshPortal={onRefreshPortal}
          onNavigateTab={navigate}
          onBack={goHome}
        />
      );
    }
    if (tab === "attendance") {
      return (
        <AttendanceScreen
          user={user}
          facultyStore={facultyStore}
          setFacultyStore={setFacultyStore}
          onRefreshPortal={onRefreshPortal}
          initialEditSession={editSessionTarget}
          onClearEditSession={() => setEditSessionTarget(null)}
          activeTab="attendance"
          onNavigateTab={navigate}
          onBack={goHome}
        />
      );
    }
    if (tab === "timetable") {
      return (
        <TimetableScreen
          user={user}
          facultyStore={facultyStore}
          activeTab="timetable"
          onNavigateTab={navigate}
          onBack={goHome}
        />
      );
    }
    if (tab === "discover") {
      return (
        <DiscoverScreen
          user={user}
          facultyStore={facultyStore}
          activeTab="discover"
          onNavigateTab={navigate}
          onBack={goHome}
        />
      );
    }
    if (tab === "notification") {
      return (
        <NotificationScreen
          user={user}
          extraStore={extraStore}
          setExtraStore={setExtraStore}
          onMarkRead={onMarkRead}
          activeTab="notification"
          onNavigateTab={navigate}
          onBack={goHome}
        />
      );
    }
    if (tab === "profile") {
      return (
        <ProfileScreen
          user={user}
          facultyStore={facultyStore}
          onLogout={onLogout}
          activeTab="profile"
          onNavigateTab={navigate}
          onBack={goHome}
        />
      );
    }

    return (
      <View style={styles.root}>
        <View style={[styles.topBar, { paddingTop: topBarPadding, paddingHorizontal: isCompactWidth ? 14 : 18 }]}>
          <View style={styles.brandLockup}>
            <IcmsMark />
            <Text style={styles.brandWordmark}>ICMS</Text>
          </View>

          <TouchableOpacity onPress={() => navigate("notification")} style={styles.bellBtn} activeOpacity={0.82}>
            <BellGlyph count={unreadCount} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: dockBottomClearance, paddingHorizontal: isCompactWidth ? 14 : 18 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={{ opacity: fade, transform: [{ translateY: slide }] }}>
            <TouchableOpacity style={[styles.heroCard, isCompactWidth && { padding: 16 }]} onPress={() => navigate("profile")} activeOpacity={0.92}>
              <Svg width="100%" height="100%" viewBox="0 0 400 220" preserveAspectRatio="none" style={StyleSheet.absoluteFillObject}>
                <Defs>
                  <LinearGradient id="facMetalGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#0D0D12" />
                    <Stop offset="28%" stopColor="#1B1926" />
                    <Stop offset="52%" stopColor="#2A2638" />
                    <Stop offset="78%" stopColor="#15151C" />
                    <Stop offset="100%" stopColor="#09090B" />
                  </LinearGradient>
                  <LinearGradient id="facMetalTint" x1="0" y1="0" x2="1" y2="0.6">
                    <Stop offset="0%" stopColor="#A78BFA" stopOpacity="0.18" />
                    <Stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.04" />
                    <Stop offset="100%" stopColor="#6EE7B7" stopOpacity="0.14" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="400" height="220" fill="url(#facMetalGrad)" />
                <Rect x="0" y="0" width="400" height="220" fill="url(#facMetalTint)" />
              </Svg>

              <Animated.View
                pointerEvents="none"
                style={[
                  styles.metalSheenBeam,
                  {
                    transform: [{ translateX: metalSheenX }, { rotate: "18deg" }],
                  },
                ]}
              />

              <View pointerEvents="none" style={styles.metalTopBevel} />

              <View style={styles.heroTop}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.homeKicker}>HOME • FACULTY ID</Text>
                  <Text style={styles.facultyName} numberOfLines={1}>{user?.name || "Faculty"}</Text>
                  <Text style={styles.facultyMeta} numberOfLines={1}>
                    {user?.employeeId || "FACULTY"} • {user?.department || "CSE"}
                  </Text>
                  {user?.email ? (
                    <Text style={styles.facultyEmail} numberOfLines={1}>{user.email}</Text>
                  ) : null}
                </View>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>FACULTY</Text>
                </View>
              </View>

              <View style={styles.kpiRow}>
                <View style={[styles.kpiTile, styles.kpiLavender]}>
                  <Text style={styles.kpiVal}>{upcomingClasses.length}</Text>
                  <Text style={styles.kpiLbl}>Upcoming</Text>
                </View>
                <View style={[styles.kpiTile, styles.kpiPink]}>
                  <Text style={styles.kpiVal}>{subjects.length}</Text>
                  <Text style={styles.kpiLbl}>Subjects</Text>
                </View>
              </View>
            </TouchableOpacity>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Upcoming Classes</Text>
              <TouchableOpacity onPress={() => navigate("timetable")}>
                <Text style={styles.sectionAction}>Full</Text>
              </TouchableOpacity>
            </View>

            {upcomingClasses.length === 0 ? (
              <View style={styles.noticeEmptyCard}>
                <Text style={styles.emptyText}>No upcoming classes scheduled</Text>
              </View>
            ) : (
              upcomingClasses.map((cls, idx) => (
                <TouchableOpacity
                  key={cls.id || `up_${idx}`}
                  style={styles.classCard}
                  onPress={() => navigate("attendance")}
                  activeOpacity={0.86}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.classSubject} numberOfLines={1}>{cls.subject || cls.name}</Text>
                    <Text style={styles.classMeta} numberOfLines={1}>
                      {cls.time || ""} • {cls.room || "TBD"}
                    </Text>
                  </View>
                  <View style={styles.dayBadge}>
                    <Text style={styles.dayBadgeText}>{cls.day || "Slot"}</Text>
                  </View>
                </TouchableOpacity>
              ))
            )}

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent Attendance</Text>
              <TouchableOpacity
                onPress={() => openEditAttendance(lastSession)}
                activeOpacity={0.8}
              >
                <Text style={styles.sectionAction}>Edit</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.lastAttCard}
              onPress={() => setLogOpen(true)}
              activeOpacity={0.88}
            >
              {!lastSession ? (
                <Text style={styles.emptyText}>No recent attendance for your classes</Text>
              ) : (
                <>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.lastAttSubject} numberOfLines={1}>
                      {lastSession.subject}
                    </Text>
                    <Text style={styles.lastAttMeta} numberOfLines={1}>
                      {lastSession.date}
                      {lastSession.time ? ` • ${lastSession.time}` : ""}
                    </Text>
                  </View>
                  <View style={styles.punchCircle}>
                    <Text style={styles.punchCircleText}>
                      {lastSession.presentCount}P/{lastSession.absentCount}A
                    </Text>
                  </View>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent Announcements</Text>
              <TouchableOpacity onPress={() => navigate("notification")}>
                <Text style={styles.sectionAction}>All</Text>
              </TouchableOpacity>
            </View>

            {recentAnnouncements.length === 0 ? (
              <View style={styles.noticeEmptyCard}>
                <Text style={styles.emptyText}>No announcements</Text>
              </View>
            ) : (
              recentAnnouncements.map((item, idx) => (
                <TouchableOpacity
                  key={item.id || `ann_${idx}`}
                  style={styles.noticeCard}
                  onPress={() => navigate("announcement")}
                  activeOpacity={0.88}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.noticeTitle} numberOfLines={1}>{item.title}</Text>
                    <Text style={styles.noticeBody} numberOfLines={1}>{item.message}</Text>
                  </View>
                  <Text style={styles.noticeChevron}>›</Text>
                </TouchableOpacity>
              ))
            )}
          </Animated.View>
        </ScrollView>

        <Modal visible={logOpen} transparent animationType="slide" onRequestClose={() => setLogOpen(false)}>
          <View style={styles.modalBackdrop}>
            <TouchableOpacity style={styles.modalDismiss} activeOpacity={1} onPress={() => setLogOpen(false)} />
            <View style={styles.modalSheet}>
              <View style={styles.modalTop}>
                <TouchableOpacity style={styles.modalBackBtn} onPress={() => setLogOpen(false)}>
                  <Text style={styles.modalBackText}>← Back</Text>
                </TouchableOpacity>
                <Text style={styles.modalTitle}>Recent Attendance</Text>
                <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setLogOpen(false)}>
                  <Text style={styles.modalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView contentContainerStyle={styles.modalList}>
                {normalizedHistory.length === 0 ? (
                  <Text style={styles.emptyText}>No attendance entries yet</Text>
                ) : (
                  normalizedHistory.map((item) => (
                    <View key={item.id} style={styles.historyRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.historySubject} numberOfLines={1}>{item.subject}</Text>
                        <Text style={styles.historyMeta} numberOfLines={1}>Marked by {item.markedBy}</Text>
                        <Text style={styles.historyDate} numberOfLines={1}>
                          {item.date}{item.time ? ` • ${item.time}` : ""}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.statusTag}
                        onPress={() => {
                          setLogOpen(false);
                          openEditAttendance(item.session);
                        }}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.statusTagText}>{item.statusLabel} • Edit</Text>
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    );
  };

  return (
    <View style={styles.shell}>
      <View style={styles.screenHost}>{renderActiveContent()}</View>
      <FacultyDock activeTab={tab} onNavigateTab={navigate} onBack={goHome} />
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, width: "100%", minHeight: 0, backgroundColor: "#F7F6FA", position: "relative" },
  screenHost: { flex: 1, width: "100%", minHeight: 0 },
  dockOverlayRoot: {
    ...StyleSheet.absoluteFillObject,
    maxWidth: 430,
    width: "100%",
    alignSelf: "center",
    zIndex: 999,
    elevation: 30,
  },
  root: { flex: 1, width: "100%", minHeight: 0, backgroundColor: "#F7F6FA", position: "relative" },
  topBar: {
    width: "100%",
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: "#F7F6FA",
    zIndex: 40,
    elevation: 10,
  },
  brandLockup: { flexDirection: "row", alignItems: "center", gap: 8 },
  brandWordmark: { color: "#09090B", fontSize: 20, fontWeight: "900", letterSpacing: -0.4 },
  bellBtn: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E4E4E7", paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999 },
  bellRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  bellCountText: { color: "#09090B", fontSize: 13, fontWeight: "800" },
  scroll: { flex: 1, width: "100%", minHeight: 0 },
  content: { paddingHorizontal: 18, paddingTop: 2, paddingBottom: 132 },
  heroCard: {
    width: "100%",
    minWidth: 0,
    backgroundColor: "#0D0D12",
    borderRadius: 28,
    padding: 20,
    marginBottom: 18,
    overflow: "hidden",
    borderWidth: 1.2,
    borderColor: "rgba(236, 226, 251, 0.34)",
    shadowColor: "#09090B",
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  metalSheenBeam: {
    position: "absolute",
    top: -60,
    bottom: -60,
    width: 78,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  metalTopBevel: {
    position: "absolute",
    top: 1,
    left: 20,
    right: 20,
    height: 1.2,
    backgroundColor: "rgba(236, 226, 251, 0.45)",
    borderRadius: 999,
  },
  homeKicker: {
    color: "#CBD5E1",
    fontSize: 10,
    lineHeight: 14,
    minHeight: 14,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 3,
  },
  heroTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10, paddingTop: 2 },
  facultyName: { fontSize: 24, fontWeight: "900", color: "#F8FAFC" },
  facultyMeta: { fontSize: 13, fontWeight: "700", color: "#E2E8F0", marginTop: 4 },
  facultyEmail: { fontSize: 12, fontWeight: "600", color: "#94A3B8", marginTop: 2 },
  roleBadge: {
    flexShrink: 0,
    backgroundColor: "rgba(248, 250, 252, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(226, 232, 240, 0.45)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  roleBadgeText: { fontSize: 10, fontWeight: "900", color: "#F8FAFC", letterSpacing: 0.5 },
  kpiRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 18 },
  kpiTile: {
    flex: 1,
    minWidth: 120,
    borderRadius: 18,
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.35)",
  },
  kpiLavender: { backgroundColor: "#E5D8FA" },
  kpiPink: { backgroundColor: "#FCE2E7" },
  kpiVal: { fontSize: 20, fontWeight: "900", color: "#09090B" },
  kpiLbl: { fontSize: 11, fontWeight: "700", color: "#18181B", marginTop: 2 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10, marginTop: 6 },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: "#09090B" },
  sectionAction: { fontSize: 13, fontWeight: "700", color: "#27272A" },
  classCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E5E5EA",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  classSubject: { fontSize: 14, fontWeight: "800", color: "#09090B" },
  classMeta: { fontSize: 12, fontWeight: "600", color: "#52525B", marginTop: 3 },
  dayBadge: { backgroundColor: "#ECE2FB", paddingHorizontal: 11, paddingVertical: 5, borderRadius: 12 },
  dayBadgeText: { fontSize: 11, fontWeight: "800", color: "#09090B" },
  lastAttCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingVertical: 13,
    paddingHorizontal: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E5E5EA",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  lastAttSubject: { fontSize: 14, fontWeight: "800", color: "#09090B" },
  lastAttMeta: { fontSize: 12, fontWeight: "600", color: "#52525B", marginTop: 2 },
  punchCircle: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 12, backgroundColor: "#D8F7E2", alignItems: "center", justifyContent: "center" },
  punchCircleText: { fontSize: 11, fontWeight: "900", color: "#09090B" },
  noticeCard: {
    backgroundColor: "#FEF7E0",
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#F3E3AD",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  noticeEmptyCard: {
    backgroundColor: "#FEF7E0",
    borderRadius: 18,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#F3E3AD",
  },
  noticeTitle: { fontSize: 14, fontWeight: "800", color: "#09090B" },
  noticeBody: { fontSize: 12, color: "#3F3F46", marginTop: 2 },
  noticeChevron: { fontSize: 20, fontWeight: "700", color: "#52525B" },
  emptyText: { textAlign: "center", color: "#52525B", fontSize: 12, fontWeight: "700" },
  modalBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(9,9,11,0.45)" },
  modalDismiss: { flex: 1 },
  modalSheet: {
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    maxHeight: "78%",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 18,
  },
  modalTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  modalBackBtn: { backgroundColor: "#F4F4F5", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  modalBackText: { fontSize: 12, fontWeight: "800", color: "#09090B" },
  modalTitle: { fontSize: 16, fontWeight: "900", color: "#09090B" },
  modalCloseBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: "#F4F4F5", alignItems: "center", justifyContent: "center" },
  modalCloseText: { fontSize: 15, fontWeight: "800", color: "#09090B" },
  modalList: { gap: 8, paddingBottom: 20 },
  historyRow: { backgroundColor: "#F7F6FA", borderRadius: 14, padding: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  historySubject: { fontSize: 13, fontWeight: "800", color: "#09090B" },
  historyMeta: { fontSize: 11, fontWeight: "600", color: "#3F3F46", marginTop: 2 },
  historyDate: { fontSize: 11, color: "#71717A", marginTop: 1 },
  statusTag: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: "#ECE2FB" },
  statusTagText: { fontSize: 11, fontWeight: "900", color: "#09090B" },
  mergedLedgeLayer: { position: "absolute", left: 0, right: 0, bottom: 0, height: 62, overflow: "hidden", zIndex: 990 },
  flowBeam: { position: "absolute", top: 24, width: 110, height: 28, borderRadius: 14, backgroundColor: "rgba(255, 255, 255, 0.65)" },
  tapDismiss: { ...StyleSheet.absoluteFillObject, backgroundColor: "transparent", zIndex: 992 },
  scrubCaption: { position: "absolute", right: 82, bottom: 33, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E4E4E7", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, zIndex: 996 },
  scrubCaptionText: { color: "#09090B", fontSize: 12, fontWeight: "800" },
  glassCapsule: { position: "absolute", right: 16, bottom: 16, borderRadius: 29, backgroundColor: "rgba(18, 18, 24, 0.9)", borderWidth: 1.5, borderColor: "rgba(255, 255, 255, 0.85)", shadowColor: "#8B5CF6", shadowOpacity: 0.22, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 32, overflow: "hidden", zIndex: 999 },
  glassRim: { ...StyleSheet.absoluteFillObject, borderRadius: 29, borderWidth: 1, borderColor: "rgba(236, 226, 251, 0.45)" },
  glassTopArc: { position: "absolute", top: 2, left: 8, right: 8, height: 11, borderTopLeftRadius: 14, borderTopRightRadius: 14, backgroundColor: "rgba(255, 255, 255, 0.18)" },
  singleIconCenter: { flex: 1, alignItems: "center", justifyContent: "center" },
  idleGlassPuck: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255, 255, 255, 0.14)", borderWidth: 1, borderColor: "rgba(236, 226, 251, 0.55)", alignItems: "center", justifyContent: "center" },
  slotsColumn: { paddingTop: 7, paddingBottom: 7, alignItems: "center", position: "relative" },
  activePuck: { position: "absolute", top: 7, width: SLOT_SIZE, height: SLOT_SIZE, borderRadius: 21, backgroundColor: "#ECE2FB", borderWidth: 1.5, borderColor: "#FFFFFF" },
  slotButton: { width: SLOT_SIZE, height: SLOT_SIZE, marginBottom: SLOT_GAP, borderRadius: 21, alignItems: "center", justifyContent: "center", zIndex: 2 },
});