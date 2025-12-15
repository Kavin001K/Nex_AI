import React, { useState, useCallback, useMemo } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    Dimensions,
    Platform,
    Modal,
    RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
    FadeInUp,
    ZoomIn,
    SlideInRight,
    useSharedValue,
    useAnimatedScrollHandler,
    useAnimatedStyle,
    withSpring,
    withRepeat,
    withTiming,
    interpolate,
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
    Sparkles,
    History,
    Zap,
    QrCode,
    PartyPopper,
    Search,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import QRCode from "react-native-qrcode-svg";

import { ThemedText } from "@/components/ThemedText";
import TicketCard, { TicketData } from "@/components/TicketCard";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

// ============================================
// TYPE DEFINITIONS
// ============================================
interface MyTicketsScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

type TabType = "active" | "past";

// ============================================
// ANIMATED COMPONENTS
// ============================================
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// ============================================
// MAIN SCREEN COMPONENT
// ============================================
export default function MyTicketsScreen({ navigation }: MyTicketsScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();

    // State
    const [tickets, setTickets] = useState<TicketData[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [activeTab, setActiveTab] = useState<TabType>("active");
    const [selectedTicket, setSelectedTicket] = useState<TicketData | null>(null);
    const [showQRModal, setShowQRModal] = useState(false);

    // Animation values
    const scrollY = useSharedValue(0);
    const tabIndicatorX = useSharedValue(0);
    const floatingGlow = useSharedValue(0);

    // Start floating glow animation
    React.useEffect(() => {
        floatingGlow.value = withRepeat(
            withTiming(1, { duration: 3000 }),
            -1,
            true
        );
    }, []);

    // Scroll handler for parallax effects
    const scrollHandler = useAnimatedScrollHandler({
        onScroll: (event) => {
            scrollY.value = event.contentOffset.y;
        },
    });

    // Fetch tickets on focus
    useFocusEffect(
        useCallback(() => {
            fetchMyTickets();
        }, [user])
    );

    // ============================================
    // DATA FETCHING
    // ============================================
    const fetchMyTickets = async () => {
        if (!user) return;

        try {
            // Try RPC first
            const { data, error } = await supabase.rpc("get_my_tickets");

            if (error) {
                // Fallback to direct query
                const { data: fallbackData, error: fallbackError } = await supabase
                    .from("event_applications")
                    .select(`
                        id,
                        status,
                        payment_status,
                        entry_pass_code,
                        created_at,
                        events:event_id (
                            id,
                            title,
                            cover_image,
                            start_date,
                            end_date,
                            venue_name,
                            city,
                            event_type,
                            is_paid,
                            price,
                            status
                        )
                    `)
                    .eq("user_id", user.id)
                    .order("created_at", { ascending: false });

                if (!fallbackError && fallbackData) {
                    const formattedTickets: TicketData[] = fallbackData.map((item: any) => ({
                        ticket_id: item.id,
                        entry_pass: item.entry_pass_code || `NEX-${item.id.slice(0, 8).toUpperCase()}`,
                        status: item.status,
                        payment_status: item.payment_status || "free",
                        registered_at: item.created_at,
                        event: {
                            id: item.events?.id || "",
                            title: item.events?.title || "Unknown Event",
                            cover_image: item.events?.cover_image,
                            start_date: item.events?.start_date,
                            end_date: item.events?.end_date,
                            venue_name: item.events?.venue_name || "",
                            city: item.events?.city || "",
                            event_type: item.events?.event_type || "general",
                            event_status: item.events?.status || "upcoming",
                            is_paid: item.events?.is_paid || false,
                            price: item.events?.price || 0,
                        },
                    }));
                    setTickets(formattedTickets);
                }
            } else if (data?.success) {
                setTickets(data.tickets || []);
            }
        } catch (e) {
            console.log("Error fetching tickets:", e);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    };

    // ============================================
    // COMPUTED VALUES
    // ============================================
    const { activeTickets, pastTickets } = useMemo(() => {
        const now = new Date();
        const active: TicketData[] = [];
        const past: TicketData[] = [];

        tickets.forEach((ticket) => {
            const eventEnd = new Date(ticket.event.end_date || ticket.event.start_date);
            const isCompleted = ticket.event.event_status === "completed";
            const isCancelled = ticket.event.event_status === "cancelled";
            const isPast = eventEnd < now || isCompleted || isCancelled;

            if (isPast) {
                past.push(ticket);
            } else {
                active.push(ticket);
            }
        });

        // Sort active by start date (upcoming first)
        active.sort((a, b) => new Date(a.event.start_date).getTime() - new Date(b.event.start_date).getTime());
        // Sort past by start date (recent first)
        past.sort((a, b) => new Date(b.event.start_date).getTime() - new Date(a.event.start_date).getTime());

        return { activeTickets: active, pastTickets: past };
    }, [tickets]);

    const displayedTickets = activeTab === "active" ? activeTickets : pastTickets;

    // ============================================
    // HELPERS
    // ============================================
    const triggerHaptic = async (style: "light" | "medium" | "success" = "light") => {
        if (Platform.OS === "web") return;
        try {
            if (style === "success") {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } else if (style === "medium") {
                await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            } else {
                await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }
        } catch { }
    };

    const onRefresh = () => {
        setIsRefreshing(true);
        triggerHaptic("light");
        fetchMyTickets();
    };

    const formatDate = (dateStr: string): string => {
        const date = new Date(dateStr);
        return date.toLocaleDateString([], {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric",
        });
    };

    const formatTime = (dateStr: string): string => {
        const date = new Date(dateStr);
        return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    };

    // ============================================
    // HANDLERS
    // ============================================
    const handleTabChange = (tab: TabType) => {
        if (tab === activeTab) return;
        triggerHaptic("light");
        setActiveTab(tab);
        tabIndicatorX.value = withSpring(tab === "active" ? 0 : 1, { damping: 15, stiffness: 200 });
    };

    const openTicketQR = (ticket: TicketData) => {
        triggerHaptic("medium");
        setSelectedTicket(ticket);
        setShowQRModal(true);
    };

    // ============================================
    // ANIMATED STYLES
    // ============================================
    const tabIndicatorStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: interpolate(tabIndicatorX.value, [0, 1], [0, SCREEN_WIDTH / 2 - 32]) }],
    }));

    const floatingGlowStyle = useAnimatedStyle(() => ({
        opacity: interpolate(floatingGlow.value, [0, 1], [0.3, 0.6]),
        transform: [
            { translateY: interpolate(floatingGlow.value, [0, 1], [0, -20]) },
            { scale: interpolate(floatingGlow.value, [0, 1], [1, 1.1]) },
        ],
    }));

    // ============================================
    // RENDER FUNCTIONS
    // ============================================
    const renderHeader = () => (
        <Animated.View
            entering={FadeIn}
            style={[styles.header, { paddingTop: insets.top + 8 }]}
        >
            <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
                <ArrowLeft size={24} color="#FFFFFF" />
            </Pressable>

            <View style={styles.headerCenter}>
                <ThemedText style={styles.headerTitle}>My Tickets</ThemedText>
                <View style={styles.ticketCount}>
                    <Ticket size={12} color="#a5b4fc" />
                    <ThemedText style={styles.ticketCountText}>
                        {activeTickets.length} Active
                    </ThemedText>
                </View>
            </View>

            <View style={{ width: 44 }} />
        </Animated.View>
    );

    const renderTabs = () => (
        <Animated.View entering={FadeInDown.delay(100)} style={styles.tabContainer}>
            <View style={styles.tabBackground}>
                {/* Animated Indicator */}
                <Animated.View style={[styles.tabIndicator, tabIndicatorStyle]}>
                    <LinearGradient
                        colors={["#6366f1", "#8b5cf6"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.tabIndicatorGradient}
                    />
                </Animated.View>

                {/* Active Tab */}
                <AnimatedPressable
                    onPress={() => handleTabChange("active")}
                    style={styles.tabButton}
                >
                    <Sparkles size={16} color={activeTab === "active" ? "#FFFFFF" : "#6b7280"} />
                    <ThemedText style={[
                        styles.tabText,
                        activeTab === "active" && styles.tabTextActive
                    ]}>
                        Active
                    </ThemedText>
                    {activeTickets.length > 0 && (
                        <View style={[
                            styles.tabBadge,
                            activeTab === "active" && styles.tabBadgeActive
                        ]}>
                            <ThemedText style={styles.tabBadgeText}>
                                {activeTickets.length}
                            </ThemedText>
                        </View>
                    )}
                </AnimatedPressable>

                {/* Past Tab */}
                <AnimatedPressable
                    onPress={() => handleTabChange("past")}
                    style={styles.tabButton}
                >
                    <History size={16} color={activeTab === "past" ? "#FFFFFF" : "#6b7280"} />
                    <ThemedText style={[
                        styles.tabText,
                        activeTab === "past" && styles.tabTextActive
                    ]}>
                        Past
                    </ThemedText>
                    {pastTickets.length > 0 && (
                        <View style={[
                            styles.tabBadge,
                            activeTab === "past" && styles.tabBadgeActive
                        ]}>
                            <ThemedText style={styles.tabBadgeText}>
                                {pastTickets.length}
                            </ThemedText>
                        </View>
                    )}
                </AnimatedPressable>
            </View>
        </Animated.View>
    );

    const renderEmptyState = () => (
        <Animated.View entering={FadeIn.delay(200)} style={styles.emptyContainer}>
            {/* Floating Glow */}
            <Animated.View style={[styles.emptyGlow, floatingGlowStyle]}>
                <LinearGradient
                    colors={["rgba(99, 102, 241, 0.3)", "transparent"]}
                    style={styles.emptyGlowGradient}
                />
            </Animated.View>

            {/* 3D-style Ticket Illustration */}
            <Animated.View entering={ZoomIn.delay(300)} style={styles.emptyIllustration}>
                <LinearGradient
                    colors={["rgba(99, 102, 241, 0.15)", "rgba(168, 85, 247, 0.1)"]}
                    style={styles.emptyIllustrationBg}
                >
                    {/* Ticket Stack Effect */}
                    <View style={[styles.ticketStack, styles.ticketStackBack]} />
                    <View style={[styles.ticketStack, styles.ticketStackMiddle]} />
                    <View style={styles.ticketStackFront}>
                        <Ticket size={40} color="#6366f1" />
                        <View style={styles.emptyQRPlaceholder}>
                            <QrCode size={24} color="#a5b4fc" />
                        </View>
                    </View>
                </LinearGradient>
            </Animated.View>

            <Animated.View entering={FadeInUp.delay(400)}>
                <ThemedText style={styles.emptyTitle}>
                    {activeTab === "active" ? "No Active Tickets" : "No Past Events"}
                </ThemedText>
                <ThemedText style={styles.emptySubtitle}>
                    {activeTab === "active"
                        ? "Register for exciting events and your tickets will appear here"
                        : "Your event history will show up here after attending events"
                    }
                </ThemedText>
            </Animated.View>

            {activeTab === "active" && (
                <Animated.View entering={SlideInRight.delay(500)}>
                    <Pressable
                        style={styles.exploreButton}
                        onPress={() => {
                            triggerHaptic("medium");
                            navigation.navigate("Events");
                        }}
                    >
                        <LinearGradient
                            colors={["#6366f1", "#8b5cf6", "#a855f7"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.exploreButtonGradient}
                        >
                            <Search size={18} color="#FFFFFF" />
                            <ThemedText style={styles.exploreButtonText}>
                                Explore Events
                            </ThemedText>
                            <Sparkles size={16} color="#FFFFFF" />
                        </LinearGradient>
                    </Pressable>
                </Animated.View>
            )}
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
                <Animated.View entering={ZoomIn.springify()} style={styles.modalCard}>
                    <Pressable onPress={(e) => e.stopPropagation()}>
                        {/* Close Button */}
                        <Pressable
                            style={styles.modalClose}
                            onPress={() => {
                                triggerHaptic("light");
                                setShowQRModal(false);
                            }}
                        >
                            <X size={24} color="#FFFFFF" />
                        </Pressable>

                        {/* Gradient Header */}
                        <LinearGradient
                            colors={["#6366f1", "#8b5cf6", "#a855f7"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.modalHeader}
                        >
                            <PartyPopper size={24} color="#FFFFFF" />
                            <ThemedText style={styles.modalEventTitle} numberOfLines={2}>
                                {selectedTicket?.event.title}
                            </ThemedText>
                            <View style={styles.modalEventMeta}>
                                <Calendar size={14} color="rgba(255,255,255,0.9)" />
                                <ThemedText style={styles.modalMetaText}>
                                    {selectedTicket && formatDate(selectedTicket.event.start_date)}
                                </ThemedText>
                            </View>
                        </LinearGradient>

                        {/* QR Code Section */}
                        <View style={styles.modalQRSection}>
                            <View style={styles.modalQRGlow}>
                                <LinearGradient
                                    colors={["rgba(99, 102, 241, 0.2)", "transparent"]}
                                    style={StyleSheet.absoluteFill}
                                />
                            </View>
                            <View style={styles.modalQRContainer}>
                                {selectedTicket?.entry_pass && (
                                    <QRCode
                                        value={JSON.stringify({
                                            type: "nex_event_pass",
                                            code: selectedTicket.entry_pass,
                                            event: selectedTicket.event.title,
                                            eventId: selectedTicket.event.id,
                                        })}
                                        size={200}
                                        backgroundColor="#FFFFFF"
                                        color="#1a1a2e"
                                    />
                                )}
                            </View>
                            <View style={styles.modalPassCode}>
                                <Zap size={18} color="#6366f1" />
                                <ThemedText style={styles.modalPassCodeText}>
                                    {selectedTicket?.entry_pass}
                                </ThemedText>
                            </View>
                            <ThemedText style={styles.modalScanHint}>
                                Show this QR code at the event entrance
                            </ThemedText>
                        </View>

                        {/* Details Section */}
                        <View style={styles.modalDetails}>
                            <View style={styles.modalDetailRow}>
                                <ThemedText style={styles.modalDetailLabel}>Status</ThemedText>
                                <View style={styles.modalStatusBadge}>
                                    <CheckCircle2 size={14} color="#22c55e" fill="#22c55e" />
                                    <ThemedText style={styles.modalStatusText}>Confirmed</ThemedText>
                                </View>
                            </View>
                            <View style={styles.modalDetailRow}>
                                <ThemedText style={styles.modalDetailLabel}>Time</ThemedText>
                                <ThemedText style={styles.modalDetailValue}>
                                    {selectedTicket && formatTime(selectedTicket.event.start_date)}
                                </ThemedText>
                            </View>
                            {selectedTicket?.event.venue_name && (
                                <View style={styles.modalDetailRow}>
                                    <ThemedText style={styles.modalDetailLabel}>Venue</ThemedText>
                                    <ThemedText style={styles.modalDetailValue} numberOfLines={1}>
                                        {selectedTicket.event.venue_name}
                                    </ThemedText>
                                </View>
                            )}
                        </View>
                    </Pressable>
                </Animated.View>
            </Pressable>
        </Modal>
    );

    // ============================================
    // MAIN RENDER
    // ============================================
    return (
        <View style={styles.container}>
            {/* Background */}
            <LinearGradient
                colors={["#0a0a1a", "#050510", "#020208"]}
                style={StyleSheet.absoluteFill}
            />

            {/* Decorative Background Orbs */}
            <Animated.View style={[styles.bgOrb1, floatingGlowStyle]} />
            <View style={styles.bgOrb2} />

            {/* Header */}
            {renderHeader()}

            {/* Tabs */}
            {renderTabs()}

            {/* Ticket List */}
            <Animated.ScrollView
                onScroll={scrollHandler}
                scrollEventThrottle={16}
                contentContainerStyle={[
                    styles.listContent,
                    displayedTickets.length === 0 && styles.listContentEmpty,
                ]}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={onRefresh}
                        tintColor="#6366f1"
                        colors={["#6366f1"]}
                    />
                }
            >
                {displayedTickets.length > 0 ? (
                    displayedTickets.map((ticket, index) => (
                        <TicketCard
                            key={ticket.ticket_id}
                            ticket={ticket}
                            index={index}
                            onPress={openTicketQR}
                            scrollY={scrollY}
                            isPast={activeTab === "past"}
                        />
                    ))
                ) : (
                    !isLoading && renderEmptyState()
                )}

                {/* Bottom Spacing */}
                <View style={{ height: insets.bottom + 40 }} />
            </Animated.ScrollView>

            {/* QR Modal */}
            {renderQRModal()}
        </View>
    );
}

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050510",
    },
    bgOrb1: {
        position: "absolute",
        top: 100,
        left: -100,
        width: 300,
        height: 300,
        borderRadius: 150,
        backgroundColor: "rgba(99, 102, 241, 0.15)",
    },
    bgOrb2: {
        position: "absolute",
        bottom: 200,
        right: -150,
        width: 400,
        height: 400,
        borderRadius: 200,
        backgroundColor: "rgba(168, 85, 247, 0.08)",
    },

    // Header
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingBottom: 12,
    },
    backButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    headerCenter: {
        alignItems: "center",
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: "800",
        color: "#FFFFFF",
        letterSpacing: -0.3,
    },
    ticketCount: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        marginTop: 4,
    },
    ticketCountText: {
        fontSize: 12,
        color: "#a5b4fc",
        fontWeight: "500",
    },

    // Tabs
    tabContainer: {
        paddingHorizontal: 16,
        marginBottom: 16,
    },
    tabBackground: {
        flexDirection: "row",
        backgroundColor: "rgba(255, 255, 255, 0.05)",
        borderRadius: 16,
        padding: 4,
        position: "relative",
    },
    tabIndicator: {
        position: "absolute",
        top: 4,
        left: 4,
        width: SCREEN_WIDTH / 2 - 32,
        height: "100%",
        borderRadius: 12,
        overflow: "hidden",
    },
    tabIndicatorGradient: {
        flex: 1,
    },
    tabButton: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 12,
        gap: 8,
    },
    tabText: {
        fontSize: 14,
        fontWeight: "600",
        color: "#6b7280",
    },
    tabTextActive: {
        color: "#FFFFFF",
    },
    tabBadge: {
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
    },
    tabBadgeActive: {
        backgroundColor: "rgba(255, 255, 255, 0.2)",
    },
    tabBadgeText: {
        fontSize: 11,
        fontWeight: "700",
        color: "#FFFFFF",
    },

    // List
    listContent: {
        paddingTop: 8,
    },
    listContentEmpty: {
        flex: 1,
        justifyContent: "center",
    },

    // Empty State
    emptyContainer: {
        alignItems: "center",
        paddingHorizontal: 40,
        paddingBottom: 100,
    },
    emptyGlow: {
        position: "absolute",
        top: -50,
        width: 300,
        height: 300,
        borderRadius: 150,
    },
    emptyGlowGradient: {
        flex: 1,
        borderRadius: 150,
    },
    emptyIllustration: {
        marginBottom: 32,
    },
    emptyIllustrationBg: {
        width: 160,
        height: 160,
        borderRadius: 80,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.2)",
    },
    ticketStack: {
        position: "absolute",
        width: 80,
        height: 50,
        borderRadius: 8,
        backgroundColor: "rgba(99, 102, 241, 0.2)",
    },
    ticketStackBack: {
        transform: [{ rotate: "-15deg" }, { translateY: 15 }],
        opacity: 0.4,
    },
    ticketStackMiddle: {
        transform: [{ rotate: "-8deg" }, { translateY: 8 }],
        opacity: 0.6,
    },
    ticketStackFront: {
        width: 90,
        height: 60,
        borderRadius: 12,
        backgroundColor: "rgba(99, 102, 241, 0.3)",
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.4)",
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row",
        gap: 8,
    },
    emptyQRPlaceholder: {
        width: 32,
        height: 32,
        borderRadius: 6,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        alignItems: "center",
        justifyContent: "center",
    },
    emptyTitle: {
        fontSize: 22,
        fontWeight: "800",
        color: "#FFFFFF",
        textAlign: "center",
        marginBottom: 12,
    },
    emptySubtitle: {
        fontSize: 15,
        color: "#6b7280",
        textAlign: "center",
        lineHeight: 22,
        marginBottom: 28,
    },
    exploreButton: {
        borderRadius: 16,
        overflow: "hidden",
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 16,
        elevation: 8,
    },
    exploreButtonGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 16,
        paddingHorizontal: 28,
        gap: 10,
    },
    exploreButtonText: {
        fontSize: 16,
        fontWeight: "700",
        color: "#FFFFFF",
    },

    // Modal
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.9)",
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    modalCard: {
        width: "100%",
        maxWidth: 360,
        backgroundColor: "#1a1a2e",
        borderRadius: 24,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.3)",
    },
    modalClose: {
        position: "absolute",
        top: 16,
        right: 16,
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(0, 0, 0, 0.3)",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10,
    },
    modalHeader: {
        padding: 28,
        paddingTop: 48,
        alignItems: "center",
    },
    modalEventTitle: {
        fontSize: 20,
        fontWeight: "800",
        color: "#FFFFFF",
        textAlign: "center",
        marginTop: 12,
        marginBottom: 10,
    },
    modalEventMeta: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    modalMetaText: {
        fontSize: 14,
        color: "rgba(255, 255, 255, 0.9)",
        fontWeight: "500",
    },
    modalQRSection: {
        alignItems: "center",
        paddingVertical: 28,
        paddingHorizontal: 24,
        backgroundColor: "#FFFFFF",
    },
    modalQRGlow: {
        position: "absolute",
        top: -40,
        width: 280,
        height: 80,
        borderRadius: 40,
    },
    modalQRContainer: {
        padding: 16,
        backgroundColor: "#FFFFFF",
        borderRadius: 16,
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 12,
        elevation: 8,
        marginBottom: 16,
    },
    modalPassCode: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginBottom: 8,
    },
    modalPassCodeText: {
        fontSize: 22,
        fontWeight: "900",
        color: "#1a1a2e",
        letterSpacing: 2,
    },
    modalScanHint: {
        fontSize: 13,
        color: "#6b7280",
    },
    modalDetails: {
        padding: 20,
        gap: 14,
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
        maxWidth: "60%",
        textAlign: "right",
    },
    modalStatusBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: "rgba(34, 197, 94, 0.15)",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
    },
    modalStatusText: {
        fontSize: 13,
        fontWeight: "700",
        color: "#22c55e",
    },
});
