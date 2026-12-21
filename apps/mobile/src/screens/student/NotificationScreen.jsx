import React, { useEffect, useRef, useState } from "react";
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

export default function NotificationScreen({
  user,
  extraStore,
  setExtraStore,
  onMarkRead,
  onNavigateTab,
  onBack,
}) {
  const { topBarPadding, dockBottomClearance, isCompactWidth } = useResponsiveLayout();
  const [filter, setFilter] = useState("all"); // "all" | "unread" | "read"
  const [localReadIds, setLocalReadIds] = useState([]);

  const rawNotifications = Array.isArray(extraStore?.notifications)
    ? extraStore.notifications
    : [];
  const notifications = rawNotifications.map((item) => {
    const existing = item.readByUserIds || [];
    const merged =
      localReadIds.includes(item.id) && user?.id && !existing.includes(user.id)
        ? [...existing, user.id]
        : existing;
    return { ...item, readByUserIds: merged };
  });

  const unreadCount = notifications.filter(
    (n) => !(n.readByUserIds || []).includes(user?.id)
  ).length;

  const filteredList = notifications.filter((n) => {
    const isRead = (n.readByUserIds || []).includes(user?.id);
    if (filter === "unread") return !isRead;
    if (filter === "read") return isRead;
    return true;
  });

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

  const handleOpenNotice = (item) => {
    const uid = user?.id;
    setLocalReadIds((prev) =>
      prev.includes(item.id) ? prev : [...prev, item.id]
    );

    if (typeof onMarkRead === "function") {
      onMarkRead(item.id, uid);
    }

    if (typeof setExtraStore === "function" && uid) {
      setExtraStore((prev) => {
        if (!prev || typeof prev !== "object") return prev;
        const listKey = Array.isArray(prev.notifications)
          ? "notifications"
          : Array.isArray(prev.items)
          ? "items"
          : null;
        if (!listKey) return prev;
        return {
          ...prev,
          [listKey]: prev[listKey].map((entry) => {
            if (entry.id !== item.id) return entry;
            const currentReaders = entry.readByUserIds || [];
            if (currentReaders.includes(uid)) return entry;
            return { ...entry, readByUserIds: [...currentReaders, uid] };
          }),
        };
      });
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
        <Text style={styles.screenTag}>Alerts</Text>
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
          {/* Header Banner Card */}
          <View style={styles.headerCard}>
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 400 160"
              preserveAspectRatio="none"
              style={StyleSheet.absoluteFillObject}
            >
              <Defs>
                <LinearGradient id="notifHeroGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#ECE3FC" />
                  <Stop offset="55%" stopColor="#F9F7FD" />
                  <Stop offset="100%" stopColor="#FEF7E0" />
                </LinearGradient>
              </Defs>
              <Rect
                x="0"
                y="0"
                width="400"
                height="160"
                fill="url(#notifHeroGrad)"
              />
            </Svg>

            <View style={styles.headerTopRow}>
              <Text style={styles.headerTitle}>Alerts</Text>
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>{unreadCount} Unread</Text>
              </View>
            </View>

            <Text style={styles.headerSub}>
              Campus notices, exam updates & schedule alerts
            </Text>
          </View>

          {/* Filter Pills */}
          <View style={styles.filterRow}>
            {[
              { key: "all", label: `All (${notifications.length})` },
              { key: "unread", label: `Unread (${unreadCount})` },
              {
                key: "read",
                label: `Read (${notifications.length - unreadCount})`,
              },
            ].map((tab) => {
              const active = filter === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                  onPress={() => setFilter(tab.key)}
                  activeOpacity={0.82}
                >
                  <Text
                    style={[
                      styles.filterText,
                      active && styles.filterTextActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Notifications List */}
          {filteredList.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No alerts in this view</Text>
            </View>
          ) : (
            filteredList.map((item, idx) => {
              const isRead = (item.readByUserIds || []).includes(user?.id);
              const toneStyle = !isRead
                ? styles.cardUnreadCream
                : idx % 2 === 0
                ? styles.cardMint
                : styles.cardLavender;

              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.noticeCard, toneStyle]}
                  onPress={() => handleOpenNotice(item)}
                  activeOpacity={0.86}
                >
                  <View style={styles.noticeTop}>
                    <View style={styles.titleWrap}>
                      {!isRead && <View style={styles.unreadDot} />}
                      <Text style={styles.noticeTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                    </View>
                    {item.date ? (
                      <Text style={styles.noticeDate}>{item.date}</Text>
                    ) : null}
                  </View>

                  <Text style={styles.noticeMessage}>{item.message}</Text>

                  <View style={styles.noticeFooter}>
                    <Text style={styles.noticeMeta}>
                      {item.sender || "ICMS Office"}
                    </Text>
                    <Text style={styles.readState}>
                      {isRead ? "Read" : "Tap to mark read"}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </Animated.View>
      </ScrollView>

      <UniversalDock
        activeTab="notification"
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
  headerCard: {
    width: "100%",
    minWidth: 0,
    backgroundColor: "#EFE8FC",
    borderRadius: 26,
    padding: 18,
    marginBottom: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#DDD3F4",
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  headerTitle: {
    fontSize: 25,
    fontWeight: "800",
    color: "#09090B",
    letterSpacing: -0.4,
  },
  countPill: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E4E4E7",
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#09090B",
  },
  headerSub: {
    fontSize: 13,
    fontWeight: "600",
    color: "#18181B",
    marginTop: 5,
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E5EA",
    alignItems: "center",
  },
  filterPillActive: {
    backgroundColor: "#ECE2FB",
    borderColor: "#C8B6F2",
  },
  filterText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#18181B",
  },
  filterTextActive: {
    color: "#09090B",
    fontWeight: "800",
  },
  noticeCard: {
    borderRadius: 20,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(9,9,11,0.07)",
  },
  cardUnreadCream: { backgroundColor: "#FEF7E0" },
  cardMint: { backgroundColor: "#E8FAF0" },
  cardLavender: { backgroundColor: "#F3ECFD" },
  noticeTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 6,
  },
  titleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#09090B",
  },
  noticeTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#09090B",
    flex: 1,
  },
  noticeDate: {
    fontSize: 11,
    fontWeight: "700",
    color: "#27272A",
  },
  noticeMessage: {
    fontSize: 13,
    fontWeight: "500",
    color: "#18181B",
    lineHeight: 18,
  },
  noticeFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
  },
  noticeMeta: {
    fontSize: 11,
    fontWeight: "700",
    color: "#27272A",
  },
  readState: {
    fontSize: 11,
    fontWeight: "800",
    color: "#09090B",
  },
  emptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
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