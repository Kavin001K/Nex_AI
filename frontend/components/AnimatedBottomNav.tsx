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
import { StyleSheet, View, Pressable, Platform, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import {
  Network,
  Users,
  Scan,
  MessageSquare,
  LucideIcon,
} from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors } from "@/constants/theme";
import { ThemedText } from "./ThemedText";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";

const TABS_CONFIG: Record<string, { label: string; icon: LucideIcon }> = {
  Dashboard: { label: "Home", icon: Network },
  Connections: { label: "Network", icon: Users },
  Scanner: { label: "Scan", icon: Scan },
  Chat: { label: "Chat", icon: MessageSquare },
  MyProfile: { label: "Profile", icon: Network }, // Profile uses avatar usually
};

// Simplified Tab Button
function TabButton({
  route,
  isActive,
  onPress,
  index,
  totalTabs,
  avatarUrl,
  initial,
}: {
  route: any;
  isActive: boolean;
  onPress: () => void;
  index: number;
  totalTabs: number;
  avatarUrl?: string | null;
  initial?: string;
}) {
  const scale = useSharedValue(1);
  const config = TABS_CONFIG[route.name] || { label: route.name, icon: Network };

  const handlePress = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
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

  const Icon = config.icon;
  const isCenterTab = index === Math.floor(totalTabs / 2);
  const isProfileTab = route.name === "profile";
  const iconColor = isActive ? Colors.dark.accent : Colors.neutral[500];
  const labelColor = isActive ? Colors.dark.accent : Colors.neutral[500];

  return (
    <Animated.View style={[styles.tabButton, buttonStyle]}>
      <Pressable onPress={handlePress} style={styles.tabPressable}>
        {isCenterTab ? (
          // Center scan button
          <View style={[styles.scanButton, isActive && styles.scanButtonActive]}>
            <LinearGradient
              colors={["#6366f1", "#a855f7"]}
              style={styles.scanButtonGradient}
            >
              <Icon size={24} color="#FFFFFF" strokeWidth={2} />
            </LinearGradient>
          </View>
        ) : isProfileTab ? (
          <View style={styles.profileItem}>
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={[styles.avatar, isActive && styles.avatarActive]}
              />
            ) : (
              <View style={[styles.avatarPlaceholder, isActive && styles.avatarPlaceholderActive]}>
                <ThemedText style={styles.initialText}>{initial || "?"}</ThemedText>
              </View>
            )}
            <ThemedText style={[styles.label, { color: labelColor }]}>
              {config.label}
            </ThemedText>
          </View>
        ) : (
          <>
            <Icon
              size={22}
              color={iconColor}
              strokeWidth={isActive ? 2.2 : 1.75}
            />
            <ThemedText style={[styles.label, { color: labelColor }]}>
              {config.label}
            </ThemedText>
            {isActive && <View style={styles.activeIndicator} />}
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

import { useAuthContext } from "@/context/AuthContext";

export function AnimatedBottomNav({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuthContext();

  const initial = user?.user_metadata?.full_name ? user.user_metadata.full_name.charAt(0).toUpperCase() : "?";
  const avatarUrl = user?.user_metadata?.avatar_url;

  return (
    <View
      style={[styles.container, { paddingBottom: Math.max(insets.bottom, 8) }]}
    >
      {/* Simple top border */}
      <View style={styles.topBorder} />

      <View style={styles.content}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <TabButton
              key={route.key}
              route={route}
              isActive={isFocused}
              onPress={onPress}
              index={index}
              totalTabs={state.routes.length}
              avatarUrl={route.name === "MyProfile" ? avatarUrl : null}
              initial={initial}
            />
          );
        })}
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
    backgroundColor: "rgba(11, 31, 59, 0.98)",
    zIndex: 100,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.05)",
  },
  topBorder: {
    height: 0, // Handled by container borderTop
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
  },
  tabPressable: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 60,
  },
  label: {
    fontSize: 10,
    fontWeight: "600",
    marginTop: 4,
  },
  activeIndicator: {
    position: "absolute",
    bottom: -8,
    width: 20,
    height: 2,
    borderRadius: 1,
    backgroundColor: Colors.dark.accent,
  },
  scanButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginTop: -20,
    overflow: "hidden",
    shadowColor: "#6366f1",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  scanButtonActive: {},
  scanButtonGradient: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  profileItem: {
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  avatarActive: {
    borderColor: Colors.dark.accent,
    borderWidth: 1.5,
  },
  avatarPlaceholder: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarPlaceholderActive: {
    backgroundColor: Colors.dark.accent,
  },
  initialText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFF",
  },
});

export default AnimatedBottomNav;
