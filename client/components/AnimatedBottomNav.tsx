/**
 * AnimatedBottomNav - Optimized Navigation Component
 *
 * Redesigned for:
 * - Reduced animation complexity (faster, snappier)
 * - Cleaner visual design
 * - Better accessibility
 * - Smaller bundle size
 */

import React from "react";
import { StyleSheet, View, Pressable, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import {
  Home,
  Users,
  ScanLine,
  MessageSquare,
  User,
  LucideIcon,
} from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors, AnimationConfig } from "@/constants/theme";

interface TabItem {
  key: string;
  label: string;
  icon: LucideIcon;
  onPress: () => void;
}

interface AnimatedBottomNavProps {
  activeTab: string;
  onTabPress: (tab: string) => void;
  tabs?: TabItem[];
}

const DEFAULT_TABS: Omit<TabItem, "onPress">[] = [
  { key: "home", label: "Home", icon: Home },
  { key: "connections", label: "Network", icon: Users },
  { key: "scan", label: "Scan", icon: ScanLine },
  { key: "messages", label: "Messages", icon: MessageSquare },
  { key: "profile", label: "Profile", icon: User },
];

// Simplified Tab Button
function TabButton({
  tab,
  isActive,
  onPress,
  index,
  totalTabs,
}: {
  tab: Omit<TabItem, "onPress">;
  isActive: boolean;
  onPress: () => void;
  index: number;
  totalTabs: number;
}) {
  const scale = useSharedValue(1);

  const handlePress = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    // Simple scale animation
    scale.value = withTiming(0.9, { duration: 50 }, () => {
      scale.value = withTiming(1, { duration: 100 });
    });
    onPress();
  };

  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const Icon = tab.icon;
  const isCenterTab = index === Math.floor(totalTabs / 2);
  const iconColor = isActive ? Colors.dark.accent : Colors.neutral[500];
  const labelColor = isActive ? Colors.dark.accent : Colors.neutral[500];

  return (
    <Animated.View style={[styles.tabButton, buttonStyle]}>
      <Pressable onPress={handlePress} style={styles.tabPressable}>
        {isCenterTab ? (
          // Center scan button
          <View
            style={[styles.scanButton, isActive && styles.scanButtonActive]}
          >
            <LinearGradient
              colors={
                isActive ? ["#6C5CE7", "#A29BFE"] : ["#343A40", "#212529"]
              }
              style={styles.scanButtonGradient}
            >
              <Icon size={22} color="#FFFFFF" strokeWidth={2} />
            </LinearGradient>
          </View>
        ) : (
          <>
            <Icon
              size={22}
              color={iconColor}
              strokeWidth={isActive ? 2.5 : 1.75}
            />
            <Animated.Text style={[styles.label, { color: labelColor }]}>
              {tab.label}
            </Animated.Text>
            {isActive && <View style={styles.activeIndicator} />}
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

export function AnimatedBottomNav({
  activeTab,
  onTabPress,
  tabs,
}: AnimatedBottomNavProps) {
  const insets = useSafeAreaInsets();
  const tabItems =
    tabs ||
    DEFAULT_TABS.map((t) => ({ ...t, onPress: () => onTabPress(t.key) }));

  return (
    <View
      style={[styles.container, { paddingBottom: Math.max(insets.bottom, 8) }]}
    >
      {/* Simple top border */}
      <View style={styles.topBorder} />

      <View style={styles.content}>
        {tabItems.map((tab, index) => (
          <TabButton
            key={tab.key}
            tab={tab}
            isActive={activeTab === tab.key}
            onPress={() => onTabPress(tab.key)}
            index={index}
            totalTabs={tabItems.length}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.dark.background,
    zIndex: 100,
  },
  topBorder: {
    height: 1,
    backgroundColor: Colors.dark.border,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
  },
  tabPressable: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
    minWidth: 64,
  },
  label: {
    fontSize: 10,
    fontWeight: "500",
    marginTop: 4,
  },
  activeIndicator: {
    position: "absolute",
    bottom: -4,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.dark.accent,
  },
  scanButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: "hidden",
  },
  scanButtonActive: {
    shadowColor: Colors.dark.accent,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  scanButtonGradient: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
});

export default AnimatedBottomNav;
