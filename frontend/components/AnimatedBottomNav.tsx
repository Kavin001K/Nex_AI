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
import { Compass, QrCode, Users, LucideIcon } from "lucide-react-native";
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
    gradient: ["#0369A1", "#14B8A6"],
  },
  MyProfile: {
    label: "Profile",
    icon: Users,
    gradient: ["#4338CA", "#3B82F6"],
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

    scale.value = withTiming(0.94, { duration: 60 }, () => {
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
        <Pressable onPress={handlePress} style={styles.scanHitArea}>
          <View style={[styles.scanOuterRing, compact && styles.scanOuterRingCompact]}>
            <LinearGradient
              colors={config.gradient || ["#2563EB", "#06B6D4"]}
              style={[styles.scanCore, compact && styles.scanCoreCompact]}
            >
              <Icon size={compact ? 22 : 24} color="#EFF7FF" strokeWidth={2.2} />
            </LinearGradient>
          </View>
          <ThemedText style={[styles.label, styles.scanLabel, compact && styles.labelCompact]}>
            Scan
          </ThemedText>
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.tabItem, animatedStyle]}>
      <Pressable onPress={handlePress} style={styles.tabPressable}>
        <View
          style={[
            styles.tabBubble,
            compact && styles.tabBubbleCompact,
            isActive && styles.tabBubbleActive,
          ]}
        >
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
              size={20}
              color={isActive ? "#DDEFFF" : "#88A8CC"}
              strokeWidth={isActive ? 2.2 : 1.9}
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
    <View style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom - 4, 8) }]}>
      <View style={[styles.container, compact && styles.containerCompact]}>
        <LinearGradient
          colors={["rgba(5,12,24,0.96)", "rgba(10,25,48,0.96)"]}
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
    paddingHorizontal: 14,
    paddingTop: 8,
    backgroundColor: "transparent",
  },
  container: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    height: 74,
    borderRadius: 26,
    overflow: "visible",
    borderWidth: 1,
    borderColor: "rgba(172, 210, 255, 0.2)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    shadowColor: "#000",
    shadowOpacity: 0.32,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 16,
    elevation: 14,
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
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  tabBubble: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.03)",
    borderWidth: 1,
    borderColor: "rgba(164, 198, 239, 0.14)",
  },
  tabBubbleCompact: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  tabBubbleActive: {
    backgroundColor: "rgba(44, 114, 199, 0.35)",
    borderColor: "rgba(190, 223, 255, 0.65)",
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
  scanHitArea: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: -22,
  },
  scanOuterRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "rgba(173, 228, 255, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(208, 236, 255, 0.42)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  scanOuterRingCompact: {
    width: 54,
    height: 54,
    borderRadius: 27,
  },
  scanCore: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0EA5E9",
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 8,
  },
  scanCoreCompact: {
    width: 46,
    height: 46,
    borderRadius: 23,
  },
  scanLabel: {
    color: "#DDF3FF",
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.3)",
  },
  avatarCompact: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  avatarActive: {
    borderColor: "#DFF0FF",
  },
  avatarFallback: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarFallbackCompact: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  avatarFallbackActive: {
    backgroundColor: "rgba(146, 203, 255, 0.45)",
  },
  avatarInitial: {
    fontSize: 12,
    fontWeight: "800",
    color: "#EAF5FF",
  },
});
