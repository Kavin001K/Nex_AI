import React from "react";
import {
    StyleSheet,
    View,
    Pressable,
    Dimensions,
    Platform,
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
    interpolate,
    Extrapolation,
    FadeInDown,
    SharedValue,
} from "react-native-reanimated";
import {
    Calendar,
    MapPin,
    Clock,
    CheckCircle2,
    AlertCircle,
    Sparkles,
    Zap,
} from "lucide-react-native";
import QRCode from "react-native-qrcode-svg";

import { ThemedText } from "@/components/ThemedText";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_WIDTH = SCREEN_WIDTH - 40;

// ============================================
// TYPE DEFINITIONS
// ============================================
export interface TicketData {
    ticket_id: string;
    entry_pass: string;
    status: string;
    payment_status: string;
    registered_at: string;
    event: {
        id: string;
        title: string;
        cover_image: string | null;
        start_date: string;
        end_date: string;
        venue_name: string;
        city: string;
        event_type: string;
        event_status: string;
        is_paid: boolean;
        price: number;
    };
}

interface TicketCardProps {
    ticket: TicketData;
    index: number;
    onPress: (ticket: TicketData) => void;
    scrollY?: SharedValue<number>;
    isPast?: boolean;
}

// ============================================
// HELPER FUNCTIONS
// ============================================
const formatDate = (dateStr: string): string => {
    const date = new Date(dateStr);
    return date.toLocaleDateString([], {
        weekday: "short",
        month: "short",
        day: "numeric",
    });
};

const formatTime = (dateStr: string): string => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const getStatusInfo = (ticket: TicketData) => {
    const eventStatus = ticket.event.event_status;
    const ticketStatus = ticket.status;

    if (eventStatus === "cancelled") {
        return { label: "Cancelled", color: "#ef4444", icon: AlertCircle, glow: false };
    }
    if (eventStatus === "completed") {
        return { label: "Attended", color: "#6b7280", icon: CheckCircle2, glow: false };
    }
    if (ticketStatus === "approved") {
        return { label: "Confirmed", color: "#22c55e", icon: CheckCircle2, glow: true };
    }
    if (ticketStatus === "pending") {
        return { label: "Pending", color: "#f59e0b", icon: Clock, glow: true };
    }
    return { label: ticketStatus, color: "#6b7280", icon: AlertCircle, glow: false };
};

// ============================================
// TICKET CARD COMPONENT
// ============================================
export default function TicketCard({ ticket, index, onPress, scrollY, isPast = false }: TicketCardProps) {
    const statusInfo = getStatusInfo(ticket);
    const StatusIcon = statusInfo.icon;

    // Animation values
    const scale = useSharedValue(1);
    const glowOpacity = useSharedValue(0.5);

    // Parallax effect for cover image
    const parallaxStyle = useAnimatedStyle(() => {
        if (!scrollY) return {};
        const inputRange = [(index - 1) * 200, index * 200, (index + 1) * 200];
        const translateY = interpolate(
            scrollY.value,
            inputRange,
            [15, 0, -15],
            Extrapolation.CLAMP
        );
        return {
            transform: [{ translateY }],
        };
    });

    // Press animation
    const cardAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
    }));

    const glowAnimatedStyle = useAnimatedStyle(() => ({
        opacity: glowOpacity.value,
    }));

    const handlePressIn = () => {
        scale.value = withSpring(0.98, { damping: 15, stiffness: 400 });
        glowOpacity.value = withTiming(1, { duration: 150 });
    };

    const handlePressOut = () => {
        scale.value = withSpring(1, { damping: 15, stiffness: 400 });
        glowOpacity.value = withTiming(0.5, { duration: 300 });
    };

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        } catch { }
    };

    const handlePress = () => {
        triggerHaptic();
        onPress(ticket);
    };

    return (
        <Animated.View
            entering={FadeInDown.delay(index * 80).springify().damping(15)}
            style={styles.cardWrapper}
        >
            <Animated.View style={cardAnimatedStyle}>
                <Pressable
                    onPressIn={handlePressIn}
                    onPressOut={handlePressOut}
                    onPress={handlePress}
                    style={styles.cardPressable}
                >
                    {/* Outer Glow Effect */}
                    <Animated.View style={[styles.glowContainer, glowAnimatedStyle]}>
                        <LinearGradient
                            colors={isPast
                                ? ["rgba(107, 114, 128, 0.3)", "transparent"]
                                : ["rgba(99, 102, 241, 0.4)", "rgba(168, 85, 247, 0.2)", "transparent"]
                            }
                            style={styles.glowGradient}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                        />
                    </Animated.View>

                    {/* Glassmorphism Card */}
                    <View style={[styles.card, isPast && styles.cardPast]}>
                        {/* Gradient Border Effect */}
                        <LinearGradient
                            colors={isPast
                                ? ["rgba(107, 114, 128, 0.3)", "rgba(55, 65, 81, 0.1)"]
                                : ["rgba(99, 102, 241, 0.5)", "rgba(168, 85, 247, 0.3)", "rgba(236, 72, 153, 0.2)"]
                            }
                            style={styles.borderGradient}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                        />

                        {/* Inner Content with Blur */}
                        <BlurView intensity={40} tint="dark" style={styles.blurContent}>
                            {/* Background Cover Image with Parallax */}
                            {ticket.event.cover_image && (
                                <Animated.View style={[styles.coverContainer, parallaxStyle]}>
                                    <Image
                                        source={{ uri: ticket.event.cover_image }}
                                        style={styles.coverImage}
                                        contentFit="cover"
                                        transition={300}
                                    />
                                    <LinearGradient
                                        colors={["transparent", "rgba(10, 10, 20, 0.8)", "rgba(10, 10, 20, 0.98)"]}
                                        style={styles.coverOverlay}
                                    />
                                </Animated.View>
                            )}

                            {/* Card Content */}
                            <View style={styles.contentContainer}>
                                {/* Top Row - Type & Status */}
                                <View style={styles.topRow}>
                                    <View style={styles.eventTypeBadge}>
                                        <Sparkles size={10} color="#a5b4fc" />
                                        <ThemedText style={styles.eventTypeText}>
                                            {ticket.event.is_paid ? "PREMIUM" : "FREE ACCESS"}
                                        </ThemedText>
                                    </View>

                                    {/* Status Badge with Glow */}
                                    <View style={[
                                        styles.statusBadge,
                                        { backgroundColor: statusInfo.color + "20" },
                                        statusInfo.glow && styles.statusGlow
                                    ]}>
                                        <StatusIcon
                                            size={12}
                                            color={statusInfo.color}
                                            fill={statusInfo.label === "Confirmed" ? statusInfo.color : "transparent"}
                                        />
                                        <ThemedText style={[styles.statusText, { color: statusInfo.color }]}>
                                            {statusInfo.label}
                                        </ThemedText>
                                        {statusInfo.glow && (
                                            <View style={[styles.pulsingDot, { backgroundColor: statusInfo.color }]} />
                                        )}
                                    </View>
                                </View>

                                {/* Event Title - Hero Text */}
                                <ThemedText style={styles.eventTitle} numberOfLines={2}>
                                    {ticket.event.title}
                                </ThemedText>

                                {/* Event Details */}
                                <View style={styles.detailsRow}>
                                    <View style={styles.detailItem}>
                                        <Calendar size={14} color="#a5b4fc" />
                                        <ThemedText style={styles.detailText}>
                                            {formatDate(ticket.event.start_date)}
                                        </ThemedText>
                                    </View>
                                    <View style={styles.detailItem}>
                                        <Clock size={14} color="#a5b4fc" />
                                        <ThemedText style={styles.detailText}>
                                            {formatTime(ticket.event.start_date)}
                                        </ThemedText>
                                    </View>
                                </View>

                                {ticket.event.venue_name && (
                                    <View style={styles.locationRow}>
                                        <MapPin size={14} color="#9ca3af" />
                                        <ThemedText style={styles.locationText} numberOfLines={1}>
                                            {ticket.event.venue_name}{ticket.event.city ? `, ${ticket.event.city}` : ""}
                                        </ThemedText>
                                    </View>
                                )}

                                {/* Bottom Section - QR Code & Pass */}
                                <View style={styles.bottomSection}>
                                    {/* QR Code Display */}
                                    <View style={styles.qrSection}>
                                        <View style={styles.qrContainer}>
                                            <View style={styles.qrGlow}>
                                                <LinearGradient
                                                    colors={["rgba(99, 102, 241, 0.3)", "transparent"]}
                                                    style={StyleSheet.absoluteFill}
                                                />
                                            </View>
                                            <View style={styles.qrInner}>
                                                <QRCode
                                                    value={JSON.stringify({
                                                        type: "nex_event_pass",
                                                        code: ticket.entry_pass,
                                                        event: ticket.event.title,
                                                    })}
                                                    size={70}
                                                    color="#FFFFFF"
                                                    backgroundColor="transparent"
                                                />
                                            </View>
                                        </View>
                                    </View>

                                    {/* Pass Info */}
                                    <View style={styles.passInfo}>
                                        <ThemedText style={styles.passLabel}>ENTRY PASS</ThemedText>
                                        <View style={styles.passCodeContainer}>
                                            <Zap size={14} color="#6366f1" />
                                            <ThemedText style={styles.passCode}>
                                                {ticket.entry_pass}
                                            </ThemedText>
                                        </View>
                                        <ThemedText style={styles.tapHint}>
                                            Tap for full screen
                                        </ThemedText>
                                    </View>
                                </View>
                            </View>

                            {/* Decorative Elements */}
                            <View style={styles.decorativeTop}>
                                <View style={styles.decorativeCircle} />
                            </View>
                            <View style={styles.decorativeBottom}>
                                <View style={styles.decorativeCircle} />
                            </View>
                        </BlurView>
                    </View>
                </Pressable>
            </Animated.View>
        </Animated.View>
    );
}

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
    cardWrapper: {
        marginBottom: 20,
        paddingHorizontal: 20,
    },
    cardPressable: {
        position: "relative",
    },
    glowContainer: {
        position: "absolute",
        top: -8,
        left: -8,
        right: -8,
        bottom: -8,
        borderRadius: 28,
        overflow: "hidden",
    },
    glowGradient: {
        flex: 1,
        opacity: 0.6,
    },
    card: {
        borderRadius: 20,
        overflow: "hidden",
        minHeight: 280,
    },
    cardPast: {
        opacity: 0.7,
    },
    borderGradient: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        borderRadius: 20,
        padding: 1.5,
    },
    blurContent: {
        flex: 1,
        margin: 1.5,
        borderRadius: 18,
        overflow: "hidden",
        backgroundColor: "rgba(15, 15, 30, 0.85)",
    },
    coverContainer: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: 160,
    },
    coverImage: {
        width: "100%",
        height: "100%",
    },
    coverOverlay: {
        ...StyleSheet.absoluteFillObject,
    },
    contentContainer: {
        flex: 1,
        padding: 18,
        paddingTop: 16,
    },
    topRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 12,
    },
    eventTypeBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.2)",
    },
    eventTypeText: {
        fontSize: 10,
        fontWeight: "800",
        color: "#a5b4fc",
        letterSpacing: 1.2,
    },
    statusBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 20,
    },
    statusGlow: {
        shadowColor: "#22c55e",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 8,
        elevation: 4,
    },
    statusText: {
        fontSize: 11,
        fontWeight: "700",
    },
    pulsingDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        marginLeft: 2,
    },
    eventTitle: {
        fontSize: 22,
        fontWeight: "800",
        color: "#FFFFFF",
        marginBottom: 14,
        lineHeight: 28,
        letterSpacing: -0.3,
    },
    detailsRow: {
        flexDirection: "row",
        gap: 20,
        marginBottom: 8,
    },
    detailItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    detailText: {
        fontSize: 13,
        color: "#a5b4fc",
        fontWeight: "500",
    },
    locationRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginBottom: 16,
    },
    locationText: {
        fontSize: 13,
        color: "#9ca3af",
        flex: 1,
    },
    bottomSection: {
        flexDirection: "row",
        alignItems: "center",
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: "rgba(255, 255, 255, 0.08)",
        borderStyle: "dashed",
    },
    qrSection: {
        marginRight: 16,
    },
    qrContainer: {
        position: "relative",
        padding: 8,
        borderRadius: 12,
        backgroundColor: "rgba(99, 102, 241, 0.1)",
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.3)",
    },
    qrGlow: {
        position: "absolute",
        top: -4,
        left: -4,
        right: -4,
        bottom: -4,
        borderRadius: 16,
        overflow: "hidden",
    },
    qrInner: {
        backgroundColor: "rgba(20, 20, 40, 0.9)",
        borderRadius: 8,
        padding: 6,
    },
    passInfo: {
        flex: 1,
    },
    passLabel: {
        fontSize: 10,
        fontWeight: "700",
        color: "#6b7280",
        letterSpacing: 1.5,
        marginBottom: 6,
    },
    passCodeContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginBottom: 6,
    },
    passCode: {
        fontSize: 16,
        fontWeight: "800",
        color: "#FFFFFF",
        letterSpacing: 1,
    },
    tapHint: {
        fontSize: 11,
        color: "#6b7280",
    },
    decorativeTop: {
        position: "absolute",
        top: -12,
        right: 60,
    },
    decorativeBottom: {
        position: "absolute",
        bottom: -12,
        right: 60,
    },
    decorativeCircle: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: "#050510",
    },
});
