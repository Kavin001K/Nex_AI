import React from "react";
import { StyleSheet, View, Pressable, ViewStyle, StyleProp } from "react-native";
import { ChevronRight } from "lucide-react-native";

import { Colors, Spacing, Typography } from "@/constants/theme";
import { ThemedText } from "@/components/ThemedText";

type Props = {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

export const SectionHeader: React.FC<Props> = ({
  title,
  subtitle,
  actionLabel = "See all",
  onActionPress,
  style,
}) => {
  return (
    <View style={[styles.container, style]}>
      <View style={{ flex: 1 }}>
        <ThemedText style={styles.title} type="h4">
          {title}
        </ThemedText>
        {subtitle ? (
          <ThemedText style={styles.subtitle} type="small">
            {subtitle}
          </ThemedText>
        ) : null}
      </View>

      {onActionPress ? (
        <Pressable
          style={styles.action}
          hitSlop={12}
          onPress={onActionPress}
        >
          <ThemedText style={styles.actionLabel}>{actionLabel}</ThemedText>
          <ChevronRight size={16} color={Colors.dark.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  title: {
    color: Colors.dark.text,
    fontWeight: "700",
  },
  subtitle: {
    marginTop: 4,
    color: Colors.dark.textMuted,
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  actionLabel: {
    color: Colors.dark.textSecondary,
    fontWeight: "600",
    fontSize: Typography.bodySmall.fontSize,
  },
});

export default SectionHeader;
