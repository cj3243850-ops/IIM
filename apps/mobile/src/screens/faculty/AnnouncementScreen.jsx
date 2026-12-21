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
} from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { publishFacultyAnnouncement } from "../../services/portalService";
import { FacultyDock } from "./HomeScreen";
import { USE_NATIVE_DRIVER, useResponsiveLayout } from "../../utils/responsive";

const AUDIENCE_OPTIONS = [
  { key: "ALL", label: "All Campus" },
  { key: "STUDENTS", label: "Students" },
  { key: "PARENTS", label: "Parents" },
];

const TAG_OPTIONS = ["CLASS", "LAB", "EXAM", "GENERAL"];

export default function AnnouncementScreen({
  user,
  facultyStore,
  extraStore,
  onRefreshPortal,
  onNavigateTab,
  onBack,
}) {
  const { topBarPadding, dockBottomClearance, isCompactWidth } = useResponsiveLayout();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState("STUDENTS");
  const [batchScope, setBatchScope] = useState("All Batches");
  const [tag, setTag] = useState("CLASS");
  const [feedback, setFeedback] = useState("");
  const [publishing, setPublishing] = useState(false);

  const publishLockRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const batchOptionsMap = useMemo(() => {
    const map = new Map();
    map.set("All Batches", { departmentCode: "ALL", targetBatch: "ALL", targetSection: "ALL" });
    const classes = Array.isArray(facultyStore?.classes) ? facultyStore.classes : [];
    classes.forEach((c) => {
      const label = `${c.department} • Sem ${c.semester} • ${c.section}`;
      if (!map.has(label)) {
        map.set(label, {
          departmentCode: c.department || "ALL",
          targetBatch: c.batch || "ALL",
          targetSection: String(c.section || "ALL").replace(/^Sec\s+/i, ""),
        });
      }
    });
    return map;
  }, [facultyStore?.classes]);

  const BATCH_OPTIONS = useMemo(() => Array.from(batchOptionsMap.keys()), [batchOptionsMap]);

  const announcements = useMemo(() => {
    return Array.isArray(extraStore?.notifications) ? extraStore.notifications : [];
  }, [extraStore?.notifications]);

  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.spring(slide, { toValue: 0, damping: 18, stiffness: 190, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();
  }, [fade, slide]);

  const goHome = () => {
    if (typeof onBack === "function") onBack();
    else if (typeof onNavigateTab === "function") onNavigateTab("home");
  };

  const publishAnnouncement = async () => {
    if (publishLockRef.current || publishing) return;
    const cleanTitle = title.trim();
    const cleanMessage = message.trim();

    if (!cleanTitle || !cleanMessage) {
      setFeedback("Title aur message dono bharo.");
      return;
    }

    const scope = batchOptionsMap.get(batchScope) || {
      departmentCode: "ALL",
      targetBatch: "ALL",
      targetSection: "ALL",
    };

    publishLockRef.current = true;
    setPublishing(true);
    setFeedback("");

    try {
      await publishFacultyAnnouncement({
        facultyId: facultyStore?.profile?.id || user?.facultyId || user?.id,
        title: `[${tag}] ${cleanTitle}`,
        content: cleanMessage,
        targetAudience: audience,
        departmentCode: scope.departmentCode,
        targetBatch: scope.targetBatch,
        targetSection: scope.targetSection,
        idempotencyKey: `ann_${Date.now()}`,
      });
      await onRefreshPortal?.();
      if (!mountedRef.current) return;
      setTitle("");
      setMessage("");
      setFeedback("Announcement published to ICMS.");
    } catch (err) {
      if (!mountedRef.current) return;
      setFeedback(err?.message || "Announcement publish failed.");
    } finally {
      publishLockRef.current = false;
      if (mountedRef.current) setPublishing(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={[styles.fixedTopBar, { paddingTop: topBarPadding, paddingHorizontal: isCompactWidth ? 14 : 18 }]}>
        <TouchableOpacity style={styles.backBtn} onPress={goHome} activeOpacity={0.82}>
          <Text style={styles.backText}>← Home</Text>
        </TouchableOpacity>
        <Text style={styles.screenTag}>Announcements</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: dockBottomClearance, paddingHorizontal: isCompactWidth ? 14 : 18 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View style={{ opacity: fade, transform: [{ translateY: slide }] }}>
          <View style={styles.heroCard}>
            <Svg width="100%" height="100%" viewBox="0 0 400 160" preserveAspectRatio="none" style={StyleSheet.absoluteFillObject}>
              <Defs>
                <LinearGradient id="annHeroGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#FEF7E0" />
                  <Stop offset="100%" stopColor="#FDE68A" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="400" height="160" fill="url(#annHeroGrad)" />
            </Svg>

            <Text style={styles.heroTitle}>Post Announcement</Text>
            <Text style={styles.heroSub} numberOfLines={1}>
              By {user?.name || "Faculty"} • Broadcast notices
            </Text>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.label}>Audience</Text>
            <View style={styles.pillRow}>
              {AUDIENCE_OPTIONS.map((opt) => {
                const active = audience === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.pill, active && styles.pillActive]}
                    onPress={() => setAudience(opt.key)}
                    activeOpacity={0.82}
                  >
                    <Text style={[styles.pillText, active && styles.pillTextActive]}>{opt.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Class / Batch</Text>
            <View style={styles.pillRow}>
              {BATCH_OPTIONS.map((b) => {
                const active = batchScope === b;
                return (
                  <TouchableOpacity
                    key={b}
                    style={[styles.pill, active && styles.pillActive]}
                    onPress={() => setBatchScope(b)}
                    activeOpacity={0.82}
                  >
                    <Text style={[styles.pillText, active && styles.pillTextActive]}>{b}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Category</Text>
            <View style={styles.pillRow}>
              {TAG_OPTIONS.map((item) => {
                const active = tag === item;
                return (
                  <TouchableOpacity
                    key={item}
                    style={[styles.tagChip, active && styles.tagChipActive]}
                    onPress={() => setTag(item)}
                    activeOpacity={0.82}
                  >
                    <Text style={[styles.tagChipText, active && styles.tagChipTextActive]}>{item}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Title</Text>
            <TextInput
              value={title}
              onChangeText={(v) => {
                setTitle(v);
                if (feedback) setFeedback("");
              }}
              placeholder="e.g. CS301 Lab Rescheduled"
              placeholderTextColor="#71717A"
              style={styles.input}
            />

            <Text style={styles.label}>Message</Text>
            <TextInput
              value={message}
              onChangeText={(v) => {
                setMessage(v);
                if (feedback) setFeedback("");
              }}
              placeholder="Write details for students or faculty..."
              placeholderTextColor="#71717A"
              style={[styles.input, styles.textArea]}
              multiline
              textAlignVertical="top"
            />

            <TouchableOpacity
              style={[styles.publishBtn, publishing && { opacity: 0.65 }]}
              disabled={publishing}
              onPress={publishAnnouncement}
              activeOpacity={0.88}
            >
              <Text style={styles.publishText}>
                {publishing ? "Publishing..." : "Publish Announcement"}
              </Text>
            </TouchableOpacity>

            {feedback ? <Text style={styles.feedbackText}>{feedback}</Text> : null}
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Published Announcements</Text>
            <Text style={styles.sectionMeta}>{announcements.length}</Text>
          </View>

          {announcements.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>Abhi tak koi announcement publish nahi hua.</Text>
            </View>
          ) : (
            announcements.map((item, idx) => (
              <View key={item.id || `ann_${idx}`} style={styles.sentCard}>
                <View style={styles.sentTop}>
                  <Text style={styles.sentTitle} numberOfLines={1}>{item.title}</Text>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{String(item.audience || "all").toUpperCase()}</Text>
                  </View>
                </View>
                <Text style={styles.sentBody} numberOfLines={2}>{item.message}</Text>
                <Text style={styles.sentMeta}>
                  {item.tag || "GENERAL"} • {item.batchScope || "All Batches"} • {item.createdAt || "Recent"}
                </Text>
              </View>
            ))
          )}
        </Animated.View>
      </ScrollView>

      <FacultyDock activeTab="announcement" onNavigateTab={onNavigateTab} onBack={goHome} />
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
  content: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 128 },
  heroCard: { width: "100%", minWidth: 0, backgroundColor: "#FEF7E0", borderRadius: 26, padding: 18, marginBottom: 14, overflow: "hidden", borderWidth: 1, borderColor: "#F3E3AD" },
  heroTitle: { fontSize: 22, fontWeight: "900", color: "#09090B" },
  heroSub: { fontSize: 12, fontWeight: "600", color: "#27272A", marginTop: 3 },
  formCard: { backgroundColor: "#FFFFFF", borderRadius: 22, padding: 16, borderWidth: 1, borderColor: "#E5E5EA", marginBottom: 16 },
  label: { fontSize: 12, fontWeight: "800", color: "#09090B", marginBottom: 7, marginTop: 4 },
  pillRow: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 10 },
  pill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: "#F7F6FA", borderWidth: 1, borderColor: "#E4E4E7" },
  pillActive: { backgroundColor: "#09090B", borderColor: "#09090B" },
  pillText: { fontSize: 12, fontWeight: "700", color: "#18181B" },
  pillTextActive: { color: "#FFFFFF" },
  tagChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: "#ECE2FB" },
  tagChipActive: { backgroundColor: "#D8F7E2" },
  tagChipText: { fontSize: 10, fontWeight: "900", color: "#09090B" },
  tagChipTextActive: { color: "#09090B" },
  input: { backgroundColor: "#F7F6FA", borderWidth: 1, borderColor: "#E4E4E7", borderRadius: 16, paddingHorizontal: 13, paddingVertical: 11, fontSize: 13, color: "#09090B", marginBottom: 10 },
  textArea: { minHeight: 96 },
  publishBtn: { backgroundColor: "#09090B", borderRadius: 18, paddingVertical: 14, alignItems: "center", marginTop: 4 },
  publishText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  feedbackText: { marginTop: 10, fontSize: 12, fontWeight: "700", color: "#18181B", textAlign: "center" },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 9 },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: "#09090B" },
  sectionMeta: { fontSize: 12, fontWeight: "700", color: "#52525B" },
  sentCard: { backgroundColor: "#FEF7E0", borderRadius: 18, padding: 14, marginBottom: 9, borderWidth: 1, borderColor: "#F3E3AD" },
  sentTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  sentTitle: { flex: 1, fontSize: 14, fontWeight: "800", color: "#09090B" },
  badge: { backgroundColor: "#FFFFFF", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  badgeText: { fontSize: 9, fontWeight: "900", color: "#09090B" },
  sentBody: { fontSize: 12, color: "#18181B", marginTop: 4 },
  sentMeta: { fontSize: 10, fontWeight: "700", color: "#52525B", marginTop: 6 },
  emptyCard: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 16, borderWidth: 1, borderColor: "#E5E5EA" },
  emptyText: { fontSize: 12, color: "#52525B", textAlign: "center" },
}); 