/**
 * ConnectionSuccessAnimation - Optimized Success Modal
 *
 * Simplified celebration animation:
 * - Removed confetti particles (major perf hit)
 * - Removed sparkle effects
 * - Kept essential "connected" visual feedback
 * - Faster, snappier animations
 */

import React, { useEffect } from "react";
import { StyleSheet, View, Dimensions, Image, Pressable } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
  FadeIn,
  FadeOut,
} from "react-native-reanimated";
import { CheckCircle, Link2 } from "lucide-react-native";
import { ThemedText } from "./ThemedText";
import { Colors, Spacing, BorderRadius } from "@/constants/theme";

const { width } = Dimensions.get("window");

interface ConnectionSuccessAnimationProps {
  visible: boolean;
  yourAvatar?: string | null;
  yourName: string;
  theirAvatar?: string | null;
  theirName: string;
  onComplete?: () => void;
  onDismiss?: () => void;
}

export function ConnectionSuccessAnimation({
  visible,
  yourAvatar,
  yourName,
  theirAvatar,
  theirName,
  onComplete,
  onDismiss,
}: ConnectionSuccessAnimationProps) {
  // Animation values
  const avatarLeftX = useSharedValue(-50);
  const avatarRightX = useSharedValue(50);
  const avatarScale = useSharedValue(0.8);
  const checkScale = useSharedValue(0);
  const textOpacity = useSharedValue(0);

  useEffect(() => {
    if (!visible) {
      // Reset
      avatarLeftX.value = -50;
      avatarRightX.value = 50;
      avatarScale.value = 0.8;
      checkScale.value = 0;
      textOpacity.value = 0;
      return;
    }

    // Avatars slide in
    avatarLeftX.value = withSpring(-28, { damping: 15, stiffness: 200 });
    avatarRightX.value = withSpring(28, { damping: 15, stiffness: 200 });
    avatarScale.value = withSpring(1, { damping: 12 });

    // Check appears
    checkScale.value = withDelay(300, withSpring(1, { damping: 10 }));

    // Text fades in
    textOpacity.value = withDelay(500, withTiming(1, { duration: 250 }));

    // Auto complete
    if (onComplete) {
      const timeout = setTimeout(() => {
        onComplete();
      }, 3000);
      return () => clearTimeout(timeout);
    }
  }, [visible]);

  // Animated styles
  const avatarLeftStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: avatarLeftX.value },
      { scale: avatarScale.value },
    ],
  }));

  const avatarRightStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: avatarRightX.value },
      { scale: avatarScale.value },
    ],
  }));

  const checkStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
    opacity: checkScale.value,
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
  }));

  if (!visible) return null;

  const renderAvatar = (
    avatarUrl: string | null | undefined,
    name: string,
    isLeft: boolean,
  ) => {
    const style = isLeft ? avatarLeftStyle : avatarRightStyle;
    const initial = name.charAt(0).toUpperCase();

    return (
      <Animated.View style={[styles.avatarWrapper, style]}>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatar} />
        ) : (
          <LinearGradient
            colors={
              isLeft
                ? [Colors.dark.accent, "#A29BFE"]
                : ["#A29BFE", Colors.dark.accent]
            }
            style={styles.avatarPlaceholder}
          >
            <ThemedText style={styles.avatarInitial}>{initial}</ThemedText>
          </LinearGradient>
        )}
      </Animated.View>
    );
  };

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(200)}
      style={styles.container}
    >
      <Pressable style={styles.backdrop} onPress={onDismiss} />

      <View style={styles.content}>
        {/* Avatars */}
        <View style={styles.avatarsContainer}>
          {renderAvatar(yourAvatar, yourName, true)}

          {/* Link indicator */}
          <Animated.View style={[styles.linkContainer, checkStyle]}>
            <View style={styles.linkBg}>
              <Link2 size={16} color={Colors.success} />
            </View>
          </Animated.View>

          {renderAvatar(theirAvatar, theirName, false)}
        </View>

        {/* Success badge */}
        <Animated.View style={[styles.successBadge, checkStyle]}>
          <CheckCircle size={16} color={Colors.success} fill={Colors.success} />
          <ThemedText style={styles.successText}>Connected!</ThemedText>
        </Animated.View>

        {/* Text */}
        <Animated.View style={[styles.textContainer, textStyle]}>
          <ThemedText style={styles.title}>
            You and {theirName.split(" ")[0]} are now connected
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            Send a message to start the conversation
          </ThemedText>
        </Animated.View>

        {/* Dismiss button */}
        <Animated.View style={textStyle}>
          <Pressable style={styles.dismissButton} onPress={onDismiss}>
            <ThemedText style={styles.dismissText}>Continue</ThemedText>
          </Pressable>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.85)",
  },
  content: {
    alignItems: "center",
    paddingHorizontal: Spacing["2xl"],
  },
  avatarsContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.xl,
  },
  avatarWrapper: {
    width: 72,
    height: 72,
    borderRadius: 36,
    overflow: "hidden",
    borderWidth: 3,
    borderColor: Colors.dark.text,
  },
  avatar: {
    width: "100%",
    height: "100%",
  },
  avatarPlaceholder: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: {
    fontSize: 24,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  linkContainer: {
    zIndex: 10,
    marginHorizontal: -12,
  },
  linkBg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.dark.background,
    borderWidth: 2,
    borderColor: Colors.success,
    alignItems: "center",
    justifyContent: "center",
  },
  successBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.success + "20",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    marginBottom: Spacing.lg,
  },
  successText: {
    fontSize: 14,
    fontWeight: "600",
    color: Colors.success,
  },
  textContainer: {
    alignItems: "center",
    marginBottom: Spacing.xl,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: Colors.dark.text,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    color: Colors.neutral[400],
    textAlign: "center",
    marginTop: Spacing.sm,
  },
  dismissButton: {
    paddingHorizontal: Spacing["2xl"],
    paddingVertical: Spacing.md,
    backgroundColor: Colors.dark.accent,
    borderRadius: BorderRadius.md,
  },
  dismissText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});

export default ConnectionSuccessAnimation;
