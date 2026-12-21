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

const DAY_ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function normalizeDay(rawDay = "") {
  const clean = String(rawDay).trim();
  if (!clean) return "Thu";
  return clean.slice(0, 3);
}

function getDayShortTag(dayKey) {
  return dayKey === "all" ? "ALL" : String(dayKey).toUpperCase();
}

function InteractiveWeeklyLoadChart({
  slots,
  selectedDay,
  onSelectDay,
  onFocusSlot,
}) {
  const dayCounts = useMemo(() => {
    const map = new Map();
    slots.forEach((s) => {
      const d = normalizeDay(s?.day);
      map.set(d, (map.get(d) || 0) + 1);
    });
    const ordered = DAY_ORDER.filter((d) => map.has(d));
    const extras = Array.from(map.keys()).filter((d) => !DAY_ORDER.includes(d));
    return [...ordered, ...extras].map((day) => ({
      day,
      count: map.get(day) || 0,
    }));
  }, [slots]);

  const maxCount = Math.max(1, ...dayCounts.map((d) => d.count));
  const chartW = 336;
  const chartH = 104;
  const padLeft = 24;
  const padRight = 8;
  const padTop = 10;
  const padBottom = 12;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;
  const y0 = padTop + plotH;

  const count = Math.max(1, dayCounts.length);
  const stepW = plotW / count;
  const barW = Math.min(26, Math.max(14, Math.floor(stepW * 0.48)));

  const bars = dayCounts.map((d, i) => {
    const centerX = padLeft + i * stepW + stepW / 2;
    const h = Math.max(6, (d.count / maxCount) * plotH);
    const y = y0 - h;
    return {
      ...d,
      x: centerX - barW / 2,
      y,
      h,
    };
  });

  const activeDayLabel =
    selectedDay === "all"
      ? `All Days • ${slots.length} total classes`
      : `${selectedDay} • ${
          dayCounts.find((d) => d.day === selectedDay)?.count || 0
        } class${
          (dayCounts.find((d) => d.day === selectedDay)?.count || 0) === 1
            ? ""
            : "es"
        }`;

  return (
    <View style={styles.graphCard}>
      <View style={styles.graphHeader}>
        <View>
          <Text style={styles.graphTitle}>Weekly Class Load</Text>
          <Text style={styles.graphSub}>Tap a day bar to filter schedule</Text>
        </View>
        <View style={styles.loadPill}>
          <Text style={styles.loadPillText}>{activeDayLabel}</Text>
        </View>
      </View>

      <View style={styles.chartBody}>
        <Svg width="100%" height={chartH} viewBox={`0 0 ${chartW} ${chartH}`} preserveAspectRatio="xMidYMid meet">
          <Defs>
            <LinearGradient id="ttBarActive" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#18181B" stopOpacity="1" />
              <Stop offset="100%" stopColor="#3F3F46" stopOpacity="0.92" />
            </LinearGradient>
            <LinearGradient id="ttBarLav" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#CBB5F7" stopOpacity="0.95" />
              <Stop offset="100%" stopColor="#ECE2FB" stopOpacity="0.75" />
            </LinearGradient>
          </Defs>

          <Line
            x1={padLeft}
            y1={padTop}
            x2={chartW - padRight}
            y2={padTop}
            stroke="#F4F4F5"
            strokeWidth={1}
          />
          <Line
            x1={padLeft}
            y1={y0}
            x2={chartW - padRight}
            y2={y0}
            stroke="#E4E4E7"
            strokeWidth={1.2}
          />

          {bars.map((b) => {
            const isSelected = selectedDay === b.day;
            return (
              <Rect
                key={b.day}
                x={b.x}
                y={b.y}
                width={barW}
                height={b.h}
                rx={6}
                fill={isSelected ? "url(#ttBarActive)" : "url(#ttBarLav)"}
                stroke={isSelected ? "#09090B" : "rgba(9,9,11,0.12)"}
                strokeWidth={isSelected ? 1.4 : 1}
              />
            );
          })}
        </Svg>

        <Text style={[styles.yLabel, { top: padTop - 5 }]}>{maxCount}</Text>
        <Text style={[styles.yLabel, { top: y0 - 5 }]}>0</Text>
      </View>

      <View style={styles.chipsRow}>
        {bars.map((b) => {
          const isSelected = selectedDay === b.day;
          return (
            <TouchableOpacity
              key={"day_" + b.day}
              style={[styles.chipBtn, isSelected && styles.chipBtnActive]}
              onPress={() => {
                const nextDay = isSelected ? "all" : b.day;
                onSelectDay(nextDay);
                onFocusSlot(null);
              }}
              activeOpacity={0.8}
            >
              <Text
                style={[styles.chipCode, isSelected && styles.chipCodeActive]}
                numberOfLines={1}
              >
                {getDayShortTag(b.day)}
              </Text>
              <Text style={[styles.chipVal, isSelected && styles.chipValActive]}>
                {b.count}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export default function TimetableScreen({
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
    timetable: [],
  };

  const slots = useMemo(
    () => (Array.isArray(record.timetable) ? record.timetable : []),
    [record.timetable]
  );

  const availableDays = useMemo(() => {
    const set = new Set(slots.map((s) => normalizeDay(s?.day)));
    const ordered = DAY_ORDER.filter((d) => set.has(d));
    const extras = Array.from(set).filter((d) => !DAY_ORDER.includes(d));
    return ["all", ...ordered, ...extras];
  }, [slots]);

  const [selectedDay, setSelectedDay] = useState("all");
  const [focusedId, setFocusedId] = useState(null);

  const filteredSlots = useMemo(() => {
    if (selectedDay === "all") return slots;
    return slots.filter((s) => normalizeDay(s?.day) === selectedDay);
  }, [slots, selectedDay]);

  const activeId = focusedId || filteredSlots[0]?.id || null;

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
      {/* Fixed Top Bar so Back -> Home stays visible while scrolling */}
      <View style={[styles.fixedTopBar, { paddingTop: topBarPadding, paddingHorizontal: isCompactWidth ? 14 : 18 }]}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={goHome}
          activeOpacity={0.82}
        >
          <Text style={styles.backText}>← Home</Text>
        </TouchableOpacity>
        <Text style={styles.screenTag}>Timetable</Text>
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
              viewBox="0 0 400 180"
              preserveAspectRatio="none"
              style={StyleSheet.absoluteFillObject}
            >
              <Defs>
                <LinearGradient id="ttHeroGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#ECE3FC" />
                  <Stop offset="55%" stopColor="#F9F7FD" />
                  <Stop offset="100%" stopColor="#E1F6EA" />
                </LinearGradient>
              </Defs>
              <Rect
                x="0"
                y="0"
                width="400"
                height="180"
                fill="url(#ttHeroGrad)"
              />
            </Svg>

            <View style={styles.heroTop}>
              <View>
                <Text style={styles.heroTitle}>Class Schedule</Text>
                <Text style={styles.heroSub}>
                  {record.rollNo} • {record.semester} • Sec {record.section}
                </Text>
              </View>
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>
                  {filteredSlots.length} Slots
                </Text>
              </View>
            </View>
          </View>

          {slots.length > 0 && (
            <InteractiveWeeklyLoadChart
              slots={slots}
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              onFocusSlot={setFocusedId}
            />
          )}

          {/* Day Filter Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dayStrip}
          >
            {availableDays.map((dayKey) => {
              const active = selectedDay === dayKey;
              return (
                <TouchableOpacity
                  key={dayKey}
                  style={[styles.dayPill, active && styles.dayPillActive]}
                  onPress={() => {
                    setSelectedDay(dayKey);
                    setFocusedId(null);
                  }}
                  activeOpacity={0.82}
                >
                  <Text
                    style={[styles.dayPillText, active && styles.dayPillTextActive]}
                  >
                    {dayKey === "all" ? "All Days" : dayKey}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Connected Timeline Schedule */}
          {filteredSlots.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No classes scheduled</Text>
            </View>
          ) : (
            <View style={styles.timelineWrap}>
              {filteredSlots.map((slot, idx) => {
                const slotId = slot?.id || `slot_${idx}`;
                const isFocused = slotId === activeId;
                const isLast = idx === filteredSlots.length - 1;
                const dayLabel = normalizeDay(slot?.day);
                const cardTint =
                  idx % 3 === 0
                    ? styles.cardLavender
                    : idx % 3 === 1
                    ? styles.cardMint
                    : styles.cardCream;

                return (
                  <View key={slotId} style={styles.timelineRow}>
                    <View style={styles.railCol}>
                      <View
                        style={[
                          styles.railDot,
                          isFocused && styles.railDotActive,
                        ]}
                      />
                      {!isLast && <View style={styles.railStem} />}
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.slotCard,
                        isFocused && styles.slotCardFocused,
                      ]}
                      onPress={() => setFocusedId(slotId)}
                      activeOpacity={0.88}
                    >
                      <View style={styles.slotMain}>
                        <View style={styles.slotBadgeRow}>
                          <View style={[styles.periodTag, cardTint]}>
                            <Text style={styles.periodTagText}>P{idx + 1}</Text>
                          </View>
                          <Text style={styles.slotTime}>
                            {slot?.time || "09:00 AM - 10:00 AM"}
                          </Text>
                        </View>

                        <Text style={styles.slotSubject} numberOfLines={1}>
                          {slot?.subject || "Lecture"}
                        </Text>

                        <Text style={styles.slotMeta} numberOfLines={1}>
                          {slot?.room || "LH-101"}
                          {slot?.faculty ? ` • ${slot.faculty}` : ""}
                        </Text>
                      </View>

                      <View style={styles.dayBox}>
                        <Text style={styles.dayBoxText}>{dayLabel}</Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}
        </Animated.View>
      </ScrollView>

      <UniversalDock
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
    borderBottomWidth: 1,
    borderBottomColor: "rgba(9,9,11,0.05)",
    zIndex: 50,
    elevation: 10,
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
  scroll: { flex: 1, width: "100%", minHeight: 0 },
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 124 },
  heroCard: {
    width: "100%",
    minWidth: 0,
    backgroundColor: "#EFE8FC",
    borderRadius: 28,
    padding: 18,
    marginBottom: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#DDD3F4",
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  heroTitle: {
    fontSize: 25,
    fontWeight: "800",
    color: "#09090B",
    letterSpacing: -0.4,
  },
  heroSub: {
    fontSize: 13,
    fontWeight: "600",
    color: "#18181B",
    marginTop: 4,
  },
  countPill: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E4E4E7",
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#09090B",
  },
  graphCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  graphHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 8,
  },
  graphTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#09090B",
  },
  graphSub: {
    fontSize: 11,
    fontWeight: "600",
    color: "#52525B",
    marginTop: 1,
  },
  loadPill: {
    backgroundColor: "#F3ECFD",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#DDD3F4",
  },
  loadPillText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#09090B",
  },
  chartBody: {
    position: "relative",
  },
  yLabel: {
    position: "absolute",
    left: 0,
    fontSize: 9,
    fontWeight: "700",
    color: "#71717A",
  },
  chipsRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 8,
  },
  chipBtn: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 12,
    backgroundColor: "#F7F6FA",
    borderWidth: 1,
    borderColor: "#E5E5EA",
    alignItems: "center",
  },
  chipBtnActive: {
    backgroundColor: "#09090B",
    borderColor: "#09090B",
  },
  chipCode: {
    fontSize: 10,
    fontWeight: "800",
    color: "#09090B",
  },
  chipCodeActive: {
    color: "#FFFFFF",
  },
  chipVal: {
    fontSize: 10,
    fontWeight: "700",
    color: "#3F3F46",
    marginTop: 1,
  },
  chipValActive: {
    color: "#ECE2FB",
  },
  dayStrip: {
    gap: 8,
    marginBottom: 14,
    paddingLeft: 2,
  },
  dayPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  dayPillActive: {
    backgroundColor: "#ECE2FB",
    borderColor: "#C8B6F2",
  },
  dayPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#18181B",
  },
  dayPillTextActive: {
    color: "#09090B",
    fontWeight: "800",
  },
  timelineWrap: {
    paddingLeft: 2,
  },
  timelineRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  railCol: {
    width: 18,
    alignItems: "center",
    marginRight: 8,
  },
  railDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#D4D4D8",
    marginTop: 24,
  },
  railDotActive: {
    backgroundColor: "#8B5CF6",
  },
  railStem: {
    width: 2,
    flex: 1,
    backgroundColor: "#E4E4E7",
    marginTop: 4,
    marginBottom: 0,
  },
  slotCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E5E5EA",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  slotCardFocused: {
    borderColor: "#C8B6F2",
    backgroundColor: "#FCFAFF",
  },
  slotMain: {
    flex: 1,
  },
  slotBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 5,
  },
  periodTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(9,9,11,0.06)",
  },
  cardLavender: { backgroundColor: "#ECE2FB" },
  cardMint: { backgroundColor: "#D8F7E2" },
  cardCream: { backgroundColor: "#FEF3C7" },
  periodTagText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#09090B",
  },
  slotTime: {
    fontSize: 11,
    fontWeight: "700",
    color: "#27272A",
  },
  slotSubject: {
    fontSize: 14,
    fontWeight: "800",
    color: "#09090B",
  },
  slotMeta: {
    fontSize: 12,
    fontWeight: "600",
    color: "#27272A",
    marginTop: 2,
  },
  dayBox: {
    backgroundColor: "#F7F6FA",
    borderWidth: 1,
    borderColor: "#E5E5EA",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  dayBoxText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#09090B",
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