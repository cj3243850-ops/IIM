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
import { FacultyDock } from "./HomeScreen";
import { USE_NATIVE_DRIVER, useResponsiveLayout } from "../../utils/responsive";

export default function NotificationScreen({
  user,
  extraStore,
  setExtraStore,
  onMarkRead,
  onNavigateTab,
  onBack,
}) {
  const { topBarPadding, dockBottomClearance, isCompactWidth } = useResponsiveLayout();
  const [filter, setFilter] = useState("all"); // "all" | "unread"

  const notifications = useMemo(
    () => (Array.isArray(extraStore?.notifications) ? extraStore.notifications : []),
    [extraStore?.notifications]
  );

  const unreadCount = notifications.filter(
    (n) => !(n.readByUserIds || []).includes(user?.id)
  ).length;

  const visibleList = useMemo(() => {
    if (filter === "unread") {
      return notifications.filter(
        (n) => !(n.readByUserIds || []).includes(user?.id)
      );
    }
    return notifications;
  }, [notifications, filter, user?.id]);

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

  const handleMarkRead = (notice) => {
    if (!notice?.id || !user?.id) return;
    if (typeof onMarkRead === "function") {
      onMarkRead(notice.id, user.id);
    } else if (typeof setExtraStore === "function") {
      setExtraStore((prev) => {
        const list = Array.isArray(prev?.notifications)
          ? prev.notifications
          : [];
        return {
          ...prev,
          notifications: list.map((item) => {
            if (item.id !== notice.id) return item;
            const ids = Array.isArray(item.readByUserIds)
              ? item.readByUserIds
              : [];
            if (ids.includes(user.id)) return item;
            return { ...item, readByUserIds: [...ids, user.id] };
          }),
        };
      });
    }
  };

  return (
    <View style={styles.root}>
      <View style={[styles.fixedTopBar, { paddingTop: topBarPadding, paddingHorizontal: isCompactWidth ? 14 : 18 }]}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={goHome}
          activeOpacity={0.82}
        >
          <Text style={styles.backText}>← Home</Text>
        </TouchableOpacity>
        <Text style={styles.screenTag}>Notifications</Text>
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
          <View style={styles.filterRow}>
            {[
              { key: "all", label: `All (${notifications.length})` },
              { key: "unread", label: `Unread (${unreadCount})` },
            ].map((pill) => {
              const active = filter === pill.key;
              return (
                <TouchableOpacity
                  key={pill.key}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                  onPress={() => setFilter(pill.key)}
                  activeOpacity={0.82}
                >
                  <Text
                    style={[styles.filterText, active && styles.filterTextActive]}
                  >
                    {pill.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {visibleList.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>Koi notification nahi hai.</Text>
            </View>
          ) : (
            visibleList.map((notice, idx) => {
              const isUnread = !(notice.readByUserIds || []).includes(user?.id);
              return (
                <TouchableOpacity
                  key={notice.id || `nt_${idx}`}
                  style={[styles.noticeCard, isUnread && styles.noticeUnread]}
                  onPress={() => handleMarkRead(notice)}
                  activeOpacity={0.86}
                >
                  <View style={styles.noticeTop}>
                    <Text style={styles.noticeTitle} numberOfLines={1}>
                      {notice.title}
                    </Text>
                    {isUnread && (
                      <View style={styles.unreadDot}>
                        <Text style={styles.unreadText}>NEW</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.noticeBody}>{notice.message}</Text>

                  <Text style={styles.noticeMeta} numberOfLines={1}>
                    {notice.createdByName || "Campus"} •{" "}
                    {notice.createdAt || "Recent"}
                  </Text>
                </TouchableOpacity>
              );
            })
          )}
        </Animated.View>
      </ScrollView>

      <FacultyDock
        activeTab="home"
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
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  filterPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E5EA",
    alignItems: "center",
  },
  filterPillActive: { backgroundColor: "#09090B", borderColor: "#09090B" },
  filterText: { fontSize: 12, fontWeight: "700", color: "#18181B" },
  filterTextActive: { color: "#FFFFFF" },
  noticeCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  noticeUnread: {
    backgroundColor: "#ECE2FB",
    borderColor: "#C8B6F2",
  },
  noticeTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  noticeTitle: { flex: 1, fontSize: 14, fontWeight: "800", color: "#09090B" },
  unreadDot: {
    backgroundColor: "#09090B",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  unreadText: { fontSize: 9, fontWeight: "900", color: "#FFFFFF" },
  noticeBody: { fontSize: 12, color: "#27272A", marginTop: 5 },
  noticeMeta: {
    fontSize: 11,
    fontWeight: "600",
    color: "#52525B",
    marginTop: 7,
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  emptyText: { fontSize: 13, color: "#52525B", textAlign: "center" },
});