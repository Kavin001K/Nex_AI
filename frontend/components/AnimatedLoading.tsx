/**
 * AnimatedLoading - Optimized Loading Components
 *
 * Simplified loading indicators for better performance:
 * - Reduced animation complexity
 * - Lightweight skeleton loaders
 * - Efficient re-renders
 */

import React, { useEffect } from "react";
import { StyleSheet, View, ViewStyle } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  interpolate,
  Easing,
} from "react-native-reanimated";
import { Colors, BorderRadius, Spacing } from "@/constants/theme";

// ============================================
// REFRESH INDICATOR
// ============================================
interface AnimatedRefreshIndicatorProps {
  refreshing: boolean;
  progress?: number;
}

export function AnimatedRefreshIndicator({
  refreshing,
  progress = 0,
}: AnimatedRefreshIndicatorProps) {
  const rotation = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (refreshing) {
      opacity.value = withTiming(1, { duration: 150 });
      rotation.value = withRepeat(
        withTiming(360, { duration: 800, easing: Easing.linear }),
        -1,
        false,
      );
    } else {
      opacity.value = withTiming(0, { duration: 150 });
      rotation.value = 0;
    }
  }, [refreshing]);

  const spinnerStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <View style={styles.refreshContainer}>
      <Animated.View style={[styles.spinner, spinnerStyle]}>
        <View style={styles.spinnerArc} />
      </Animated.View>
    </View>
  );
}

// ============================================
// SKELETON LOADER
// ============================================
interface SkeletonProps {
  width: number | string;
  height: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export function Skeleton({
  width,
  height,
  borderRadius = BorderRadius.sm,
  style,
}: SkeletonProps) {
  const shimmerPosition = useSharedValue(0);

  useEffect(() => {
    shimmerPosition.value = withRepeat(
      withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, []);

  const shimmerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(shimmerPosition.value, [0, 0.5, 1], [0.4, 0.7, 0.4]),
  }));

  return (
    <View
      style={[
        styles.skeleton,
        {
          width: width as any, // Allow string values like "70%"
          height,
          borderRadius,
        },
        style,
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, shimmerStyle]} />
    </View>
  );
}

// ============================================
// CARD SKELETON
// ============================================
export function CardSkeleton() {
  return (
    <View style={styles.cardSkeleton}>
      <View style={styles.cardSkeletonRow}>
        <Skeleton width={44} height={44} borderRadius={22} />
        <View style={styles.cardSkeletonContent}>
          <Skeleton width="70%" height={14} />
          <Skeleton width="50%" height={12} style={{ marginTop: 8 }} />
        </View>
      </View>
    </View>
  );
}

// ============================================
// LIST SKELETON
// ============================================
export function ListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View style={styles.listSkeleton}>
      {[...Array(count)].map((_, i) => (
        <CardSkeleton key={i} />
      ))}
    </View>
  );
}

// ============================================
// SIMPLE LOADING DOTS
// ============================================
export function LoadingDots() {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(withTiming(1, { duration: 1000 }), -1, false);
  }, []);

  const dot1Style = useAnimatedStyle(() => ({
    opacity: interpolate(
      progress.value,
      [0, 0.33, 0.66, 1],
      [0.3, 1, 0.3, 0.3],
    ),
  }));
  const dot2Style = useAnimatedStyle(() => ({
    opacity: interpolate(
      progress.value,
      [0, 0.33, 0.66, 1],
      [0.3, 0.3, 1, 0.3],
    ),
  }));
  const dot3Style = useAnimatedStyle(() => ({
    opacity: interpolate(
      progress.value,
      [0, 0.33, 0.66, 1],
      [0.3, 0.3, 0.3, 1],
    ),
  }));

  return (
    <View style={styles.dotsContainer}>
      <Animated.View style={[styles.dot, dot1Style]} />
      <Animated.View style={[styles.dot, dot2Style]} />
      <Animated.View style={[styles.dot, dot3Style]} />
    </View>
  );
}

// ============================================
// COMPACT SPINNER
// ============================================
interface SpinnerProps {
  size?: number;
  color?: string;
}

export function Spinner({
  size = 24,
  color = Colors.dark.accent,
}: SpinnerProps) {
  const rotation = useSharedValue(0);

  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 700, easing: Easing.linear }),
      -1,
      false,
    );
  }, []);

  const spinnerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: color + "30",
          borderTopColor: color,
        },
        spinnerStyle,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  refreshContainer: {
    alignItems: "center",
    justifyContent: "center",
    height: 48,
  },
  spinner: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2.5,
    borderColor: Colors.dark.accent + "30",
    borderTopColor: Colors.dark.accent,
  },
  spinnerArc: {
    // Kept empty for structure
  },
  skeleton: {
    backgroundColor: Colors.neutral[800],
  },
  cardSkeleton: {
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  cardSkeletonRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  cardSkeletonContent: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  listSkeleton: {
    paddingHorizontal: Spacing.lg,
  },
  dotsContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.dark.accent,
  },
});

export default AnimatedRefreshIndicator;
