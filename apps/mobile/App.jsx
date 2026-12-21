import React, { useCallback, useEffect, useState } from "react";
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import LoginScreen from "./src/screens/LoginScreen";
import LoadingScreen from "./src/screens/LoadingScreen";
import { USERS } from "./src/data/user";
import { INITIAL_CAMPUS_DATA } from "./src/data/data";
import { INITIAL_EXTRA_DATA } from "./src/data/extra";
import {
  clearActiveSession,
  loadSessionState,
  persistSessionState,
  recordUserLogin,
  removeSavedAccount,
} from "./src/data/session";

import StudentHomeScreen from "./src/screens/student/HomeScreen";
import StudentAttendanceScreen from "./src/screens/student/AttendanceScreen";
import StudentAcademicScreen from "./src/screens/student/AcademicScreen";
import StudentNotificationScreen from "./src/screens/student/NotificationScreen";
import StudentTimetableScreen from "./src/screens/student/TimetableScreen";
import StudentProfileScreen from "./src/screens/student/ProfileScreen";
import FacultyHomeScreen from "./src/screens/faculty/HomeScreen";

const BOTTOM_SYSTEM_GUARD = Platform.select({
  android: 24,
  ios: 16,
  default: 12,
});

const KEYBOARD_OFFSET = Platform.select({
  ios: 12,
  android: 0,
  default: 0,
});

function isDarkViewport(bgColor) {
  const normalized = String(bgColor || "").toUpperCase();
  return normalized === "#000000" || normalized === "#09090B" || normalized === "#0D0D12";
}

export default function App() {
  const { width, height } = useWindowDimensions();
  const isWideScreen = width > 500;
  const frameWidth = isWideScreen ? Math.min(440, width) : width;

  const [isBooting, setIsBooting] = useState(true);
  const [usersList, setUsersList] = useState(USERS);
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState("home");
  const [campusStore, setCampusStore] = useState(INITIAL_CAMPUS_DATA);
  const [extraStore, setExtraStore] = useState(INITIAL_EXTRA_DATA);
  const [sessionState, setSessionState] = useState({
    activeUserId: null,
    activeUser: null,
    loginCountTotal: 0,
    savedAccounts: [],
    loginHistory: [],
  });

  const handleBootFinish = useCallback(() => {
    setIsBooting(false);
  }, []);

  useEffect(() => {
    let mounted = true;
    const minTimer = setTimeout(() => {
      if (mounted) setIsBooting(false);
    }, 1500);

    loadSessionState().then((loaded) => {
      if (!mounted) return;
      setSessionState(loaded);
      if (loaded.activeUser) {
        setCurrentUser(loaded.activeUser);
        setActiveTab("home");
      }
    });

    return () => {
      mounted = false;
      clearTimeout(minTimer);
    };
  }, []);

  const goHome = useCallback(() => setActiveTab("home"), []);

  // Android hardware back button -> send user back to Home instead of exiting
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

  const handleMarkRead = useCallback((noticeId, userId) => {
    if (!noticeId || !userId) return;
    setExtraStore((prev) => {
      const list = Array.isArray(prev?.notifications) ? prev.notifications : [];
      return {
        ...prev,
        notifications: list.map((n) => {
          if (n.id !== noticeId) return n;
          const readIds = Array.isArray(n.readByUserIds) ? n.readByUserIds : [];
          if (readIds.includes(userId)) return n;
          return { ...n, readByUserIds: [...readIds, userId] };
        }),
      };
    });
  }, []);

  const handleLoginSuccess = async (user) => {
    const nextSession = recordUserLogin(sessionState, user, {
      savePassword: true,
    });
    setSessionState(nextSession);
    await persistSessionState(nextSession);
    setCurrentUser(user);
    setActiveTab("home");
  };

  const handleLogout = async () => {
    const nextSession = clearActiveSession(sessionState);
    setSessionState(nextSession);
    await persistSessionState(nextSession);
    setCurrentUser(null);
    setActiveTab("home");
  };

  const handleRemoveSavedAccount = async (emailOrId) => {
    const nextSession = removeSavedAccount(sessionState, emailOrId);
    setSessionState(nextSession);
    await persistSessionState(nextSession);
  };

  const handleRegister = async ({ name, email, password }) => {
    const existing = usersList.find(
      (u) => u.email.toLowerCase() === email.toLowerCase()
    );
    if (existing) {
      await handleLoginSuccess(existing);
      return;
    }

    const inferredRole = email.endsWith("@campus.org") ? "student" : "parent";
    const newId = `USR_${inferredRole.toUpperCase()}_${Date.now()}`;
    const newUser =
      inferredRole === "student"
        ? {
            id: newId,
            role: "student",
            name,
            email,
            password,
            rollNo: `25ETC${String(usersList.length + 100)}`,
          }
        : {
            id: newId,
            role: "parent",
            name,
            email,
            password,
            childrenIds: ["USR_STU_101"],
          };

    setUsersList((prev) => [...prev, newUser]);

    if (inferredRole === "student") {
      setCampusStore((prev) => ({
        ...prev,
        studentsByUserId: {
          ...prev.studentsByUserId,
          [newId]: {
            userId: newId,
            rollNo: newUser.rollNo,
            semester: "Sem 3",
            section: "A",
            attendance: { overallPercentage: 85, subjects: [], history: [] },
            academics: { cgpa: 8.5, sgpa: 8.5, exams: [] },
            timetable: [],
            feeSummary: {
              totalFee: 85000,
              paidAmount: 0,
              pendingAmount: 85000,
              dueDate: "2026-12-28",
              status: "Pending",
            },
          },
        },
      }));
    }

    await handleLoginSuccess(newUser);
  };

  const renderViewport = (content, bgColor = "#F4F4F6") => {
    const dark = isDarkViewport(bgColor);

    return (
      <View style={[styles.outerStage, { backgroundColor: bgColor }]}>
        <StatusBar
          hidden={false}
          animated
          translucent={Platform.OS === "android"}
          backgroundColor={Platform.OS === "android" ? bgColor : undefined}
          barStyle={dark ? "light-content" : "dark-content"}
        />
        <SafeAreaView
          style={[
            styles.portraitFrame,
            {
              width: frameWidth,
              height,
              backgroundColor: bgColor,
              paddingBottom: BOTTOM_SYSTEM_GUARD,
            },
          ]}
        >
          <KeyboardAvoidingView
            style={styles.keyboardHost}
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={KEYBOARD_OFFSET}
          >
            <View style={styles.body}>{content}</View>
          </KeyboardAvoidingView>
        </SafeAreaView>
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
        onLogin={handleLoginSuccess}
        onRegister={handleRegister}
        sessionState={sessionState}
        onRemoveSavedAccount={handleRemoveSavedAccount}
      />,
      "#000000"
    );
  }

  if (currentUser.role === "faculty") {
    return renderViewport(
      <FacultyHomeScreen
        user={currentUser}
        campusStore={campusStore}
        setCampusStore={setCampusStore}
        extraStore={extraStore}
        setExtraStore={setExtraStore}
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
        {currentUser.role.toUpperCase()} — {currentUser.name}
      </Text>
      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </View>,
    "#F7F6FA"
  );
}

const styles = StyleSheet.create({
  outerStage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  portraitFrame: {
    flex: 1,
    overflow: "hidden",
  },
  keyboardHost: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
  fallbackWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 16,
  },
  fallbackTitle: { fontSize: 18, fontWeight: "800", color: "#09090B" },
  logoutBtn: {
    backgroundColor: "#09090B",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
  },
  logoutText: { color: "#FFFFFF", fontWeight: "700" },
});