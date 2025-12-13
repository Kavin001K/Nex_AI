import React, { useEffect } from "react";
import { StyleSheet, View, Pressable, Dimensions, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming,
    interpolate,
    interpolateColor,
    Extrapolation,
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

const { width } = Dimensions.get("window");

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

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Individual tab button with animations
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
    const translateY = useSharedValue(0);
    const iconScale = useSharedValue(isActive ? 1.15 : 1);
    const opacity = useSharedValue(isActive ? 1 : 0.5);
    const glowOpacity = useSharedValue(isActive ? 1 : 0);

    useEffect(() => {
        iconScale.value = withSpring(isActive ? 1.15 : 1, {
            damping: 12,
            stiffness: 150,
        });
        opacity.value = withTiming(isActive ? 1 : 0.5, { duration: 200 });
        translateY.value = withSpring(isActive ? -4 : 0, {
            damping: 12,
            stiffness: 150,
        });
        glowOpacity.value = withTiming(isActive ? 1 : 0, { duration: 300 });
    }, [isActive]);

    const handlePress = () => {
        // Trigger haptic
        if (Platform.OS !== "web") {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
        }

        // Press animation
        scale.value = withSpring(0.85, { damping: 15, stiffness: 400 }, () => {
            scale.value = withSpring(1, { damping: 12, stiffness: 200 });
        });

        onPress();
    };

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }, { translateY: translateY.value }],
    }));

    const iconAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: iconScale.value }],
        opacity: opacity.value,
    }));

    const glowStyle = useAnimatedStyle(() => ({
        opacity: glowOpacity.value,
    }));

    const Icon = tab.icon;
    const isCenterTab = index === Math.floor(totalTabs / 2);

    return (
        <AnimatedPressable style={[styles.tabButton, animatedStyle]} onPress={handlePress}>
            {/* Glow effect for active tab */}
            <Animated.View style={[styles.glow, glowStyle]}>
                <LinearGradient
                    colors={["rgba(99, 102, 241, 0.3)", "rgba(168, 85, 247, 0.1)", "transparent"]}
                    style={styles.glowGradient}
                />
            </Animated.View>

            {/* Icon container */}
            <Animated.View style={[styles.iconContainer, iconAnimatedStyle]}>
                {isCenterTab ? (
                    // Special styling for center (Scan) button
                    <LinearGradient
                        colors={isActive ? ["#6366f1", "#a855f7"] : ["#252525", "#1a1a1a"]}
                        style={styles.scanButton}
                    >
                        <Icon size={24} color="#FFFFFF" strokeWidth={2} />
                    </LinearGradient>
                ) : (
                    <Icon
                        size={22}
                        color={isActive ? "#6366f1" : "#6b7280"}
                        strokeWidth={isActive ? 2.5 : 2}
                    />
                )}
            </Animated.View>

            {/* Label */}
            {!isCenterTab && (
                <Animated.Text
                    style={[
                        styles.label,
                        { color: isActive ? "#6366f1" : "#6b7280", opacity: isActive ? 1 : 0.7 },
                    ]}
                >
                    {tab.label}
                </Animated.Text>
            )}

            {/* Active indicator dot */}
            {isActive && !isCenterTab && (
                <Animated.View style={styles.activeDot}>
                    <LinearGradient
                        colors={["#6366f1", "#a855f7"]}
                        style={styles.activeDotGradient}
                    />
                </Animated.View>
            )}
        </AnimatedPressable>
    );
}

export function AnimatedBottomNav({
    activeTab,
    onTabPress,
    tabs,
}: AnimatedBottomNavProps) {
    const insets = useSafeAreaInsets();
    const tabItems = tabs || DEFAULT_TABS.map((t) => ({ ...t, onPress: () => onTabPress(t.key) }));

    return (
        <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 8) }]}>
            <BlurView intensity={80} tint="dark" style={styles.blur}>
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

                {/* Top border gradient */}
                <LinearGradient
                    colors={["rgba(99, 102, 241, 0.3)", "rgba(168, 85, 247, 0.1)", "transparent"]}
                    start={{ x: 0.5, y: 0 }}
                    end={{ x: 0.5, y: 1 }}
                    style={styles.topBorder}
                />
            </BlurView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 100,
    },
    blur: {
        marginHorizontal: 16,
        marginBottom: 8,
        borderRadius: 28,
        overflow: "hidden",
        backgroundColor: "rgba(15, 15, 20, 0.85)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.08)",
    },
    content: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-around",
        paddingVertical: 12,
        paddingHorizontal: 8,
    },
    tabButton: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 4,
    },
    iconContainer: {
        alignItems: "center",
        justifyContent: "center",
    },
    scanButton: {
        width: 52,
        height: 52,
        borderRadius: 26,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 12,
        elevation: 8,
    },
    label: {
        fontSize: 10,
        fontWeight: "600",
        marginTop: 4,
        letterSpacing: 0.3,
    },
    glow: {
        position: "absolute",
        top: -10,
        left: "50%",
        marginLeft: -25,
        width: 50,
        height: 50,
        borderRadius: 25,
    },
    glowGradient: {
        flex: 1,
        borderRadius: 25,
    },
    activeDot: {
        marginTop: 6,
        width: 4,
        height: 4,
        borderRadius: 2,
        overflow: "hidden",
    },
    activeDotGradient: {
        flex: 1,
    },
    topBorder: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: 1,
    },
});

export default AnimatedBottomNav;
