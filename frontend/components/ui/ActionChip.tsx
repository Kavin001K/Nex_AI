import React from "react";
import {
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { Colors, BorderRadius, Spacing, Shadows } from "@/constants/theme";
import { ThemedText } from "@/components/ThemedText";

type Props = {
  label: string;
  icon: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

export const ActionChip: React.FC<Props> = ({
  label,
  icon,
  onPress,
  style,
}) => {
  return (
    <Pressable onPress={onPress} style={[styles.wrapper, style]}>
      <LinearGradient
        colors={["rgba(255,255,255,0.08)", "rgba(255,255,255,0.02)"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.icon}>{icon}</View>
      <ThemedText style={styles.label} numberOfLines={1}>
        {label}
      </ThemedText>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    minHeight: 56,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    ...Shadows.sm,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  label: {
    color: Colors.dark.text,
    fontWeight: "700",
    fontSize: 15,
    lineHeight: 18,
    flexShrink: 1,
  },
});

export default ActionChip;
