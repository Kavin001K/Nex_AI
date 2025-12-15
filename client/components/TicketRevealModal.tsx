import React, { useEffect } from "react";
import { View, Modal, StyleSheet, Pressable, Platform, Dimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
    FadeIn,
    FadeInDown,
    FadeInUp,
    ZoomIn,
    SlideInUp,
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withTiming,
    withSequence,
    withDelay,
} from "react-native-reanimated";
import { Check, Sparkles, PartyPopper, Calendar, Clock, MapPin } from "lucide-react-native";
import QRCode from "react-native-qrcode-svg";
import * as Haptics from "expo-haptics";
import { ThemedText } from "@/components/ThemedText";

const { width } = Dimensions.get("window");

interface TicketRevealModalProps {
    visible: boolean;
    onClose: () => void;
    eventTitle?: string;
    eventDate?: string;
    eventLocation?: string;
    entryPass?: string;
}

export const TicketRevealModal = ({
    visible,
    onClose,
    eventTitle,
    eventDate,
    eventLocation,
    entryPass
}: TicketRevealModalProps) => {
    const scale = useSharedValue(1);
    const rotate = useSharedValue(0);

    useEffect(() => {
        if (visible) {
            // Celebration haptic
            if (Platform.OS !== 'web') {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }

            // Pulse animation for success icon
            scale.value = withRepeat(
                withSequence(
                    withTiming(1.1, { duration: 500 }),
                    withTiming(1, { duration: 500 })
                ),
                3,
                false
            );

            // Subtle rotation for sparkle effect
            rotate.value = withRepeat(
                withSequence(
                    withTiming(5, { duration: 300 }),
                    withTiming(-5, { duration: 300 }),
                    withTiming(0, { duration: 300 })
                ),
                2,
                false
            );
        }
    }, [visible]);

    const pulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
    }));

    const sparkleStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${rotate.value}deg` }],
    }));

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    };

    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    if (!visible) return null;

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <View style={styles.revealContainer}>
                <LinearGradient
                    colors={["rgba(5, 5, 5, 0.97)", "rgba(15, 23, 42, 0.98)"]}
                    style={StyleSheet.absoluteFill}
                />

                {/* Floating Confetti Elements */}
                <Animated.View entering={FadeIn.delay(200)} style={styles.confettiContainer}>
                    {[...Array(6)].map((_, i) => (
                        <Animated.View
                            key={i}
                            entering={FadeInDown.delay(300 + i * 100).springify()}
                            style={[
                                styles.confettiDot,
                                {
                                    left: `${15 + i * 14}%`,
                                    top: `${10 + (i % 3) * 8}%`,
                                    backgroundColor: ['#6366f1', '#a855f7', '#22c55e', '#f59e0b', '#ec4899', '#3b82f6'][i],
                                }
                            ]}
                        />
                    ))}
                </Animated.View>

                <Animated.View
                    entering={FadeInDown.springify().damping(12)}
                    style={styles.revealContent}
                >
                    {/* Success Header with Animation */}
                    <Animated.View style={[styles.revealHeader, pulseStyle]}>
                        <View style={styles.revealIconContainer}>
                            <LinearGradient
                                colors={["#22c55e", "#16a34a"]}
                                style={StyleSheet.absoluteFill}
                            />
                            <Check size={44} color="#FFFFFF" strokeWidth={3.5} />
                        </View>
                    </Animated.View>

                    <Animated.View entering={FadeInUp.delay(300).springify()} style={sparkleStyle}>
                        <View style={styles.celebrationRow}>
                            <Sparkles size={20} color="#f59e0b" />
                            <ThemedText style={styles.revealTitle}>You're In!</ThemedText>
                            <Sparkles size={20} color="#f59e0b" />
                        </View>
                    </Animated.View>

                    <Animated.View entering={FadeIn.delay(500)}>
                        <ThemedText style={styles.revealSubtitle}>
                            Registration Confirmed
                        </ThemedText>
                    </Animated.View>

                    {/* Premium Ticket Card */}
                    <Animated.View
                        entering={SlideInUp.delay(600).springify().damping(14)}
                        style={styles.revealCard}
                    >
                        <LinearGradient
                            colors={["#1e1b4b", "#312e81", "#1e1b4b"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={StyleSheet.absoluteFill}
                        />

                        {/* Decorative Corner */}
                        <View style={styles.cornerDecor}>
                            <PartyPopper size={18} color="rgba(255,255,255,0.3)" />
                        </View>

                        <View style={styles.revealCardHeader}>
                            <ThemedText style={styles.ticketLabel}>ENTRY PASS</ThemedText>
                            <ThemedText style={styles.revealEventTitle} numberOfLines={2}>
                                {eventTitle || "Event"}
                            </ThemedText>

                            {/* Event Details */}
                            {eventDate && (
                                <View style={styles.eventDetailsRow}>
                                    <View style={styles.eventDetailItem}>
                                        <Calendar size={12} color="#6366f1" />
                                        <ThemedText style={styles.eventDetailText}>
                                            {formatDate(eventDate)}
                                        </ThemedText>
                                    </View>
                                    <View style={styles.eventDetailItem}>
                                        <Clock size={12} color="#a855f7" />
                                        <ThemedText style={styles.eventDetailText}>
                                            {formatTime(eventDate)}
                                        </ThemedText>
                                    </View>
                                </View>
                            )}
                        </View>

                        <View style={styles.revealDivider}>
                            <View style={[styles.punchHole, styles.punchLeft]} />
                            <View style={styles.dashedLine} />
                            <View style={[styles.punchHole, styles.punchRight]} />
                        </View>

                        <View style={styles.revealQrSection}>
                            <Animated.View
                                entering={ZoomIn.delay(900).springify()}
                                style={styles.qrContainer}
                            >
                                <QRCode
                                    value={JSON.stringify({
                                        type: "nex_event_pass",
                                        code: entryPass,
                                        event: eventTitle,
                                    })}
                                    size={150}
                                    backgroundColor="#FFFFFF"
                                    color="#000000"
                                />
                            </Animated.View>
                            <ThemedText style={styles.revealPassCode}>
                                {entryPass || "..."}
                            </ThemedText>
                            <ThemedText style={styles.revealHint}>
                                🎫 Show this QR at the entrance
                            </ThemedText>
                        </View>
                    </Animated.View>

                    {/* Action Button */}
                    <Animated.View entering={FadeInUp.delay(1000)}>
                        <Pressable
                            style={styles.revealCloseButton}
                            onPress={() => {
                                if (Platform.OS !== 'web') {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                }
                                onClose();
                            }}
                        >
                            <LinearGradient
                                colors={["#6366f1", "#4f46e5"]}
                                style={StyleSheet.absoluteFill}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                            />
                            <ThemedText style={styles.revealCloseText}>Got it, Thanks!</ThemedText>
                        </Pressable>
                    </Animated.View>
                </Animated.View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    revealContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    confettiContainer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 200,
    },
    confettiDot: {
        position: 'absolute',
        width: 8,
        height: 8,
        borderRadius: 4,
        opacity: 0.7,
    },
    revealContent: {
        width: "100%",
        alignItems: "center",
        maxWidth: 360,
    },
    revealHeader: {
        alignItems: "center",
        marginBottom: 16,
    },
    revealIconContainer: {
        width: 88,
        height: 88,
        borderRadius: 44,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        elevation: 15,
        shadowColor: "#22c55e",
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.6,
        shadowRadius: 24,
    },
    celebrationRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 8,
    },
    revealTitle: {
        fontSize: 34,
        fontWeight: "800",
        color: "#FFFFFF",
        letterSpacing: 0.5,
    },
    revealSubtitle: {
        fontSize: 16,
        color: "#9ca3af",
        fontWeight: "500",
        marginBottom: 28,
    },
    revealCard: {
        width: "100%",
        borderRadius: 24,
        overflow: "hidden",
        marginBottom: 28,
        elevation: 25,
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 20 },
        shadowOpacity: 0.4,
        shadowRadius: 30,
    },
    cornerDecor: {
        position: 'absolute',
        top: 16,
        right: 16,
        opacity: 0.5,
    },
    ticketLabel: {
        fontSize: 11,
        fontWeight: "700",
        color: "#6366f1",
        letterSpacing: 3,
        marginBottom: 12,
    },
    revealCardHeader: {
        padding: 24,
        paddingBottom: 20,
        alignItems: "center",
        backgroundColor: "rgba(255, 255, 255, 0.03)",
    },
    revealEventTitle: {
        fontSize: 24,
        fontWeight: "700",
        color: "#FFFFFF",
        textAlign: "center",
        marginBottom: 12,
    },
    eventDetailsRow: {
        flexDirection: 'row',
        gap: 20,
    },
    eventDetailItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    eventDetailText: {
        fontSize: 12,
        color: "#94a3b8",
        fontWeight: "500",
    },
    revealDivider: {
        height: 28,
        backgroundColor: "rgba(0,0,0,0.25)",
        flexDirection: "row",
        alignItems: "center",
        position: "relative",
    },
    punchHole: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: "rgba(5, 5, 5, 0.97)",
        position: "absolute",
        top: 0,
    },
    punchLeft: {
        left: -14,
    },
    punchRight: {
        right: -14,
    },
    dashedLine: {
        flex: 1,
        height: 2,
        borderStyle: "dashed",
        borderRadius: 1,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.15)",
        marginHorizontal: 28,
    },
    revealQrSection: {
        padding: 28,
        paddingTop: 24,
        alignItems: "center",
        backgroundColor: "rgba(0,0,0,0.15)",
    },
    qrContainer: {
        padding: 14,
        backgroundColor: "#FFFFFF",
        borderRadius: 16,
        marginBottom: 16,
        elevation: 5,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
    },
    revealPassCode: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
        letterSpacing: 3,
        marginBottom: 8,
        fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
    },
    revealHint: {
        fontSize: 13,
        color: "#9ca3af",
    },
    revealCloseButton: {
        paddingVertical: 16,
        paddingHorizontal: 48,
        borderRadius: 30,
        overflow: 'hidden',
        elevation: 8,
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 16,
    },
    revealCloseText: {
        color: "#FFFFFF",
        fontWeight: "700",
        fontSize: 17,
        letterSpacing: 0.5,
    },
});
