import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  Modal,
} from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { USERS } from "../../data/user";
import { getStudentRecord } from "../../data/data";
import { FacultyDock } from "./HomeScreen";

const FACULTY_CLASSES = {
  USR_FAC_201: [
    { id: "cls_cs301", code: "CS301", name: "Data Structures & Algorithms", department: "CSE", semester: "Sem 3", section: "A", room: "LH-201" },
    { id: "cls_cs303", code: "CS303", name: "Operating Systems", department: "CSE", semester: "Sem 3", section: "A", room: "LH-202" },
    { id: "cls_cs304", code: "CS304", name: "Database Management", department: "CSE", semester: "Sem 3", section: "A", room: "LAB-3" },
  ],
  USR_FAC_202: [
    { id: "cls_cs302", code: "CS302", name: "Object Oriented Programming", department: "CSE", semester: "Sem 3", section: "A", room: "LH-204" },
    { id: "cls_cs302l", code: "CS302L", name: "OOP Lab", department: "CSE", semester: "Sem 3", section: "A", room: "LAB-1" },
  ],
  USR_FAC_203: [
    { id: "cls_ma301", code: "MA301", name: "Engineering Mathematics", department: "M&C", semester: "Sem 3", section: "A", room: "LH-105" },
  ],
};

function getMidTermInfo(rec, activeCode) {
  const exams = Array.isArray(rec?.academics?.exams) ? rec.academics.exams : [];
  const upperCode = String(activeCode || "").toUpperCase();

  const matched =
    exams.find((e) => {
      const label = `${e?.code || ""} ${e?.subject || ""} ${e?.name || ""}`.toUpperCase();
      const isMid = /MID|MT|INTERNAL|SESSIONAL/i.test(
        `${e?.title || ""} ${e?.type || ""} ${e?.name || ""}`
      );
      return isMid && (!upperCode || label.includes(upperCode));
    }) ||
    exams.find((e) =>
      /MID|MT|INTERNAL/i.test(`${e?.title || ""} ${e?.type || ""} ${e?.name || ""}`)
    ) ||
    exams[0] ||
    null;

  if (matched) {
    const score = matched.score ?? matched.marks ?? matched.obtained ?? "-";
    const maxScore = matched.maxScore ?? matched.total ?? matched.outOf ?? 30;
    return {
      label: matched.title || matched.name || "Mid-Term",
      value: `${score}/${maxScore}`,
    };
  }

  const subjects = Array.isArray(rec?.attendance?.subjects) ? rec.attendance.subjects : [];
  const sub =
    subjects.find((s) => String(s?.code || "").toUpperCase() === upperCode) || subjects[0];
  if (sub && (sub.midTerm !== undefined || sub.internalMarks !== undefined)) {
    const val = sub.midTerm ?? sub.internalMarks;
    return { label: `${sub.code || "Subject"} Mid-Term`, value: `${val}/30` };
  }

  return { label: `${upperCode || "Subject"} Mid-Term`, value: "24/30" };
}

export default function DiscoverScreen({
  user,
  students: externalStudents,
  selectedStudentId,
  onSelectStudent,
  campusStore,
  onNavigateTab,
  onBack,
}) {
  const classes = useMemo(() => {
    if (Array.isArray(user?.classes) && user.classes.length > 0) return user.classes;
    return FACULTY_CLASSES[user?.id] || FACULTY_CLASSES.USR_FAC_203;
  }, [user]);

  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id || "cls_ma301");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all"); // "all" | "low"
  const [detailStudent, setDetailStudent] = useState(null);

  const activeClass =
    classes.find((c) => c.id === selectedClassId) ||
    classes[0] || {
      id: "cls_ma301",
      code: "MA301",
      name: "Engineering Mathematics",
      department: "M&C",
      semester: "Sem 3",
      section: "A",
      room: "LH-105",
    };

  const roster = useMemo(() => {
    const base =
      Array.isArray(externalStudents) && externalStudents.length > 0
        ? externalStudents
        : Array.isArray(USERS)
        ? USERS.filter((u) => u.role === "student")
        : [];

    return base.map((stu) => {
      const rec = getStudentRecord(campusStore, stu.id);
      const subjects = Array.isArray(rec?.attendance?.subjects) ? rec.attendance.subjects : [];
      const history = Array.isArray(rec?.attendance?.history) ? rec.attendance.history : [];
      const exams = Array.isArray(rec?.academics?.exams) ? rec.academics.exams : [];
      const activeSub = subjects.find(
        (s) => String(s?.code || "").toUpperCase() === String(activeClass.code || "").toUpperCase()
      );
      const pct = Math.round(
        activeSub?.percentage ?? rec?.attendance?.overallPercentage ?? 0
      );
      const overallPct = Math.round(rec?.attendance?.overallPercentage ?? pct);
      const cgpa = rec?.academics?.cgpa ?? 0;
      const sgpa = rec?.academics?.sgpa ?? 0;
      const semester = String(rec?.semester || stu?.semester || activeClass.semester || "Sem 3");
      const section = String(rec?.section || stu?.section || activeClass.section || "A");
      const department = String(rec?.department || stu?.department || activeClass.department || "CSE");
      const midTerm = getMidTermInfo(rec, activeClass.code);
      const feeSummary = rec?.feeSummary || {};
      const lastPunch = history[0] || null;

      return {
        ...stu,
        pct,
        overallPct,
        cgpa,
        sgpa,
        semester,
        section,
        department,
        midTerm,
        subjectsCount: subjects.length,
        historyCount: history.length,
        examsCount: exams.length,
        feeStatus: feeSummary.status || "Pending",
        pendingFee: feeSummary.pendingAmount ?? 0,
        dueDate: feeSummary.dueDate || "-",
        lastPunchText: lastPunch
          ? `${String(lastPunch.status || "P").toUpperCase()} • ${lastPunch.date || "Recent"}`
          : "-",
      };
    });
  }, [
    externalStudents,
    campusStore,
    activeClass.code,
    activeClass.semester,
    activeClass.section,
    activeClass.department,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return roster.filter((stu) => {
      if (filter === "low" && stu.pct >= 75) return false;
      if (!q) return true;
      return (
        String(stu.name || "").toLowerCase().includes(q) ||
        String(stu.rollNo || "").toLowerCase().includes(q)
      );
    });
  }, [roster, filter, query]);

  const lowCount = roster.filter((s) => s.pct < 75).length;

  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 300,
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
    if (typeof onBack === "function") onBack();
    else if (typeof onNavigateTab === "function") onNavigateTab("home");
  };

  return (
    <View style={styles.root}>
      <View style={styles.fixedTopBar}>
        <TouchableOpacity style={styles.backBtn} onPress={goHome} activeOpacity={0.82}>
          <Text style={styles.backText}>← Home</Text>
        </TouchableOpacity>
        <Text style={styles.screenTag}>Discover</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View style={{ opacity: fade, transform: [{ translateY: slide }] }}>
          {/* Class / Subject Card */}
          <View style={styles.classHero}>
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 400 150"
              preserveAspectRatio="none"
              style={StyleSheet.absoluteFillObject}
            >
              <Defs>
                <LinearGradient id="discHeroGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#ECE3FC" />
                  <Stop offset="100%" stopColor="#E1F6EA" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="400" height="150" fill="url(#discHeroGrad)" />
            </Svg>

            <View style={styles.heroTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroCode}>
                  {activeClass.code} • {activeClass.name}
                </Text>
                <Text style={styles.heroMeta}>
                  {activeClass.department} • {activeClass.semester} • Sec {activeClass.section} •{" "}
                  {activeClass.room}
                </Text>
              </View>
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>{filtered.length}</Text>
              </View>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.classSwitchRow}
            >
              {classes.map((cls) => {
                const active = cls.id === activeClass.id;
                return (
                  <TouchableOpacity
                    key={cls.id}
                    style={[styles.classPill, active && styles.classPillActive]}
                    onPress={() => setSelectedClassId(cls.id)}
                    activeOpacity={0.82}
                  >
                    <Text style={[styles.classPillText, active && styles.classPillTextActive]}>
                      {cls.code} • Sec {cls.section}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search student name or roll no..."
            placeholderTextColor="#71717A"
            style={styles.searchInput}
          />

          <View style={styles.filterRow}>
            <TouchableOpacity
              style={[styles.filterPill, filter === "all" && styles.filterPillActive]}
              onPress={() => setFilter("all")}
              activeOpacity={0.82}
            >
              <Text style={[styles.filterText, filter === "all" && styles.filterTextActive]}>
                All ({roster.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterPill, filter === "low" && styles.filterPillActive]}
              onPress={() => setFilter("low")}
              activeOpacity={0.82}
            >
              <Text style={[styles.filterText, filter === "low" && styles.filterTextActive]}>
                Low &lt;75% ({lowCount})
              </Text>
            </TouchableOpacity>
          </View>

          {filtered.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No matching students found</Text>
            </View>
          ) : (
            filtered.map((stu) => {
              const isActive = stu.id === selectedStudentId;
              const isLow = stu.pct < 75;
              return (
                <TouchableOpacity
                  key={stu.id}
                  style={[styles.card, isActive && styles.cardActive]}
                  onPress={() => {
                    if (typeof onSelectStudent === "function") onSelectStudent(stu.id);
                    setDetailStudent(stu);
                  }}
                  activeOpacity={0.86}
                >
                  <View style={{ flex: 1 }}>
                    <View style={styles.titleRow}>
                      <Text style={styles.name} numberOfLines={1}>
                        {stu.name}
                      </Text>
                      {isActive && (
                        <View style={styles.activeBadge}>
                          <Text style={styles.activeBadgeText}>ACTIVE</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.meta}>
                      {stu.rollNo} • {stu.semester} • Sec {stu.section} • Mid {stu.midTerm.value}
                    </Text>
                  </View>

                  <View style={[styles.pctPill, isLow ? styles.pctLow : styles.pctSafe]}>
                    <Text style={styles.pctText}>{stu.pct}%</Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </Animated.View>
      </ScrollView>

      {/* Student Details Modal with Full Campus Store Data */}
      <Modal
        visible={Boolean(detailStudent)}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailStudent(null)}
      >
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            style={styles.modalDismiss}
            activeOpacity={1}
            onPress={() => setDetailStudent(null)}
          />
          <View style={styles.modalSheet}>
            <View style={styles.modalTop}>
              <TouchableOpacity
                style={styles.modalBackBtn}
                onPress={() => setDetailStudent(null)}
              >
                <Text style={styles.modalBackText}>← Back</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Student Details</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setDetailStudent(null)}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            {detailStudent && (
              <ScrollView contentContainerStyle={styles.detailScroll} showsVerticalScrollIndicator={false}>
                <View style={styles.detailBody}>
                  <View style={styles.detailHero}>
                    <Text style={styles.detailName}>{detailStudent.name}</Text>
                    <Text style={styles.detailSub}>
                      {detailStudent.rollNo} • {detailStudent.department} • {detailStudent.semester} • Sec{" "}
                      {detailStudent.section}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Student ID</Text>
                    <Text style={styles.detailVal}>{detailStudent.id}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Email</Text>
                    <Text style={styles.detailVal} numberOfLines={1}>
                      {detailStudent.email || "-"}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>{detailStudent.midTerm.label}</Text>
                    <Text style={styles.detailVal}>{detailStudent.midTerm.value}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>{activeClass.code} Attendance</Text>
                    <Text style={styles.detailVal}>{detailStudent.pct}%</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Overall Attendance</Text>
                    <Text style={styles.detailVal}>{detailStudent.overallPct}%</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Last Punch</Text>
                    <Text style={styles.detailVal}>{detailStudent.lastPunchText}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>CGPA / SGPA</Text>
                    <Text style={styles.detailVal}>
                      {detailStudent.cgpa} / {detailStudent.sgpa}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Subjects / Logs / Exams</Text>
                    <Text style={styles.detailVal}>
                      {detailStudent.subjectsCount} • {detailStudent.historyCount} •{" "}
                      {detailStudent.examsCount}
                    </Text>
                  </View>
                  <View style={[styles.detailRow, styles.detailLast]}>
                    <Text style={styles.detailKey}>Fee Summary</Text>
                    <Text style={styles.detailVal}>
                      {detailStudent.feeStatus} • ₹{detailStudent.pendingFee} ({detailStudent.dueDate})
                    </Text>
                  </View>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      <FacultyDock activeTab="discover" onNavigateTab={onNavigateTab} onBack={goHome} />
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
  content: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 132 },
  classHero: {
    backgroundColor: "#EFE8FC",
    borderRadius: 24,
    padding: 16,
    marginBottom: 10,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#DDD3F4",
  },
  heroTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  heroCode: { fontSize: 16, fontWeight: "900", color: "#09090B" },
  heroMeta: { fontSize: 11, fontWeight: "700", color: "#27272A", marginTop: 3 },
  countPill: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#E4E4E7",
  },
  countPillText: { fontSize: 12, fontWeight: "900", color: "#09090B" },
  classSwitchRow: { gap: 7, marginTop: 12 },
  classPill: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#E4E4E7",
  },
  classPillActive: { backgroundColor: "#09090B", borderColor: "#09090B" },
  classPillText: { fontSize: 11, fontWeight: "800", color: "#09090B" },
  classPillTextActive: { color: "#FFFFFF" },
  searchInput: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E4E4E7",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 13,
    color: "#09090B",
    marginBottom: 10,
  },
  filterRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  filterPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E5EA",
    alignItems: "center",
  },
  filterPillActive: { backgroundColor: "#09090B", borderColor: "#09090B" },
  filterText: { fontSize: 12, fontWeight: "700", color: "#18181B" },
  filterTextActive: { color: "#FFFFFF", fontWeight: "800" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E5E5EA",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  cardActive: { borderColor: "#C8B6F2", backgroundColor: "#FCFAFF" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontSize: 14, fontWeight: "800", color: "#09090B", flexShrink: 1 },
  activeBadge: {
    backgroundColor: "#ECE2FB",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  activeBadgeText: { fontSize: 9, fontWeight: "900", color: "#09090B" },
  meta: { fontSize: 11, fontWeight: "600", color: "#52525B", marginTop: 2 },
  pctPill: {
    minWidth: 54,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 15,
    alignItems: "center",
  },
  pctSafe: { backgroundColor: "#D8F7E2" },
  pctLow: { backgroundColor: "#FCE2E7" },
  pctText: { fontSize: 13, fontWeight: "900", color: "#09090B" },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  emptyText: { fontSize: 13, color: "#52525B", textAlign: "center" },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(9,9,11,0.45)",
  },
  modalDismiss: { flex: 1 },
  modalSheet: {
    maxHeight: "82%",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 18,
    paddingBottom: 24,
  },
  modalTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  modalBackBtn: {
    backgroundColor: "#F4F4F5",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  modalBackText: { fontSize: 12, fontWeight: "800", color: "#09090B" },
  modalTitle: { fontSize: 16, fontWeight: "900", color: "#09090B" },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F4F4F5",
    alignItems: "center",
    justifyContent: "center",
  },
  modalCloseText: { fontSize: 15, fontWeight: "800", color: "#09090B" },
  detailScroll: { paddingBottom: 16 },
  detailBody: {
    backgroundColor: "#F7F6FA",
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  detailHero: {
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E4E4E7",
  },
  detailName: { fontSize: 19, fontWeight: "900", color: "#09090B" },
  detailSub: { fontSize: 12, fontWeight: "700", color: "#52525B", marginTop: 2 },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#ECECEF",
    gap: 12,
  },
  detailLast: { borderBottomWidth: 0, paddingBottom: 0 },
  detailKey: { fontSize: 12, fontWeight: "700", color: "#52525B" },
  detailVal: {
    flex: 1,
    textAlign: "right",
    fontSize: 13,
    fontWeight: "800",
    color: "#09090B",
  },
});