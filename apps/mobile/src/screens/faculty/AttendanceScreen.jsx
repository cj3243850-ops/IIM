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
import Svg, { Defs, LinearGradient, Rect, Stop, Path } from "react-native-svg";
import { USERS } from "../../data/user";
import { getStudentRecord } from "../../data/data";
import { FacultyDock } from "./HomeScreen";

const FACULTY_CLASSES = {
  USR_FAC_201: [
    { id: "cls_cs301", code: "CS301", name: "Data Structures & Algorithms", section: "Sec A", room: "LH-201", kind: "CLASS" },
    { id: "cls_cs303", code: "CS303", name: "Operating Systems", section: "Sec A", room: "LH-202", kind: "CLASS" },
    { id: "cls_cs304", code: "CS304", name: "Database Management", section: "Sec A", room: "LAB-3", kind: "LAB" },
  ],
  USR_FAC_202: [
    { id: "cls_cs302", code: "CS302", name: "Object Oriented Programming", section: "Sec A", room: "LH-204", kind: "CLASS" },
    { id: "cls_cs302l", code: "CS302L", name: "OOP Lab", section: "Sec A", room: "LAB-1", kind: "LAB" },
    { id: "cls_cs304b", code: "CS304", name: "Database Management", section: "Sec B", room: "LH-203", kind: "CLASS" },
  ],
  USR_FAC_203: [
    { id: "cls_ma301", code: "MA301", name: "Engineering Mathematics", section: "Sec A", room: "LH-105", kind: "CLASS" },
  ],
};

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
  campusStore,
  setCampusStore,
  onNavigateTab,
  onBack,
}) {
  const students = useMemo(
    () => (Array.isArray(USERS) ? USERS.filter((u) => u.role === "student") : []),
    []
  );

  const classes = useMemo(() => {
    if (Array.isArray(user?.classes) && user.classes.length > 0) return user.classes;
    if (Array.isArray(user?.subjects) && user.subjects.length > 0) {
      return user.subjects.map((s, i) => ({
        id: s.id || `cls_${i}`,
        code: s.code || `SUB${i + 1}`,
        name: s.name || "Assigned Class",
        section: s.section || "Sec A",
        room: s.room || "LH-201",
        kind: s.kind || "CLASS",
      }));
    }
    return FACULTY_CLASSES[user?.id] || FACULTY_CLASSES.USR_FAC_201;
  }, [user]);

  const ownedCodes = useMemo(
    () => new Set(classes.map((c) => String(c.code || "").trim().toUpperCase()).filter(Boolean)),
    [classes]
  );

  const [view, setView] = useState("hub");
  const [sheetMode, setSheetMode] = useState("mark");
  const [activeClass, setActiveClass] = useState(classes[0] || null);
  const [editingSession, setEditingSession] = useState(null);
  const [draftMap, setDraftMap] = useState({});
  const [statusMessage, setStatusMessage] = useState("");

  const recentSessions = useMemo(() => {
    const map = new Map();
    const currentFacultyName = String(user?.name || "").trim().toLowerCase();
    const currentFacultyId = String(user?.id || "").trim();

    students.forEach((stu) => {
      const rec = getStudentRecord(campusStore, stu.id);
      const list = Array.isArray(rec?.attendance?.history) ? rec.attendance.history : [];

      list.forEach((h) => {
        const code = extractSubjectCode(h);
        if (!code || !ownedCodes.has(code)) return;

        if (h?.markedById && currentFacultyId && String(h.markedById) !== currentFacultyId) {
          return;
        }
        if (h?.markedBy && currentFacultyName) {
          const entryFaculty = String(h.markedBy).trim().toLowerCase();
          if (entryFaculty && entryFaculty !== currentFacultyName) return;
        }

        const subjectText = String(h?.subject || "").trim();
        const dateText = String(h?.date || "Recent").trim();
        const timeText = String(h?.time || "").trim();
        const key = h?.sessionId || `${code}__${dateText}__${timeText}`;
        const isAbsent = String(h?.status || "P").trim().toUpperCase().startsWith("A");
        const mark = isAbsent ? "A" : "P";

        if (!map.has(key)) {
          const matchedClass = classes.find(
            (c) => String(c.code || "").trim().toUpperCase() === code
          );
          map.set(key, {
            key,
            subject: subjectText || (matchedClass ? `${matchedClass.code} • ${matchedClass.name}` : code),
            code,
            section: h?.section || matchedClass?.section || "Sec A",
            date: dateText,
            time: timeText,
            marksByStudentId: {},
            logIdsByStudentId: {},
            presentCount: 0,
            absentCount: 0,
          });
        }

        const group = map.get(key);
        if (group.marksByStudentId[stu.id] === undefined) {
          group.marksByStudentId[stu.id] = mark;
          group.logIdsByStudentId[stu.id] = h?.id;
          if (mark === "A") group.absentCount += 1;
          else group.presentCount += 1;
        }
      });
    });

    return Array.from(map.values()).slice(0, 6);
  }, [students, campusStore, ownedCodes, classes, user?.id, user?.name]);

  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    fade.setValue(0);
    slide.setValue(10);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(slide, { toValue: 0, damping: 18, stiffness: 190, useNativeDriver: true }),
    ]).start();
  }, [view, fade, slide]);

  const openMarkClass = (cls) => {
    const initial = {};
    students.forEach((stu) => {
      initial[stu.id] = "P";
    });
    setActiveClass(cls);
    setSheetMode("mark");
    setEditingSession(null);
    setDraftMap(initial);
    setStatusMessage("");
    setView("sheet");
  };

  const openEditSession = (session) => {
    const matchedClass =
      classes.find((c) => String(c.code).toUpperCase() === String(session.code).toUpperCase()) || {
        id: `cls_edit_${session.code}`,
        code: session.code || "CLS",
        name: session.subject.replace(/^[^•]+•\s*/, "") || session.subject,
        section: session.section || "Sec A",
        room: "LH-201",
        kind: "CLASS",
      };

    const initial = {};
    students.forEach((stu) => {
      initial[stu.id] = session.marksByStudentId[stu.id] === "A" ? "A" : "P";
    });

    setActiveClass(matchedClass);
    setSheetMode("edit");
    setEditingSession(session);
    setDraftMap(initial);
    setStatusMessage("");
    setView("sheet");
  };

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

  const handleSave = () => {
    if (!activeClass || students.length === 0 || typeof setCampusStore !== "function") return;

    const { date, time } = formatNow();
    const subjectLabel = `${activeClass.code} • ${activeClass.name}`;
    const markerName = user?.name || "Faculty";
    const markerId = user?.id || "";

    if (sheetMode === "edit" && editingSession) {
      setCampusStore((prev) => {
        const nextStudentsById = { ...(prev?.studentsByUserId || {}) };

        students.forEach((stu) => {
          const prevStudent = nextStudentsById[stu.id];
          if (!prevStudent) return;

          const newMark = draftMap[stu.id] === "A" ? "A" : "P";
          const oldMark = editingSession.marksByStudentId[stu.id];
          const targetLogId = editingSession.logIdsByStudentId[stu.id];

          const prevHistory = Array.isArray(prevStudent.attendance?.history)
            ? prevStudent.attendance.history
            : [];

          const nextHistory = targetLogId
            ? prevHistory.map((h) => (h?.id === targetLogId ? { ...h, status: newMark } : h))
            : prevHistory;

          let nextSubjects = Array.isArray(prevStudent.attendance?.subjects)
            ? [...prevStudent.attendance.subjects]
            : [];

          if (oldMark && oldMark !== newMark) {
            const delta = newMark === "P" ? 1 : -1;
            nextSubjects = nextSubjects.map((s) => {
              if (String(s?.code || "").toUpperCase() !== String(activeClass.code).toUpperCase()) return s;
              const prevAtt = Number(s?.attended ?? s?.present ?? 0);
              const total = Number(s?.total ?? s?.conducted ?? 0);
              const nextAtt = Math.max(0, Math.min(total || 1, prevAtt + delta));
              return {
                ...s,
                attended: nextAtt,
                percentage: total > 0 ? Math.round((nextAtt / total) * 100) : s?.percentage ?? 0,
              };
            });
          }

          const nextOverallPct =
            nextSubjects.length > 0
              ? Math.round(nextSubjects.reduce((acc, s) => acc + getSubjectPercent(s), 0) / nextSubjects.length)
              : prevStudent.attendance?.overallPercentage ?? 0;

          nextStudentsById[stu.id] = {
            ...prevStudent,
            attendance: {
              ...prevStudent.attendance,
              overallPercentage: nextOverallPct,
              subjects: nextSubjects,
              history: nextHistory,
            },
          };
        });

        return { ...prev, studentsByUserId: nextStudentsById };
      });

      setStatusMessage(`Updated ${activeClass.code}`);
      setView("hub");
      return;
    }

    const sessionId = `SES_${Date.now()}`;
    setCampusStore((prev) => {
      const nextStudentsById = { ...(prev?.studentsByUserId || {}) };

      students.forEach((stu, idx) => {
        const mark = draftMap[stu.id] === "A" ? "A" : "P";
        const isPresent = mark === "P";

        const prevStudent = nextStudentsById[stu.id] || {
          userId: stu.id,
          rollNo: stu.rollNo || "N/A",
          semester: "Sem 3",
          section: activeClass.section || "A",
          attendance: { overallPercentage: 0, subjects: [], history: [] },
          academics: { cgpa: 0, sgpa: 0, exams: [] },
          timetable: [],
          feeSummary: { pendingAmount: 0, status: "Cleared", dueDate: "-" },
        };

        const prevSubjects = Array.isArray(prevStudent.attendance?.subjects)
          ? [...prevStudent.attendance.subjects]
          : [];

        const matchIdx = prevSubjects.findIndex(
          (s) => String(s?.code || "").toUpperCase() === String(activeClass.code).toUpperCase()
        );

        if (matchIdx >= 0) {
          const target = prevSubjects[matchIdx] || {};
          const prevAtt = Number(target.attended ?? target.present ?? 0);
          const prevTot = Number(target.total ?? target.conducted ?? 0);
          const nextAtt = prevAtt + (isPresent ? 1 : 0);
          const nextTot = prevTot + 1;
          prevSubjects[matchIdx] = {
            ...target,
            attended: nextAtt,
            total: nextTot,
            percentage: Math.round((nextAtt / nextTot) * 100),
          };
        } else {
          prevSubjects.push({
            id: `sub_${activeClass.code}_${stu.id}`,
            code: activeClass.code,
            name: activeClass.name,
            type: activeClass.kind === "LAB" ? "lab" : "classes",
            attended: isPresent ? 1 : 0,
            total: 1,
            percentage: isPresent ? 100 : 0,
          });
        }

        const nextOverallPct =
          prevSubjects.length > 0
            ? Math.round(prevSubjects.reduce((acc, s) => acc + getSubjectPercent(s), 0) / prevSubjects.length)
            : prevStudent.attendance?.overallPercentage ?? 0;

        const prevHistory = Array.isArray(prevStudent.attendance?.history)
          ? prevStudent.attendance.history
          : [];

        const newLog = {
          id: `ATT_${sessionId}_${stu.id}_${idx}`,
          sessionId,
          status: mark,
          date,
          time,
          subject: subjectLabel,
          code: activeClass.code,
          section: activeClass.section || "Sec A",
          studentId: stu.id,
          studentName: stu.name,
          rollNo: stu.rollNo,
          markedBy: markerName,
          markedById: markerId,
        };

        nextStudentsById[stu.id] = {
          ...prevStudent,
          attendance: {
            ...prevStudent.attendance,
            overallPercentage: nextOverallPct,
            subjects: prevSubjects,
            history: [newLog, ...prevHistory],
          },
        };
      });

      return { ...prev, studentsByUserId: nextStudentsById };
    });

    setStatusMessage(`Saved ${activeClass.code}`);
    setView("hub");
  };

  const goHome = () => {
    if (typeof onBack === "function") onBack();
    else if (typeof onNavigateTab === "function") onNavigateTab("home");
  };

  return (
    <View style={styles.root}>
      <View style={styles.fixedTopBar}>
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

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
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

              <TouchableOpacity style={styles.saveBtn} onPress={handleSave} activeOpacity={0.88}>
                <Text style={styles.saveBtnText}>
                  {sheetMode === "edit" ? "Update Attendance" : "Save Attendance"}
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
  root: { flex: 1, backgroundColor: "#F7F6FA", position: "relative" },
  fixedTopBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingTop: 48, paddingBottom: 10, backgroundColor: "#F7F6FA", zIndex: 20 },
  backBtn: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E4E4E7", paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999 },
  backText: { color: "#09090B", fontSize: 12, fontWeight: "800" },
  screenTag: { color: "#09090B", fontSize: 15, fontWeight: "800" },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 140 },
  heroCard: { backgroundColor: "#EFE8FC", borderRadius: 26, padding: 20, marginBottom: 16, overflow: "hidden", borderWidth: 1, borderColor: "#DDD3F4" },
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
  studentInfo: { flex: 1 },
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