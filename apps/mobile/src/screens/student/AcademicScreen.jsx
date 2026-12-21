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
import Svg, {
  Defs,
  LinearGradient,
  Rect,
  Line,
  Stop,
} from "react-native-svg";
import { UniversalDock } from "./HomeScreen";
import { USE_NATIVE_DRIVER, useResponsiveLayout } from "../../utils/responsive";

const SEMESTERS = [1, 2, 3];

function getExamPercent(exam) {
  const obtained = Number(exam?.marks ?? exam?.obtained ?? 0);
  const total = Number(exam?.maxMarks ?? exam?.total ?? 100) || 100;
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((obtained / total) * 100)));
}

function getExamBucket(exam) {
  const raw = String(
    exam?.type || exam?.category || exam?.examName || exam?.title || ""
  )
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  if (raw.includes("quiz") || raw.includes("qz")) return "excluded";
  if (raw.includes("mid3") || raw.includes("midiii") || raw.includes("thirdmid")) {
    return "mid3";
  }
  if (raw.includes("mid2") || raw.includes("midii") || raw.includes("secondmid")) {
    return "mid2";
  }
  if (raw.includes("mid1") || raw.includes("midi") || raw.includes("firstmid")) {
    return "mid1";
  }
  if (raw.includes("sem") || raw.includes("end") || raw.includes("final")) {
    return "excluded";
  }
  return "other";
}

function getExamSemester(exam, fallbackSem) {
  const explicit = Number(exam?.semester ?? exam?.sem ?? exam?.semesterNumber);
  if (explicit === 1 || explicit === 2 || explicit === 3) return explicit;
  const text = `${exam?.semester || ""} ${exam?.title || ""} ${exam?.examName || ""}`.toLowerCase();
  if (/\b(sem\s*1|s1|1st\s*sem)\b/.test(text)) return 1;
  if (/\b(sem\s*2|s2|2nd\s*sem)\b/.test(text)) return 2;
  if (/\b(sem\s*3|s3|3rd\s*sem)\b/.test(text)) return 3;
  return fallbackSem;
}

function getExamShortLabel(exam, idx) {
  const bucket = getExamBucket(exam);
  const typeTag =
    bucket === "mid1"
      ? "M1"
      : bucket === "mid2"
      ? "M2"
      : bucket === "mid3"
      ? "M3"
      : "";
  const subWords = String(exam?.subject || exam?.title || `E${idx + 1}`)
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const code =
    subWords.length >= 2
      ? subWords
          .slice(0, 2)
          .map((w) => w[0])
          .join("")
          .toUpperCase()
      : (subWords[0] || `E${idx + 1}`).slice(0, 3).toUpperCase();
  return typeTag ? `${code}-${typeTag}` : code;
}

function InteractiveScoreChart({ exams, selectedId, onSelectExam }) {
  const list = exams.slice(0, 6);
  const chartW = 336;
  const chartH = 122;
  const padLeft = 26;
  const padRight = 8;
  const padTop = 12;
  const padBottom = 14;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;
  const y0 = padTop + plotH;
  const y50 = padTop + plotH * 0.5;

  const count = Math.max(1, list.length);
  const stepW = plotW / count;
  const barW = Math.min(28, Math.max(16, Math.floor(stepW * 0.5)));

  const bars = list.map((ex, i) => {
    const id = ex?.id || `exam_${i}`;
    const pct = getExamPercent(ex);
    const centerX = padLeft + i * stepW + stepW / 2;
    const h = Math.max(5, (pct / 100) * plotH);
    const y = y0 - h;
    return {
      id,
      ex,
      pct,
      x: centerX - barW / 2,
      y,
      h,
      tag: getExamShortLabel(ex, i),
    };
  });

  const activeBar = bars.find((b) => b.id === selectedId) || bars[0] || null;
  const activeObt = activeBar?.ex?.marks ?? activeBar?.ex?.obtained ?? "-";
  const activeTot = activeBar?.ex?.maxMarks ?? activeBar?.ex?.total ?? 100;
  const activeBucket = activeBar ? getExamBucket(activeBar.ex) : "other";

  return (
    <View style={styles.graphCard}>
      <View style={styles.graphHeader}>
        <View>
          <Text style={styles.graphTitle}>Score Distribution</Text>
          <Text style={styles.graphSub}>Tap a bar to inspect marks</Text>
        </View>
        <View style={styles.scalePill}>
          <Text style={styles.scalePillText}>0–100%</Text>
        </View>
      </View>

      {activeBar && (
        <View style={styles.inspectorBox}>
          <View style={styles.inspectorRow}>
            <Text style={styles.inspectorTitle} numberOfLines={1}>
              {activeBar.ex?.subject || activeBar.ex?.title || activeBar.tag}
            </Text>
            <Text style={styles.inspectorPct}>
              {activeObt}/{activeTot} ({activeBar.pct}%)
            </Text>
          </View>
          <Text style={styles.inspectorSub} numberOfLines={1}>
            {activeBucket === "mid1"
              ? "Mid 1"
              : activeBucket === "mid2"
              ? "Mid 2"
              : activeBucket === "mid3"
              ? "Mid 3"
              : activeBar.ex?.type || "Assessment"}
            {activeBar.ex?.date ? ` • ${activeBar.ex.date}` : ""}
          </Text>
        </View>
      )}

      <View style={styles.chartBody}>
        <Svg width="100%" height={chartH} viewBox={`0 0 ${chartW} ${chartH}`} preserveAspectRatio="xMidYMid meet">
          <Defs>
            <LinearGradient id="acadBarActive" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#18181B" stopOpacity="1" />
              <Stop offset="100%" stopColor="#3F3F46" stopOpacity="0.92" />
            </LinearGradient>
            <LinearGradient id="acadBarMint" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#B6F3CC" stopOpacity="0.95" />
              <Stop offset="100%" stopColor="#E1FAEA" stopOpacity="0.75" />
            </LinearGradient>
            <LinearGradient id="acadBarCream" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#FDE68A" stopOpacity="0.95" />
              <Stop offset="100%" stopColor="#FEF3C7" stopOpacity="0.75" />
            </LinearGradient>
          </Defs>

          <Line x1={padLeft} y1={padTop} x2={chartW - padRight} y2={padTop} stroke="#F4F4F5" strokeWidth={1} />
          <Line x1={padLeft} y1={y50} x2={chartW - padRight} y2={y50} stroke="#F4F4F5" strokeWidth={1} strokeDasharray="3,3" />
          <Line x1={padLeft} y1={y0} x2={chartW - padRight} y2={y0} stroke="#E4E4E7" strokeWidth={1.2} />

          {bars.map((b) => {
            const selected = activeBar?.id === b.id;
            const fill = selected
              ? "url(#acadBarActive)"
              : b.pct >= 75
              ? "url(#acadBarMint)"
              : "url(#acadBarCream)";

            return (
              <Rect
                key={b.id}
                x={b.x}
                y={b.y}
                width={barW}
                height={b.h}
                rx={6}
                fill={fill}
                stroke={selected ? "#09090B" : "rgba(9,9,11,0.12)"}
                strokeWidth={selected ? 1.4 : 1}
              />
            );
          })}
        </Svg>

        <Text style={[styles.yLabel, { top: padTop - 5 }]}>100</Text>
        <Text style={[styles.yLabel, { top: y50 - 5 }]}>50</Text>
        <Text style={[styles.yLabel, { top: y0 - 5 }]}>0</Text>
      </View>

      <View style={styles.chipsRow}>
        {bars.map((b) => {
          const selected = activeBar?.id === b.id;
          return (
            <TouchableOpacity
              key={"ex_btn_" + b.id}
              style={[styles.chipBtn, selected && styles.chipBtnActive]}
              onPress={() => onSelectExam(b.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.chipCode, selected && styles.chipCodeActive]} numberOfLines={1}>
                {b.tag}
              </Text>
              <Text style={[styles.chipVal, selected && styles.chipValActive]}>
                {b.pct}%
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export default function AcademicScreen({
  user,
  campusStore,
  onNavigateTab,
  onBack,
}) {
  const { topBarPadding, dockBottomClearance, isCompactWidth } = useResponsiveLayout();
  const record = campusStore?.studentsByUserId?.[user?.id] || {
    name: user?.name || "Student",
    rollNo: user?.rollNo || "-",
    semester: "-",
    section: "-",
    academics: { cgpa: 0, sgpa: 0, exams: [], semesters: {} },
  };

  const defaultSem = useMemo(() => {
    const match = String(record?.semester || "").match(/[123]/);
    return match ? Number(match[0]) : 3;
  }, [record?.semester]);

  const [selectedSem, setSelectedSem] = useState(defaultSem);
  const [selectedFilter, setSelectedFilter] = useState("all"); // "all" | "mid1" | "mid2" | "mid3"
  const [selectedExamId, setSelectedExamId] = useState(null);

  useEffect(() => {
    setSelectedExamId(null);
  }, [selectedSem, selectedFilter]);

  const cgpa = record.academics?.cgpa ?? 0;
  const semMeta = record.academics?.semesters?.[selectedSem] || record.academics?.semesters?.[`sem${selectedSem}`] || null;
  const sgpa = semMeta?.sgpa ?? (selectedSem === defaultSem ? record.academics?.sgpa ?? 0 : "-");

  const semExams = useMemo(() => {
    const bySemObj =
      record.academics?.semesters?.[selectedSem]?.exams ||
      record.academics?.semesters?.[`sem${selectedSem}`]?.exams;
    if (Array.isArray(bySemObj)) {
      return bySemObj.filter((e) => getExamBucket(e) !== "excluded");
    }

    const raw = Array.isArray(record.academics?.exams) ? record.academics.exams : [];
    return raw
      .filter((e) => getExamBucket(e) !== "excluded")
      .filter((e) => getExamSemester(e, defaultSem) === selectedSem);
  }, [record.academics, selectedSem, defaultSem]);

  const mid1Count = useMemo(() => semExams.filter((e) => getExamBucket(e) === "mid1").length, [semExams]);
  const mid2Count = useMemo(() => semExams.filter((e) => getExamBucket(e) === "mid2").length, [semExams]);
  const mid3Count = useMemo(() => semExams.filter((e) => getExamBucket(e) === "mid3").length, [semExams]);

  const filteredExams = useMemo(() => {
    if (selectedFilter === "all") return semExams;
    return semExams.filter((e) => getExamBucket(e) === selectedFilter);
  }, [semExams, selectedFilter]);

  const activeExamId = selectedExamId || filteredExams[0]?.id || null;

  const avgScore =
    filteredExams.length > 0
      ? Math.round(
          filteredExams.reduce((acc, item) => acc + getExamPercent(item), 0) /
            filteredExams.length
        )
      : 0;

  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.spring(slide, { toValue: 0, damping: 18, stiffness: 190, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();
  }, [fade, slide]);

  const goHome = () => {
    if (typeof onBack === "function") onBack();
    else if (typeof onNavigateTab === "function") onNavigateTab("home");
  };

  return (
    <View style={styles.root}>
      <View style={[styles.fixedTopBar, { paddingTop: topBarPadding, paddingHorizontal: isCompactWidth ? 14 : 18 }]}>
        <TouchableOpacity style={styles.backBtn} onPress={goHome} activeOpacity={0.82}>
          <Text style={styles.backText}>← Home</Text>
        </TouchableOpacity>
        <Text style={styles.screenTag}>Marks & GPA</Text>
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
            <Svg width="100%" height="100%" viewBox="0 0 400 200" preserveAspectRatio="none" style={StyleSheet.absoluteFillObject}>
              <Defs>
                <LinearGradient id="acadHeroGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#ECE3FC" />
                  <Stop offset="55%" stopColor="#F9F7FD" />
                  <Stop offset="100%" stopColor="#E1F6EA" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="400" height="200" fill="url(#acadHeroGrad)" />
            </Svg>

            <View style={styles.heroTop}>
              <View>
                <Text style={styles.heroTitle}>Academics</Text>
                <Text style={styles.heroSub}>
                  {record.rollNo} • Sem {selectedSem} • Sec {record.section}
                </Text>
              </View>
              <View style={styles.pillBadge}>
                <Text style={styles.pillBadgeText}>{filteredExams.length} RECORDS</Text>
              </View>
            </View>

            <View style={styles.kpiRow}>
              <View style={[styles.kpiBox, styles.kpiLavender]}>
                <Text style={styles.kpiVal}>{cgpa}</Text>
                <Text style={styles.kpiLbl}>CGPA</Text>
              </View>

              <View style={[styles.kpiBox, styles.kpiMint]}>
                <Text style={styles.kpiVal}>{sgpa}</Text>
                <Text style={styles.kpiLbl}>Sem {selectedSem} SGPA</Text>
              </View>

              <View style={[styles.kpiBox, styles.kpiCream]}>
                <Text style={styles.kpiVal}>{avgScore}%</Text>
                <Text style={styles.kpiLbl}>Avg Score</Text>
              </View>
            </View>
          </View>

          {/* Semester Tabs: Sem 1, Sem 2, Sem 3 */}
          <View style={styles.semRow}>
            {SEMESTERS.map((sem) => {
              const active = selectedSem === sem;
              return (
                <TouchableOpacity
                  key={`sem_${sem}`}
                  style={[styles.semPill, active && styles.semPillActive]}
                  onPress={() => {
                    setSelectedSem(sem);
                    setSelectedFilter("all");
                    setSelectedExamId(null);
                  }}
                  activeOpacity={0.82}
                >
                  <Text style={[styles.semText, active && styles.semTextActive]}>
                    Sem {sem}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Mid-Term Filter Pills: All / Mid 1 / Mid 2 / Mid 3 */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {[
              { key: "all", label: `All (${semExams.length})` },
              { key: "mid1", label: `Mid 1 (${mid1Count})` },
              { key: "mid2", label: `Mid 2 (${mid2Count})` },
              { key: "mid3", label: `Mid 3 (${mid3Count})` },
            ].map((item) => {
              const active = selectedFilter === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                  onPress={() => {
                    setSelectedFilter(item.key);
                    setSelectedExamId(null);
                  }}
                  activeOpacity={0.82}
                >
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {filteredExams.length > 0 && (
            <InteractiveScoreChart
              exams={filteredExams}
              selectedId={activeExamId}
              onSelectExam={setSelectedExamId}
            />
          )}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Assessments</Text>
            <Text style={styles.sectionMeta}>{filteredExams.length} items</Text>
          </View>

          {filteredExams.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                Sem {selectedSem} {selectedFilter === "all" ? "" : `• ${selectedFilter.toUpperCase()} `}data not added yet
              </Text>
            </View>
          ) : (
            filteredExams.map((exam, idx) => {
              const examId = exam?.id || `exam_${idx}`;
              const obtained = exam?.marks ?? exam?.obtained ?? 0;
              const total = exam?.maxMarks ?? exam?.total ?? 100;
              const pct = getExamPercent(exam);
              const isSelected = examId === activeExamId;
              const bucket = getExamBucket(exam);
              const badgeLabel =
                bucket === "mid1"
                  ? "Mid 1"
                  : bucket === "mid2"
                  ? "Mid 2"
                  : bucket === "mid3"
                  ? "Mid 3"
                  : exam?.type || exam?.examName || "Midterm";
              const badgeTone =
                pct >= 80
                  ? styles.scoreMint
                  : pct >= 60
                  ? styles.scoreCream
                  : styles.scorePink;

              return (
                <TouchableOpacity
                  key={examId}
                  style={[styles.examCard, isSelected && styles.examCardFocused]}
                  onPress={() => setSelectedExamId(examId)}
                  activeOpacity={0.88}
                >
                  <View style={styles.examLeft}>
                    <Text style={styles.examSubject} numberOfLines={1}>
                      {exam?.subject || exam?.title || `Subject ${idx + 1}`}
                    </Text>
                    <Text style={styles.examMeta} numberOfLines={1}>
                      {badgeLabel}
                      {exam?.date ? ` • ${exam.date}` : ""}
                    </Text>

                    <View style={styles.progressTrack}>
                      <View style={[styles.progressFill, { width: `${pct}%` }]} />
                    </View>
                  </View>

                  <View style={[styles.scorePill, badgeTone]}>
                    <Text style={styles.scoreMain}>
                      {obtained}/{total}
                    </Text>
                    <Text style={styles.scoreSub}>{pct}%</Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </Animated.View>
      </ScrollView>

      <UniversalDock activeTab="academic" onNavigateTab={onNavigateTab} onBack={goHome} />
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
    borderBottomWidth: 1,
    borderBottomColor: "rgba(9,9,11,0.05)",
    zIndex: 50,
    elevation: 10,
  },
  backBtn: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E4E4E7", paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999 },
  backText: { color: "#09090B", fontSize: 12, fontWeight: "800" },
  screenTag: { color: "#09090B", fontSize: 15, fontWeight: "800" },
  scroll: { flex: 1, width: "100%", minHeight: 0 },
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 124 },
  heroCard: { width: "100%", minWidth: 0, backgroundColor: "#EFE8FC", borderRadius: 28, padding: 18, marginBottom: 14, overflow: "hidden", borderWidth: 1, borderColor: "#DDD3F4" },
  heroTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  heroTitle: { fontSize: 25, fontWeight: "800", color: "#09090B", letterSpacing: -0.4 },
  heroSub: { fontSize: 13, fontWeight: "600", color: "#18181B", marginTop: 4 },
  pillBadge: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E4E4E7", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pillBadgeText: { fontSize: 10, fontWeight: "800", color: "#09090B", letterSpacing: 0.5 },
  kpiRow: { flexDirection: "row", flexWrap: "wrap", gap: 9, marginTop: 16 },
  kpiBox: { flex: 1, minWidth: 84, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 11, borderWidth: 1, borderColor: "rgba(9,9,11,0.06)" },
  kpiLavender: { backgroundColor: "#E5D8FA" },
  kpiMint: { backgroundColor: "#D8F7E2" },
  kpiCream: { backgroundColor: "#FEF3C7" },
  kpiVal: { fontSize: 19, fontWeight: "800", color: "#09090B" },
  kpiLbl: { fontSize: 11, fontWeight: "700", color: "#18181B", marginTop: 2 },
  semRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  semPill: { flex: 1, paddingVertical: 9, borderRadius: 999, backgroundColor: "#ECE2FB", alignItems: "center" },
  semPillActive: { backgroundColor: "#09090B" },
  semText: { fontSize: 12, fontWeight: "800", color: "#09090B" },
  semTextActive: { color: "#FFFFFF" },
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  filterPill: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 16, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E5E5EA", alignItems: "center" },
  filterPillActive: { backgroundColor: "#09090B", borderColor: "#09090B" },
  filterText: { fontSize: 12, fontWeight: "700", color: "#18181B" },
  filterTextActive: { color: "#FFFFFF", fontWeight: "800" },
  graphCard: { backgroundColor: "#FFFFFF", borderRadius: 22, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: "#E5E5EA" },
  graphHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginBottom: 10 },
  graphTitle: { fontSize: 14, fontWeight: "800", color: "#09090B" },
  graphSub: { fontSize: 11, fontWeight: "600", color: "#52525B", marginTop: 1 },
  scalePill: { backgroundColor: "#F7F6FA", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: "#E5E5EA" },
  scalePillText: { fontSize: 10, fontWeight: "800", color: "#27272A" },
  inspectorBox: { backgroundColor: "#F7F6FA", borderRadius: 14, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 10, borderWidth: 1, borderColor: "#E5E5EA" },
  inspectorRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  inspectorTitle: { fontSize: 12, fontWeight: "800", color: "#09090B", flex: 1 },
  inspectorPct: { fontSize: 12, fontWeight: "900", color: "#09090B" },
  inspectorSub: { fontSize: 11, fontWeight: "600", color: "#3F3F46", marginTop: 2 },
  chartBody: { position: "relative" },
  yLabel: { position: "absolute", left: 0, fontSize: 9, fontWeight: "700", color: "#71717A" },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  chipBtn: { flex: 1, minWidth: 50, paddingVertical: 6, paddingHorizontal: 4, borderRadius: 12, backgroundColor: "#F7F6FA", borderWidth: 1, borderColor: "#E5E5EA", alignItems: "center" },
  chipBtnActive: { backgroundColor: "#09090B", borderColor: "#09090B" },
  chipCode: { fontSize: 10, fontWeight: "800", color: "#09090B" },
  chipCodeActive: { color: "#FFFFFF" },
  chipVal: { fontSize: 10, fontWeight: "700", color: "#3F3F46", marginTop: 1 },
  chipValActive: { color: "#ECE2FB" },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: "#09090B" },
  sectionMeta: { fontSize: 12, fontWeight: "700", color: "#27272A" },
  examCard: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: "#E5E5EA", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  examCardFocused: { borderColor: "#C8B6F2", backgroundColor: "#FCFAFF" },
  examLeft: { flex: 1, minWidth: 0 },
  examSubject: { fontSize: 14, fontWeight: "800", color: "#09090B" },
  examMeta: { fontSize: 12, fontWeight: "600", color: "#27272A", marginTop: 2 },
  progressTrack: { height: 6, borderRadius: 999, backgroundColor: "#F1F0F6", marginTop: 9, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999, backgroundColor: "#09090B" },
  scorePill: { minWidth: 68, borderRadius: 16, paddingVertical: 9, paddingHorizontal: 10, alignItems: "center", borderWidth: 1, borderColor: "rgba(9,9,11,0.06)" },
  scoreMint: { backgroundColor: "#D8F7E2" },
  scoreCream: { backgroundColor: "#FEF3C7" },
  scorePink: { backgroundColor: "#FCE2E7" },
  scoreMain: { fontSize: 13, fontWeight: "900", color: "#09090B" },
  scoreSub: { fontSize: 11, fontWeight: "700", color: "#18181B", marginTop: 1 },
  emptyCard: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 18, borderWidth: 1, borderColor: "#E5E5EA" },
  emptyText: { fontSize: 13, fontWeight: "700", color: "#18181B", textAlign: "center" },
});