/**
 * Productivity Utilities for Nex AI
 *
 * Reusable components and hooks for better productivity:
 * - Quick action buttons
 * - Status indicators
 * - Time utilities
 * - Formatting helpers
 */

import React from "react";
import {
  StyleSheet,
  View,
  Pressable,
  ViewStyle,
  StyleProp,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { LucideIcon } from "lucide-react-native";
import { ThemedText } from "@/components/ThemedText";
import { Colors, Spacing, BorderRadius, Shadows } from "@/constants/theme";

// ============================================
// QUICK ACTION BUTTON
// ============================================
interface QuickActionButtonProps {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  color?: string;
  size?: "sm" | "md" | "lg";
  style?: StyleProp<ViewStyle>;
}

export const QuickActionButton: React.FC<QuickActionButtonProps> = ({
  icon: Icon,
  label,
  onPress,
  color = Colors.dark.accent,
  size = "md",
  style,
}) => {
  const sizeConfig = {
    sm: { icon: 18, container: 40, fontSize: 10 },
    md: { icon: 22, container: 52, fontSize: 11 },
    lg: { icon: 26, container: 64, fontSize: 12 },
  };

  const config = sizeConfig[size];

  return (
    <Pressable style={[styles.quickActionBtn, style]} onPress={onPress}>
      <View
        style={[
          styles.quickActionIcon,
          {
            width: config.container,
            height: config.container,
            backgroundColor: color + "20",
          },
        ]}
      >
        <Icon size={config.icon} color={color} />
      </View>
      <ThemedText
        style={[styles.quickActionLabel, { fontSize: config.fontSize }]}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
};

// ============================================
// STATUS BADGE
// ============================================
interface StatusBadgeProps {
  status: "success" | "warning" | "error" | "info" | "neutral";
  label: string;
  icon?: LucideIcon;
  size?: "sm" | "md";
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  label,
  icon: Icon,
  size = "md",
}) => {
  const colorMap = {
    success: Colors.success,
    warning: Colors.warning,
    error: Colors.error,
    info: Colors.info,
    neutral: Colors.neutral[500],
  };

  const color = colorMap[status];
  const isSmall = size === "sm";

  return (
    <View
      style={[
        styles.statusBadge,
        { backgroundColor: color + "20" },
        isSmall && styles.statusBadgeSmall,
      ]}
    >
      {Icon && <Icon size={isSmall ? 10 : 12} color={color} />}
      <ThemedText
        style={[
          styles.statusBadgeText,
          { color },
          isSmall && styles.statusBadgeTextSmall,
        ]}
      >
        {label}
      </ThemedText>
    </View>
  );
};

// ============================================
// SECTION HEADER
// ============================================
interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  actionLabel,
  onAction,
  style,
}) => (
  <View style={[styles.sectionHeader, style]}>
    <ThemedText style={styles.sectionTitle}>{title}</ThemedText>
    {actionLabel && onAction && (
      <Pressable onPress={onAction}>
        <ThemedText style={styles.sectionAction}>{actionLabel}</ThemedText>
      </Pressable>
    )}
  </View>
);

// ============================================
// STAT CARD
// ============================================
interface StatCardProps {
  value: string | number;
  label: string;
  icon?: LucideIcon;
  color?: string;
  onPress?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  value,
  label,
  icon: Icon,
  color = Colors.dark.accent,
  onPress,
}) => (
  <Pressable
    style={[styles.statCard, onPress && styles.statCardPressable]}
    onPress={onPress}
    disabled={!onPress}
  >
    {Icon && (
      <View style={[styles.statIcon, { backgroundColor: color + "20" }]}>
        <Icon size={18} color={color} />
      </View>
    )}
    <ThemedText style={styles.statValue}>{value}</ThemedText>
    <ThemedText style={styles.statLabel}>{label}</ThemedText>
  </Pressable>
);

// ============================================
// DIVIDER
// ============================================
interface DividerProps {
  vertical?: boolean;
  color?: string;
  spacing?: number;
}

export const Divider: React.FC<DividerProps> = ({
  vertical = false,
  color = Colors.dark.border,
  spacing = Spacing.md,
}) => (
  <View
    style={[
      vertical
        ? { width: 1, marginHorizontal: spacing, backgroundColor: color }
        : { height: 1, marginVertical: spacing, backgroundColor: color },
    ]}
  />
);

// ============================================
// EMPTY STATE
// ============================================
interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  subtitle,
  actionLabel,
  onAction,
}) => (
  <View style={styles.emptyState}>
    <View style={styles.emptyIcon}>
      <Icon size={32} color={Colors.neutral[500]} />
    </View>
    <ThemedText style={styles.emptyTitle}>{title}</ThemedText>
    {subtitle && (
      <ThemedText style={styles.emptySubtitle}>{subtitle}</ThemedText>
    )}
    {actionLabel && onAction && (
      <Pressable style={styles.emptyAction} onPress={onAction}>
        <ThemedText style={styles.emptyActionText}>{actionLabel}</ThemedText>
      </Pressable>
    )}
  </View>
);

// ============================================
// TIME UTILITIES
// ============================================
export const formatRelativeTime = (date: Date | string): string => {
  const now = new Date();
  const target = typeof date === "string" ? new Date(date) : date;
  const diffMs = now.getTime() - target.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 60) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return target.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

export const formatDate = (date: Date | string): string => {
  const target = typeof date === "string" ? new Date(date) : date;
  return target.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
};

export const formatTime = (date: Date | string): string => {
  const target = typeof date === "string" ? new Date(date) : date;
  return target.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

// ============================================
// GREETING UTILITY
// ============================================
export const getGreeting = (): string => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  quickActionBtn: {
    alignItems: "center",
  },
  quickActionIcon: {
    borderRadius: BorderRadius.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  quickActionLabel: {
    fontWeight: "500",
    color: Colors.neutral[300],
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  statusBadgeSmall: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  statusBadgeTextSmall: {
    fontSize: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: Colors.dark.text,
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: "500",
    color: Colors.dark.accent,
  },
  statCard: {
    flex: 1,
    padding: Spacing.lg,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  statCardPressable: {
    // Add active state styles
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.sm,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "700",
    color: Colors.dark.text,
  },
  statLabel: {
    fontSize: 11,
    color: Colors.neutral[500],
    marginTop: 2,
  },
  emptyState: {
    alignItems: "center",
    padding: Spacing["2xl"],
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.neutral[800],
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.md,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: Colors.neutral[300],
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 13,
    color: Colors.neutral[500],
    textAlign: "center",
    marginTop: 4,
  },
  emptyAction: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.dark.accent,
    borderRadius: BorderRadius.sm,
  },
  emptyActionText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});

export default {
  QuickActionButton,
  StatusBadge,
  SectionHeader,
  StatCard,
  Divider,
  EmptyState,
  formatRelativeTime,
  formatDate,
  formatTime,
  getGreeting,
};
