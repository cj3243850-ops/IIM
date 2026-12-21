import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
} from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop, Path } from "react-native-svg";
import {
  fetchFacultyClassRoster,
  fetchFacultySessionDetail,
  submitFacultyAttendance,
} from "../../services/portalService";
import { FacultyDock } from "./HomeScreen";
import { USE_NATIVE_DRIVER, useResponsiveLayout } from "../../utils/responsive";

function ClassGlyph() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path d="M4 6.5L12 3L20 6.5L12 10L4 6.5Z" stroke="#09090B" strokeWidth={2} strokeLinejoin="round" />
      <Path d="M7.5 11.5V16.5C7.5 18 9.5 19.5 12 19.5C14.5 19.5 16.5 18 16.5 16.5V11.5" stroke="#09090B" strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function ClockGlyph() {
  return (
    <Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
      <Path d="M12 4.5A7.5 7.5 0 1 0 19.5 12 7.5 7.5 0 0 0 12 4.5Z" stroke="#09090B" strokeWidth={2} />
      <Path d="M12 8.5V12L14.8 13.6" stroke="#09090B" strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function EditGlyph() {
  return (
    <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
      <Path d="M4 20H8L18.5 9.5L14.5 5.5L4 16V20Z" stroke="#09090B" strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

function getSubjectPercent(sub) {
  if (typeof sub?.percentage === "number" && !Number.isNaN(sub.percentage)) {
    return Math.min(100, Math.max(0, Math.round(sub.percentage)));
  }
  const attended = Number(sub?.attended ?? sub?.present ?? 0);
  const total = Number(sub?.total ?? sub?.conducted ?? 0);
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((attended / total) * 100)));
}

function formatNow() {
  const now = new Date();
  const date = now.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  const time = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  return { date, time };
}

function extractSubjectCode(h) {
  const directCode = String(h?.code || "").trim().toUpperCase();
  if (directCode) return directCode;
  const subjectText = String(h?.subject || "").trim();
  const match = subjectText.match(/\b[A-Z]{2,5}\d{2,3}[A-Z]?\b/i);
  return match ? match[0].toUpperCase() : "";
}

export default function AttendanceScreen({
  user,
  facultyStore,
  onRefreshPortal,
  initialEditSession,
  onClearEditSession,
  onNavigateTab,
  onBack,
}) {
  const { topBarPadding, dockBottomClearance, isCompactWidth } = useResponsiveLayout();
  const classes = useMemo(
    () => (Array.isArray(facultyStore?.classes) ? facultyStore.classes : []),
    [facultyStore?.classes]
  );

  const recentSessions = useMemo(
    () => (Array.isArray(facultyStore?.sessions) ? facultyStore.sessions.slice(0, 8) : []),
    [facultyStore?.sessions]
  );

  const [view, setView] = useState("hub");
  const [sheetMode, setSheetMode] = useState("mark");
  const [activeClass, setActiveClass] = useState(classes[0] || null);
  const [editingSession, setEditingSession] = useState(null);
  const [students, setStudents] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState("");
  const [draftMap, setDraftMap] = useState({});
  const [statusMessage, setStatusMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const rosterReqIdRef = useRef(0);
  const rosterAbortRef = useRef(null);
  const saveLockRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (rosterAbortRef.current) rosterAbortRef.current.abort();
    };
  }, []);

  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    fade.setValue(0);
    slide.setValue(10);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.spring(slide, { toValue: 0, damping: 18, stiffness: 190, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();
  }, [view, fade, slide]);

  const openMarkClass = useCallback(async (cls) => {
    const reqId = ++rosterReqIdRef.current;
    if (rosterAbortRef.current) rosterAbortRef.current.abort();
    const controller = new AbortController();
    rosterAbortRef.current = controller;

    setActiveClass(cls);
    setSheetMode("mark");
    setEditingSession(null);
    setStudents([]);
    setDraftMap({});
    setStatusMessage("");
    setRosterError("");
    setRosterLoading(true);
    setView("sheet");

    try {
      const roster = await fetchFacultyClassRoster(cls, "", controller.signal);
      if (!mountedRef.current || reqId !== rosterReqIdRef.current) return;
      const initial = {};
      roster.forEach((stu) => {
        initial[stu.id] = "P";
      });
      setStudents(roster);
      setDraftMap(initial);
    } catch (err) {
      if (err?.name === "AbortError" || !mountedRef.current || reqId !== rosterReqIdRef.current) return;
      setRosterError(err?.message || "Failed to load ICMS class roster.");
    } finally {
      if (mountedRef.current && reqId === rosterReqIdRef.current) {
        setRosterLoading(false);
      }
    }
  }, []);

  const openEditSession = useCallback(async (session) => {
    if (!session?.sessionId) return;
    const reqId = ++rosterReqIdRef.current;
    if (rosterAbortRef.current) rosterAbortRef.current.abort();
    const controller = new AbortController();
    rosterAbortRef.current = controller;

    const matchedClass =
      classes.find((c) => String(c.code).toUpperCase() === String(session.code).toUpperCase()) || {
        id: `cls_edit_${session.code}`,
        code: session.code || "CLS",
        name: session.subjectName || session.subject?.replace(/^[^•]+•\s*/, "") || session.code,
        section: session.rawSection || session.section || "A",
        department: session.department || "CSE",
        semester: session.semester || 3,
        batch: session.batch || "2025-2029",
        courseType: session.courseType || "RTU_THEORY",
        room: "Campus Room",
        kind: "CLASS",
      };

    setActiveClass(matchedClass);
    setSheetMode("edit");
    setEditingSession(session);
    setStudents([]);
    setDraftMap({});
    setStatusMessage("");
    setRosterError("");
    setRosterLoading(true);
    setView("sheet");

    try {
      const detail = await fetchFacultySessionDetail(session.sessionId, controller.signal);
      if (!mountedRef.current || reqId !== rosterReqIdRef.current) return;
      const recs = Array.isArray(detail?.records) ? detail.records : [];
      const initial = {};
      const loadedStudents = recs.map((r) => {
        const sid = String(r.student_id || r.roll_number);
        initial[sid] = String(r.status || "").toUpperCase() === "ABSENT" ? "A" : "P";
        return {
          id: sid,
          rollNo: r.roll_number,
          name: r.full_name || r.roll_number,
        };
      });
      setStudents(loadedStudents);
      setDraftMap(initial);
    } catch (err) {
      if (err?.name === "AbortError" || !mountedRef.current || reqId !== rosterReqIdRef.current) return;
      setRosterError(err?.message || "Failed to load session details.");
    } finally {
      if (mountedRef.current && reqId === rosterReqIdRef.current) {
        setRosterLoading(false);
      }
    }
  }, [classes]);

  useEffect(() => {
    if (initialEditSession?.sessionId) {
      openEditSession(initialEditSession);
      onClearEditSession?.();
    }
  }, [initialEditSession, openEditSession, onClearEditSession]);

  const flipStudentMark = (studentId) => {
    setDraftMap((prev) => ({
      ...prev,
      [studentId]: prev[studentId] === "A" ? "P" : "A",
    }));
    if (statusMessage) setStatusMessage("");
  };

  const setAllMarks = (code) => {
    const next = {};
    students.forEach((stu) => {
      next[stu.id] = code;
    });
    setDraftMap(next);
  };

  const presentDraftCount = students.filter((s) => (draftMap[s.id] || "P") === "P").length;
  const absentDraftCount = students.length - presentDraftCount;

  const handleSave = async () => {
    if (!activeClass || students.length === 0 || saveLockRef.current || saving) return;

    saveLockRef.current = true;
    setSaving(true);
    setStatusMessage("");
    setRosterError("");

    const facultyId = facultyStore?.profile?.id || user?.facultyId || user?.id;
    const records = students.map((stu) => ({
      id: stu.id,
      rollNo: stu.rollNo,
      name: stu.name,
      mark: draftMap[stu.id] === "A" ? "A" : "P",
    }));
    const idempotencyKey = `att_${sheetMode}_${activeClass.code}_${Date.now()}`;

    try {
      await submitFacultyAttendance({
        mode: sheetMode,
        sessionId: editingSession?.sessionId,
        facultyId,
        cls: activeClass,
        records,
        idempotencyKey,
      });
      await onRefreshPortal?.();
      if (!mountedRef.current) return;
      setStatusMessage(
        sheetMode === "edit" ? `Updated ${activeClass.code} in ICMS` : `Saved ${activeClass.code} in ICMS`
      );
      setView("hub");
    } catch (err) {
      if (!mountedRef.current) return;
      setRosterError(err?.message || "Failed to save attendance to ICMS.");
    } finally {
      saveLockRef.current = false;
      if (mountedRef.current) setSaving(false);
    }
  };

  const goHome = () => {
    if (typeof onBack === "function") onBack();
    else if (typeof onNavigateTab === "function") onNavigateTab("home");
  };

  return (
    <View style={styles.root}>
      <View style={[styles.fixedTopBar, { paddingTop: topBarPadding, paddingHorizontal: isCompactWidth ? 14 : 18 }]}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => (view === "sheet" ? setView("hub") : goHome())}
          activeOpacity={0.82}
        >
          <Text style={styles.backText}>{view === "sheet" ? "← Classes" : "← Home"}</Text>
        </TouchableOpacity>
        <Text style={styles.screenTag}>
          {view === "sheet" ? (sheetMode === "edit" ? "Edit" : "Mark") : "Attendance"}
        </Text>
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
          <View style={styles.heroCard}>
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 400 175"
              preserveAspectRatio="none"
              style={StyleSheet.absoluteFillObject}
            >
              <Defs>
                <LinearGradient id="facAttGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#ECE3FC" />
                  <Stop offset="55%" stopColor="#F9F7FD" />
                  <Stop offset="100%" stopColor="#E1F6EA" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="400" height="175" fill="url(#facAttGrad)" />
            </Svg>

            <Text style={styles.heroName} numberOfLines={1}>
              {view === "sheet"
                ? `${activeClass?.code} • ${activeClass?.name}`
                : user?.name || "Faculty"}
            </Text>
            <Text style={styles.heroMeta} numberOfLines={1}>
              {view === "sheet"
                ? `${sheetMode === "edit" ? "Editing" : "Marking"} • ${presentDraftCount} P / ${absentDraftCount} A`
                : `Assigned classes only • ${classes.length} classes • ${recentSessions.length} recent`}
            </Text>
          </View>

          {view === "hub" ? (
            <>
              <Text style={styles.sectionTitle}>Your Classes</Text>
              {classes.map((cls) => (
                <TouchableOpacity
                  key={cls.id}
                  style={styles.classCard}
                  onPress={() => openMarkClass(cls)}
                  activeOpacity={0.86}
                >
                  <View style={styles.iconLavender}>
                    <ClassGlyph />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.classTitle} numberOfLines={1}>
                      {cls.code} • {cls.name}
                    </Text>
                    <Text style={styles.classMeta} numberOfLines={1}>
                      {cls.section || "Sec A"} • {cls.room || "LH-201"}
                    </Text>
                  </View>
                  <View style={styles.takePill}>
                    <Text style={styles.takePillText}>Mark →</Text>
                  </View>
                </TouchableOpacity>
              ))}

              {statusMessage ? <Text style={styles.statusText}>{statusMessage}</Text> : null}

              <Text style={[styles.sectionTitle, { marginTop: 14 }]}>Recent Attendance</Text>
              {recentSessions.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>No recent logs</Text>
                </View>
              ) : (
                recentSessions.map((ses) => (
                  <View key={ses.key} style={styles.recentCard}>
                    <View style={styles.iconMint}>
                      <ClockGlyph />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.recentTitle} numberOfLines={1}>{ses.subject}</Text>
                      <Text style={styles.recentMeta} numberOfLines={1}>
                        {ses.date} • {ses.presentCount} P / {ses.absentCount} A
                      </Text>
                    </View>
                    <TouchableOpacity style={styles.editBtn} onPress={() => openEditSession(ses)} activeOpacity={0.84}>
                      <EditGlyph />
                      <Text style={styles.editBtnText}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </>
          ) : (
            <>
              <View style={styles.toolbarRow}>
                <TouchableOpacity style={styles.miniChip} onPress={() => setAllMarks("P")}>
                  <Text style={styles.miniChipText}>All P</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.miniChip} onPress={() => setAllMarks("A")}>
                  <Text style={styles.miniChipText}>All A</Text>
                </TouchableOpacity>
              </View>

              {rosterLoading ? (
                <View style={styles.emptyCard}>
                  <ActivityIndicator size="small" color="#09090B" />
                  <Text style={[styles.emptyText, { marginTop: 8 }]}>Loading ICMS roster...</Text>
                </View>
              ) : rosterError ? (
                <View style={styles.emptyCard}>
                  <Text style={[styles.emptyText, { color: "#dc2626" }]}>{rosterError}</Text>
                </View>
              ) : students.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>No enrolled students found for this section</Text>
                </View>
              ) : (
                <View style={styles.rosterCard}>
                  {students.map((stu, idx) => {
                    const isAbsent = (draftMap[stu.id] || "P") === "A";
                    return (
                      <View key={stu.id} style={[styles.studentRow, idx === students.length - 1 && styles.rowLast]}>
                        <View style={styles.studentInfo}>
                          <Text style={styles.studentName} numberOfLines={1}>{stu.name}</Text>
                          <Text style={styles.studentRoll} numberOfLines={1}>{stu.rollNo}</Text>
                        </View>

                        <TouchableOpacity
                          style={[styles.flipPill, isAbsent ? styles.flipAbsent : styles.flipPresent]}
                          onPress={() => flipStudentMark(stu.id)}
                          activeOpacity={0.82}
                        >
                          <Text style={styles.flipText}>{isAbsent ? "A" : "P"}</Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              )}

              <TouchableOpacity
                style={[styles.saveBtn, (saving || rosterLoading || students.length === 0) && { opacity: 0.65 }]}
                disabled={saving || rosterLoading || students.length === 0}
                onPress={handleSave}
                activeOpacity={0.88}
              >
                <Text style={styles.saveBtnText}>
                  {saving ? "Saving to ICMS..." : sheetMode === "edit" ? "Update Attendance" : "Save Attendance"}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </Animated.View>
      </ScrollView>

      <FacultyDock activeTab="attendance" onNavigateTab={onNavigateTab} onBack={goHome} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: "100%", minHeight: 0, backgroundColor: "#F7F6FA", position: "relative" },
  fixedTopBar: { width: "100%", flexShrink: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingTop: 16, paddingBottom: 10, backgroundColor: "#F7F6FA", zIndex: 20 },
  backBtn: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E4E4E7", paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999 },
  backText: { color: "#09090B", fontSize: 12, fontWeight: "800" },
  screenTag: { color: "#09090B", fontSize: 15, fontWeight: "800" },
  scroll: { flex: 1, width: "100%", minHeight: 0 },
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 140 },
  heroCard: { width: "100%", minWidth: 0, backgroundColor: "#EFE8FC", borderRadius: 26, padding: 20, marginBottom: 16, overflow: "hidden", borderWidth: 1, borderColor: "#DDD3F4" },
  heroName: { fontSize: 22, fontWeight: "900", color: "#09090B" },
  heroMeta: { fontSize: 12, fontWeight: "600", color: "#27272A", marginTop: 4 },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: "#09090B", marginBottom: 10 },
  classCard: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: "#E5E5EA", flexDirection: "row", alignItems: "center", gap: 12 },
  recentCard: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: "#E5E5EA", flexDirection: "row", alignItems: "center", gap: 12 },
  iconLavender: { width: 40, height: 40, borderRadius: 14, backgroundColor: "#ECE2FB", alignItems: "center", justifyContent: "center" },
  iconMint: { width: 40, height: 40, borderRadius: 14, backgroundColor: "#D8F7E2", alignItems: "center", justifyContent: "center" },
  classTitle: { fontSize: 14, fontWeight: "800", color: "#09090B" },
  classMeta: { fontSize: 12, fontWeight: "600", color: "#52525B", marginTop: 2 },
  takePill: { backgroundColor: "#09090B", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  takePillText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  recentTitle: { fontSize: 14, fontWeight: "800", color: "#09090B" },
  recentMeta: { fontSize: 12, fontWeight: "600", color: "#52525B", marginTop: 2 },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#ECE2FB", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  editBtnText: { color: "#09090B", fontSize: 12, fontWeight: "800" },
  emptyCard: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 18, borderWidth: 1, borderColor: "#E5E5EA" },
  emptyText: { textAlign: "center", color: "#52525B", fontSize: 13, fontWeight: "600" },
  toolbarRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  miniChip: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E4E4E7", paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999 },
  miniChipText: { fontSize: 12, fontWeight: "800", color: "#09090B" },
  rosterCard: { backgroundColor: "#FFFFFF", borderRadius: 22, paddingHorizontal: 14, paddingVertical: 6, borderWidth: 1, borderColor: "#E5E5EA", marginBottom: 14 },
  studentRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: "#F4F4F5", gap: 10 },
  rowLast: { borderBottomWidth: 0 },
  studentInfo: { flex: 1, minWidth: 0 },
  studentName: { fontSize: 14, fontWeight: "800", color: "#09090B" },
  studentRoll: { fontSize: 11, fontWeight: "600", color: "#52525B", marginTop: 1 },
  flipPill: { minWidth: 46, height: 36, paddingHorizontal: 12, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  flipPresent: { backgroundColor: "#D8F7E2" },
  flipAbsent: { backgroundColor: "#FBCFE8" },
  flipText: { fontSize: 13, fontWeight: "900", color: "#09090B" },
  saveBtn: { backgroundColor: "#09090B", borderRadius: 20, paddingVertical: 15, alignItems: "center" },
  saveBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  statusText: { marginVertical: 8, fontSize: 12, fontWeight: "700", color: "#18181B", textAlign: "center" },
});