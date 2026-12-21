import React, { useEffect, useMemo, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
} from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { USERS } from "../../data/user";
import { FacultyDock } from "./HomeScreen";

const FACULTY_SUBJECTS = {
  USR_FAC_201: [
    { code: "CS301", name: "Data Structures & Algorithms", kind: "CLASS" },
    { code: "CS303", name: "Operating Systems", kind: "CLASS" },
    { code: "CS304", name: "Database Management", kind: "LAB" },
  ],
  USR_FAC_202: [
    { code: "CS302", name: "Object Oriented Programming", kind: "CLASS" },
    { code: "CS302L", name: "OOP Lab", kind: "LAB" },
    { code: "CS304", name: "Database Management", kind: "CLASS" },
  ],
  USR_FAC_203: [
    { code: "MA301", name: "Engineering Mathematics", kind: "CLASS" },
  ],
};

function getInitials(name = "Faculty") {
  const cleaned = String(name)
    .replace(/^(dr\.?|prof\.?|mr\.?|ms\.?|mrs\.?)\s+/i, "")
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "FC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function ProfileScreen({
  user,
  campusStore,
  onLogout,
  onNavigateTab,
  onBack,
}) {
  const studentCount = useMemo(
    () =>
      Array.isArray(USERS)
        ? USERS.filter((u) => u.role === "student").length
        : 0,
    []
  );

  const assignedSubjects = useMemo(() => {
    if (Array.isArray(user?.subjects) && user.subjects.length > 0) {
      return user.subjects;
    }
    return FACULTY_SUBJECTS[user?.id] || FACULTY_SUBJECTS.USR_FAC_201;
  }, [user]);

  const storedStudentsCount = Object.keys(
    campusStore?.studentsByUserId || {}
  ).length;

  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(slide, {
        toValue: 0,
        damping: 18,
        stiffness: 190,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fade, slide]);

  const goHome = () => {
    if (typeof onBack === "function") {
      onBack();
    } else if (typeof onNavigateTab === "function") {
      onNavigateTab("home");
    }
  };

  const initials = getInitials(user?.name || "Faculty");

  return (
    <View style={styles.root}>
      {/* Fixed Top Bar */}
      <View style={styles.fixedTopBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={goHome}
          activeOpacity={0.82}
        >
          <Text style={styles.backText}>← Home</Text>
        </TouchableOpacity>
        <Text style={styles.screenTag}>Profile</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={{ opacity: fade, transform: [{ translateY: slide }] }}
        >
          {/* Centered Hero Card */}
          <View style={styles.heroCard}>
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 400 220"
              preserveAspectRatio="none"
              style={StyleSheet.absoluteFillObject}
            >
              <Defs>
                <LinearGradient id="facProfGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#ECE3FC" />
                  <Stop offset="55%" stopColor="#F9F7FD" />
                  <Stop offset="100%" stopColor="#E1F6EA" />
                </LinearGradient>
              </Defs>
              <Rect
                x="0"
                y="0"
                width="400"
                height="220"
                fill="url(#facProfGrad)"
              />
            </Svg>

            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {user?.name || "Faculty"}
            </Text>
            <View style={styles.rolePill}>
              <Text style={styles.rolePillText}>FACULTY • ICMS</Text>
            </View>
          </View>

          {/* Details Card */}
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>ID</Text>
              <Text style={styles.infoVal}>{user?.id || "FACULTY"}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>Employee ID</Text>
              <Text style={styles.infoVal}>{user?.employeeId || "N/A"}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>Department</Text>
              <Text style={styles.infoVal} numberOfLines={1}>
                {user?.department || "CSE"}
              </Text>
            </View>
            <View style={[styles.infoRow, styles.infoLast]}>
              <Text style={styles.infoKey}>Email</Text>
              <Text style={styles.infoVal} numberOfLines={1}>
                {user?.email || "-"}
              </Text>
            </View>
          </View>

          {/* 3 Pastel KPI Tiles */}
          <View style={styles.kpiRow}>
            <View style={[styles.kpiTile, styles.kpiMint]}>
              <Text style={styles.kpiVal}>{assignedSubjects.length}</Text>
              <Text style={styles.kpiLbl}>Subjects</Text>
            </View>
            <View style={[styles.kpiTile, styles.kpiLavender]}>
              <Text style={styles.kpiVal}>{studentCount}</Text>
              <Text style={styles.kpiLbl}>Roster</Text>
            </View>
            <View style={[styles.kpiTile, styles.kpiCream]}>
              <Text style={styles.kpiVal}>{storedStudentsCount}</Text>
              <Text style={styles.kpiLbl}>Records</Text>
            </View>
          </View>

          {/* Quick Shortcuts */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.actionCard}
              onPress={() =>
                typeof onNavigateTab === "function" &&
                onNavigateTab("timetable")
              }
              activeOpacity={0.85}
            >
              <Text style={styles.actionTitle}>Timetable</Text>
              <Text style={styles.actionSub}>View weekly slots</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionCard}
              onPress={() =>
                typeof onNavigateTab === "function" &&
                onNavigateTab("announcement")
              }
              activeOpacity={0.85}
            >
              <Text style={styles.actionTitle}>Announcements</Text>
              <Text style={styles.actionSub}>Campus notices</Text>
            </TouchableOpacity>
          </View>

          {/* Full-Width Sign Out Button */}
          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={onLogout}
            activeOpacity={0.88}
          >
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>

      <FacultyDock
        activeTab="profile"
        onNavigateTab={onNavigateTab}
        onBack={goHome}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F7F6FA", position: "relative" },
  fixedTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 48,
    paddingBottom: 10,
    backgroundColor: "#F7F6FA",
    zIndex: 20,
  },
  backBtn: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E4E4E7",
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
  },
  backText: { color: "#09090B", fontSize: 12, fontWeight: "800" },
  screenTag: { color: "#09090B", fontSize: 15, fontWeight: "800" },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 136 },
  heroCard: {
    backgroundColor: "#EFE8FC",
    borderRadius: 28,
    paddingVertical: 24,
    paddingHorizontal: 18,
    marginBottom: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#DDD3F4",
    alignItems: "center",
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#09090B",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  avatarText: { color: "#FFFFFF", fontSize: 20, fontWeight: "900" },
  name: { fontSize: 22, fontWeight: "900", color: "#09090B" },
  rolePill: {
    marginTop: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E4E4E7",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  rolePillText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#27272A",
    letterSpacing: 0.5,
  },
  infoCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#E5E5EA",
    marginBottom: 14,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: "#F4F4F5",
    gap: 12,
  },
  infoLast: { borderBottomWidth: 0 },
  infoKey: { fontSize: 13, fontWeight: "600", color: "#52525B" },
  infoVal: {
    flex: 1,
    textAlign: "right",
    fontSize: 13,
    fontWeight: "800",
    color: "#09090B",
  },
  kpiRow: { flexDirection: "row", gap: 9, marginBottom: 14 },
  kpiTile: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "rgba(9,9,11,0.05)",
  },
  kpiMint: { backgroundColor: "#D8F7E2" },
  kpiLavender: { backgroundColor: "#E5D8FA" },
  kpiCream: { backgroundColor: "#FEF3C7" },
  kpiVal: { fontSize: 19, fontWeight: "900", color: "#09090B" },
  kpiLbl: { fontSize: 11, fontWeight: "700", color: "#27272A", marginTop: 2 },
  actionsRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  actionCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E5EA",
    borderRadius: 20,
    padding: 15,
  },
  actionTitle: { fontSize: 14, fontWeight: "800", color: "#09090B" },
  actionSub: { fontSize: 11, fontWeight: "600", color: "#71717A", marginTop: 2 },
  logoutBtn: {
    width: "100%",
    backgroundColor: "#FCE2E7",
    borderWidth: 1,
    borderColor: "#F5C6D0",
    borderRadius: 20,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 2,
  },
  logoutText: { color: "#09090B", fontSize: 14, fontWeight: "800" },
});