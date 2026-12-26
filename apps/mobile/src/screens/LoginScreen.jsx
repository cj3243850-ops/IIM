import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Animated,
  Easing,
  useWindowDimensions,
} from "react-native";
import Svg, {
  Path,
  Circle,
  Rect,
  Ellipse,
  Defs,
  ClipPath,
  LinearGradient,
  RadialGradient,
  Stop,
} from "react-native-svg";
import { formatLoginTime } from "../services/portalService";
import { USE_NATIVE_DRIVER, useResponsiveLayout } from "../utils/responsive";

const FlowSvgRect = React.forwardRef(({ collapsable: _collapsable, ...props }, ref) => (
  <Rect ref={ref} {...props} />
));

const AnimatedSvgRect =
  Platform.OS === "web"
    ? Animated.createAnimatedComponent(FlowSvgRect)
    : Animated.createAnimatedComponent(Rect);

const ORGANIC_PANEL_PATH =
  "M 0 56 " +
  "C 0 18, 28 0, 74 0 " +
  "L 316 0 " +
  "C 362 0, 390 18, 390 56 " +
  "L 390 388 " +
  "C 390 416, 368 426, 334 424 " +
  "C 290 421, 258 358, 195 358 " +
  "C 132 358, 100 421, 56 424 " +
  "C 22 426, 0 416, 0 388 " +
  "Z";

const BOTTOM_DOME_BUTTON_PATH =
  "M 0 426 " +
  "L 0 388 " +
  "C 0 416, 22 426, 56 424 " +
  "C 100 421, 132 358, 195 358 " +
  "C 258 358, 290 421, 334 424 " +
  "C 368 426, 390 416, 390 388 " +
  "L 390 426 Z";

const BOTTOM_DOME_RIM_PATH =
  "M 0 388 " +
  "C 0 416, 22 426, 56 424 " +
  "C 100 421, 132 358, 195 358 " +
  "C 258 358, 290 421, 334 424 " +
  "C 368 426, 390 416, 390 388";

function StudentAvatar({ style }) {
  return (
    <View style={[styles.avatarCircle, styles.studentCircle, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 80 80">
        <Path d="M 10 80 C 12 58, 26 52, 40 52 C 54 52, 68 58, 70 80 Z" fill="#4DB8A8" />
        <Ellipse cx="40" cy="51" rx="6" ry="5" fill="#E3B193" />
        <Circle cx="20" cy="38" r="5" fill="#DFAA8B" />
        <Circle cx="60" cy="38" r="5" fill="#DFAA8B" />
        <Path
          d="M 21 31 C 21 19, 59 19, 59 31 L 59 36 C 59 45, 50 51, 40 51 C 30 51, 21 45, 21 36 Z"
          fill="#F4C7AA"
        />
        <Path
          d="M 19 32 C 16 14, 30 6, 43 9 C 52 5, 64 13, 61 32 C 57 22, 48 18, 40 21 C 32 17, 23 22, 19 32 Z"
          fill="#633C28"
        />
        <Path d="M 28 11 C 31 5, 38 6, 39 12 Z" fill="#633C28" />
        <Path d="M 41 10 C 46 5, 52 8, 51 14 Z" fill="#633C28" />
        <Ellipse cx="29" cy="41" rx="3.2" ry="1.8" fill="#F29CB0" opacity={0.45} />
        <Ellipse cx="51" cy="41" rx="3.2" ry="1.8" fill="#F29CB0" opacity={0.45} />
        <Circle cx="33" cy="36" r="3" fill="#171717" />
        <Circle cx="47" cy="36" r="3" fill="#171717" />
        <Circle cx="32" cy="34.9" r="1.1" fill="#FFFFFF" />
        <Circle cx="46" cy="34.9" r="1.1" fill="#FFFFFF" />
        <Path
          d="M 35 43 Q 40 47 45 43"
          stroke="#6B3E2E"
          strokeWidth={2.2}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </View>
  );
}

function ParentAvatar({ style }) {
  return (
    <View style={[styles.avatarCircle, styles.parentCircle, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 80 80">
        <Path d="M 10 80 C 12 58, 26 52, 40 52 C 54 52, 68 58, 70 80 Z" fill="#FFFFFF" />
        <Path d="M 26 53 L 40 62 L 54 53 Z" fill="#F59E0B" />
        <Ellipse cx="40" cy="51" rx="6" ry="5" fill="#E3B193" />
        <Circle cx="20" cy="38" r="5" fill="#DFAA8B" />
        <Circle cx="60" cy="38" r="5" fill="#DFAA8B" />
        <Path
          d="M 21 31 C 21 19, 59 19, 59 31 L 59 36 C 59 45, 50 51, 40 51 C 30 51, 21 45, 21 36 Z"
          fill="#F4C7AA"
        />
        <Path d="M 20 29 C 20 12, 60 12, 60 29 Z" fill="#F5A623" />
        <Path d="M 22 25 L 62 25 L 62 30.5 L 22 30.5 Z" fill="#D98218" />
        <Ellipse cx="29" cy="41" rx="3.2" ry="1.8" fill="#F29CB0" opacity={0.4} />
        <Ellipse cx="51" cy="41" rx="3.2" ry="1.8" fill="#F29CB0" opacity={0.4} />
        <Circle cx="33" cy="36" r="2.9" fill="#171717" />
        <Circle cx="47" cy="36" r="2.9" fill="#171717" />
        <Circle cx="32" cy="34.9" r="1" fill="#FFFFFF" />
        <Circle cx="46" cy="34.9" r="1" fill="#FFFFFF" />
        <Path
          d="M 35 43 Q 40 46.5 45 43"
          stroke="#6B3E2E"
          strokeWidth={2.1}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </View>
  );
}

function FacultyAvatar({ style }) {
  return (
    <View style={[styles.avatarCircle, styles.facultyCircle, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 80 80">
        <Path d="M 16 32 C 14 54, 22 66, 40 66 C 58 66, 66 54, 64 32 Z" fill="#4A2E1B" />
        <Circle cx="40" cy="11" r="7.5" fill="#4A2E1B" />
        <Path d="M 12 80 C 14 59, 27 53, 40 53 C 53 53, 66 59, 68 80 Z" fill="#F59E0B" />
        <Ellipse cx="40" cy="51" rx="6" ry="5" fill="#E3B193" />
        <Path
          d="M 22 31 C 22 19, 58 19, 58 31 L 58 36 C 58 45, 49 51, 40 51 C 31 51, 22 45, 22 36 Z"
          fill="#4A2E1B"
        />
        <Path
          d="M 20 34 C 19 15, 61 15, 60 34 C 54 24, 46 21, 40 25 C 34 21, 26 24, 20 34 Z"
          fill="#4A2E1B"
        />
        <Ellipse cx="29" cy="41" rx="3.2" ry="1.8" fill="#F29CB0" opacity={0.45} />
        <Ellipse cx="51" cy="41" rx="3.2" ry="1.8" fill="#F29CB0" opacity={0.45} />
        <Circle cx="33" cy="36" r="2.9" fill="#171717" />
        <Circle cx="47" cy="36" r="2.9" fill="#171717" />
        <Circle cx="32" cy="34.9" r="1" fill="#FFFFFF" />
        <Circle cx="46" cy="34.9" r="1" fill="#FFFFFF" />
        <Path
          d="M 35.5 43 Q 40 46.5 44.5 43"
          stroke="#6B3E2E"
          strokeWidth={2.1}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </View>
  );
}

export default function LoginScreen({
  onLogin,
  onRegister,
  sessionState,
  onRemoveSavedAccount,
}) {
  const { frameWidth, height, insets, isShortScreen, isCompactWidth } = useResponsiveLayout();
  const [mode, setMode] = useState("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const submitLockRef = useRef(false);

  const savedAccounts = Array.isArray(sessionState?.savedAccounts)
    ? sessionState.savedAccounts
    : [];

  const filteredSuggestions = savedAccounts.filter((acc) => {
    const q = email.trim().toLowerCase();
    if (!q) return true;
    return (
      (acc.email || "").toLowerCase().includes(q) ||
      (acc.name || "").toLowerCase().includes(q)
    );
  });

  const heroFade = useRef(new Animated.Value(0)).current;
  const heroSlide = useRef(new Animated.Value(-14)).current;
  const sheetSlide = useRef(new Animated.Value(40)).current;
  const floatA = useRef(new Animated.Value(0)).current;
  const floatB = useRef(new Animated.Value(0)).current;
  const flowWave = useRef(new Animated.Value(0)).current;
  const formFade = useRef(new Animated.Value(1)).current;
  const actionScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(heroFade, {
        toValue: 1,
        duration: 480,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(heroSlide, {
        toValue: 0,
        duration: 480,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.spring(sheetSlide, {
        toValue: 0,
        friction: 9,
        tension: 60,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(floatA, {
          toValue: 1,
          duration: 2500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(floatA, {
          toValue: 0,
          duration: 2500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(floatB, {
          toValue: 1,
          duration: 3000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(floatB, {
          toValue: 0,
          duration: 3000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    ).start();

    const flowLoop = Animated.loop(
      Animated.timing(flowWave, {
        toValue: 1,
        duration: 2800,
        easing: Easing.linear,
        useNativeDriver: false,
      })
    );
    flowLoop.start();
    return () => flowLoop.stop();
  }, [heroFade, heroSlide, sheetSlide, floatA, floatB, flowWave]);

  const setAuthMode = (nextMode) => {
    if (nextMode === mode) return;
    Animated.timing(formFade, {
      toValue: 0,
      duration: 110,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start(() => {
      setError("");
      setInfo("");
      setMode(nextMode);
      Animated.timing(formFade, {
        toValue: 1,
        duration: 200,
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start();
    });
  };

  const handleSubmit = async () => {
    if (submitLockRef.current || submitting) return;

    Animated.sequence([
      Animated.spring(actionScale, {
        toValue: 0.94,
        speed: 45,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.spring(actionScale, {
        toValue: 1,
        speed: 30,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();

    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password;

    if (mode === "signin") {
      if (!cleanEmail || !cleanPass) {
        setError("Fill the email & password.");
        return;
      }

      setError("");
      setInfo("");
      submitLockRef.current = true;
      setSubmitting(true);
      try {
        await onLogin?.({ email: cleanEmail, password: cleanPass });
      } catch (err) {
        setError(err?.message || "Invalid credentials or backend unreachable.");
      } finally {
        submitLockRef.current = false;
        setSubmitting(false);
      }
      return;
    }

    const cleanName = name.trim();
    if (!cleanName || !cleanEmail || !cleanPass) {
      setError("Name, email aur password fill karo.");
      return;
    }
    if (!cleanEmail.includes("@")) {
      setError("Valid email daalo.");
      return;
    }

    setError("");
    setInfo("");

    if (typeof onRegister === "function") {
      submitLockRef.current = true;
      setSubmitting(true);
      try {
        await onRegister({ name: cleanName, email: cleanEmail, password: cleanPass });
      } catch (err) {
        setError(err?.message || "Account provisioning is managed by ICMS Admin.");
      } finally {
        submitLockRef.current = false;
        setSubmitting(false);
      }
    } else {
      setError("Account registration is managed by ICMS Admin. Sign in with your campus email.");
    }
  };

  const handlePickSuggestion = (acc) => {
    const accEmail = (acc.email || "").trim().toLowerCase();
    setEmail(accEmail);
    setPassword("");
    setEmailFocused(false);
    setError("");
    setInfo("Saved email filled. Enter password to sign in.");
  };

  const w = Math.max(320, frameWidth || 390);
  const driftA = floatA.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });
  const driftB = floatB.interpolate({ inputRange: [0, 1], outputRange: [0, 6] });
  const flowBeamX = flowWave.interpolate({
    inputRange: [0, 1],
    outputRange: [-150, w + 90],
  });

  const heroMinHeight = isShortScreen
    ? Math.max(200, Math.round(height * 0.29))
    : Math.min(370, Math.round(height * 0.41));
  const heroPaddingTop = Math.max(insets.top + 10, isShortScreen ? 18 : 34);
  const panelMinHeight = isShortScreen ? 344 : 404;

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar barStyle="dark-content" backgroundColor="#EFEAF8" />

      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 390 844"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFillObject}
      >
        <Defs>
          <LinearGradient id="topGlassBg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#EAE1FA" />
            <Stop offset="48%" stopColor="#F5F3FA" />
            <Stop offset="100%" stopColor="#DFF5EA" />
          </LinearGradient>
          <RadialGradient id="topLavenderBloom" cx="15%" cy="18%" r="60%">
            <Stop offset="0%" stopColor="#D8C3F8" stopOpacity="0.65" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="topMintBloom" cx="88%" cy="32%" r="58%">
            <Stop offset="0%" stopColor="#BCEFD2" stopOpacity="0.62" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="topSmokedVignette" cx="50%" cy="68%" r="65%">
            <Stop offset="0%" stopColor="#262432" stopOpacity="0.09" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="390" height="844" fill="url(#topGlassBg)" />
        <Rect x="0" y="0" width="390" height="844" fill="url(#topLavenderBloom)" />
        <Rect x="0" y="0" width="390" height="844" fill="url(#topMintBloom)" />
        <Rect x="0" y="0" width="390" height="844" fill="url(#topSmokedVignette)" />
      </Svg>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 0) },
        ]}
        bounces={false}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[
            styles.hero,
            {
              minHeight: heroMinHeight,
              paddingTop: heroPaddingTop,
              paddingBottom: isShortScreen ? 12 : 20,
              paddingHorizontal: isCompactWidth ? 18 : 24,
              opacity: heroFade,
              transform: [{ translateY: heroSlide }],
            },
          ]}
        >
          <Animated.View
            style={[styles.deco, styles.lavenderLeft, { transform: [{ translateY: driftB }] }]}
          />
          <Animated.View
            style={[styles.deco, styles.mintTopRight, { transform: [{ translateY: driftA }] }]}
          />
          <Animated.View
            style={[styles.deco, styles.mintSmallDot, { transform: [{ translateY: driftB }] }]}
          />
          <Animated.View
            style={[styles.deco, styles.whiteDotLeft, { transform: [{ translateY: driftA }] }]}
          />
          <View style={[styles.deco, styles.whitePillLeft]} />
          <Animated.View
            style={[styles.deco, styles.yellowRight, { transform: [{ translateY: driftA }] }]}
          />

          <Animated.View
            style={[
              styles.cluster,
              isShortScreen && { marginBottom: 10, transform: [{ translateY: driftA }, { scale: 0.84 }] },
              !isShortScreen && { transform: [{ translateY: driftA }] },
            ]}
          >
            <StudentAvatar style={styles.studentPos} />
            <ParentAvatar style={styles.parentPos} />
            <FacultyAvatar style={styles.facultyPos} />

            <View style={styles.badge}>
              <Text style={styles.badgeText}>ICMS</Text>
            </View>
          </Animated.View>

          <Text
            style={[
              styles.heading,
              isShortScreen && { fontSize: 28, lineHeight: 33 },
            ]}
          >
            {mode === "signin" ? "Let's get you\nsigned in!" : "Create your\nICMS account"}
          </Text>
        </Animated.View>

        <Animated.View
          style={[styles.panelWrapper, { transform: [{ translateY: sheetSlide }] }]}
        >
          <View style={[styles.panelContainer, { minHeight: panelMinHeight }]}>
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 390 426"
              preserveAspectRatio="none"
              style={StyleSheet.absoluteFillObject}
            >
              <Defs>
                <ClipPath id="domeFlowClip">
                  <Path d={BOTTOM_DOME_BUTTON_PATH} />
                </ClipPath>
                <LinearGradient id="smokedPanelBase" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#E5DCF7" stopOpacity="0.88" />
                  <Stop offset="48%" stopColor="#ECEAF2" stopOpacity="0.78" />
                  <Stop offset="100%" stopColor="#D8F7E2" stopOpacity="0.88" />
                </LinearGradient>
                <RadialGradient id="smokedTopBloom" cx="18%" cy="14%" r="72%">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.76" />
                  <Stop offset="55%" stopColor="#DFCEF8" stopOpacity="0.34" />
                  <Stop offset="100%" stopColor="#18181E" stopOpacity="0.08" />
                </RadialGradient>
                <RadialGradient id="smokedDepthBloom" cx="84%" cy="76%" r="68%">
                  <Stop offset="0%" stopColor="#26252F" stopOpacity="0.18" />
                  <Stop offset="58%" stopColor="#C8F5D4" stopOpacity="0.36" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </RadialGradient>
                <LinearGradient id="blackGlassDomeGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#15151C" stopOpacity="0.96" />
                  <Stop offset="50%" stopColor="#282633" stopOpacity="0.94" />
                  <Stop offset="100%" stopColor="#101015" stopOpacity="0.98" />
                </LinearGradient>
                <LinearGradient id="blackGlassShine" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.32" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </LinearGradient>
              </Defs>

              <Path
                d={ORGANIC_PANEL_PATH}
                fill="url(#smokedPanelBase)"
                stroke="rgba(255, 255, 255, 0.9)"
                strokeWidth={1.6}
              />
              <Path d={ORGANIC_PANEL_PATH} fill="url(#smokedTopBloom)" />
              <Path d={ORGANIC_PANEL_PATH} fill="url(#smokedDepthBloom)" />

              <Path
                d="M 24 22 L 106 22 L 50 184 L -28 184 Z"
                fill="rgba(255, 255, 255, 0.22)"
              />
              <Path
                d="M 126 22 L 154 22 L 98 184 L 70 184 Z"
                fill="rgba(24, 24, 30, 0.05)"
              />

              <Path d={BOTTOM_DOME_BUTTON_PATH} fill="url(#blackGlassDomeGrad)" />

              <AnimatedSvgRect
                x={flowBeamX}
                y={354}
                width={140}
                height={74}
                rx={36}
                fill="url(#blackGlassShine)"
                clipPath="url(#domeFlowClip)"
              />

              <Path
                d={BOTTOM_DOME_RIM_PATH}
                fill="none"
                stroke="rgba(255, 255, 255, 0.65)"
                strokeWidth={1.4}
              />
            </Svg>

            <View pointerEvents="none" style={styles.kaachRimTop} />

            <Animated.View style={[styles.panelContent, { opacity: formFade }]}>
              <View style={styles.modeSegmentedBar}>
                <TouchableOpacity
                  onPress={() => setAuthMode("signin")}
                  activeOpacity={0.8}
                  style={[
                    styles.modePill,
                    mode === "signin" && styles.modePillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.modePillText,
                      mode === "signin" && styles.modePillTextActive,
                    ]}
                  >
                    Sign In
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setAuthMode("signup")}
                  activeOpacity={0.8}
                  style={[
                    styles.modePill,
                    mode === "signup" && styles.modePillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.modePillText,
                      mode === "signup" && styles.modePillTextActive,
                    ]}
                  >
                    Create Account
                  </Text>
                </TouchableOpacity>
              </View>

              {mode === "signin" && savedAccounts.length > 0 && (
                <View style={styles.recentStripWrap}>
                  <Text style={styles.recentLabel}>Recent Logins</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.recentChipsRow}
                  >
                    {savedAccounts.slice(0, 5).map((acc) => (
                      <TouchableOpacity
                        key={acc.email}
                        style={styles.recentChip}
                        onPress={() => handlePickSuggestion(acc)}
                        activeOpacity={0.78}
                      >
                        <View style={styles.recentChipAvatar}>
                          <Text style={styles.recentChipAvatarText}>
                            {(acc.name || acc.email || "U").charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        <View style={styles.recentChipTextCol}>
                          <Text style={styles.recentChipName} numberOfLines={1}>
                            {acc.name || acc.email.split("@")[0]}
                          </Text>
                          <Text style={styles.recentChipEmail} numberOfLines={1}>
                            {acc.email}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => onRemoveSavedAccount?.(acc.email)}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        >
                          <Text style={styles.recentChipClose}>✕</Text>
                        </TouchableOpacity>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}

              {mode === "signup" && (
                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.input}
                    placeholder="Full name"
                    placeholderTextColor="#5A5769"
                    value={name}
                    onChangeText={(v) => {
                      setName(v);
                      if (error) setError("");
                    }}
                  />
                </View>
              )}

              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, emailFocused && styles.inputFocused]}
                  placeholder="Email"
                  placeholderTextColor="#5A5769"
                  value={email}
                  onFocus={() => setEmailFocused(true)}
                  onBlur={() => setTimeout(() => setEmailFocused(false), 150)}
                  onChangeText={(v) => {
                    setEmail(v);
                    if (error) setError("");
                  }}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />

                {mode === "signin" &&
                  (emailFocused || email.trim().length > 0) &&
                  filteredSuggestions.length > 0 && (
                    <View style={styles.inlineSuggestBox}>
                      {filteredSuggestions.slice(0, 3).map((acc) => (
                        <View key={acc.email} style={styles.suggestItem}>
                          <TouchableOpacity
                            style={styles.suggestTap}
                            onPress={() => handlePickSuggestion(acc)}
                            activeOpacity={0.75}
                          >
                            <View style={styles.suggestAvatar}>
                              <Text style={styles.suggestAvatarText}>
                                {(acc.name || "U").charAt(0).toUpperCase()}
                              </Text>
                            </View>
                            <View style={styles.suggestTextWrap}>
                              <Text style={styles.suggestEmail} numberOfLines={1}>
                                {acc.email}
                              </Text>
                              <Text style={styles.suggestSub} numberOfLines={1}>
                                {acc.name} • {acc.role || "user"} • {acc.loginCount || 1}x
                                {acc.lastLoginAt && typeof formatLoginTime === "function"
                                  ? ` • ${formatLoginTime(acc.lastLoginAt)}`
                                  : ""}
                              </Text>
                            </View>
                          </TouchableOpacity>

                          <TouchableOpacity
                            onPress={() => onRemoveSavedAccount?.(acc.email)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Text style={styles.suggestDismiss}>✕</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  )}
              </View>

              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, styles.passwordInput]}
                  placeholder="Password"
                  placeholderTextColor="#5A5769"
                  value={password}
                  onChangeText={(v) => {
                    setPassword(v);
                    if (error) setError("");
                  }}
                  secureTextEntry={!showPassword}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((prev) => !prev)}
                  activeOpacity={0.7}
                  style={styles.showBtn}
                >
                  <Text style={styles.showText}>{showPassword ? "Hide" : "Show"}</Text>
                </TouchableOpacity>
              </View>

              {error ? <Text style={styles.errorText}>{error}</Text> : null}
              {info ? <Text style={styles.infoText}>{info}</Text> : null}

              {mode === "signin" && (
                <TouchableOpacity
                  onPress={() => {
                    setError("");
                    setInfo(
                      email.trim()
                        ? `Reset option ready for ${email.trim()}`
                        : "Enter your email to reset password."
                    );
                  }}
                  activeOpacity={0.7}
                  style={styles.forgotBtn}
                >
                  <Text style={styles.forgotText}>Forgot password?</Text>
                </TouchableOpacity>
              )}

              <View style={[styles.bottomSpacer, { height: isShortScreen ? 74 : 78 }]} />
            </Animated.View>
          </View>

          <Animated.View
            style={[
              styles.bottomActionWrap,
              { bottom: isShortScreen ? 15 : 18, transform: [{ scale: actionScale }] },
            ]}
          >
            <TouchableOpacity
              onPress={handleSubmit}
              activeOpacity={0.82}
              disabled={submitting}
              style={[styles.bottomAction, submitting && { opacity: 0.72 }]}
            >
              <Text style={styles.bottomActionText}>
                {submitting
                  ? mode === "signin"
                    ? "Signing In..."
                    : "Please wait..."
                  : mode === "signin"
                  ? "Sign In"
                  : "Create Account"}
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: "100%", minHeight: 0, backgroundColor: "#EFEAF8" },
  scroll: { flex: 1, width: "100%", minHeight: 0 },
  scrollContent: { flexGrow: 1, justifyContent: "space-between", width: "100%" },
  hero: {
    flex: 1,
    minHeight: 370,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingTop: 54,
    paddingBottom: 24,
    position: "relative",
    overflow: "hidden",
    backgroundColor: "transparent",
  },
  cluster: {
    width: 236,
    height: 184,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  avatarCircle: {
    position: "absolute",
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  studentCircle: { backgroundColor: "#F9D5DA" },
  parentCircle: { backgroundColor: "#E6D9F8" },
  facultyCircle: { backgroundColor: "#C8F5D4" },
  studentPos: { width: 94, height: 94, borderRadius: 47, top: 2, left: 14 },
  parentPos: { width: 76, height: 76, borderRadius: 38, top: 10, right: 18 },
  facultyPos: { width: 74, height: 74, borderRadius: 37, bottom: 2, left: 82 },
  badge: {
    backgroundColor: "#18181E",
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.2,
    borderColor: "rgba(255,255,255,0.45)",
    zIndex: 10,
    marginTop: 8,
    marginLeft: 10,
    transform: [{ rotate: "-10deg" }],
  },
  badgeText: { color: "#FFFFFF", fontSize: 13, fontWeight: "800", letterSpacing: 0.7 },
  heading: {
    color: "#14141A",
    fontSize: 34,
    fontWeight: "800",
    textAlign: "center",
    lineHeight: 40,
    letterSpacing: -0.5,
  },
  panelWrapper: { position: "relative", width: "100%" },
  panelContainer: {
    width: "100%",
    minHeight: 416,
    position: "relative",
    backgroundColor: "transparent",
    overflow: "hidden",
  },
  kaachRimTop: {
    position: "absolute",
    top: 1,
    left: 68,
    right: 68,
    height: 2,
    borderRadius: 999,
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    zIndex: 4,
  },
  panelContent: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 14, zIndex: 5 },
  modeSegmentedBar: {
    flexDirection: "row",
    alignSelf: "center",
    backgroundColor: "rgba(255, 255, 255, 0.45)",
    borderRadius: 999,
    padding: 3,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.88)",
    marginBottom: 14,
  },
  modePill: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 999,
  },
  modePillActive: {
    backgroundColor: "#18181E",
  },
  modePillText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#3D3A4C",
  },
  modePillTextActive: {
    color: "#FFFFFF",
  },
  recentStripWrap: { marginBottom: 12 },
  recentLabel: { fontSize: 11, fontWeight: "700", color: "#3D3A4C", marginBottom: 6, paddingLeft: 4 },
  recentChipsRow: { gap: 8, paddingRight: 6 },
  recentChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.56)",
    borderWidth: 1.2,
    borderColor: "rgba(255, 255, 255, 0.9)",
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 10,
    maxWidth: 205,
    gap: 7,
  },
  recentChipAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#1C1B24",
    alignItems: "center",
    justifyContent: "center",
  },
  recentChipAvatarText: { fontSize: 11, fontWeight: "800", color: "#FFFFFF" },
  recentChipTextCol: { flexShrink: 1, minWidth: 0 },
  recentChipName: { fontSize: 12, fontWeight: "700", color: "#14141A" },
  recentChipEmail: { fontSize: 10, color: "#4D4A5C" },
  recentChipClose: { fontSize: 11, color: "#5A5769", paddingLeft: 2 },
  inputRow: { position: "relative", marginBottom: 12 },
  input: {
    backgroundColor: "rgba(255, 255, 255, 0.5)",
    borderRadius: 999,
    borderWidth: 1.4,
    borderColor: "rgba(255, 255, 255, 0.9)",
    paddingHorizontal: 20,
    paddingVertical: 14,
    fontSize: 15,
    color: "#14141A",
  },
  inputFocused: { borderColor: "#18181E", backgroundColor: "rgba(255, 255, 255, 0.8)" },
  inlineSuggestBox: {
    marginTop: 6,
    backgroundColor: "rgba(250, 248, 255, 0.92)",
    borderRadius: 18,
    borderWidth: 1.3,
    borderColor: "rgba(255, 255, 255, 0.95)",
    paddingVertical: 4,
    paddingHorizontal: 8,
    shadowColor: "#14141A",
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  suggestItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(24, 24, 30, 0.08)",
  },
  suggestTap: { flexDirection: "row", alignItems: "center", flex: 1, gap: 10 },
  suggestAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#18181E",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
  suggestAvatarText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  suggestTextWrap: { flex: 1, minWidth: 0 },
  suggestEmail: { fontSize: 13, fontWeight: "700", color: "#14141A" },
  suggestSub: { fontSize: 11, color: "#4D4A5C", marginTop: 1 },
  suggestDismiss: { fontSize: 12, color: "#5A5769", paddingLeft: 8 },
  passwordInput: { paddingRight: 72 },
  showBtn: { position: "absolute", right: 18, top: 0, bottom: 0, justifyContent: "center" },
  showText: { fontSize: 13, fontWeight: "700", color: "#2B2936" },
  errorText: { color: "#DC2626", fontSize: 12, textAlign: "center", marginBottom: 4 },
  infoText: { color: "#2B2936", fontSize: 12, textAlign: "center", marginBottom: 4 },
  forgotBtn: { alignSelf: "center", marginTop: 6 },
  forgotText: { fontSize: 13, fontWeight: "700", color: "#14141A" },
  bottomSpacer: { height: 76 },
  bottomActionWrap: { position: "absolute", bottom: 18, left: 0, right: 0, alignItems: "center", zIndex: 20 },
  bottomAction: { paddingHorizontal: 34, paddingVertical: 8 },
  bottomActionText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800", letterSpacing: 0.4 },
  deco: { position: "absolute", borderRadius: 999 },
  lavenderLeft: { width: 24, height: 24, backgroundColor: "#E4D4F8", top: 122, left: -10 },
  mintTopRight: { width: 36, height: 36, backgroundColor: "#C8F5D4", top: 32, right: -12 },
  mintSmallDot: { width: 14, height: 14, backgroundColor: "#C8F5D4", top: 82, right: 54 },
  whiteDotLeft: { width: 10, height: 10, backgroundColor: "#ECE6F7", top: 218, left: 28 },
  whitePillLeft: {
    width: 30,
    height: 44,
    borderTopRightRadius: 22,
    borderBottomRightRadius: 22,
    backgroundColor: "#EDE7F8",
    bottom: 92,
    left: -12,
  },
  yellowRight: { width: 12, height: 12, backgroundColor: "#FDE68A", bottom: 138, right: 28 },
});