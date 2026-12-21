import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  Modal,
} from "react-native";
import Svg, {
  Defs,
  LinearGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { UniversalDock } from "./HomeScreen";
import { USE_NATIVE_DRIVER, useResponsiveLayout } from "../../utils/responsive";

function getSubjectPercent(sub) {
  if (typeof sub?.percentage === "number" && !Number.isNaN(sub.percentage)) {
    return Math.min(100, Math.max(0, Math.round(sub.percentage)));
  }
  const attended = Number(sub?.attended ?? sub?.present ?? 0);
  const total = Number(sub?.total ?? sub?.conducted ?? 0);
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((attended / total) * 100)));
}

function getSubjectCategory(sub) {
  const raw = String(
    sub?.type || sub?.category || sub?.kind || ""
  ).toLowerCase();
  const code = String(sub?.code || "").toLowerCase();
  const name = String(sub?.name || sub?.subject || "").toLowerCase();

  if (
    raw.includes("train") ||
    code.startsWith("tr") ||
    name.includes("training") ||
    name.includes("tra-r") ||
    name.includes("nettra")
  ) {
    return "training";
  }
  if (
    raw.includes("lab") ||
    code.endsWith("l") ||
    name.includes("lab") ||
    name.includes("viva") ||
    name.includes("practical")
  ) {
    return "lab";
  }
  return "classes";
}

function getBufferText(attended, total, pct) {
  const att = Number(attended);
  const tot = Number(total);
  if (!Number.isFinite(att) || !Number.isFinite(tot) || tot <= 0) {
    return pct >= 75 ? "Safe above 75%" : "Below 75% threshold";
  }
  if (att >= 0.75 * tot) {
    const canSkip = Math.floor((att - 0.75 * tot) / 0.75);
    return canSkip > 0
      ? `Can miss ${canSkip} class${canSkip > 1 ? "es" : ""} and stay >=75%`
      : "Exactly at 75% minimum";
  }
  const needAtt = Math.max(1, Math.ceil((0.75 * tot - att) / 0.25));
  return `Attend ${needAtt} more class${needAtt > 1 ? "es" : ""} to reach 75%`;
}

export default function AttendanceScreen({
  user,
  campusStore,
  onNavigateTab,
  onBack,
}) {
  const { topBarPadding, dockBottomClearance, isCompactWidth } = useResponsiveLayout();
  const [category, setCategory] = useState("all"); // "all" | "classes" | "lab" | "training"
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyFilter, setHistoryFilter] = useState("all"); // "all" | "P" | "A"
  const [expandedSubjectId, setExpandedSubjectId] = useState(null);

  const record = campusStore?.studentsByUserId?.[user?.id] || {
    name: user?.name || "Student",
    rollNo: user?.rollNo || "-",
    semester: "-",
    section: "-",
    attendance: { overallPercentage: 0, subjects: [], history: [] },
  };

  // Real subjects only
  const baseSubjects = useMemo(() => {
    const list = Array.isArray(record.attendance?.subjects)
      ? record.attendance.subjects
      : [];
    return list.map((sub, i) => ({
      ...sub,
      id: sub?.id || `sub_${i}`,
      _category: getSubjectCategory(sub),
    }));
  }, [record.attendance?.subjects]);

  // FIXED OVERALL HERO STATS
  const overallAttended = useMemo(
    () =>
      baseSubjects.reduce(
        (sum, s) => sum + Number(s?.attended ?? s?.present ?? 0),
        0
      ),
    [baseSubjects]
  );

  const overallTotal = useMemo(
    () =>
      baseSubjects.reduce(
        (sum, s) => sum + Number(s?.total ?? s?.conducted ?? 0),
        0
      ),
    [baseSubjects]
  );

  const overallPct = useMemo(() => {
    if (typeof record.attendance?.overallPercentage === "number") {
      return Math.round(record.attendance.overallPercentage);
    }
    if (overallTotal > 0) {
      return Math.round((overallAttended / overallTotal) * 100);
    }
    return 0;
  }, [record.attendance?.overallPercentage, overallAttended, overallTotal]);

  const overallLowCount = useMemo(
    () => baseSubjects.filter((s) => getSubjectPercent(s) < 75).length,
    [baseSubjects]
  );

  const categoryCounts = useMemo(
    () => ({
      all: baseSubjects.length,
      classes: baseSubjects.filter((s) => s._category === "classes").length,
      lab: baseSubjects.filter((s) => s._category === "lab").length,
      training: baseSubjects.filter((s) => s._category === "training").length,
    }),
    [baseSubjects]
  );

  const visibleSubjects = useMemo(() => {
    if (category === "all") return baseSubjects;
    return baseSubjects.filter((s) => s._category === category);
  }, [baseSubjects, category]);

  const history = useMemo(
    () =>
      Array.isArray(record.attendance?.history)
        ? record.attendance.history
        : [],
    [record.attendance?.history]
  );

  // Recent Attendance rows with who marked it & when
  const normalizedHistory = useMemo(
    () =>
      history.map((h, i) => {
        const st = String(h?.status || "P").trim().toUpperCase();
        const code = st.startsWith("A") ? "A" : "P";
        return {
          id: h?.id || `hist_${i}`,
          code,
          statusLabel: code === "A" ? "Absent" : "Present",
          date: h?.date || h?.day || `Session ${i + 1}`,
          time: h?.time || h?.slot || h?.markedAt || "Time not logged",
          subject: h?.subject || h?.title || "Class Session",
          markedBy:
            h?.markedBy ||
            h?.facultyName ||
            h?.faculty ||
            h?.teacher ||
            h?.takenBy ||
            "Faculty",
        };
      }),
    [history]
  );

  const filteredHistory = useMemo(() => {
    if (historyFilter === "all") return normalizedHistory;
    return normalizedHistory.filter((item) => item.code === historyFilter);
  }, [normalizedHistory, historyFilter]);

  const presentTotal = normalizedHistory.filter((x) => x.code === "P").length;
  const absentTotal = normalizedHistory.filter((x) => x.code === "A").length;

  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 340,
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
        <Text style={styles.screenTag}>Attendance</Text>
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
          {/* FIXED OVERALL HERO CARD */}
          <View style={styles.heroCard}>
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 400 200"
              preserveAspectRatio="none"
              style={StyleSheet.absoluteFillObject}
            >
              <Defs>
                <LinearGradient id="attHeroGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#ECE3FC" />
                  <Stop offset="55%" stopColor="#F9F7FD" />
                  <Stop offset="100%" stopColor="#E1F6EA" />
                </LinearGradient>
              </Defs>
              <Rect
                x="0"
                y="0"
                width="400"
                height="200"
                fill="url(#attHeroGrad)"
              />
            </Svg>

            <View style={styles.heroTop}>
              <View>
                <Text style={styles.heroTitle}>{overallPct}%</Text>
                <Text style={styles.heroSub}>
                  {record.rollNo} • {record.semester} • Sec {record.section}
                </Text>
              </View>

              <View
                style={[
                  styles.statusBadge,
                  overallPct >= 75 ? styles.badgeSafe : styles.badgeLow,
                ]}
              >
                <Text style={styles.statusBadgeText}>
                  {overallPct >= 75 ? "ON TRACK" : "BELOW 75%"}
                </Text>
              </View>
            </View>

            <View style={styles.miniStatsRow}>
              <View style={[styles.miniTile, styles.tileMint]}>
                <Text style={styles.miniVal}>{overallAttended}</Text>
                <Text style={styles.miniLbl}>Attended</Text>
              </View>

              <View style={[styles.miniTile, styles.tileLavender]}>
                <Text style={styles.miniVal}>{overallTotal}</Text>
                <Text style={styles.miniLbl}>Total Classes</Text>
              </View>

              <View style={[styles.miniTile, styles.tilePink]}>
                <Text style={styles.miniVal}>{overallLowCount}</Text>
                <Text style={styles.miniLbl}>&lt; 75% Subjects</Text>
              </View>
            </View>
          </View>

          {/* Category Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryRow}
          >
            {[
              { key: "all", label: `Overview (${categoryCounts.all})` },
              { key: "classes", label: `Classes (${categoryCounts.classes})` },
              { key: "lab", label: `Lab (${categoryCounts.lab})` },
              { key: "training", label: `Training (${categoryCounts.training})` },
            ].map((item) => {
              const active = category === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  style={[
                    styles.categoryChip,
                    active && styles.categoryChipActive,
                  ]}
                  onPress={() => {
                    setCategory(item.key);
                    setExpandedSubjectId(null);
                  }}
                  activeOpacity={0.82}
                >
                  <Text
                    style={[
                      styles.categoryText,
                      active && styles.categoryTextActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Recent Attendance Trigger */}
          <TouchableOpacity
            style={styles.historyTriggerBtn}
            onPress={() => setHistoryOpen(true)}
            activeOpacity={0.85}
          >
            <View style={styles.historyTriggerLeft}>
              <Text style={styles.historyTriggerTitle}>Recent Attendance</Text>
              <Text style={styles.historyTriggerSub} numberOfLines={1}>
                {normalizedHistory.length} logs • {presentTotal} Present •{" "}
                {absentTotal} Absent
              </Text>
            </View>
            <Text style={styles.historyTriggerAction}>View Log →</Text>
          </TouchableOpacity>

          {/* Subjects List */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Subjects</Text>
            <Text style={styles.sectionMeta}>
              {visibleSubjects.length} shown
            </Text>
          </View>

          {visibleSubjects.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No {category} entries in data
              </Text>
            </View>
          ) : (
            visibleSubjects.map((sub, idx) => {
              const subId = sub?.id || `sub_${idx}`;
              const pct = getSubjectPercent(sub);
              const isLow = pct < 75;
              const isExpanded = subId === expandedSubjectId;
              const attended = sub?.attended ?? sub?.present ?? "-";
              const total = sub?.total ?? sub?.conducted ?? "-";
              const cat = sub?._category || "classes";
              const catLabel =
                cat === "lab"
                  ? "LAB"
                  : cat === "training"
                  ? "TRAINING"
                  : "CLASS";

              return (
                <TouchableOpacity
                  key={subId}
                  style={[
                    styles.subjectCard,
                    isExpanded && styles.subjectCardFocused,
                  ]}
                  onPress={() =>
                    setExpandedSubjectId((prev) =>
                      prev === subId ? null : subId
                    )
                  }
                  activeOpacity={0.88}
                >
                  <View style={styles.subjectTopRow}>
                    <View style={styles.subjectLeft}>
                      <View style={styles.subjectTitleRow}>
                        <Text style={styles.subjectName} numberOfLines={1}>
                          {sub?.name || sub?.subject || `Subject ${idx + 1}`}
                        </Text>
                        <View
                          style={[
                            styles.kindBadge,
                            cat === "lab"
                              ? styles.kindLab
                              : cat === "training"
                              ? styles.kindTraining
                              : styles.kindClass,
                          ]}
                        >
                          <Text style={styles.kindText}>{catLabel}</Text>
                        </View>
                      </View>
                      <Text style={styles.subjectSubHint}>
                        {sub?.code || "SUB"} •{" "}
                        {isExpanded ? "Hide details" : "Details"}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.pctBadge,
                        isLow ? styles.pctLow : styles.pctSafe,
                      ]}
                    >
                      <Text style={styles.pctText}>{pct}%</Text>
                    </View>
                  </View>

                  {isExpanded && (
                    <View style={styles.expandedBox}>
                      <Text style={styles.subjectMeta}>
                        Classes: {attended}/{total}
                      </Text>
                      <Text style={styles.bufferNote}>
                        {getBufferText(attended, total, pct)}
                      </Text>
                      <View style={styles.track}>
                        <View
                          style={[
                            styles.fill,
                            { width: `${pct}%` },
                            isLow ? styles.fillLow : styles.fillSafe,
                          ]}
                        />
                      </View>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })
          )}
        </Animated.View>
      </ScrollView>

      {/* Slide-Up Panel for Recent Attendance */}
      <Modal
        visible={historyOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setHistoryOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            style={styles.modalOverlayTap}
            activeOpacity={1}
            onPress={() => setHistoryOpen(false)}
          />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />

            {/* Modal Top Bar with Back Button */}
            <View style={styles.modalTopBar}>
              <TouchableOpacity
                style={styles.modalBackBtn}
                onPress={() => setHistoryOpen(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalBackText}>← Back</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setHistoryOpen(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Recent Attendance</Text>
              <Text style={styles.modalSub}>
                {presentTotal} Present • {absentTotal} Absent
              </Text>
            </View>

            <View style={styles.historyFilterRow}>
              {[
                { key: "all", label: `All (${normalizedHistory.length})` },
                { key: "P", label: `Present (${presentTotal})` },
                { key: "A", label: `Absent (${absentTotal})` },
              ].map((f) => {
                const active = historyFilter === f.key;
                return (
                  <TouchableOpacity
                    key={f.key}
                    style={[
                      styles.historyFilterChip,
                      active && styles.historyFilterChipActive,
                    ]}
                    onPress={() => setHistoryFilter(f.key)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.historyFilterText,
                        active && styles.historyFilterTextActive,
                      ]}
                    >
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalList}
            >
              {filteredHistory.length === 0 ? (
                <Text style={styles.emptyText}>No recent records found</Text>
              ) : (
                filteredHistory.map((item) => {
                  const isAbsent = item.code === "A";
                  return (
                    <View key={item.id} style={styles.historyRow}>
                      <View style={styles.historyRowLeft}>
                        <Text style={styles.historySubject} numberOfLines={1}>
                          {item.subject}
                        </Text>
                        <Text style={styles.historyMeta} numberOfLines={1}>
                          Marked by {item.markedBy}
                        </Text>
                        <Text style={styles.historyDate} numberOfLines={1}>
                          {item.date} • {item.time}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.historyBadge,
                          isAbsent
                            ? styles.historyBadgeAbsent
                            : styles.historyBadgePresent,
                        ]}
                      >
                        <Text style={styles.historyBadgeText}>
                          {item.statusLabel}
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <UniversalDock
        activeTab="attendance"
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
    zIndex: 10,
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
  content: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 124 },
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
  heroTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  heroTitle: {
    fontSize: 30,
    fontWeight: "900",
    color: "#09090B",
    letterSpacing: -0.6,
  },
  heroSub: { fontSize: 13, fontWeight: "600", color: "#18181B", marginTop: 3 },
  statusBadge: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(9,9,11,0.08)",
  },
  badgeSafe: { backgroundColor: "#D8F7E2" },
  badgeLow: { backgroundColor: "#FCE2E7" },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#09090B",
    letterSpacing: 0.5,
  },
  miniStatsRow: { flexDirection: "row", flexWrap: "wrap", gap: 9, marginTop: 16 },
  miniTile: {
    flex: 1,
    minWidth: 84,
    borderRadius: 18,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: "rgba(9,9,11,0.06)",
  },
  tileMint: { backgroundColor: "#D8F7E2" },
  tileLavender: { backgroundColor: "#E5D8FA" },
  tilePink: { backgroundColor: "#FCE2E7" },
  miniVal: { fontSize: 18, fontWeight: "800", color: "#09090B" },
  miniLbl: { fontSize: 10, fontWeight: "700", color: "#18181B", marginTop: 2 },
  categoryRow: { gap: 7, marginBottom: 12 },
  categoryChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  categoryChipActive: { backgroundColor: "#09090B", borderColor: "#09090B" },
  categoryText: { fontSize: 12, fontWeight: "700", color: "#18181B" },
  categoryTextActive: { color: "#FFFFFF" },
  historyTriggerBtn: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 13,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E5E5EA",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  historyTriggerLeft: { flex: 1, minWidth: 0 },
  historyTriggerTitle: { fontSize: 14, fontWeight: "800", color: "#09090B" },
  historyTriggerSub: {
    fontSize: 11,
    fontWeight: "600",
    color: "#52525B",
    marginTop: 2,
  },
  historyTriggerAction: {
    fontSize: 12,
    fontWeight: "800",
    color: "#09090B",
    backgroundColor: "#ECE2FB",
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    flexShrink: 0,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 9,
  },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: "#09090B" },
  sectionMeta: { fontSize: 12, fontWeight: "700", color: "#52525B" },
  subjectCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  subjectCardFocused: { borderColor: "#C8B6F2", backgroundColor: "#FCFAFF" },
  subjectTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  subjectLeft: { flex: 1 },
  subjectTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  subjectName: {
    fontSize: 14,
    fontWeight: "800",
    color: "#09090B",
    flexShrink: 1,
  },
  subjectSubHint: {
    fontSize: 11,
    fontWeight: "600",
    color: "#52525B",
    marginTop: 3,
  },
  kindBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  kindClass: { backgroundColor: "#ECE2FB" },
  kindLab: { backgroundColor: "#D8F7E2" },
  kindTraining: { backgroundColor: "#FEF3C7" },
  kindText: {
    fontSize: 9,
    fontWeight: "900",
    color: "#09090B",
    letterSpacing: 0.4,
  },
  expandedBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F1F0F6",
  },
  subjectMeta: { fontSize: 12, fontWeight: "700", color: "#18181B" },
  bufferNote: {
    fontSize: 11,
    fontWeight: "600",
    color: "#52525B",
    marginTop: 2,
  },
  track: {
    height: 6,
    borderRadius: 999,
    backgroundColor: "#F1F0F6",
    marginTop: 8,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: 999 },
  fillSafe: { backgroundColor: "#09090B" },
  fillLow: { backgroundColor: "#E11D48" },
  pctBadge: {
    minWidth: 58,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(9,9,11,0.06)",
  },
  pctSafe: { backgroundColor: "#D8F7E2" },
  pctLow: { backgroundColor: "#FCE2E7" },
  pctText: { fontSize: 14, fontWeight: "900", color: "#09090B" },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  emptyText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#18181B",
    textAlign: "center",
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(9, 9, 11, 0.45)",
  },
  modalOverlayTap: { flex: 1 },
  modalSheet: {
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    maxHeight: "82%",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 28,
  },
  modalHandle: {
    width: 42,
    height: 4,
    borderRadius: 999,
    backgroundColor: "#E4E4E7",
    alignSelf: "center",
    marginBottom: 10,
  },
  modalTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  modalBackBtn: {
    backgroundColor: "#F4F4F5",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  modalBackText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#09090B",
  },
  modalHeader: {
    marginBottom: 12,
  },
  modalTitle: { fontSize: 20, fontWeight: "900", color: "#09090B" },
  modalSub: {
    fontSize: 12,
    fontWeight: "600",
    color: "#52525B",
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F4F4F5",
    alignItems: "center",
    justifyContent: "center",
  },
  modalCloseText: { fontSize: 15, fontWeight: "800", color: "#09090B" },
  historyFilterRow: { flexDirection: "row", gap: 6, marginBottom: 12 },
  historyFilterChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "#F7F6FA",
    borderWidth: 1,
    borderColor: "#E5E5EA",
    alignItems: "center",
  },
  historyFilterChipActive: {
    backgroundColor: "#09090B",
    borderColor: "#09090B",
  },
  historyFilterText: { fontSize: 11, fontWeight: "700", color: "#18181B" },
  historyFilterTextActive: { color: "#FFFFFF" },
  modalList: { gap: 8, paddingBottom: 16 },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: "#F7F6FA",
    gap: 10,
  },
  historyRowLeft: { flex: 1 },
  historySubject: { fontSize: 13, fontWeight: "800", color: "#09090B" },
  historyMeta: {
    fontSize: 11,
    fontWeight: "600",
    color: "#3F3F46",
    marginTop: 2,
  },
  historyDate: {
    fontSize: 11,
    fontWeight: "600",
    color: "#71717A",
    marginTop: 1,
  },
  historyBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  historyBadgePresent: { backgroundColor: "#D8F7E2" },
  historyBadgeAbsent: { backgroundColor: "#FBCFE8" },
  historyBadgeText: { fontSize: 11, fontWeight: "900", color: "#09090B" },
});