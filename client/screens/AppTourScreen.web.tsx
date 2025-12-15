import React, { useState, useRef } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    Dimensions,
    Platform,
    ScrollView,
    NativeSyntheticEvent,
    NativeScrollEvent,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
    FadeIn,
    FadeInDown,
    FadeInUp,
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    interpolate,
    Extrapolation,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    QrCode,
    Users,
    Sparkles,
    Calendar,
    MessageSquare,
    ArrowRight,
    CheckCircle,
    X,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import AsyncStorage from "@react-native-async-storage/async-storage";

// AsyncStorage key for tour completion
const APP_TOUR_COMPLETE_KEY = "@nex_app_tour_complete";

import { ThemedText } from "@/components/ThemedText";
import { useAuth } from "@/hooks/useAuth";

const { width, height } = Dimensions.get("window");

interface AppTourScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface TourStep {
    id: number;
    icon: React.ReactNode;
    title: string;
    description: string;
    gradient: [string, string];
    tip: string;
}

const tourSteps: TourStep[] = [
    {
        id: 1,
        icon: <QrCode size={64} color="#FFFFFF" />,
        title: "Scan & Connect",
        description: "Exchange contact info instantly by scanning QR codes. No typing, no hassle – just point and connect.",
        gradient: ["#6366f1", "#818cf8"],
        tip: "💡 Tap 'My Card' to show your personal QR code",
    },
    {
        id: 2,
        icon: <Users size={64} color="#FFFFFF" />,
        title: "Build Your Network",
        description: "Watch your professional network grow on the visual network map. See connections and discover mutual contacts.",
        gradient: ["#a855f7", "#c084fc"],
        tip: "💡 The closer the node, the stronger your connection",
    },
    {
        id: 3,
        icon: <MessageSquare size={64} color="#FFFFFF" />,
        title: "Start Conversations",
        description: "Message your connections directly within the app. Follow up on meetings and nurture relationships.",
        gradient: ["#22c55e", "#4ade80"],
        tip: "💡 Real-time messaging keeps you connected",
    },
    {
        id: 4,
        icon: <Calendar size={64} color="#FFFFFF" />,
        title: "Discover Events",
        description: "Find networking events, register with one tap, and get your entry pass QR code instantly.",
        gradient: ["#f59e0b", "#fbbf24"],
        tip: "💡 Your entry pass is stored in 'My Tickets'",
    },
    {
        id: 5,
        icon: <Sparkles size={64} color="#FFFFFF" />,
        title: "You're All Set!",
        description: "Complete your profile to stand out. Add your skills, links, and photo to make meaningful connections.",
        gradient: ["#6366f1", "#a855f7"],
        tip: "✨ Let's complete your profile now",
    },
];

export default function AppTourScreen({ navigation }: AppTourScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const scrollViewRef = useRef<ScrollView>(null);
    const [currentPage, setCurrentPage] = useState(0);
    const animatedValue = useSharedValue(0);

    const handleNext = () => {
        if (currentPage < tourSteps.length - 1) {
            const nextPage = currentPage + 1;
            scrollViewRef.current?.scrollTo({ x: nextPage * width, animated: true });
            setCurrentPage(nextPage);
            animatedValue.value = withSpring(nextPage);
        } else {
            handleFinish();
        }
    };

    const handleSkip = async () => {
        // Mark tour as complete so user doesn't see it again
        try {
            await AsyncStorage.setItem(APP_TOUR_COMPLETE_KEY, "true");
        } catch { }
        navigation.replace("Dashboard");
    };

    const handleFinish = async () => {
        // Mark tour as complete
        try {
            await AsyncStorage.setItem(APP_TOUR_COMPLETE_KEY, "true");
        } catch { }
        // Navigate to Dashboard - user has completed the full onboarding flow
        navigation.replace("Dashboard");
    };

    const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        const offsetX = e.nativeEvent.contentOffset.x;
        const page = Math.round(offsetX / width);
        if (page !== currentPage && page >= 0 && page < tourSteps.length) {
            setCurrentPage(page);
            animatedValue.value = withSpring(page);
        }
    };

    const renderDots = () => (
        <View style={styles.dotsContainer}>
            {tourSteps.map((_, index) => {
                const dotStyle = useAnimatedStyle(() => {
                    const scale = interpolate(
                        animatedValue.value,
                        [index - 1, index, index + 1],
                        [1, 1.3, 1],
                        Extrapolation.CLAMP
                    );
                    const opacity = interpolate(
                        animatedValue.value,
                        [index - 1, index, index + 1],
                        [0.3, 1, 0.3],
                        Extrapolation.CLAMP
                    );
                    return {
                        transform: [{ scale }],
                        opacity,
                    };
                });

                return (
                    <Animated.View
                        key={index}
                        style={[
                            styles.dot,
                            index === currentPage && styles.dotActive,
                            dotStyle,
                        ]}
                    />
                );
            })}
        </View>
    );

    const renderStep = (step: TourStep, index: number) => (
        <View key={step.id} style={[styles.step, { width }]}>
            <View style={styles.stepContent}>
                {/* Icon with gradient background */}
                <Animated.View
                    entering={FadeInDown.delay(200).springify()}
                    style={styles.iconWrapper}
                >
                    <LinearGradient
                        colors={step.gradient}
                        style={styles.iconGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                    >
                        {step.icon}
                    </LinearGradient>
                </Animated.View>

                {/* Title */}
                <Animated.View entering={FadeInUp.delay(300).springify()}>
                    <ThemedText style={styles.stepTitle}>{step.title}</ThemedText>
                </Animated.View>

                {/* Description */}
                <Animated.View entering={FadeInUp.delay(400).springify()}>
                    <ThemedText style={styles.stepDescription}>{step.description}</ThemedText>
                </Animated.View>

                {/* Tip */}
                <Animated.View
                    entering={FadeIn.delay(500)}
                    style={styles.tipContainer}
                >
                    <ThemedText style={styles.tipText}>{step.tip}</ThemedText>
                </Animated.View>
            </View>
        </View>
    );

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#0f172a", "#050505", "#050505"]}
                style={StyleSheet.absoluteFill}
            />

            {/* Background Decoration */}
            <View style={styles.decorationContainer}>
                <LinearGradient
                    colors={[`${tourSteps[currentPage].gradient[0]}20`, "transparent"]}
                    style={styles.decoration}
                />
            </View>

            {/* Header */}
            <Animated.View
                entering={FadeIn}
                style={[styles.header, { paddingTop: insets.top + 8 }]}
            >
                <ThemedText style={styles.headerTitle}>Welcome Tour</ThemedText>
                <Pressable onPress={handleSkip} style={styles.skipButton}>
                    <X size={24} color="#757575" />
                </Pressable>
            </Animated.View>

            {/* ScrollView replacing PagerView for Web */}
            <ScrollView
                ref={scrollViewRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onScroll={onScroll}
                scrollEventThrottle={16}
                style={styles.pager}
            >
                {tourSteps.map((step, index) => renderStep(step, index))}
            </ScrollView>

            {/* Footer */}
            <Animated.View
                entering={FadeInUp.delay(300)}
                style={[styles.footer, { paddingBottom: insets.bottom + 20 }]}
            >
                {/* Progress Dots */}
                {renderDots()}

                {/* Step Counter */}
                <ThemedText style={styles.stepCounter}>
                    {currentPage + 1} of {tourSteps.length}
                </ThemedText>

                {/* Next Button */}
                <Pressable onPress={handleNext} style={styles.nextButton}>
                    <LinearGradient
                        colors={tourSteps[currentPage].gradient}
                        style={styles.nextGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                    >
                        <ThemedText style={styles.nextText}>
                            {currentPage === tourSteps.length - 1 ? "Complete Profile" : "Next"}
                        </ThemedText>
                        {currentPage === tourSteps.length - 1 ? (
                            <CheckCircle size={20} color="#FFFFFF" />
                        ) : (
                            <ArrowRight size={20} color="#FFFFFF" />
                        )}
                    </LinearGradient>
                </Pressable>

                {/* Skip Text */}
                {currentPage < tourSteps.length - 1 && (
                    <Pressable onPress={handleSkip}>
                        <ThemedText style={styles.skipText}>Skip Tour</ThemedText>
                    </Pressable>
                )}
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050505",
    },
    decorationContainer: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: height * 0.5,
    },
    decoration: {
        flex: 1,
        borderBottomLeftRadius: 100,
        borderBottomRightRadius: 100,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 16,
        paddingBottom: 16,
    },
    headerTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#757575",
    },
    skipButton: {
        position: "absolute",
        right: 16,
        top: 16,
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "#1E1E1E",
        alignItems: "center",
        justifyContent: "center",
    },
    pager: {
        flex: 1,
    },
    step: {
        flex: 1,
        justifyContent: "center",
        paddingHorizontal: 32,
    },
    stepContent: {
        alignItems: "center",
    },
    iconWrapper: {
        marginBottom: 32,
    },
    iconGradient: {
        width: 140,
        height: 140,
        borderRadius: 70,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.4,
        shadowRadius: 20,
        elevation: 15,
    },
    stepTitle: {
        fontSize: 28,
        fontWeight: "800",
        color: "#FFFFFF",
        textAlign: "center",
        marginBottom: 16,
    },
    stepDescription: {
        fontSize: 16,
        color: "#B0B0B0",
        textAlign: "center",
        lineHeight: 24,
        paddingHorizontal: 16,
        marginBottom: 24,
    },
    tipContainer: {
        backgroundColor: "rgba(99, 102, 241, 0.1)",
        paddingVertical: 12,
        paddingHorizontal: 20,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.2)",
    },
    tipText: {
        fontSize: 14,
        color: "#6366f1",
        textAlign: "center",
    },
    footer: {
        alignItems: "center",
        paddingHorizontal: 32,
        gap: 16,
    },
    dotsContainer: {
        flexDirection: "row",
        gap: 10,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: "#6366f1",
    },
    dotActive: {
        backgroundColor: "#FFFFFF",
    },
    stepCounter: {
        fontSize: 13,
        color: "#757575",
    },
    nextButton: {
        width: "100%",
        borderRadius: 16,
        overflow: "hidden",
    },
    nextGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 16,
        gap: 8,
    },
    nextText: {
        fontSize: 17,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    skipText: {
        fontSize: 14,
        color: "#757575",
        marginTop: 8,
    },
});
