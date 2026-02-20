import React from "react";
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Compass, QrCode, Users, type LucideIcon } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";

import { useAuthContext } from "@/context/AuthContext";
import { ThemedText } from "@/components/ThemedText";

type TabConfig = {
  label: string;
  icon: LucideIcon;
  gradient?: [string, string];
};

const TAB_CONFIG: Record<string, TabConfig> = {
  Dashboard: {
    label: "Home",
    icon: Compass,
    gradient: ["#1D4ED8", "#0EA5E9"],
  },
  Scanner: {
    label: "Scan",
    icon: QrCode,
    gradient: ["#0EA5E9", "#2DD4BF"],
  },
  MyProfile: {
    label: "Profile",
    icon: Users,
    gradient: ["#2563EB", "#60A5FA"],
  },
};

function TabButton({
  routeName,
  isActive,
  onPress,
  avatarUrl,
  initial,
  compact,
}: {
  routeName: string;
  isActive: boolean;
  onPress: () => void;
  avatarUrl?: string | null;
  initial: string;
  compact: boolean;
}) {
  const scale = useSharedValue(1);
  const config = TAB_CONFIG[routeName] || TAB_CONFIG.Dashboard;
  const Icon = config.icon;
  const isScan = routeName === "Scanner";
  const isProfile = routeName === "MyProfile";

  const handlePress = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }

    scale.value = withTiming(0.95, { duration: 70 }, () => {
      scale.value = withTiming(1, { duration: 130 });
    });

    onPress();
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  if (isScan) {
    return (
      <Animated.View style={[styles.tabItem, animatedStyle]}>
        <Pressable
          onPress={handlePress}
          style={[
            styles.tabPressable,
            styles.scanPressable,
            compact && styles.scanPressableCompact,
            isActive && styles.scanPressableActive,
          ]}
        >
          <View style={[styles.scanGlow, isActive && styles.scanGlowActive]}>
            <LinearGradient
              colors={config.gradient || ["#0EA5E9", "#2DD4BF"]}
              style={[styles.scanCore, compact && styles.scanCoreCompact]}
            >
              <Icon size={compact ? 20 : 22} color="#EBFBFF" strokeWidth={2.1} />
            </LinearGradient>
          </View>

          <ThemedText
            style={[
              styles.label,
              styles.scanLabel,
              compact && styles.labelCompact,
              isActive && styles.labelActive,
            ]}
          >
            Scan
          </ThemedText>
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.tabItem, animatedStyle]}>
      <Pressable
        onPress={handlePress}
        style={[
          styles.tabPressable,
          styles.defaultPressable,
          isActive && styles.defaultPressableActive,
        ]}
      >
        <View style={[styles.tabBubble, isActive && styles.tabBubbleActive]}>
          {isProfile ? (
            avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={[
                  styles.avatar,
                  compact && styles.avatarCompact,
                  isActive && styles.avatarActive,
                ]}
              />
            ) : (
              <View
                style={[
                  styles.avatarFallback,
                  compact && styles.avatarFallbackCompact,
                  isActive && styles.avatarFallbackActive,
                ]}
              >
                <ThemedText style={styles.avatarInitial}>{initial}</ThemedText>
              </View>
            )
          ) : (
            <Icon
              size={compact ? 18 : 19}
              color={isActive ? "#DFF1FF" : "#87AACC"}
              strokeWidth={isActive ? 2.3 : 2}
            />
          )}
        </View>

        <ThemedText
          style={[
            styles.label,
            compact && styles.labelCompact,
            isActive ? styles.labelActive : styles.labelInactive,
          ]}
        >
          {config.label}
        </ThemedText>
      </Pressable>
    </Animated.View>
  );
}

export default function AnimatedBottomNav({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user } = useAuthContext();
  const compact = width < 360;

  const initial =
    user?.user_metadata?.full_name?.charAt(0)?.toUpperCase() ||
    user?.email?.charAt(0)?.toUpperCase() ||
    "U";

  return (
    <View style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom - 2, 8) }]}>
      <View style={[styles.container, compact && styles.containerCompact]}>
        <LinearGradient
          colors={["rgba(3, 12, 28, 0.97)", "rgba(8, 22, 44, 0.97)"]}
          style={StyleSheet.absoluteFill}
        />

        {state.routes.map((route, index) => {
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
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
              routeName={route.name}
              isActive={isFocused}
              onPress={onPress}
              avatarUrl={route.name === "MyProfile" ? user?.user_metadata?.avatar_url : null}
              initial={initial}
              compact={compact}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 12,
    paddingTop: 6,
    backgroundColor: "transparent",
  },
  container: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    height: 72,
    borderRadius: 24,
    overflow: "visible",
    borderWidth: 1,
    borderColor: "rgba(152, 199, 248, 0.22)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    shadowColor: "#000",
    shadowOpacity: 0.26,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 14,
    elevation: 12,
  },
  containerCompact: {
    height: 68,
    borderRadius: 22,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
  },
  tabPressable: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: 16,
    paddingVertical: 5,
  },
  defaultPressable: {
    marginHorizontal: 2,
  },
  defaultPressableActive: {
    backgroundColor: "rgba(56, 124, 208, 0.18)",
  },
  tabBubble: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.03)",
    borderWidth: 1,
    borderColor: "rgba(164, 198, 239, 0.14)",
  },
  tabBubbleActive: {
    backgroundColor: "rgba(44, 114, 199, 0.3)",
    borderColor: "rgba(190, 223, 255, 0.6)",
  },
  label: {
    fontSize: 11,
    fontWeight: "700",
  },
  labelCompact: {
    fontSize: 10,
  },
  labelActive: {
    color: "#DCEEFF",
  },
  labelInactive: {
    color: "#7FA4CC",
  },
  scanPressable: {
    marginTop: -10,
    paddingBottom: 0,
  },
  scanPressableCompact: {
    marginTop: -8,
  },
  scanPressableActive: {
    backgroundColor: "rgba(36, 126, 150, 0.12)",
  },
  scanGlow: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "rgba(86, 220, 244, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(186, 245, 255, 0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  scanGlowActive: {
    borderColor: "rgba(204, 251, 255, 0.62)",
    backgroundColor: "rgba(86, 220, 244, 0.2)",
  },
  scanCore: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#22d3ee",
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 10,
    elevation: 7,
  },
  scanCoreCompact: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  scanLabel: {
    color: "#CFF7FF",
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.3)",
  },
  avatarCompact: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  avatarActive: {
    borderColor: "#DFF0FF",
  },
  avatarFallback: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarFallbackCompact: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  avatarFallbackActive: {
    backgroundColor: "rgba(146, 203, 255, 0.45)",
  },
  avatarInitial: {
    fontSize: 11,
    fontWeight: "800",
    color: "#EAF5FF",
  },
});
