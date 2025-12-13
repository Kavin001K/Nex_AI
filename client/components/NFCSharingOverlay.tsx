import React, { useEffect } from "react";
import { StyleSheet, View, Dimensions, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withSequence,
    withTiming,
    withRepeat,
    interpolate,
    Easing,
    FadeIn,
    FadeOut,
    runOnJS,
} from "react-native-reanimated";
import { Smartphone, CheckCircle, XCircle, Wifi } from "lucide-react-native";
import { ThemedText } from "./ThemedText";

const { width, height } = Dimensions.get("window");

interface NFCSharingOverlayProps {
    visible: boolean;
    status: "scanning" | "success" | "error" | "idle";
    contactName?: string;
    onDismiss?: () => void;
}

export function NFCSharingOverlay({
    visible,
    status,
    contactName,
    onDismiss,
}: NFCSharingOverlayProps) {
    // Animation values
    const pulseScale = useSharedValue(1);
    const ringScale1 = useSharedValue(0.5);
    const ringOpacity1 = useSharedValue(0.8);
    const ringScale2 = useSharedValue(0.5);
    const ringOpacity2 = useSharedValue(0.6);
    const ringScale3 = useSharedValue(0.5);
    const ringOpacity3 = useSharedValue(0.4);
    const phoneRotate = useSharedValue(0);
    const successScale = useSharedValue(0);
    const particleOpacity = useSharedValue(0);

    useEffect(() => {
        if (!visible) return;

        if (status === "scanning") {
            // Pulse animation for the center phone
            pulseScale.value = withRepeat(
                withSequence(
                    withTiming(1.1, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
                    withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.ease) })
                ),
                -1,
                false
            );

            // Expanding ring animations
            ringScale1.value = withRepeat(
                withSequence(
                    withTiming(0.5, { duration: 0 }),
                    withTiming(2, { duration: 2000, easing: Easing.out(Easing.ease) })
                ),
                -1,
                false
            );
            ringOpacity1.value = withRepeat(
                withSequence(
                    withTiming(0.8, { duration: 0 }),
                    withTiming(0, { duration: 2000, easing: Easing.out(Easing.ease) })
                ),
                -1,
                false
            );

            ringScale2.value = withRepeat(
                withSequence(
                    withTiming(0.5, { duration: 0 }),
                    withTiming(2, { duration: 2000, easing: Easing.out(Easing.ease) })
                ),
                -1,
                false
            );
            ringOpacity2.value = withRepeat(
                withSequence(
                    withTiming(0.6, { duration: 0 }),
                    withTiming(0, { duration: 2000, easing: Easing.out(Easing.ease) })
                ),
                -1,
                false
            );

            // Stagger the second ring
            setTimeout(() => {
                ringScale2.value = withRepeat(
                    withSequence(
                        withTiming(0.5, { duration: 0 }),
                        withTiming(2, { duration: 2000, easing: Easing.out(Easing.ease) })
                    ),
                    -1,
                    false
                );
            }, 667);

            // Stagger the third ring
            setTimeout(() => {
                ringScale3.value = withRepeat(
                    withSequence(
                        withTiming(0.5, { duration: 0 }),
                        withTiming(2, { duration: 2000, easing: Easing.out(Easing.ease) })
                    ),
                    -1,
                    false
                );
                ringOpacity3.value = withRepeat(
                    withSequence(
                        withTiming(0.4, { duration: 0 }),
                        withTiming(0, { duration: 2000, easing: Easing.out(Easing.ease) })
                    ),
                    -1,
                    false
                );
            }, 1333);

            // Subtle phone rotation
            phoneRotate.value = withRepeat(
                withSequence(
                    withTiming(-5, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
                    withTiming(5, { duration: 2000, easing: Easing.inOut(Easing.ease) })
                ),
                -1,
                true
            );
        } else if (status === "success") {
            // Success animation
            successScale.value = withSpring(1, { damping: 12, stiffness: 100 });
            pulseScale.value = withSpring(0.8, { damping: 15 });

            // Particle burst effect
            particleOpacity.value = withSequence(
                withTiming(1, { duration: 200 }),
                withTiming(0, { duration: 1000 })
            );

            // Auto dismiss after success
            if (onDismiss) {
                setTimeout(() => {
                    onDismiss();
                }, 2500);
            }
        } else if (status === "error") {
            // Error shake animation
            phoneRotate.value = withSequence(
                withTiming(-10, { duration: 50 }),
                withTiming(10, { duration: 100 }),
                withTiming(-10, { duration: 100 }),
                withTiming(10, { duration: 100 }),
                withTiming(0, { duration: 100 })
            );

            // Auto dismiss after error
            if (onDismiss) {
                setTimeout(() => {
                    onDismiss();
                }, 3000);
            }
        }

        return () => {
            // Reset values
            pulseScale.value = 1;
            ringScale1.value = 0.5;
            ringOpacity1.value = 0.8;
            ringScale2.value = 0.5;
            ringOpacity2.value = 0.6;
            ringScale3.value = 0.5;
            ringOpacity3.value = 0.4;
            phoneRotate.value = 0;
            successScale.value = 0;
            particleOpacity.value = 0;
        };
    }, [visible, status]);

    // Animated styles
    const pulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: pulseScale.value }, { rotate: `${phoneRotate.value}deg` }],
    }));

    const ring1Style = useAnimatedStyle(() => ({
        transform: [{ scale: ringScale1.value }],
        opacity: ringOpacity1.value,
    }));

    const ring2Style = useAnimatedStyle(() => ({
        transform: [{ scale: ringScale2.value }],
        opacity: ringOpacity2.value,
    }));

    const ring3Style = useAnimatedStyle(() => ({
        transform: [{ scale: ringScale3.value }],
        opacity: ringOpacity3.value,
    }));

    const successStyle = useAnimatedStyle(() => ({
        transform: [{ scale: successScale.value }],
        opacity: successScale.value,
    }));

    if (!visible) return null;

    return (
        <Animated.View
            entering={FadeIn.duration(300)}
            exiting={FadeOut.duration(300)}
            style={styles.container}
        >
            <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />

            <View style={styles.content}>
                {/* Expanding rings */}
                <Animated.View style={[styles.ring, ring1Style]}>
                    <LinearGradient
                        colors={["rgba(99, 102, 241, 0.3)", "rgba(168, 85, 247, 0.1)"]}
                        style={styles.ringGradient}
                    />
                </Animated.View>
                <Animated.View style={[styles.ring, ring2Style]}>
                    <LinearGradient
                        colors={["rgba(99, 102, 241, 0.2)", "rgba(168, 85, 247, 0.05)"]}
                        style={styles.ringGradient}
                    />
                </Animated.View>
                <Animated.View style={[styles.ring, ring3Style]}>
                    <LinearGradient
                        colors={["rgba(99, 102, 241, 0.1)", "rgba(168, 85, 247, 0.02)"]}
                        style={styles.ringGradient}
                    />
                </Animated.View>

                {/* Center phone icon */}
                <Animated.View style={[styles.centerContainer, pulseStyle]}>
                    <LinearGradient
                        colors={
                            status === "success"
                                ? ["#22c55e", "#16a34a"]
                                : status === "error"
                                    ? ["#ef4444", "#dc2626"]
                                    : ["#6366f1", "#a855f7"]
                        }
                        style={styles.centerGradient}
                    >
                        {status === "success" ? (
                            <CheckCircle size={48} color="#FFFFFF" strokeWidth={2} />
                        ) : status === "error" ? (
                            <XCircle size={48} color="#FFFFFF" strokeWidth={2} />
                        ) : (
                            <View style={styles.phoneStack}>
                                <Smartphone size={48} color="#FFFFFF" strokeWidth={1.5} />
                                <View style={styles.nfcWaves}>
                                    <Wifi size={20} color="#FFFFFF" style={styles.waveIcon} />
                                </View>
                            </View>
                        )}
                    </LinearGradient>
                </Animated.View>

                {/* Success checkmark overlay */}
                {status === "success" && (
                    <Animated.View style={[styles.successOverlay, successStyle]}>
                        {/* Particle effects */}
                        {[...Array(8)].map((_, i) => (
                            <Animated.View
                                key={i}
                                style={[
                                    styles.particle,
                                    {
                                        transform: [
                                            { rotate: `${i * 45}deg` },
                                            { translateY: -80 },
                                        ],
                                    },
                                ]}
                            >
                                <View style={[styles.particleDot, { backgroundColor: i % 2 === 0 ? "#22c55e" : "#6366f1" }]} />
                            </Animated.View>
                        ))}
                    </Animated.View>
                )}

                {/* Status text */}
                <View style={styles.textContainer}>
                    <ThemedText style={styles.title}>
                        {status === "success"
                            ? "Connected!"
                            : status === "error"
                                ? "Connection Failed"
                                : "Tap Phones Together"}
                    </ThemedText>
                    <ThemedText style={styles.subtitle}>
                        {status === "success"
                            ? `You've connected with ${contactName || "your new contact"}`
                            : status === "error"
                                ? "Please try again"
                                : "Hold your phones back-to-back to share"}
                    </ThemedText>
                </View>

                {/* Scanning indicator */}
                {status === "scanning" && (
                    <View style={styles.scanningIndicator}>
                        <View style={styles.scanningDot} />
                        <ThemedText style={styles.scanningText}>Scanning for devices...</ThemedText>
                    </View>
                )}
            </View>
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
    },
    ring: {
        position: "absolute",
        width: 200,
        height: 200,
        borderRadius: 100,
        overflow: "hidden",
    },
    ringGradient: {
        flex: 1,
        borderRadius: 100,
        borderWidth: 2,
        borderColor: "rgba(99, 102, 241, 0.3)",
    },
    centerContainer: {
        width: 120,
        height: 120,
        borderRadius: 60,
        overflow: "hidden",
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 30,
        elevation: 20,
    },
    centerGradient: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    phoneStack: {
        alignItems: "center",
        justifyContent: "center",
    },
    nfcWaves: {
        position: "absolute",
        top: -15,
        right: -15,
    },
    waveIcon: {
        opacity: 0.8,
    },
    successOverlay: {
        position: "absolute",
        width: 200,
        height: 200,
        alignItems: "center",
        justifyContent: "center",
    },
    particle: {
        position: "absolute",
        alignItems: "center",
    },
    particleDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    textContainer: {
        marginTop: 40,
        alignItems: "center",
        paddingHorizontal: 32,
    },
    title: {
        fontSize: 28,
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
    scanningIndicator: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 32,
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 20,
    },
    scanningDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: "#6366f1",
        marginRight: 10,
    },
    scanningText: {
        fontSize: 14,
        color: "#6366f1",
        fontWeight: "500",
    },
});

export default NFCSharingOverlay;
