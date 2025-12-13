import React, { useState, useRef } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    Dimensions,
    Platform,
    FlatList,
    Animated,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import {
    QrCode,
    Users,
    MessageSquare,
    Sparkles,
    Network,
    ArrowRight,
    Check,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ThemedText } from "@/components/ThemedText";

const { width, height } = Dimensions.get("window");

interface OnboardingScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

const SLIDES = [
    {
        id: "1",
        icon: Network,
        title: "Build Your Network",
        subtitle: "Connect with professionals and expand your circle",
        description: "NEX helps you create meaningful professional connections with just a scan.",
        gradient: ["#6366f1", "#8b5cf6"],
    },
    {
        id: "2",
        icon: QrCode,
        title: "Digital Business Card",
        subtitle: "Share instantly, anywhere",
        description: "Your customizable digital card with QR code. No physical cards needed.",
        gradient: ["#06b6d4", "#0ea5e9"],
    },
    {
        id: "3",
        icon: Users,
        title: "Manage Connections",
        subtitle: "All your contacts in one place",
        description: "Track, organize, and nurture your professional relationships effortlessly.",
        gradient: ["#22c55e", "#10b981"],
    },
    {
        id: "4",
        icon: MessageSquare,
        title: "Stay Connected",
        subtitle: "Real-time messaging",
        description: "Chat with your connections and never miss an opportunity.",
        gradient: ["#f59e0b", "#f97316"],
    },
];

export default function OnboardingScreen({ navigation }: OnboardingScreenProps) {
    const insets = useSafeAreaInsets();
    const [activeIndex, setActiveIndex] = useState(0);
    const flatListRef = useRef<FlatList>(null);
    const scrollX = useRef(new Animated.Value(0)).current;

    const handleNext = async () => {
        triggerHaptic();
        if (activeIndex < SLIDES.length - 1) {
            flatListRef.current?.scrollToIndex({ index: activeIndex + 1 });
            setActiveIndex(activeIndex + 1);
        } else {
            await completeOnboarding();
        }
    };

    const handleSkip = async () => {
        triggerHaptic();
        await completeOnboarding();
    };

    const completeOnboarding = async () => {
        try {
            await AsyncStorage.setItem("hasSeenOnboarding", "true");
        } catch { }
        navigation.replace("Auth");
    };

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
        if (viewableItems.length > 0) {
            setActiveIndex(viewableItems[0].index);
        }
    }).current;

    const viewabilityConfig = useRef({ viewAreaCoveragePercentThreshold: 50 }).current;

    const renderSlide = ({ item, index }: { item: typeof SLIDES[0]; index: number }) => {
        const Icon = item.icon;
        const inputRange = [
            (index - 1) * width,
            index * width,
            (index + 1) * width,
        ];

        const scale = scrollX.interpolate({
            inputRange,
            outputRange: [0.8, 1, 0.8],
            extrapolate: "clamp",
        });

        const opacity = scrollX.interpolate({
            inputRange,
            outputRange: [0.5, 1, 0.5],
            extrapolate: "clamp",
        });

        return (
            <Animated.View
                style={[
                    styles.slide,
                    { width, opacity, transform: [{ scale }] },
                ]}
            >
                {/* Icon Container */}
                <View style={styles.iconContainer}>
                    <LinearGradient
                        colors={item.gradient as any}
                        style={styles.iconGradient}
                    >
                        <Icon size={60} color="#FFFFFF" strokeWidth={1.5} />
                    </LinearGradient>
                    {/* Glow effect */}
                    <View style={[styles.iconGlow, { backgroundColor: item.gradient[0] + "30" }]} />
                </View>

                {/* Text Content */}
                <View style={styles.textContainer}>
                    <ThemedText style={styles.title}>{item.title}</ThemedText>
                    <ThemedText style={styles.subtitle}>{item.subtitle}</ThemedText>
                    <ThemedText style={styles.description}>{item.description}</ThemedText>
                </View>
            </Animated.View>
        );
    };

    const renderPagination = () => (
        <View style={styles.pagination}>
            {SLIDES.map((_, index) => {
                const inputRange = [
                    (index - 1) * width,
                    index * width,
                    (index + 1) * width,
                ];

                const dotWidth = scrollX.interpolate({
                    inputRange,
                    outputRange: [10, 28, 10],
                    extrapolate: "clamp",
                });

                const dotOpacity = scrollX.interpolate({
                    inputRange,
                    outputRange: [0.3, 1, 0.3],
                    extrapolate: "clamp",
                });

                return (
                    <Animated.View
                        key={index}
                        style={[
                            styles.dot,
                            {
                                width: dotWidth,
                                opacity: dotOpacity,
                                backgroundColor: "#6366f1",
                            },
                        ]}
                    />
                );
            })}
        </View>
    );

    const isLastSlide = activeIndex === SLIDES.length - 1;

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#0a0a1a", "#050510", "#020208"]}
                style={StyleSheet.absoluteFill}
            />

            {/* Skip Button */}
            <Pressable
                onPress={handleSkip}
                style={[styles.skipButton, { top: insets.top + 16 }]}
            >
                <ThemedText style={styles.skipText}>Skip</ThemedText>
            </Pressable>

            {/* Slides */}
            <Animated.FlatList
                ref={flatListRef}
                data={SLIDES}
                renderItem={renderSlide}
                keyExtractor={(item) => item.id}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onScroll={Animated.event(
                    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                    { useNativeDriver: true }
                )}
                scrollEventThrottle={16}
                onViewableItemsChanged={onViewableItemsChanged}
                viewabilityConfig={viewabilityConfig}
            />

            {/* Bottom Section */}
            <View style={[styles.bottomSection, { paddingBottom: insets.bottom + 24 }]}>
                {renderPagination()}

                {/* Action Button */}
                <Pressable onPress={handleNext} style={styles.actionButton}>
                    <LinearGradient
                        colors={["#6366f1", "#8b5cf6"]}
                        style={styles.actionGradient}
                    >
                        {isLastSlide ? (
                            <>
                                <ThemedText style={styles.actionText}>Get Started</ThemedText>
                                <Check size={22} color="#FFFFFF" />
                            </>
                        ) : (
                            <>
                                <ThemedText style={styles.actionText}>Next</ThemedText>
                                <ArrowRight size={22} color="#FFFFFF" />
                            </>
                        )}
                    </LinearGradient>
                </Pressable>
            </View>

            {/* Decorative Elements */}
            <View style={styles.decorCircle1} />
            <View style={styles.decorCircle2} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050510",
    },
    skipButton: {
        position: "absolute",
        right: 24,
        zIndex: 10,
        paddingVertical: 8,
        paddingHorizontal: 16,
    },
    skipText: {
        fontSize: 16,
        color: "#9ca3af",
        fontWeight: "500",
    },
    slide: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 40,
        paddingTop: 60,
    },
    iconContainer: {
        marginBottom: 48,
        alignItems: "center",
        justifyContent: "center",
    },
    iconGradient: {
        width: 140,
        height: 140,
        borderRadius: 40,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 24,
        elevation: 12,
    },
    iconGlow: {
        position: "absolute",
        width: 200,
        height: 200,
        borderRadius: 100,
        zIndex: -1,
    },
    textContainer: {
        alignItems: "center",
    },
    title: {
        fontSize: 32,
        fontWeight: "800",
        color: "#FFFFFF",
        textAlign: "center",
        letterSpacing: -0.5,
    },
    subtitle: {
        fontSize: 18,
        fontWeight: "500",
        color: "#6366f1",
        textAlign: "center",
        marginTop: 8,
    },
    description: {
        fontSize: 16,
        color: "#9ca3af",
        textAlign: "center",
        marginTop: 16,
        lineHeight: 24,
    },
    bottomSection: {
        paddingHorizontal: 24,
    },
    pagination: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 32,
        gap: 8,
    },
    dot: {
        height: 10,
        borderRadius: 5,
    },
    actionButton: {
        borderRadius: 20,
        overflow: "hidden",
    },
    actionGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 18,
        gap: 10,
    },
    actionText: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    decorCircle1: {
        position: "absolute",
        top: -100,
        left: -100,
        width: 250,
        height: 250,
        borderRadius: 125,
        backgroundColor: "rgba(99, 102, 241, 0.05)",
    },
    decorCircle2: {
        position: "absolute",
        bottom: -80,
        right: -80,
        width: 200,
        height: 200,
        borderRadius: 100,
        backgroundColor: "rgba(99, 102, 241, 0.03)",
    },
});
