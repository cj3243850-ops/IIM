import { useMemo } from "react";
import { Dimensions, Platform, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const APP_MAX_WIDTH = 430;
export const USE_NATIVE_DRIVER = Platform.OS !== "web";

export function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

export function useResponsiveLayout() {
  const { width, height } = useWindowDimensions();
  const rawInsets = useSafeAreaInsets();

  return useMemo(() => {
    const fallbackWin = Dimensions.get("window") || {};
    const rawW = Number.isFinite(width) && width > 0 ? width : fallbackWin.width;
    const rawH = Number.isFinite(height) && height > 0 ? height : fallbackWin.height;
    const safeWidth = Number.isFinite(rawW) && rawW > 0 ? Math.max(320, rawW) : 390;
    const safeHeight = Number.isFinite(rawH) && rawH > 0 ? Math.max(480, rawH) : 844;
    const frameWidth = Math.min(APP_MAX_WIDTH, safeWidth);
    const insets = {
      top: Number.isFinite(rawInsets?.top) ? Math.max(0, rawInsets.top) : 0,
      bottom: Number.isFinite(rawInsets?.bottom) ? Math.max(0, rawInsets.bottom) : 0,
      left: Number.isFinite(rawInsets?.left) ? Math.max(0, rawInsets.left) : 0,
      right: Number.isFinite(rawInsets?.right) ? Math.max(0, rawInsets.right) : 0,
    };

    const isShortScreen = safeHeight < 700;
    const isCompactWidth = frameWidth < 380;
    const isWideViewport = safeWidth > APP_MAX_WIDTH;

    const topBarPadding = Math.max(insets.top + 8, isShortScreen ? 12 : 16);
    const dockBottomInset = insets.bottom;
    const dockBottomClearance = 96 + Math.max(dockBottomInset, 16) + 16;

    const scale = (size, compactFactor = 0.9) => {
      const ratio = frameWidth / 390;
      if (frameWidth < 380) {
        return Math.round(size * clamp(ratio, compactFactor, 1));
      }
      return Math.round(size * clamp(ratio, 1, 1.06));
    };

    return {
      width: safeWidth,
      height: safeHeight,
      frameWidth,
      insets,
      isShortScreen,
      isCompactWidth,
      isWideViewport,
      topBarPadding,
      dockBottomInset,
      dockBottomClearance,
      scale,
    };
  }, [width, height, rawInsets?.top, rawInsets?.bottom, rawInsets?.left, rawInsets?.right]);
}
