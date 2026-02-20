import React from "react";
import { StyleSheet, View, StyleProp, ViewStyle } from "react-native";

import { Colors, BorderRadius, Spacing } from "@/constants/theme";
import { ThemedText } from "@/components/ThemedText";

type Props = {
  label: string;
  value: string | number;
  delta?: string;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export const MetricTile: React.FC<Props> = ({
  label,
  value,
  delta,
  icon,
  style,
}) => {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.row}>
        {icon}
        <ThemedText style={styles.label} type="small" numberOfLines={1}>
          {label}
        </ThemedText>
      </View>
      <ThemedText style={styles.value} type="h2">
        {value}
      </ThemedText>
      {delta ? (
        <ThemedText style={styles.delta} type="small" numberOfLines={2}>
          {delta}
        </ThemedText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
  },
  label: {
    color: Colors.dark.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    flex: 1,
    minWidth: 0,
  },
  value: {
    color: Colors.dark.text,
    fontWeight: "800",
  },
  delta: {
    color: Colors.dark.accent,
    fontWeight: "600",
  },
});

export default MetricTile;
