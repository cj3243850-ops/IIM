import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as SplashScreen from "expo-splash-screen";
import LoginScreen from "./src/screens/LoginScreen";
import LoadingScreen from "./src/screens/LoadingScreen";
import { authService } from "./src/services/authService";
import { apiClient } from "./src/services/apiClient";
import { tokenManager } from "./src/services/tokenManager";
import {
  fetchFacultyPortalData,
  fetchStudentPortalData,
  loadSavedAccounts,
  markStudentNoticeRead,
  normalizeSessionUser,
  removeSavedAccountMetadata,
  saveAccountMetadata,
} from "./src/services/portalService";

import StudentHomeScreen from "./src/screens/student/HomeScreen";
import StudentAttendanceScreen from "./src/screens/student/AttendanceScreen";
import StudentAcademicScreen from "./src/screens/student/AcademicScreen";
import StudentNotificationScreen from "./src/screens/student/NotificationScreen";
import StudentTimetableScreen from "./src/screens/student/TimetableScreen";
import StudentProfileScreen from "./src/screens/student/ProfileScreen";
import FacultyHomeScreen from "./src/screens/faculty/HomeScreen";
import { ParentDashboardScreen } from "./src/screens/parent/ParentDashboardScreen";

const KEYBOARD_OFFSET = Platform.select({
  ios: 12,
  android: 0,
  default: 0,
});

function isDarkViewport(bgColor) {
  const normalized = String(bgColor || "").toUpperCase();
  return normalized === "#000000" || normalized === "#09090B" || normalized === "#0D0D12";
}

if (Platform.OS !== "web") {
  SplashScreen.preventAutoHideAsync().catch(() => {});
}

class RootErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "Unexpected rendering error.",
    };
  }

  componentDidCatch() {
    if (Platform.OS !== "web") {
      SplashScreen.hideAsync().catch(() => {});
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.fallbackWrap}>
          <Text style={styles.fallbackTitle}>Unable to Render Screen</Text>
          <Text style={styles.fallbackSub}>{this.state.errorMessage}</Text>
          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={() => {
              this.setState({ hasError: false, errorMessage: "" });
              if (typeof this.props.onReset === "function") {
                this.props.onReset();
              }
            }}
          >
            <Text style={styles.logoutText}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

function AppContent({ onRootLayout }) {

  const [isBooting, setIsBooting] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState("home");
  const [campusStore, setCampusStore] = useState({ studentsByUserId: {} });
  const [facultyStore, setFacultyStore] = useState({
    profile: null,
    classes: [],
    timetable: [],
    sessions: [],
  });
  const [extraStore, setExtraStore] = useState({ notifications: [] });
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalError, setPortalError] = useState("");
  const [savedAccounts, setSavedAccounts] = useState([]);

  const portalReqIdRef = useRef(0);
  const portalAbortRef = useRef(null);
  const mountedRef = useRef(true);
  const readLockRef = useRef(new Set());

  const handleBootFinish = useCallback(() => {
    setIsBooting(false);
  }, []);

  const loadRolePortalData = useCallback(async (userObj) => {
    if (!userObj || userObj.role === "parent") {
      setPortalLoading(false);
      setPortalError("");
      return;
    }

    const reqId = ++portalReqIdRef.current;
    if (portalAbortRef.current) portalAbortRef.current.abort();
    const controller = new AbortController();
    portalAbortRef.current = controller;

    setPortalLoading(true);
    setPortalError("");

    try {
      if (userObj.role === "student") {
        const { studentRecord, notifications } = await fetchStudentPortalData(
          userObj,
          controller.signal
        );
        if (!mountedRef.current || reqId !== portalReqIdRef.current) return;
        setCampusStore({
          studentsByUserId: {
            [userObj.id]: studentRecord,
          },
        });
        setExtraStore({ notifications });
      } else if (userObj.role === "faculty") {
        const facData = await fetchFacultyPortalData(userObj, controller.signal);
        if (!mountedRef.current || reqId !== portalReqIdRef.current) return;
        setFacultyStore({
          profile: facData.profile,
          classes: facData.classes,
          timetable: facData.timetable,
          sessions: facData.sessions,
        });
        setExtraStore({ notifications: facData.notifications });
      }
    } catch (err) {
      if (
        err?.name === "AbortError" ||
        !mountedRef.current ||
        reqId !== portalReqIdRef.current
      ) {
        return;
      }
      setPortalError(err?.message || "Failed to load ICMS portal data.");
    } finally {
      if (mountedRef.current && reqId === portalReqIdRef.current) {
        setPortalLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (Platform.OS !== "web") {
      SplashScreen.hideAsync().catch(() => {});
    }
    apiClient.setOnSessionExpired(() => {
      if (!mountedRef.current) return;
      setCurrentUser(null);
      setCampusStore({ studentsByUserId: {} });
      setFacultyStore({ profile: null, classes: [], timetable: [], sessions: [] });
      setExtraStore({ notifications: [] });
      setPortalError("");
      setActiveTab("home");
    });

    const minTimer = setTimeout(() => {
      if (mountedRef.current) setIsBooting(false);
    }, 1500);

    (async () => {
      const [accounts, restored] = await Promise.all([
        loadSavedAccounts(),
        authService.restoreSession().catch(() => null),
      ]);
      if (!mountedRef.current) return;
      setSavedAccounts(accounts);
      if (restored?.user) {
        const normUser = normalizeSessionUser(restored.user, restored);
        setCurrentUser(normUser);
        setActiveTab("home");
        loadRolePortalData(normUser);
      }
    })();

    return () => {
      mountedRef.current = false;
      clearTimeout(minTimer);
      if (portalAbortRef.current) portalAbortRef.current.abort();
      apiClient.setOnSessionExpired(null);
    };
  }, [loadRolePortalData]);

  const goHome = useCallback(() => setActiveTab("home"), []);

  useEffect(() => {
    const onHardwareBack = () => {
      if (currentUser && activeTab !== "home") {
        setActiveTab("home");
        return true;
      }
      return false;
    };

    const sub = BackHandler.addEventListener(
      "hardwareBackPress",
      onHardwareBack
    );
    return () => sub.remove();
  }, [currentUser, activeTab]);

  const handleMarkRead = useCallback(
    async (noticeId, userId) => {
      if (!noticeId) return;
      const uid = userId || currentUser?.id;
      if (currentUser?.role === "student" && currentUser?.rollNo) {
        if (readLockRef.current.has(noticeId)) return;
        readLockRef.current.add(noticeId);
        try {
          await markStudentNoticeRead(noticeId, currentUser.rollNo);
        } catch {
          // Leave unread if server failed
          readLockRef.current.delete(noticeId);
          return;
        }
        readLockRef.current.delete(noticeId);
      }

      setExtraStore((prev) => {
        const list = Array.isArray(prev?.notifications) ? prev.notifications : [];
        return {
          ...prev,
          notifications: list.map((n) => {
            if (String(n.id) !== String(noticeId)) return n;
            const readIds = Array.isArray(n.readByUserIds) ? n.readByUserIds : [];
            const nextReadIds = uid && !readIds.includes(uid) ? [...readIds, uid] : readIds;
            return { ...n, is_read: true, readByUserIds: nextReadIds };
          }),
        };
      });
    },
    [currentUser?.id, currentUser?.role, currentUser?.rollNo]
  );

  const handleLogin = async ({ email, password }) => {
    const res = await authService.login({ email, password });
    const normUser = normalizeSessionUser(res.user, res);
    if (!normUser) {
      throw new Error("Invalid session payload received.");
    }
    const nextAccounts = await saveAccountMetadata(normUser);
    if (mountedRef.current) {
      setSavedAccounts(nextAccounts);
      setCurrentUser(normUser);
      setActiveTab("home");
    }
    await loadRolePortalData(normUser);
  };

  const handleLogout = async () => {
    if (portalAbortRef.current) portalAbortRef.current.abort();
    await authService.logout();
    setCurrentUser(null);
    setCampusStore({ studentsByUserId: {} });
    setFacultyStore({ profile: null, classes: [], timetable: [], sessions: [] });
    setExtraStore({ notifications: [] });
    setPortalError("");
    setActiveTab("home");
  };

  const handleRemoveSavedAccount = async (emailOrId) => {
    const nextAccounts = await removeSavedAccountMetadata(emailOrId);
    setSavedAccounts(nextAccounts);
  };

  const handleRegister = async () => {
    throw new Error(
      "Self-registration is managed by ICMS Admin. Please sign in with your @campus.edu account."
    );
  };

  const renderViewport = (content, bgColor = "#F4F4F6") => {
    const dark = isDarkViewport(bgColor);

    return (
      <View onLayout={onRootLayout} style={[styles.outerStage, { backgroundColor: bgColor }]}>
        <StatusBar
          hidden={false}
          animated
          translucent={Platform.OS === "android"}
          backgroundColor={Platform.OS === "android" ? bgColor : undefined}
          barStyle={dark ? "light-content" : "dark-content"}
        />
        <View style={[styles.portraitFrame, { backgroundColor: bgColor }]}>
          <KeyboardAvoidingView
            style={styles.keyboardHost}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            keyboardVerticalOffset={KEYBOARD_OFFSET}
          >
            <View style={styles.body}>
              <RootErrorBoundary onReset={handleLogout}>
                {content}
              </RootErrorBoundary>
            </View>
          </KeyboardAvoidingView>
        </View>
      </View>
    );
  };

  if (isBooting) {
    return renderViewport(
      <LoadingScreen durationMs={1350} onFinish={handleBootFinish} />,
      "#09090B"
    );
  }

  if (!currentUser) {
    return renderViewport(
      <LoginScreen
        onLogin={handleLogin}
        onRegister={handleRegister}
        sessionState={{ savedAccounts }}
        onRemoveSavedAccount={handleRemoveSavedAccount}
      />,
      "#000000"
    );
  }

  if (currentUser.role === "parent") {
    return renderViewport(
      <ParentDashboardScreen
        authPayload={currentUser.rawAuthPayload}
        userData={currentUser.rawAuthPayload?.user}
        token={tokenManager.getAccessToken()}
        onLogout={handleLogout}
      />,
      "#000000"
    );
  }

  if (portalLoading && !campusStore.studentsByUserId?.[currentUser.id] && !facultyStore.profile) {
    return renderViewport(
      <View style={styles.fallbackWrap}>
        <ActivityIndicator size="small" color="#09090B" />
        <Text style={styles.fallbackTitle}>Syncing ICMS Portal...</Text>
      </View>,
      "#F7F6FA"
    );
  }

  if (portalError && !campusStore.studentsByUserId?.[currentUser.id] && !facultyStore.profile) {
    return renderViewport(
      <View style={styles.fallbackWrap}>
        <Text style={styles.fallbackTitle}>Unable to Sync Data</Text>
        <Text style={styles.fallbackSub}>{portalError}</Text>
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={() => loadRolePortalData(currentUser)}
        >
          <Text style={styles.logoutText}>Retry</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={handleLogout}>
          <Text style={styles.secondaryText}>Sign Out</Text>
        </TouchableOpacity>
      </View>,
      "#F7F6FA"
    );
  }

  if (currentUser.role === "faculty") {
    return renderViewport(
      <FacultyHomeScreen
        user={currentUser}
        facultyStore={facultyStore}
        setFacultyStore={setFacultyStore}
        campusStore={campusStore}
        setCampusStore={setCampusStore}
        extraStore={extraStore}
        setExtraStore={setExtraStore}
        portalLoading={portalLoading}
        portalError={portalError}
        onRefreshPortal={() => loadRolePortalData(currentUser)}
        activeTab={activeTab}
        onNavigateTab={setActiveTab}
        onMarkRead={handleMarkRead}
        onLogout={handleLogout}
      />,
      "#F7F6FA"
    );
  }

  if (currentUser.role === "student") {
    const renderStudentView = () => {
      switch (activeTab) {
        case "attendance":
          return (
            <StudentAttendanceScreen
              user={currentUser}
              campusStore={campusStore}
              extraStore={extraStore}
              onRefreshPortal={() => loadRolePortalData(currentUser)}
              activeTab="attendance"
              onNavigateTab={setActiveTab}
              onBack={goHome}
            />
          );
        case "academic":
          return (
            <StudentAcademicScreen
              user={currentUser}
              campusStore={campusStore}
              extraStore={extraStore}
              onRefreshPortal={() => loadRolePortalData(currentUser)}
              activeTab="academic"
              onNavigateTab={setActiveTab}
              onBack={goHome}
            />
          );
        case "timetable":
          return (
            <StudentTimetableScreen
              user={currentUser}
              campusStore={campusStore}
              extraStore={extraStore}
              onRefreshPortal={() => loadRolePortalData(currentUser)}
              activeTab="timetable"
              onNavigateTab={setActiveTab}
              onBack={goHome}
            />
          );
        case "notification":
          return (
            <StudentNotificationScreen
              user={currentUser}
              extraStore={extraStore}
              setExtraStore={setExtraStore}
              onMarkRead={handleMarkRead}
              activeTab="notification"
              onNavigateTab={setActiveTab}
              onBack={goHome}
            />
          );
        case "profile":
          return (
            <StudentProfileScreen
              user={currentUser}
              campusStore={campusStore}
              onLogout={handleLogout}
              activeTab="profile"
              onNavigateTab={setActiveTab}
              onBack={goHome}
            />
          );
        case "home":
        default:
          return (
            <StudentHomeScreen
              user={currentUser}
              campusStore={campusStore}
              extraStore={extraStore}
              portalLoading={portalLoading}
              portalError={portalError}
              onRefreshPortal={() => loadRolePortalData(currentUser)}
              activeTab="home"
              onNavigateTab={setActiveTab}
              onMarkRead={handleMarkRead}
              onLogout={handleLogout}
            />
          );
      }
    };

    return renderViewport(renderStudentView(), "#F7F6FA");
  }

  return renderViewport(
    <View style={styles.fallbackWrap}>
      <Text style={styles.fallbackTitle}>
        {String(currentUser.role || "USER").toUpperCase()} — {currentUser.name}
      </Text>
      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </View>,
    "#F7F6FA"
  );
}

export default function App() {
  const handleRootLayout = useCallback(() => {
    if (Platform.OS !== "web") {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, []);

  return (
    <SafeAreaProvider>
      <RootErrorBoundary>
        <AppContent onRootLayout={handleRootLayout} />
      </RootErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  outerStage: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web"
      ? {
          height: "100vh",
          minHeight: "100vh",
          maxHeight: "100vh",
          overflowX: "hidden",
          overflowY: "hidden",
        }
      : {}),
  },
  portraitFrame: {
    flex: 1,
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    minHeight: 0,
    ...(Platform.OS === "web"
      ? {
          height: "100%",
          boxSizing: "border-box",
          position: "relative",
        }
      : { overflow: "hidden" }),
  },
  keyboardHost: {
    flex: 1,
    width: "100%",
    minHeight: 0,
  },
  body: {
    flex: 1,
    width: "100%",
    minHeight: 0,
  },
  fallbackWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  fallbackTitle: { fontSize: 18, fontWeight: "800", color: "#09090B", textAlign: "center" },
  fallbackSub: { fontSize: 13, color: "#52525B", textAlign: "center" },
  logoutBtn: {
    backgroundColor: "#09090B",
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
  },
  logoutText: { color: "#FFFFFF", fontWeight: "700" },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: "#D4D4D8",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
  },
  secondaryText: { color: "#09090B", fontWeight: "700" },
});
