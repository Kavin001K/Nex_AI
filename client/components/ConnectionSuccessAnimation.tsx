import React, { useEffect, useCallback } from "react";
import { StyleSheet, View, Dimensions, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withSequence,
    withTiming,
    withDelay,
    interpolate,
    Easing,
    runOnJS,
    FadeIn,
    FadeOut,
} from "react-native-reanimated";
import { CheckCircle, Sparkles, Zap, Users } from "lucide-react-native";
import { ThemedText } from "./ThemedText";

const { width, height } = Dimensions.get("window");

interface ConnectionSuccessAnimationProps {
    visible: boolean;
    yourAvatar?: string | null;
    yourName: string;
    theirAvatar?: string | null;
    theirName: string;
    onComplete?: () => void;
}

// Confetti particle component
const ConfettiParticle = ({
    delay,
    startX,
    color,
}: {
    delay: number;
    startX: number;
    color: string;
}) => {
    const translateY = useSharedValue(-50);
    const translateX = useSharedValue(0);
    const rotate = useSharedValue(0);
    const opacity = useSharedValue(0);

    useEffect(() => {
        const randomX = (Math.random() - 0.5) * 200;
        const randomRotation = Math.random() * 720;

        opacity.value = withDelay(delay, withTiming(1, { duration: 100 }));
        translateY.value = withDelay(
            delay,
            withTiming(height + 100, {
                duration: 2000 + Math.random() * 1000,
                easing: Easing.out(Easing.quad),
            })
        );
        translateX.value = withDelay(
            delay,
            withSequence(
                withTiming(randomX * 0.5, { duration: 500 }),
                withTiming(randomX, { duration: 1500 })
            )
        );
        rotate.value = withDelay(
            delay,
            withTiming(randomRotation, { duration: 2500 })
        );
    }, []);

    const style = useAnimatedStyle(() => ({
        transform: [
            { translateX: translateX.value },
            { translateY: translateY.value },
            { rotate: `${rotate.value}deg` },
        ],
        opacity: opacity.value,
    }));

    return (
        <Animated.View
            style={[
                styles.confettiParticle,
                { left: startX, backgroundColor: color },
                style,
            ]}
        />
    );
};

// Sparkle component
const Sparkle = ({ delay, x, y }: { delay: number; x: number; y: number }) => {
    const scale = useSharedValue(0);
    const opacity = useSharedValue(0);
    const rotate = useSharedValue(0);

    useEffect(() => {
        scale.value = withDelay(
            delay,
            withSequence(
                withSpring(1, { damping: 8 }),
                withDelay(400, withTiming(0, { duration: 300 }))
            )
        );
        opacity.value = withDelay(
            delay,
            withSequence(
                withTiming(1, { duration: 200 }),
                withDelay(400, withTiming(0, { duration: 300 }))
            )
        );
        rotate.value = withDelay(delay, withTiming(180, { duration: 800 }));
    }, []);

    const style = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }, { rotate: `${rotate.value}deg` }],
        opacity: opacity.value,
    }));

    return (
        <Animated.View style={[styles.sparkle, { left: x, top: y }, style]}>
            <Sparkles size={24} color="#f59e0b" />
        </Animated.View>
    );
};

export function ConnectionSuccessAnimation({
    visible,
    yourAvatar,
    yourName,
    theirAvatar,
    theirName,
    onComplete,
}: ConnectionSuccessAnimationProps) {
    // Animation values
    const containerScale = useSharedValue(0);
    const avatarLeftX = useSharedValue(-100);
    const avatarRightX = useSharedValue(100);
    const avatarScale = useSharedValue(0.5);
    const checkScale = useSharedValue(0);
    const pulseScale = useSharedValue(1);
    const textOpacity = useSharedValue(0);
    const textTranslateY = useSharedValue(30);
    const lightningOpacity = useSharedValue(0);

    useEffect(() => {
        if (!visible) {
            // Reset values
            containerScale.value = 0;
            avatarLeftX.value = -100;
            avatarRightX.value = 100;
            avatarScale.value = 0.5;
            checkScale.value = 0;
            pulseScale.value = 1;
            textOpacity.value = 0;
            textTranslateY.value = 30;
            lightningOpacity.value = 0;
            return;
        }

        // Animation sequence
        containerScale.value = withSpring(1, { damping: 12 });

        // Avatars fly in from sides
        avatarLeftX.value = withDelay(
            200,
            withSpring(-40, { damping: 12, stiffness: 100 })
        );
        avatarRightX.value = withDelay(
            200,
            withSpring(40, { damping: 12, stiffness: 100 })
        );
        avatarScale.value = withDelay(200, withSpring(1, { damping: 10 }));

        // Lightning flash when avatars meet
        lightningOpacity.value = withDelay(
            500,
            withSequence(
                withTiming(1, { duration: 100 }),
                withTiming(0, { duration: 200 }),
                withTiming(0.5, { duration: 100 }),
                withTiming(0, { duration: 200 })
            )
        );

        // Checkmark appears
        checkScale.value = withDelay(700, withSpring(1, { damping: 8 }));

        // Pulse effect
        pulseScale.value = withDelay(
            800,
            withSequence(
                withSpring(1.2, { damping: 4 }),
                withSpring(1, { damping: 8 })
            )
        );

        // Text fades in
        textOpacity.value = withDelay(900, withTiming(1, { duration: 400 }));
        textTranslateY.value = withDelay(
            900,
            withSpring(0, { damping: 12 })
        );

        // Auto complete after animation
        if (onComplete) {
            const timeout = setTimeout(() => {
                onComplete();
            }, 4000);
            return () => clearTimeout(timeout);
        }
    }, [visible]);

    // Animated styles
    const containerStyle = useAnimatedStyle(() => ({
        transform: [{ scale: containerScale.value }],
    }));

    const avatarLeftStyle = useAnimatedStyle(() => ({
        transform: [
            { translateX: avatarLeftX.value },
            { scale: avatarScale.value },
        ],
    }));

    const avatarRightStyle = useAnimatedStyle(() => ({
        transform: [
            { translateX: avatarRightX.value },
            { scale: avatarScale.value },
        ],
    }));

    const checkStyle = useAnimatedStyle(() => ({
        transform: [{ scale: checkScale.value }],
        opacity: checkScale.value,
    }));

    const pulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: pulseScale.value }],
    }));

    const textStyle = useAnimatedStyle(() => ({
        opacity: textOpacity.value,
        transform: [{ translateY: textTranslateY.value }],
    }));

    const lightningStyle = useAnimatedStyle(() => ({
        opacity: lightningOpacity.value,
    }));

    if (!visible) return null;

    // Generate confetti particles
    const confettiColors = [
        "#6366f1",
        "#a855f7",
        "#22c55e",
        "#f59e0b",
        "#06b6d4",
        "#ec4899",
    ];
    const confettiParticles = [...Array(30)].map((_, i) => ({
        id: i,
        delay: 700 + Math.random() * 300,
        startX: Math.random() * width,
        color: confettiColors[i % confettiColors.length],
    }));

    // Generate sparkles
    const sparkles = [...Array(6)].map((_, i) => ({
        id: i,
        delay: 800 + i * 100,
        x: width / 2 - 100 + Math.random() * 200,
        y: height / 2 - 150 + Math.random() * 100,
    }));

    return (
        <Animated.View
            entering={FadeIn.duration(300)}
            exiting={FadeOut.duration(300)}
            style={styles.container}
        >
            <BlurView intensity={90} tint="dark" style={StyleSheet.absoluteFill} />

            {/* Confetti particles */}
            {confettiParticles.map((p) => (
                <ConfettiParticle
                    key={p.id}
                    delay={p.delay}
                    startX={p.startX}
                    color={p.color}
                />
            ))}

            {/* Sparkles */}
            {sparkles.map((s) => (
                <Sparkle key={s.id} delay={s.delay} x={s.x} y={s.y} />
            ))}

            <Animated.View style={[styles.content, containerStyle]}>
                {/* Pulse ring */}
                <Animated.View style={[styles.pulseRing, pulseStyle]}>
                    <LinearGradient
                        colors={["rgba(99, 102, 241, 0.2)", "rgba(168, 85, 247, 0.1)"]}
                        style={styles.pulseGradient}
                    />
                </Animated.View>

                {/* Lightning flash overlay */}
                <Animated.View style={[styles.lightningOverlay, lightningStyle]}>
                    <Zap size={60} color="#f59e0b" />
                </Animated.View>

                {/* Avatar container */}
                <View style={styles.avatarsContainer}>
                    {/* Your avatar - Left */}
                    <Animated.View style={[styles.avatarWrapper, avatarLeftStyle]}>
                        {yourAvatar ? (
                            <Image source={{ uri: yourAvatar }} style={styles.avatar} />
                        ) : (
                            <LinearGradient
                                colors={["#6366f1", "#a855f7"]}
                                style={styles.avatarPlaceholder}
                            >
                                <ThemedText style={styles.avatarInitial}>
                                    {yourName.charAt(0).toUpperCase()}
                                </ThemedText>
                            </LinearGradient>
                        )}
                    </Animated.View>

                    {/* Connection indicator - Center */}
                    <Animated.View style={[styles.checkContainer, checkStyle]}>
                        <LinearGradient
                            colors={["#22c55e", "#16a34a"]}
                            style={styles.checkGradient}
                        >
                            <CheckCircle size={32} color="#FFFFFF" strokeWidth={2.5} />
                        </LinearGradient>
                    </Animated.View>

                    {/* Their avatar - Right */}
                    <Animated.View style={[styles.avatarWrapper, avatarRightStyle]}>
                        {theirAvatar ? (
                            <Image source={{ uri: theirAvatar }} style={styles.avatar} />
                        ) : (
                            <LinearGradient
                                colors={["#a855f7", "#6366f1"]}
                                style={styles.avatarPlaceholder}
                            >
                                <ThemedText style={styles.avatarInitial}>
                                    {theirName.charAt(0).toUpperCase()}
                                </ThemedText>
                            </LinearGradient>
                        )}
                    </Animated.View>
                </View>

                {/* Text content */}
                <Animated.View style={[styles.textContainer, textStyle]}>
                    <View style={styles.connectedBadge}>
                        <Users size={16} color="#22c55e" />
                        <ThemedText style={styles.connectedText}>Connected!</ThemedText>
                    </View>

                    <ThemedText style={styles.title}>
                        You and {theirName.split(" ")[0]} are now connected
                    </ThemedText>

                    <ThemedText style={styles.subtitle}>
                        Start a conversation to strengthen your connection
                    </ThemedText>
                </Animated.View>
            </Animated.View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: "center",
        alignItems: "center",
        zIndex: 1000,
    },
    content: {
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        paddingHorizontal: 32,
    },
    pulseRing: {
        position: "absolute",
        width: 250,
        height: 250,
        borderRadius: 125,
        overflow: "hidden",
    },
    pulseGradient: {
        flex: 1,
        borderRadius: 125,
    },
    lightningOverlay: {
        position: "absolute",
        zIndex: 10,
    },
    avatarsContainer: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        height: 100,
        marginBottom: 40,
    },
    avatarWrapper: {
        width: 80,
        height: 80,
        borderRadius: 40,
        overflow: "hidden",
        borderWidth: 3,
        borderColor: "#FFFFFF",
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 15,
        elevation: 10,
    },
    avatar: {
        width: "100%",
        height: "100%",
    },
    avatarPlaceholder: {
        width: "100%",
        height: "100%",
        alignItems: "center",
        justifyContent: "center",
    },
    avatarInitial: {
        fontSize: 28,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    checkContainer: {
        width: 56,
        height: 56,
        borderRadius: 28,
        overflow: "hidden",
        marginHorizontal: -16,
        zIndex: 5,
        shadowColor: "#22c55e",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 15,
        elevation: 10,
    },
    checkGradient: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    textContainer: {
        alignItems: "center",
    },
    connectedBadge: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(34, 197, 94, 0.15)",
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        marginBottom: 16,
        gap: 8,
    },
    connectedText: {
        fontSize: 14,
        fontWeight: "600",
        color: "#22c55e",
    },
    title: {
        fontSize: 24,
        fontWeight: "700",
        color: "#FFFFFF",
        textAlign: "center",
        letterSpacing: -0.5,
    },
    subtitle: {
        fontSize: 16,
        color: "#9ca3af",
        textAlign: "center",
        marginTop: 12,
        lineHeight: 24,
    },
    confettiParticle: {
        position: "absolute",
        width: 10,
        height: 10,
        borderRadius: 2,
        top: -50,
    },
    sparkle: {
        position: "absolute",
        zIndex: 100,
    },
});

export default ConnectionSuccessAnimation;
