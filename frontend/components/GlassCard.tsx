/**
 * GlassCard - Lightweight Card Component
 *
 * Optimized for performance:
 * - Removed heavy blur effects (significant performance boost)
 * - Simple gradient backgrounds
 * - Maintains visual hierarchy without performance cost
 */

import React from "react";
import { StyleSheet, View, ViewStyle, StyleProp } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Colors, BorderRadius, Spacing, Shadows } from "@/constants/theme";

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padding?: number;
  variant?: "default" | "elevated" | "outlined" | "subtle";
  accentColor?: string;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  style,
  padding = Spacing.lg,
  variant = "default",
  accentColor = Colors.dark.accent,
}) => {
  const getVariantStyles = () => {
    switch (variant) {
      case "elevated":
        return {
          containerStyle: [styles.container, styles.elevated, Shadows.md],
          showGradient: true,
        };
      case "outlined":
        return {
          containerStyle: [
            styles.container,
            { borderColor: accentColor + "40", borderWidth: 1 },
          ],
          showGradient: false,
        };
      case "subtle":
        return {
          containerStyle: [styles.container, styles.subtle],
          showGradient: false,
        };
      default:
        return {
          containerStyle: [styles.container],
          showGradient: true,
        };
    }
  };

  const { containerStyle, showGradient } = getVariantStyles();

  return (
    <View style={[containerStyle, style]}>
      {showGradient && (
        <LinearGradient
          colors={["rgba(255,255,255,0.06)", "rgba(255,255,255,0.02)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}
      <View style={[styles.content, { padding }]}>{children}</View>
    </View>
  );
};

// Lightweight alternative for lists
export const SimpleCard: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}> = ({ children, style }) => {
  return <View style={[styles.simpleCard, style]}>{children}</View>;
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    overflow: "hidden",
  },
  elevated: {
    backgroundColor: Colors.dark.surfaceElevated,
  },
  subtle: {
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderColor: "transparent",
  },
  content: {
    flex: 1,
    zIndex: 1,
  },
  simpleCard: {
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
});

export default GlassCard;
