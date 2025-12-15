import React, { useState, useCallback } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    FlatList,
    Dimensions,
    Platform,
    Image,
    RefreshControl,
    Modal,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
    FadeInUp,
    ZoomIn,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import {
    ArrowLeft,
    Calendar,
    MapPin,
    Clock,
    Ticket,
    X,
    CheckCircle2,
    AlertCircle,
    CalendarCheck,
    CalendarX,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import QRCode from "react-native-qrcode-svg";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");

interface MyTicketsScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface TicketData {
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

export default function MyTicketsScreen({ navigation }: MyTicketsScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const [tickets, setTickets] = useState<TicketData[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [selectedTicket, setSelectedTicket] = useState<TicketData | null>(null);
    const [showQRModal, setShowQRModal] = useState(false);

    useFocusEffect(
        useCallback(() => {
            fetchMyTickets();
        }, [user])
    );

    const fetchMyTickets = async () => {
        if (!user) return;

        try {
            const { data, error } = await supabase.rpc("get_my_tickets");

            if (error) throw error;

            if (data?.success) {
                setTickets(data.tickets || []);
            }
        } catch (e) {
            console.log("Error fetching tickets:", e);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    };

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const onRefresh = () => {
        setIsRefreshing(true);
        fetchMyTickets();
    };

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString([], {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric",
        });
    };

    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    };

    const getStatusInfo = (ticket: TicketData) => {
        const eventStatus = ticket.event.event_status;
        const ticketStatus = ticket.status;

        if (eventStatus === "completed") {
            return { label: "Event Ended", color: "#6b7280", icon: CalendarX };
        }
        if (eventStatus === "cancelled") {
            return { label: "Cancelled", color: "#ef4444", icon: AlertCircle };
        }
        if (ticketStatus === "approved") {
            return { label: "Confirmed", color: "#22c55e", icon: CheckCircle2 };
        }
        if (ticketStatus === "pending") {
            return { label: "Pending", color: "#f59e0b", icon: Clock };
        }
        return { label: ticketStatus, color: "#6b7280", icon: Ticket };
    };

    const openTicketQR = (ticket: TicketData) => {
        triggerHaptic();
        setSelectedTicket(ticket);
        setShowQRModal(true);
    };

    const renderTicketCard = ({ item, index }: { item: TicketData; index: number }) => {
        const statusInfo = getStatusInfo(item);
        const StatusIcon = statusInfo.icon;
        const isPast = item.event.event_status === "completed";

        return (
            <Animated.View
                entering={FadeInDown.delay(index * 100)}
                style={styles.ticketCardWrapper}
            >
                <Pressable
                    onPress={() => openTicketQR(item)}
                    style={[styles.ticketCard, isPast && styles.ticketCardPast]}
                >
                    {/* Left Side - Decorative Border */}
                    <LinearGradient
                        colors={isPast ? ["#374151", "#4b5563"] : ["#6366f1", "#8b5cf6"]}
                        style={styles.ticketLeftBorder}
                    />

                    {/* Ticket Content */}
                    <View style={styles.ticketContent}>
                        {/* Header with Status */}
                        <View style={styles.ticketHeader}>
                            <View style={styles.ticketEventType}>
                                <ThemedText style={styles.ticketEventTypeText}>
                                    {item.event.is_paid ? "PAID EVENT" : "FREE EVENT"}
                                </ThemedText>
                            </View>
                            <View style={[styles.ticketStatus, { backgroundColor: statusInfo.color + "20" }]}>
                                <StatusIcon size={12} color={statusInfo.color} />
                                <ThemedText style={[styles.ticketStatusText, { color: statusInfo.color }]}>
                                    {statusInfo.label}
                                </ThemedText>
                            </View>
                        </View>

                        {/* Event Title */}
                        <ThemedText style={styles.ticketTitle} numberOfLines={2}>
                            {item.event.title}
                        </ThemedText>

                        {/* Event Details */}
                        <View style={styles.ticketDetails}>
                            <View style={styles.ticketDetailRow}>
                                <Calendar size={14} color="#9ca3af" />
                                <ThemedText style={styles.ticketDetailText}>
                                    {formatDate(item.event.start_date)}
                                </ThemedText>
                            </View>
                            <View style={styles.ticketDetailRow}>
                                <Clock size={14} color="#9ca3af" />
                                <ThemedText style={styles.ticketDetailText}>
                                    {formatTime(item.event.start_date)}
                                </ThemedText>
                            </View>
                            {item.event.venue_name && (
                                <View style={styles.ticketDetailRow}>
                                    <MapPin size={14} color="#9ca3af" />
                                    <ThemedText style={styles.ticketDetailText} numberOfLines={1}>
                                        {item.event.venue_name}{item.event.city ? `, ${item.event.city}` : ""}
                                    </ThemedText>
                                </View>
                            )}
                        </View>

                        {/* Entry Pass Preview */}
                        <View style={styles.ticketFooter}>
                            <View style={styles.passPreview}>
                                <Ticket size={16} color="#6366f1" />
                                <ThemedText style={styles.passCode}>
                                    {item.entry_pass}
                                </ThemedText>
                            </View>
                            <ThemedText style={styles.tapHint}>Tap to view QR</ThemedText>
                        </View>
                    </View>

                    {/* Right Side - Decorative Circles */}
                    <View style={styles.ticketRightSide}>
                        <View style={styles.ticketCircleTop} />
                        <View style={styles.ticketDottedLine} />
                        <View style={styles.ticketCircleBottom} />
                    </View>
                </Pressable>
            </Animated.View>
        );
    };

    const renderEmptyState = () => (
        <Animated.View entering={FadeIn.delay(200)} style={styles.emptyState}>
            <View style={styles.emptyIconContainer}>
                <Ticket size={48} color="#6b7280" />
            </View>
            <ThemedText style={styles.emptyTitle}>No Tickets Yet</ThemedText>
            <ThemedText style={styles.emptySubtitle}>
                Register for events to see your tickets here
            </ThemedText>
            <Pressable
                style={styles.browseButton}
                onPress={() => navigation.navigate("Events")}
            >
                <LinearGradient
                    colors={["#6366f1", "#8b5cf6"]}
                    style={styles.browseButtonGradient}
                >
                    <ThemedText style={styles.browseButtonText}>Browse Events</ThemedText>
                </LinearGradient>
            </Pressable>
        </Animated.View>
    );

    const renderQRModal = () => (
        <Modal
            visible={showQRModal}
            transparent
            animationType="fade"
            onRequestClose={() => setShowQRModal(false)}
        >
            <Pressable
                style={styles.modalOverlay}
                onPress={() => setShowQRModal(false)}
            >
                <Animated.View
                    entering={ZoomIn}
                    style={styles.modalContent}
                >
                    <Pressable onPress={(e) => e.stopPropagation()}>
                        {/* Close Button */}
                        <Pressable
                            style={styles.modalCloseButton}
                            onPress={() => setShowQRModal(false)}
                        >
                            <X size={24} color="#FFFFFF" />
                        </Pressable>

                        {/* Ticket Header */}
                        <LinearGradient
                            colors={["#6366f1", "#8b5cf6"]}
                            style={styles.modalHeader}
                        >
                            <ThemedText style={styles.modalEventTitle}>
                                {selectedTicket?.event.title}
                            </ThemedText>
                            <View style={styles.modalEventMeta}>
                                <Calendar size={14} color="#FFFFFF" />
                                <ThemedText style={styles.modalMetaText}>
                                    {selectedTicket && formatDate(selectedTicket.event.start_date)}
                                </ThemedText>
                            </View>
                        </LinearGradient>

                        {/* QR Code Section */}
                        <View style={styles.qrSection}>
                            <View style={styles.qrContainer}>
                                {selectedTicket?.entry_pass && (
                                    <QRCode
                                        value={selectedTicket.entry_pass}
                                        size={200}
                                        backgroundColor="#FFFFFF"
                                        color="#000000"
                                    />
                                )}
                            </View>
                            <ThemedText style={styles.passCodeLarge}>
                                {selectedTicket?.entry_pass}
                            </ThemedText>
                            <ThemedText style={styles.scanInstructions}>
                                Show this QR code at the event entrance
                            </ThemedText>
                        </View>

                        {/* Ticket Details */}
                        <View style={styles.modalDetails}>
                            <View style={styles.modalDetailRow}>
                                <ThemedText style={styles.modalDetailLabel}>Status</ThemedText>
                                <View style={styles.statusBadge}>
                                    <CheckCircle2 size={14} color="#22c55e" />
                                    <ThemedText style={styles.statusBadgeText}>Confirmed</ThemedText>
                                </View>
                            </View>
                            <View style={styles.modalDetailRow}>
                                <ThemedText style={styles.modalDetailLabel}>Location</ThemedText>
                                <ThemedText style={styles.modalDetailValue}>
                                    {selectedTicket?.event.venue_name || "TBA"}
                                </ThemedText>
                            </View>
                            <View style={styles.modalDetailRow}>
                                <ThemedText style={styles.modalDetailLabel}>Time</ThemedText>
                                <ThemedText style={styles.modalDetailValue}>
                                    {selectedTicket && formatTime(selectedTicket.event.start_date)}
                                </ThemedText>
                            </View>
                        </View>
                    </Pressable>
                </Animated.View>
            </Pressable>
        </Modal>
    );

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#0f172a", "#050505", "#050505"]}
                style={StyleSheet.absoluteFill}
            />

            {/* Header */}
            <Animated.View
                entering={FadeIn}
                style={[styles.header, { paddingTop: insets.top + 8 }]}
            >
                <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
                    <ArrowLeft size={24} color="#FFFFFF" />
                </Pressable>
                <ThemedText style={styles.headerTitle}>My Tickets</ThemedText>
                <View style={{ width: 44 }} />
            </Animated.View>

            {/* Tickets List */}
            <FlatList
                data={tickets}
                renderItem={renderTicketCard}
                keyExtractor={(item) => item.ticket_id}
                contentContainerStyle={[
                    styles.listContainer,
                    tickets.length === 0 && styles.emptyListContainer,
                ]}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={onRefresh}
                        tintColor="#6366f1"
                    />
                }
                ListEmptyComponent={!isLoading ? renderEmptyState : null}
            />

            {/* QR Modal */}
            {renderQRModal()}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050505",
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingBottom: 16,
    },
    backButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    listContainer: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },
    emptyListContainer: {
        flex: 1,
        justifyContent: "center",
    },

    // Ticket Card Styles
    ticketCardWrapper: {
        marginBottom: 16,
    },
    ticketCard: {
        flexDirection: "row",
        backgroundColor: "#1a1a2e",
        borderRadius: 16,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.2)",
    },
    ticketCardPast: {
        opacity: 0.7,
        borderColor: "rgba(107, 114, 128, 0.2)",
    },
    ticketLeftBorder: {
        width: 6,
    },
    ticketContent: {
        flex: 1,
        padding: 16,
    },
    ticketHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 8,
    },
    ticketEventType: {
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 4,
    },
    ticketEventTypeText: {
        fontSize: 10,
        fontWeight: "700",
        color: "#a5b4fc",
        letterSpacing: 1,
    },
    ticketStatus: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
    },
    ticketStatusText: {
        fontSize: 11,
        fontWeight: "600",
    },
    ticketTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 12,
    },
    ticketDetails: {
        gap: 6,
        marginBottom: 12,
    },
    ticketDetailRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    ticketDetailText: {
        fontSize: 13,
        color: "#9ca3af",
        flex: 1,
    },
    ticketFooter: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: "rgba(255, 255, 255, 0.05)",
    },
    passPreview: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    passCode: {
        fontSize: 14,
        fontWeight: "700",
        color: "#6366f1",
        letterSpacing: 1,
    },
    tapHint: {
        fontSize: 11,
        color: "#6b7280",
    },
    ticketRightSide: {
        width: 24,
        alignItems: "center",
        justifyContent: "center",
    },
    ticketCircleTop: {
        width: 20,
        height: 20,
        borderRadius: 10,
        backgroundColor: "#050505",
        position: "absolute",
        top: -10,
    },
    ticketCircleBottom: {
        width: 20,
        height: 20,
        borderRadius: 10,
        backgroundColor: "#050505",
        position: "absolute",
        bottom: -10,
    },
    ticketDottedLine: {
        width: 1,
        height: "60%",
        borderLeftWidth: 2,
        borderLeftColor: "rgba(255, 255, 255, 0.1)",
        borderStyle: "dashed",
    },

    // Empty State
    emptyState: {
        alignItems: "center",
        padding: 40,
    },
    emptyIconContainer: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: "rgba(107, 114, 128, 0.1)",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 20,
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 8,
    },
    emptySubtitle: {
        fontSize: 14,
        color: "#6b7280",
        textAlign: "center",
        marginBottom: 24,
    },
    browseButton: {
        borderRadius: 12,
        overflow: "hidden",
    },
    browseButtonGradient: {
        paddingHorizontal: 24,
        paddingVertical: 14,
    },
    browseButtonText: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },

    // Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.9)",
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    modalContent: {
        width: "100%",
        maxWidth: 360,
        backgroundColor: "#1a1a2e",
        borderRadius: 24,
        overflow: "hidden",
    },
    modalCloseButton: {
        position: "absolute",
        top: 16,
        right: 16,
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: "rgba(0, 0, 0, 0.3)",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10,
    },
    modalHeader: {
        padding: 24,
        paddingTop: 40,
        alignItems: "center",
    },
    modalEventTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
        textAlign: "center",
        marginBottom: 8,
    },
    modalEventMeta: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    modalMetaText: {
        fontSize: 14,
        color: "rgba(255, 255, 255, 0.9)",
    },
    qrSection: {
        alignItems: "center",
        padding: 24,
        backgroundColor: "#FFFFFF",
    },
    qrContainer: {
        padding: 16,
        backgroundColor: "#FFFFFF",
        borderRadius: 12,
        marginBottom: 16,
    },
    passCodeLarge: {
        fontSize: 24,
        fontWeight: "800",
        color: "#1a1a2e",
        letterSpacing: 2,
        marginBottom: 8,
    },
    scanInstructions: {
        fontSize: 13,
        color: "#6b7280",
        textAlign: "center",
    },
    modalDetails: {
        padding: 20,
        gap: 12,
    },
    modalDetailRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    modalDetailLabel: {
        fontSize: 14,
        color: "#9ca3af",
    },
    modalDetailValue: {
        fontSize: 14,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    statusBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: "rgba(34, 197, 94, 0.15)",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
    },
    statusBadgeText: {
        fontSize: 13,
        fontWeight: "600",
        color: "#22c55e",
    },
});
