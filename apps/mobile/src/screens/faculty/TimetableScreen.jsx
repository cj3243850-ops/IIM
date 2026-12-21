import React, { useEffect, useMemo, useRef, useState } from "react";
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
import { FacultyDock } from "./HomeScreen";
import { USE_NATIVE_DRIVER, useResponsiveLayout } from "../../utils/responsive";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function TimetableScreen({
  user,
  facultyStore,
  onNavigateTab,
  onBack,
}) {
  const { topBarPadding, dockBottomClearance, isCompactWidth } = useResponsiveLayout();
  const [selectedDay, setSelectedDay] = useState("All");

  const assignedSlots = useMemo(
    () => (Array.isArray(facultyStore?.timetable) ? facultyStore.timetable : []),
    [facultyStore?.timetable]
  );

  const visibleSlots = useMemo(() => {
    if (selectedDay === "All") return assignedSlots;
    return assignedSlots.filter((slot) => slot.day === selectedDay);
  }, [assignedSlots, selectedDay]);

  const subjectCount = useMemo(
    () => new Set(assignedSlots.map((s) => s.code)).size,
    [assignedSlots]
  );

  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 320,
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
      {/* Fixed Top Bar */}
      <View style={[styles.fixedTopBar, { paddingTop: topBarPadding, paddingHorizontal: isCompactWidth ? 14 : 18 }]}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={goHome}
          activeOpacity={0.82}
        >
          <Text style={styles.backText}>← Home</Text>
        </TouchableOpacity>
        <Text style={styles.screenTag}>My Timetable</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: dockBottomClearance, paddingHorizontal: isCompactWidth ? 14 : 18 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={{ opacity: fade, transform: [{ translateY: slide }] }}
        >
          {/* Faculty Assigned Overview */}
          <View style={styles.heroCard}>
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 400 170"
              preserveAspectRatio="none"
              style={StyleSheet.absoluteFillObject}
            >
              <Defs>
                <LinearGradient id="facOwnTtGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#ECE3FC" />
                  <Stop offset="55%" stopColor="#F9F7FD" />
                  <Stop offset="100%" stopColor="#E1F6EA" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="400" height="170" fill="url(#facOwnTtGrad)" />
            </Svg>

            <Text style={styles.heroTitle}>{user?.name || "Faculty"}</Text>
            <Text style={styles.heroSub} numberOfLines={1}>
              Assigned classes only • {subjectCount} subjects •{" "}
              {assignedSlots.length} slots/week
            </Text>
          </View>

          {/* Day Filter */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {["All", ...DAYS].map((day) => {
              const active = selectedDay === day;
              return (
                <TouchableOpacity
                  key={day}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setSelectedDay(day)}
                  activeOpacity={0.82}
                >
                  <Text
                    style={[
                      styles.filterText,
                      active && styles.filterTextActive,
                    ]}
                  >
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Assigned Class Slots (When & Where) */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Assigned Classes</Text>
            <Text style={styles.sectionMeta}>{visibleSlots.length} slots</Text>
          </View>

          {visibleSlots.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No assigned class on {selectedDay}
              </Text>
            </View>
          ) : (
            visibleSlots.map((slot) => (
              <View key={slot.id} style={styles.slotCard}>
                <View style={styles.slotHeader}>
                  <View style={styles.dayPill}>
                    <Text style={styles.dayPillText}>{slot.day}</Text>
                  </View>
                  <Text style={styles.timeText}>{slot.time}</Text>
                  <View style={styles.roomPill}>
                    <Text style={styles.roomPillText}>{slot.room}</Text>
                  </View>
                </View>

                <Text style={styles.subjectTitle} numberOfLines={1}>
                  {slot.subject}
                </Text>
                <Text style={styles.subjectMeta} numberOfLines={1}>
                  {slot.code}
                  {slot.section ? ` • ${slot.section}` : ""}
                  {slot.kind ? ` • ${slot.kind}` : ""}
                </Text>
              </View>
            ))
          )}
        </Animated.View>
      </ScrollView>

      <FacultyDock
        activeTab="timetable"
        onNavigateTab={onNavigateTab}
        onBack={goHome}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: "100%", minHeight: 0, backgroundColor: "#F7F6FA", position: "relative" },
  fixedTopBar: {
    width: "100%",
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 16,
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
  scroll: { flex: 1, width: "100%", minHeight: 0 },
  content: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 128 },
  heroCard: {
    width: "100%",
    minWidth: 0,
    backgroundColor: "#EFE8FC",
    borderRadius: 28,
    padding: 18,
    marginBottom: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#DDD3F4",
  },
  heroTitle: { fontSize: 23, fontWeight: "900", color: "#09090B" },
  heroSub: { fontSize: 12, fontWeight: "600", color: "#27272A", marginTop: 4 },
  filterRow: { gap: 7, marginBottom: 14 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  filterChipActive: { backgroundColor: "#09090B", borderColor: "#09090B" },
  filterText: { fontSize: 12, fontWeight: "700", color: "#09090B" },
  filterTextActive: { color: "#FFFFFF" },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 9,
  },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: "#09090B" },
  sectionMeta: { fontSize: 12, fontWeight: "700", color: "#52525B" },
  slotCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  slotHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  dayPill: {
    backgroundColor: "#ECE2FB",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 9,
  },
  dayPillText: { fontSize: 11, fontWeight: "800", color: "#09090B" },
  timeText: { flex: 1, fontSize: 12, fontWeight: "700", color: "#18181B" },
  roomPill: {
    backgroundColor: "#D8F7E2",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 9,
  },
  roomPillText: { fontSize: 11, fontWeight: "900", color: "#09090B" },
  subjectTitle: { fontSize: 14, fontWeight: "800", color: "#09090B" },
  subjectMeta: {
    fontSize: 12,
    fontWeight: "600",
    color: "#52525B",
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  emptyText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#18181B",
    textAlign: "center",
  },
});