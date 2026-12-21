import React, { useEffect, useRef } from "react";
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
import { UniversalDock } from "./HomeScreen";
import { USE_NATIVE_DRIVER, useResponsiveLayout } from "../../utils/responsive";

export default function ProfileScreen({
  user,
  campusStore,
  onLogout,
  onNavigateTab,
  onBack,
}) {
  const { topBarPadding, dockBottomClearance, isCompactWidth } = useResponsiveLayout();
  const record = campusStore?.studentsByUserId?.[user?.id] || {};
  const displayName = record.name || user?.name || "Student";
  const initial = displayName.trim().charAt(0).toUpperCase() || "S";

  const attPct = record.attendance?.overallPercentage ?? 0;
  const cgpa = record.academics?.cgpa ?? 0;
  const feePending = record.feeSummary?.pendingAmount ?? 0;

  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.spring(slide, {
        toValue: 0,
        damping: 18,
        stiffness: 190,
        useNativeDriver: USE_NATIVE_DRIVER,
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

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: topBarPadding,
            paddingBottom: dockBottomClearance,
            paddingHorizontal: isCompactWidth ? 14 : 18,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ opacity: fade, transform: [{ translateY: slide }] }}>
          {/* Back button -> Home */}
          <View style={styles.topRow}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={goHome}
              activeOpacity={0.82}
            >
              <Text style={styles.backText}>← Home</Text>
            </TouchableOpacity>
            <Text style={styles.screenTag}>Profile</Text>
          </View>

          <View style={styles.heroCard}>
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 400 220"
              preserveAspectRatio="none"
              style={StyleSheet.absoluteFillObject}
            >
              <Defs>
                <LinearGradient id="profileHeroGrad" x1="0" y1="0" x2="1" y2="1">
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
                fill="url(#profileHeroGrad)"
              />
            </Svg>

            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>

            <Text style={styles.nameText} numberOfLines={1}>
              {displayName}
            </Text>

            <View style={styles.badgePill}>
              <Text style={styles.badgeText}>STUDENT • ICMS</Text>
            </View>
          </View>

          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>ID</Text>
              <Text style={styles.infoValue}>{user?.id || "N/A"}</Text>
            </View>
            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Roll No</Text>
              <Text style={styles.infoValue}>
                {record.rollNo || user?.rollNo || "N/A"}
              </Text>
            </View>
            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Semester</Text>
              <Text style={styles.infoValue}>
                {record.semester || "Sem 3"} • Sec {record.section || "A"}
              </Text>
            </View>
            <View style={styles.divider} />

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue} numberOfLines={1}>
                {user?.email || "N/A"}
              </Text>
            </View>
          </View>

          <View style={styles.statRow}>
            <TouchableOpacity
              style={[styles.statTile, styles.tileMint]}
              onPress={() => onNavigateTab?.("attendance")}
              activeOpacity={0.85}
            >
              <Text style={styles.statVal}>{attPct}%</Text>
              <Text style={styles.statLbl}>Attendance</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.statTile, styles.tileLavender]}
              onPress={() => onNavigateTab?.("academic")}
              activeOpacity={0.85}
            >
              <Text style={styles.statVal}>{cgpa}</Text>
              <Text style={styles.statLbl}>CGPA</Text>
            </TouchableOpacity>

            <View style={[styles.statTile, styles.tileCream]}>
              <Text style={styles.statVal}>
                {feePending === 0 ? "Paid" : `₹${Math.round(feePending / 1000)}k`}
              </Text>
              <Text style={styles.statLbl}>Fee Due</Text>
            </View>
          </View>

          <View style={styles.quickRow}>
            <TouchableOpacity
              style={styles.quickCard}
              onPress={() => onNavigateTab?.("timetable")}
              activeOpacity={0.85}
            >
              <Text style={styles.quickTitle}>Timetable</Text>
              <Text style={styles.quickSub}>View weekly slots</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickCard}
              onPress={() => onNavigateTab?.("notification")}
              activeOpacity={0.85}
            >
              <Text style={styles.quickTitle}>Alerts</Text>
              <Text style={styles.quickSub}>Campus notices</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={onLogout}
            activeOpacity={0.85}
          >
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>

      <UniversalDock
        activeTab="profile"
        onNavigateTab={onNavigateTab}
        onBack={goHome}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: "100%", minHeight: 0, backgroundColor: "#F7F6FA", position: "relative" },
  scroll: { flex: 1, width: "100%", minHeight: 0 },
  content: { paddingHorizontal: 18, paddingTop: 48, paddingBottom: 124 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  backBtn: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E4E4E7",
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
  },
  backText: {
    color: "#09090B",
    fontSize: 12,
    fontWeight: "800",
  },
  screenTag: {
    color: "#09090B",
    fontSize: 15,
    fontWeight: "800",
  },
  heroCard: {
    width: "100%",
    minWidth: 0,
    backgroundColor: "#EFE8FC",
    borderRadius: 28,
    paddingVertical: 22,
    paddingHorizontal: 20,
    alignItems: "center",
    marginBottom: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#DDD3F4",
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#09090B",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  avatarText: {
    color: "#FFFFFF",
    fontSize: 23,
    fontWeight: "900",
  },
  nameText: {
    color: "#09090B",
    fontSize: 23,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  badgePill: {
    marginTop: 7,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E4E4E7",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    color: "#09090B",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  infoCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "#E5E5EA",
    marginBottom: 14,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    gap: 12,
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#3F3F46",
  },
  infoValue: {
    fontSize: 13,
    fontWeight: "800",
    color: "#09090B",
    flexShrink: 1,
    textAlign: "right",
  },
  divider: {
    height: 1,
    backgroundColor: "#F2F2F7",
  },
  statRow: {
    flexDirection: "row",
    gap: 9,
    marginBottom: 14,
  },
  statTile: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 13,
    paddingHorizontal: 11,
    borderWidth: 1,
    borderColor: "rgba(9,9,11,0.06)",
  },
  tileMint: { backgroundColor: "#D8F7E2" },
  tileLavender: { backgroundColor: "#ECE2FB" },
  tileCream: { backgroundColor: "#FEF3C7" },
  statVal: {
    fontSize: 18,
    fontWeight: "800",
    color: "#09090B",
  },
  statLbl: {
    fontSize: 11,
    fontWeight: "700",
    color: "#18181B",
    marginTop: 2,
  },
  quickRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  quickCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  quickTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#09090B",
  },
  quickSub: {
    fontSize: 11,
    fontWeight: "600",
    color: "#27272A",
    marginTop: 2,
  },
  logoutBtn: {
    backgroundColor: "#FCE2E7",
    borderWidth: 1,
    borderColor: "#F5C2CC",
    borderRadius: 20,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 72,
  },
  logoutText: {
    color: "#09090B",
    fontSize: 14,
    fontWeight: "800",
  },
});