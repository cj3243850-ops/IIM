import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet, Animated, Easing } from "react-native";
import Svg, {
  Defs,
  LinearGradient,
  Rect,
  Polygon,
  Circle,
  Stop,
} from "react-native-svg";
import { USE_NATIVE_DRIVER, useResponsiveLayout } from "../utils/responsive";

const STEPS = [
  "Syncing roster",
  "Loading classes",
  "Preparing portal",
];

export default function LoadingScreen({
  durationMs = 1350,
  onFinish,
  steps = STEPS,
}) {
  const { frameWidth, insets, isShortScreen } = useResponsiveLayout();
  const trackWidth = Math.min(220, Math.max(160, Math.round(frameWidth * 0.58)));
  const [stepIdx, setStepIdx] = useState(0);

  const logoOpacity = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.95)).current;
  const orbitSpin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0.85)).current;
  const barScale = useRef(new Animated.Value(0.08)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;

  const stepList = useMemo(
    () => (Array.isArray(steps) && steps.length > 0 ? steps : STEPS),
    [steps]
  );

  useEffect(() => {
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      if (typeof onFinish === "function") onFinish();
    };

    const spinLoop = Animated.loop(
      Animated.timing(orbitSpin, {
        toValue: 1,
        duration: 2800,
        easing: Easing.linear,
        useNativeDriver: USE_NATIVE_DRIVER,
      })
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.08,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(pulse, {
          toValue: 0.92,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );

    spinLoop.start();
    pulseLoop.start();

    const stepIntervalMs = Math.max(260, Math.floor((durationMs - 250) / stepList.length));
    const stepTimer = setInterval(() => {
      setStepIdx((prev) => (prev + 1 < stepList.length ? prev + 1 : prev));
    }, stepIntervalMs);

    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        damping: 15,
        stiffness: 185,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(barScale, {
        toValue: 1,
        duration: Math.max(600, durationMs - 260),
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start(({ finished: ok }) => {
      clearInterval(stepTimer);
      if (!ok) {
        done();
        return;
      }
      Animated.timing(screenOpacity, {
        toValue: 0.08,
        duration: 160,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start(() => done());
    });

    const safetyTimer = setTimeout(done, durationMs + 300);

    return () => {
      clearInterval(stepTimer);
      clearTimeout(safetyTimer);
      spinLoop.stop();
      pulseLoop.stop();
    };
  }, [
    durationMs,
    stepList.length,
    logoOpacity,
    logoScale,
    orbitSpin,
    pulse,
    barScale,
    screenOpacity,
    onFinish,
  ]);

  const spinDeg = orbitSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <Animated.View style={[styles.root, { opacity: screenOpacity }]}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 400 840"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFillObject}
      >
        <Defs>
          <LinearGradient id="splashBase" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#09090B" />
            <Stop offset="50%" stopColor="#120F1C" />
            <Stop offset="100%" stopColor="#090A0F" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="400" height="840" fill="url(#splashBase)" />
      </Svg>

      {/* Subtle ambient glow accents */}
      <Animated.View
        pointerEvents="none"
        style={[styles.glowLavender, { transform: [{ scale: pulse }] }]}
      />
      <Animated.View
        pointerEvents="none"
        style={[styles.glowMint, { transform: [{ scale: pulse }] }]}
      />

      <Animated.View
        style={[
          styles.centerBlock,
          { opacity: logoOpacity, transform: [{ scale: logoScale }] },
        ]}
      >
        <View style={[styles.orbitWrap, isShortScreen && { marginBottom: 12 }]}>
          <Animated.View
            style={[styles.orbitRing, { transform: [{ rotate: spinDeg }] }]}
          >
            <View style={styles.orbitDot} />
          </Animated.View>

          <View style={styles.markBox}>
            <Svg width={42} height={42} viewBox="0 0 24 24" fill="none">
              <Polygon
                points="12,2.5 20.5,7.4 20.5,16.6 12,21.5 3.5,16.6 3.5,7.4"
                fill="#ECE2FB"
                stroke="#FFFFFF"
                strokeWidth={1.6}
                strokeLinejoin="round"
              />
              <Circle cx="12" cy="12" r="3.4" fill="#09090B" />
            </Svg>
          </View>
        </View>

        <Text style={styles.brand}>IMMS</Text>
        <Text style={[styles.statusText, isShortScreen && { marginBottom: 16 }]}>
          {stepList[stepIdx]}
        </Text>

        <View style={[styles.track, { width: trackWidth }]}>
          <Animated.View
            style={[
              styles.fill,
              {
                width: trackWidth,
                transform: [
                  { translateX: -(trackWidth / 2) },
                  { scaleX: barScale },
                  { translateX: trackWidth / 2 },
                ],
              },
            ]}
          />
        </View>
      </Animated.View>

      <Text style={[styles.footerNote, { bottom: Math.max(insets.bottom + 18, 28) }]}>
        CAMPUS PORTAL
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: "100%",
    minHeight: 0,
    backgroundColor: "#09090B",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    position: "relative",
    overflow: "hidden",
  },
  glowLavender: {
    position: "absolute",
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: "rgba(139, 92, 246, 0.14)",
    top: "24%",
    left: "-12%",
  },
  glowMint: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "rgba(74, 222, 128, 0.08)",
    bottom: "24%",
    right: "-14%",
  },
  centerBlock: {
    width: "100%",
    maxWidth: 240,
    alignItems: "center",
    zIndex: 2,
  },
  orbitWrap: {
    width: 104,
    height: 104,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
    position: "relative",
  },
  orbitRing: {
    position: "absolute",
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 1.5,
    borderColor: "rgba(236, 226, 251, 0.24)",
    borderTopColor: "#ECE2FB",
    alignItems: "center",
  },
  orbitDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#D8F7E2",
    marginTop: -3,
  },
  markBox: {
    width: 76,
    height: 76,
    borderRadius: 26,
    backgroundColor: "rgba(255, 255, 255, 0.07)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: 2.2,
  },
  statusText: {
    color: "#A1A1AA",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 6,
    marginBottom: 24,
  },
  track: {
    width: "100%",
    maxWidth: 220,
    height: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    overflow: "hidden",
  },
  fill: {
    width: 220,
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#ECE2FB",
  },
  footerNote: {
    position: "absolute",
    bottom: 36,
    color: "rgba(255, 255, 255, 0.35)",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
  },
});