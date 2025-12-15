/**
 * ConnectionSuccessModal.tsx
 * 
 * A beautiful celebration modal shown when a connection is established.
 * Features confetti animation, profile previews, and auto-dismiss.
 */

import React, { useEffect } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    Dimensions,
    Platform,
    Modal,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming,
    withSequence,
    withDelay,
    withRepeat,
    interpolate,
    Extrapolation,
    FadeIn,
    FadeOut,
    ZoomIn,
    SlideInUp,
    runOnJS,
} from "react-native-reanimated";
import {
    CheckCircle2,
    Sparkles,
    Users,
    Zap,
    Heart,
} from "lucide-react-native";

import { ThemedText } from "@/components/ThemedText";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// ============================================
// TYPE DEFINITIONS
// ============================================
interface ConnectionSuccessModalProps {
    visible: boolean;
    onDismiss: () => void;
    currentUserName?: string;
    currentUserAvatar?: string | null;
    connectedUserName: string;
    connectedUserAvatar?: string | null;
    autoDismissMs?: number; // Default 3000ms
}

// ============================================
// CONFETTI PARTICLE
// ============================================
const ConfettiParticle = ({ delay, startX }: { delay: number; startX: number }) => {
    const translateY = useSharedValue(-50);
    const translateX = useSharedValue(0);
    const rotate = useSharedValue(0);
    const opacity = useSharedValue(1);
    const scale = useSharedValue(0);

    useEffect(() => {
        scale.value = withDelay(delay, withSpring(1, { damping: 8 }));
        translateY.value = withDelay(
            delay,
            withTiming(400, { duration: 2500 })
        );
        translateX.value = withDelay(
            delay,
            withRepeat(
                withSequence(
                    withTiming(20, { duration: 300 }),
                    withTiming(-20, { duration: 300 })
                ),
                -1,
                true
            )
        );
        rotate.value = withDelay(
            delay,
            withRepeat(withTiming(360, { duration: 1500 }), -1, false)
        );
        opacity.value = withDelay(delay + 1500, withTiming(0, { duration: 1000 }));
    }, []);

    const style = useAnimatedStyle(() => ({
        transform: [
            { translateX: startX + translateX.value },
            { translateY: translateY.value },
            { rotate: `${rotate.value}deg` },
            { scale: scale.value },
        ],
        opacity: opacity.value,
    }));

    const colors = ["#6366f1", "#a855f7", "#ec4899", "#22c55e", "#f59e0b", "#06b6d4"];
    const color = colors[Math.floor(Math.random() * colors.length)];

    return (
        <Animated.View style={[styles.confettiParticle, { backgroundColor: color }, style]} />
    );
};

// ============================================
// MAIN COMPONENT
// ============================================
export default function ConnectionSuccessModal({
    visible,
    onDismiss,
    currentUserName = "You",
    currentUserAvatar,
    connectedUserName,
    connectedUserAvatar,
    autoDismissMs = 3500,
}: ConnectionSuccessModalProps) {
    // Animation values
    const pulseScale = useSharedValue(1);
    const glowOpacity = useSharedValue(0.3);
    const ringScale = useSharedValue(0);
    const linkProgress = useSharedValue(0);

    // Trigger haptic on mount
    useEffect(() => {
        if (visible) {
            triggerHaptic();
            startAnimations();

            // Auto-dismiss timer
            const timer = setTimeout(() => {
                onDismiss();
            }, autoDismissMs);

            return () => clearTimeout(timer);
        }
    }, [visible]);

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            // Double vibrate for celebration
            setTimeout(async () => {
                await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            }, 200);
        } catch { }
    };

    const startAnimations = () => {
        // Pulse animation
        pulseScale.value = withRepeat(
            withSequence(
                withTiming(1.05, { duration: 800 }),
                withTiming(1, { duration: 800 })
            ),
            -1,
            true
        );

        // Glow animation
        glowOpacity.value = withRepeat(
            withSequence(
                withTiming(0.6, { duration: 1000 }),
                withTiming(0.3, { duration: 1000 })
            ),
            -1,
            true
        );

        // Ring expansion
        ringScale.value = withSequence(
            withDelay(300, withSpring(1.2, { damping: 8 })),
            withDelay(200, withTiming(1.5, { duration: 500 })),
            withTiming(0, { duration: 300 })
        );

        // Link animation
        linkProgress.value = withDelay(500, withSpring(1, { damping: 10 }));
    };

    // Animated styles
    const pulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: pulseScale.value }],
    }));

    const glowStyle = useAnimatedStyle(() => ({
        opacity: glowOpacity.value,
    }));

    const ringStyle = useAnimatedStyle(() => ({
        transform: [{ scale: ringScale.value }],
        opacity: interpolate(ringScale.value, [0, 0.5, 1.5], [0, 1, 0], Extrapolation.CLAMP),
    }));

    const linkStyle = useAnimatedStyle(() => ({
        transform: [{ scaleX: linkProgress.value }],
        opacity: linkProgress.value,
    }));

    // Generate confetti particles
    const confettiParticles = Array.from({ length: 20 }, (_, i) => ({
        id: i,
        delay: Math.random() * 500,
        startX: Math.random() * SCREEN_WIDTH - SCREEN_WIDTH / 2,
    }));

    if (!visible) return null;

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onDismiss}
        >
            <Pressable style={styles.overlay} onPress={onDismiss}>
                {/* Confetti Layer */}
                <View style={styles.confettiContainer}>
                    {confettiParticles.map((p) => (
                        <ConfettiParticle key={p.id} delay={p.delay} startX={p.startX} />
                    ))}
                </View>

                {/* Main Card */}
                <Animated.View
                    entering={ZoomIn.springify().damping(12)}
                    exiting={FadeOut.duration(200)}
                    style={styles.card}
                >
                    <Pressable onPress={(e) => e.stopPropagation()}>
                        <BlurView intensity={60} tint="dark" style={styles.cardBlur}>
                            {/* Gradient Border */}
                            <LinearGradient
                                colors={["rgba(99, 102, 241, 0.4)", "rgba(168, 85, 247, 0.3)", "rgba(236, 72, 153, 0.2)"]}
                                style={styles.cardBorder}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                            />

                            {/* Content */}
                            <View style={styles.content}>
                                {/* Success Icon with Glow */}
                                <Animated.View style={pulseStyle}>
                                    <View style={styles.successIconContainer}>
                                        <Animated.View style={[styles.successGlow, glowStyle]}>
                                            <LinearGradient
                                                colors={["rgba(34, 197, 94, 0.4)", "transparent"]}
                                                style={StyleSheet.absoluteFill}
                                            />
                                        </Animated.View>
                                        <Animated.View style={[styles.successRing, ringStyle]} />
                                        <LinearGradient
                                            colors={["#22c55e", "#10b981"]}
                                            style={styles.successIcon}
                                        >
                                            <CheckCircle2 size={36} color="#FFFFFF" fill="#22c55e" />
                                        </LinearGradient>
                                    </View>
                                </Animated.View>

                                {/* Title */}
                                <Animated.View entering={SlideInUp.delay(200)}>
                                    <ThemedText style={styles.title}>Connection Established!</ThemedText>
                                </Animated.View>

                                {/* Profile Connection Visual */}
                                <Animated.View
                                    entering={FadeIn.delay(400)}
                                    style={styles.profilesContainer}
                                >
                                    {/* Current User Avatar */}
                                    <View style={styles.avatarWrapper}>
                                        {currentUserAvatar ? (
                                            <Image
                                                source={{ uri: currentUserAvatar }}
                                                style={styles.avatar}
                                                contentFit="cover"
                                            />
                                        ) : (
                                            <LinearGradient
                                                colors={["#6366f1", "#a855f7"]}
                                                style={styles.avatarPlaceholder}
                                            >
                                                <ThemedText style={styles.avatarText}>
                                                    {currentUserName.charAt(0).toUpperCase()}
                                                </ThemedText>
                                            </LinearGradient>
                                        )}
                                        <View style={styles.avatarBadge}>
                                            <Sparkles size={12} color="#FFFFFF" />
                                        </View>
                                    </View>

                                    {/* Connection Link */}
                                    <View style={styles.linkContainer}>
                                        <Animated.View style={[styles.linkLine, linkStyle]}>
                                            <LinearGradient
                                                colors={["#6366f1", "#a855f7", "#ec4899"]}
                                                start={{ x: 0, y: 0 }}
                                                end={{ x: 1, y: 0 }}
                                                style={styles.linkGradient}
                                            />
                                        </Animated.View>
                                        <Animated.View
                                            entering={ZoomIn.delay(600)}
                                            style={styles.linkIcon}
                                        >
                                            <Zap size={16} color="#FFFFFF" />
                                        </Animated.View>
                                    </View>

                                    {/* Connected User Avatar */}
                                    <View style={styles.avatarWrapper}>
                                        {connectedUserAvatar ? (
                                            <Image
                                                source={{ uri: connectedUserAvatar }}
                                                style={styles.avatar}
                                                contentFit="cover"
                                            />
                                        ) : (
                                            <LinearGradient
                                                colors={["#a855f7", "#ec4899"]}
                                                style={styles.avatarPlaceholder}
                                            >
                                                <ThemedText style={styles.avatarText}>
                                                    {connectedUserName.charAt(0).toUpperCase()}
                                                </ThemedText>
                                            </LinearGradient>
                                        )}
                                        <View style={[styles.avatarBadge, { backgroundColor: "#ec4899" }]}>
                                            <Heart size={12} color="#FFFFFF" fill="#FFFFFF" />
                                        </View>
                                    </View>
                                </Animated.View>

                                {/* Message */}
                                <Animated.View entering={FadeIn.delay(500)}>
                                    <ThemedText style={styles.message}>
                                        You are now connected with
                                    </ThemedText>
                                    <ThemedText style={styles.connectedName}>
                                        {connectedUserName}
                                    </ThemedText>
                                </Animated.View>

                                {/* Network Stats */}
                                <Animated.View
                                    entering={SlideInUp.delay(700)}
                                    style={styles.statsRow}
                                >
                                    <View style={styles.statItem}>
                                        <Users size={16} color="#a5b4fc" />
                                        <ThemedText style={styles.statText}>
                                            Network Expanded
                                        </ThemedText>
                                    </View>
                                </Animated.View>

                                {/* Tap to dismiss hint */}
                                <Animated.View entering={FadeIn.delay(800)}>
                                    <ThemedText style={styles.dismissHint}>
                                        Tap anywhere to continue
                                    </ThemedText>
                                </Animated.View>
                            </View>
                        </BlurView>
                    </Pressable>
                </Animated.View>
            </Pressable>
        </Modal>
    );
}

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.85)",
        justifyContent: "center",
        alignItems: "center",
        padding: 24,
    },
    confettiContainer: {
        ...StyleSheet.absoluteFillObject,
        alignItems: "center",
        overflow: "hidden",
    },
    confettiParticle: {
        position: "absolute",
        top: 0,
        width: 10,
        height: 10,
        borderRadius: 2,
    },
    card: {
        width: "100%",
        maxWidth: 340,
        borderRadius: 28,
        overflow: "hidden",
    },
    cardBlur: {
        overflow: "hidden",
        borderRadius: 28,
    },
    cardBorder: {
        ...StyleSheet.absoluteFillObject,
        borderRadius: 28,
        padding: 2,
    },
    content: {
        margin: 2,
        borderRadius: 26,
        backgroundColor: "rgba(15, 15, 30, 0.95)",
        padding: 32,
        alignItems: "center",
    },
    successIconContainer: {
        position: "relative",
        marginBottom: 24,
    },
    successGlow: {
        position: "absolute",
        top: -30,
        left: -30,
        width: 130,
        height: 130,
        borderRadius: 65,
    },
    successRing: {
        position: "absolute",
        top: -10,
        left: -10,
        width: 90,
        height: 90,
        borderRadius: 45,
        borderWidth: 2,
        borderColor: "#22c55e",
    },
    successIcon: {
        width: 70,
        height: 70,
        borderRadius: 35,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#22c55e",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 20,
        elevation: 10,
    },
    title: {
        fontSize: 22,
        fontWeight: "800",
        color: "#FFFFFF",
        textAlign: "center",
        marginBottom: 24,
        letterSpacing: -0.3,
    },
    profilesContainer: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 24,
    },
    avatarWrapper: {
        position: "relative",
    },
    avatar: {
        width: 64,
        height: 64,
        borderRadius: 32,
        borderWidth: 3,
        borderColor: "#6366f1",
    },
    avatarPlaceholder: {
        width: 64,
        height: 64,
        borderRadius: 32,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 3,
        borderColor: "rgba(255, 255, 255, 0.2)",
    },
    avatarText: {
        fontSize: 24,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    avatarBadge: {
        position: "absolute",
        bottom: -4,
        right: -4,
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: "#0f0f1f",
    },
    linkContainer: {
        width: 80,
        height: 4,
        marginHorizontal: 12,
        position: "relative",
        alignItems: "center",
        justifyContent: "center",
    },
    linkLine: {
        position: "absolute",
        height: 4,
        width: "100%",
        borderRadius: 2,
        overflow: "hidden",
    },
    linkGradient: {
        flex: 1,
    },
    linkIcon: {
        position: "absolute",
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: "#0f0f1f",
    },
    message: {
        fontSize: 14,
        color: "#9ca3af",
        textAlign: "center",
        marginBottom: 4,
    },
    connectedName: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
        textAlign: "center",
        marginBottom: 20,
    },
    statsRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(99, 102, 241, 0.1)",
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 20,
        marginBottom: 20,
    },
    statItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    statText: {
        fontSize: 13,
        color: "#a5b4fc",
        fontWeight: "500",
    },
    dismissHint: {
        fontSize: 12,
        color: "#6b7280",
    },
});
