import React, { useState, useEffect, useCallback } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    FlatList,
    Dimensions,
    Platform,
    Image,
    RefreshControl,
    Alert,
    Modal,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
    SlideInRight,
    ZoomIn,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Calendar,
    MapPin,
    Users,
    Clock,
    Plus,
    ChevronRight,
    Video,
    Globe,
    Ticket,
    CheckCircle,
    X,
    QrCode,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import QRCode from "react-native-qrcode-svg";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");

interface EventsScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface Event {
    id: string;
    title: string;
    description: string;
    cover_image_url: string | null;
    event_type: string;
    category: string;
    start_date: string;
    end_date: string;
    venue_name: string;
    city: string;
    country: string;
    virtual_link: string;
    max_attendees: number;
    current_attendees: number;
    is_public: boolean;
    organizer_id: string;
    status?: string;
    myRole?: string;
    organizer?: {
        id: string;
        full_name: string;
        avatar_url: string | null;
    };
    myApplication?: {
        status: string;
        entry_pass_code: string | null;
    } | null;
}

interface EventApplication {
    event_id: string;
    status: string;
    entry_pass_code: string | null;
}

export default function EventsScreen({ navigation }: EventsScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const [events, setEvents] = useState<Event[]>([]);
    const [myApplications, setMyApplications] = useState<Map<string, EventApplication>>(new Map());
    const [filter, setFilter] = useState<"upcoming" | "registered" | "managing" | "past">("upcoming");
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isEventHost, setIsEventHost] = useState(false);
    const [showTicketModal, setShowTicketModal] = useState(false);
    const [selectedTicket, setSelectedTicket] = useState<{ event: Event; pass: string } | null>(null);
    const [applyingEventId, setApplyingEventId] = useState<string | null>(null);
    const [myManagedEvents, setMyManagedEvents] = useState<Event[]>([]);

    useEffect(() => {
        // Fetch applications first, then events
        const loadData = async () => {
            await fetchMyApplications();
            await fetchEvents();
        };
        loadData();
        checkEventHostStatus();
        fetchMyManagedEvents();

        // Real-time subscription for events
        const channel = supabase
            .channel('events-changes')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'events' },
                () => fetchEvents()
            )
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'event_applications', filter: `user_id=eq.${user?.id}` },
                () => {
                    fetchMyApplications();
                    fetchEvents();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [filter, user?.id]);

    // Fetch events where user is organizer or has a staff role
    const fetchMyManagedEvents = useCallback(async () => {
        if (!user) return;

        try {
            // Get events where user is organizer
            const { data: hostedEvents } = await supabase
                .from("events")
                .select("*")
                .eq("organizer_id", user.id)
                .neq("status", "cancelled")
                .order("start_date", { ascending: true });

            // Get events where user has a role
            const { data: roleEvents } = await supabase
                .from("event_roles")
                .select(`
                    role,
                    event:events(*)
                `)
                .eq("user_id", user.id);

            // Combine and deduplicate
            const eventsMap = new Map<string, Event>();

            (hostedEvents || []).forEach(e => {
                if (e.status !== 'cancelled') {
                    eventsMap.set(e.id, { ...e, myRole: 'chairman' });
                }
            });

            (roleEvents || []).forEach((item: any) => {
                const e = item.event;
                if (e && e.status !== 'cancelled' && !eventsMap.has(e.id)) {
                    eventsMap.set(e.id, { ...e, myRole: item.role });
                }
            });

            // Sort by start_date
            const sortedEvents = Array.from(eventsMap.values()).sort(
                (a, b) => new Date(a.start_date).getTime() - new Date(b.start_date).getTime()
            );

            setMyManagedEvents(sortedEvents);
        } catch (e) {
            console.log("Error fetching managed events:", e);
        }
    }, [user?.id]);

    const checkEventHostStatus = async () => {
        if (!user) {
            setIsEventHost(false);
            return;
        }
        try {
            const { data, error } = await supabase
                .from("profiles")
                .select("is_event_organizer")
                .eq("id", user.id)
                .single();

            const canCreate = data?.is_event_organizer === true;
            console.log("Event host check:", { userId: user.id, isEventOrganizer: data?.is_event_organizer, canCreate });
            setIsEventHost(canCreate);
        } catch (e) {
            console.log("Error checking event host status:", e);
            setIsEventHost(false);
        }
    };

    const fetchMyApplications = async () => {
        if (!user) return;

        try {
            const { data, error } = await supabase
                .from("event_applications")
                .select("event_id, status, entry_pass_code")
                .eq("user_id", user.id);

            if (error) {
                console.log("Error fetching applications:", error);
                return;
            }

            const appMap = new Map<string, EventApplication>();
            (data || []).forEach(app => {
                appMap.set(app.event_id, app);
            });
            console.log("My applications loaded:", appMap.size, "events");
            setMyApplications(appMap);
        } catch (e) {
            console.log("Exception fetching applications:", e);
        }
    };

    const fetchEvents = async () => {
        if (!user) return;

        try {
            await fetchMyApplications();

            const now = new Date().toISOString();
            let query = supabase
                .from("events")
                .select("*")
                .eq("is_public", true)
                .neq("status", "cancelled");

            if (filter === "upcoming") {
                query = query.gte("start_date", now).order("start_date", { ascending: true });
            } else if (filter === "past") {
                query = query.lt("start_date", now).order("start_date", { ascending: false });
            } else {
                // Registered events - get from applications
                const { data: applications } = await supabase
                    .from("event_applications")
                    .select("event_id")
                    .eq("user_id", user.id);

                const eventIds = applications?.map((r) => r.event_id) || [];
                if (eventIds.length === 0) {
                    setEvents([]);
                    setIsLoading(false);
                    setIsRefreshing(false);
                    return;
                }
                query = supabase
                    .from("events")
                    .select("*")
                    .in("id", eventIds)
                    .order("start_date", { ascending: true });
            }

            const { data: eventsData, error } = await query.limit(20);

            if (error) throw error;

            // Fetch organizers for all events
            const organizerIds = [...new Set((eventsData || []).map(e => e.organizer_id))];
            const { data: organizers } = await supabase
                .from("profiles")
                .select("id, full_name, avatar_url")
                .in("id", organizerIds);

            const organizerMap = new Map();
            (organizers || []).forEach(o => organizerMap.set(o.id, o));

            // Combine events with organizer data
            const enrichedEvents = (eventsData || []).map(event => ({
                ...event,
                organizer: organizerMap.get(event.organizer_id),
            }));

            setEvents(enrichedEvents);
        } catch (e) {
            console.log("Error fetching events:", e);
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
        fetchEvents();
    };

    const handleApplyToEvent = async (event: Event) => {
        if (!user) {
            Alert.alert("Login Required", "Please login to register for events");
            return;
        }

        triggerHaptic();
        setApplyingEventId(event.id);

        try {
            // First check registration status
            const { data: statusData, error: statusError } = await supabase.rpc("check_registration_status", {
                p_event_id: event.id,
            });

            if (statusError) throw statusError;

            // Handle different scenarios
            if (statusData?.is_registered) {
                // Already registered - show ticket
                const ticket = statusData.ticket;
                if (ticket?.entry_pass) {
                    setSelectedTicket({ event, pass: ticket.entry_pass });
                    setShowTicketModal(true);
                } else {
                    Alert.alert("Already Registered", "You're already registered for this event!");
                }
                return;
            }

            if (!statusData?.can_register) {
                // Cannot register - show reason
                const reasons: Record<string, string> = {
                    EVENT_ENDED: "This event has already ended",
                    EVENT_CANCELLED: "This event has been cancelled",
                    REGISTRATION_CLOSED: "Registration has closed",
                    REGISTRATION_NOT_STARTED: "Registration hasn't started yet",
                    EVENT_FULL: "Sorry, this event is full",
                    EVENT_NOT_FOUND: "Event not found",
                };
                Alert.alert("Cannot Register", reasons[statusData?.reason] || "Registration not available");
                return;
            }

            // Check if paid event
            if (statusData?.is_paid) {
                // TODO: Integrate payment gateway
                Alert.alert(
                    "Payment Required",
                    `This is a paid event.\nPrice: ${statusData.currency} ${statusData.price}\n\nPayment integration coming soon!`,
                    [
                        { text: "Cancel", style: "cancel" },
                        {
                            text: "Mock Payment",
                            onPress: async () => {
                                // Mock payment success
                                await completeRegistration(event.id, "MOCK_PAYMENT_" + Date.now());
                            }
                        }
                    ]
                );
                return;
            }

            // Free event - register directly
            await completeRegistration(event.id, null);

        } catch (e: any) {
            console.log("Registration error:", e);
            Alert.alert("Registration Failed", e.message || "Could not complete registration. Please try again.");
        } finally {
            setApplyingEventId(null);
        }
    };

    const completeRegistration = async (eventId: string, paymentId: string | null) => {
        try {
            const { data, error } = await supabase.rpc("register_for_event", {
                p_event_id: eventId,
                p_payment_id: paymentId,
            });

            if (error) throw error;

            if (data?.success) {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

                // Find event for ticket display
                const event = events.find(e => e.id === eventId);
                if (event && data.entry_pass) {
                    setSelectedTicket({ event, pass: data.entry_pass });
                    setShowTicketModal(true);
                } else {
                    Alert.alert("🎉 Success!", data.message || "You're registered for this event!");
                }

                // Refresh the events list
                await fetchEvents();
            } else {
                throw new Error(data?.message || data?.error || "Registration failed");
            }
        } catch (e: any) {
            Alert.alert("Error", e.message || "Could not complete registration");
        }
    };

    const showEntryPass = (event: Event, passCode: string) => {
        triggerHaptic();
        setSelectedTicket({ event, pass: passCode });
        setShowTicketModal(true);
    };

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString([], {
            weekday: "short",
            month: "short",
            day: "numeric",
        });
    };

    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    };

    const isEventFull = (event: Event) => {
        return event.max_attendees && event.current_attendees >= event.max_attendees;
    };

    const renderEvent = ({ item, index }: { item: Event; index: number }) => {
        const isFull = isEventFull(item);
        const application = myApplications.get(item.id);
        const isRegistered = !!application;
        const isApproved = application?.status === "approved";
        const hasEntryPass = application?.entry_pass_code;
        const isPending = application?.status === "pending";
        const isWaitlisted = application?.status === "waitlisted";

        // Calculate urgency indicators
        const eventDate = new Date(item.start_date);
        const now = new Date();
        const daysUntil = Math.ceil((eventDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        const spotsLeft = item.max_attendees ? item.max_attendees - (item.current_attendees || 0) : null;
        const isAlmostFull = spotsLeft !== null && spotsLeft <= 10 && spotsLeft > 0;
        const isHappeningSoon = daysUntil > 0 && daysUntil <= 3;

        return (
            <Animated.View entering={SlideInRight.delay(index * 50)}>
                <Pressable
                    style={[
                        styles.eventCard,
                        isRegistered && { borderColor: "rgba(34, 197, 94, 0.3)" }
                    ]}
                    onPress={() => {
                        triggerHaptic();
                        navigation.navigate(filter === "managing" ? "EventRoleDashboard" : "EventDetail", { eventId: item.id });
                    }}
                >
                    {/* Cover Image */}
                    {/* TODO: Add sharedTransitionTag when reanimated 3.3+ shared transitions are fully configured */}
                    {item.cover_image_url ? (
                        <Image
                            source={{ uri: item.cover_image_url }}
                            style={styles.eventCover}
                        />
                    ) : (
                        <LinearGradient
                            colors={["#6366f1", "#a855f7"]}
                            style={styles.eventCoverPlaceholder}
                        >
                            <Calendar size={40} color="#FFFFFF" />
                        </LinearGradient>
                    )}

                    {/* Urgency Badges - Top Left */}
                    <View style={styles.urgencyBadges}>
                        {isHappeningSoon && !isRegistered && (
                            <View style={styles.soonBadge}>
                                <ThemedText style={styles.soonBadgeText}>
                                    {daysUntil === 0 ? "TODAY!" : daysUntil === 1 ? "Tomorrow" : `${daysUntil} days left`}
                                </ThemedText>
                            </View>
                        )}
                        {isAlmostFull && !isRegistered && (
                            <View style={styles.almostFullBadge}>
                                <ThemedText style={styles.almostFullText}>
                                    Only {spotsLeft} spots!
                                </ThemedText>
                            </View>
                        )}
                    </View>

                    {/* Registered Badge - Top Right */}
                    {isRegistered && (
                        <View style={styles.registeredBadge}>
                            <CheckCircle size={14} color="#FFFFFF" />
                            <ThemedText style={styles.registeredText}>Registered</ThemedText>
                        </View>
                    )}

                    <BlurView intensity={30} tint="dark" style={styles.eventContent}>
                        {/* Event Type Badge */}
                        <View style={styles.eventTypeBadge}>
                            {item.event_type === "virtual" ? (
                                <Video size={12} color="#a855f7" />
                            ) : item.event_type === "hybrid" ? (
                                <Globe size={12} color="#22c55e" />
                            ) : (
                                <MapPin size={12} color="#6366f1" />
                            )}
                            <ThemedText style={styles.eventTypeText}>
                                {item.event_type === "virtual" ? "Virtual" : item.event_type === "hybrid" ? "Hybrid" : "In Person"}
                            </ThemedText>
                        </View>

                        {/* Title */}
                        <ThemedText style={styles.eventTitle} numberOfLines={2}>
                            {item.title}
                        </ThemedText>

                        {/* Date & Time */}
                        <View style={styles.eventMeta}>
                            <View style={styles.eventMetaItem}>
                                <Calendar size={14} color="#6366f1" />
                                <ThemedText style={styles.eventMetaText}>
                                    {formatDate(item.start_date)}
                                </ThemedText>
                            </View>
                            <View style={styles.eventMetaItem}>
                                <Clock size={14} color="#a855f7" />
                                <ThemedText style={styles.eventMetaText}>
                                    {formatTime(item.start_date)}
                                </ThemedText>
                            </View>
                        </View>

                        {/* Location */}
                        {(item.venue_name || item.city) && (
                            <View style={styles.eventLocation}>
                                <MapPin size={14} color="#757575" />
                                <ThemedText style={styles.eventLocationText} numberOfLines={1}>
                                    {item.venue_name || item.city}
                                    {item.city && item.venue_name ? `, ${item.city}` : ""}
                                </ThemedText>
                            </View>
                        )}

                        {/* Footer */}
                        <View style={styles.eventFooter}>
                            {/* Attendees - Social Proof */}
                            <View style={styles.attendeesContainer}>
                                <Users size={14} color="#757575" />
                                <ThemedText style={styles.attendeesText}>
                                    {item.current_attendees || 0}
                                    {item.max_attendees ? ` / ${item.max_attendees}` : ""} attending
                                </ThemedText>
                            </View>

                            {/* Action Button */}
                            {isApproved || hasEntryPass ? (
                                <Pressable
                                    onPress={() => {
                                        triggerHaptic();
                                        if (hasEntryPass) {
                                            showEntryPass(item, application!.entry_pass_code!);
                                        } else {
                                            // Navigate to event detail to view pass
                                            navigation.navigate("EventDetail", { eventId: item.id });
                                        }
                                    }}
                                    style={styles.ticketButton}
                                >
                                    <Ticket size={16} color="#22c55e" />
                                    <ThemedText style={styles.ticketButtonText}>View Pass</ThemedText>
                                </Pressable>
                            ) : isPending ? (
                                <View style={styles.pendingBadge}>
                                    <ThemedText style={styles.pendingText}>Pending</ThemedText>
                                </View>
                            ) : isWaitlisted ? (
                                <View style={[styles.pendingBadge, { backgroundColor: "rgba(245, 158, 11, 0.15)" }]}>
                                    <ThemedText style={[styles.pendingText, { color: "#f59e0b" }]}>Waitlisted</ThemedText>
                                </View>
                            ) : isRegistered ? (
                                <Pressable
                                    onPress={() => {
                                        triggerHaptic();
                                        navigation.navigate("EventDetail", { eventId: item.id });
                                    }}
                                    style={styles.ticketButton}
                                >
                                    <Ticket size={16} color="#22c55e" />
                                    <ThemedText style={styles.ticketButtonText}>View Pass</ThemedText>
                                </Pressable>
                            ) : isFull ? (
                                <View style={styles.fullBadge}>
                                    <ThemedText style={styles.fullText}>Full</ThemedText>
                                </View>
                            ) : (
                                <Pressable
                                    onPress={() => handleApplyToEvent(item)}
                                    style={[
                                        styles.registerButton,
                                        isAlmostFull && { backgroundColor: "#f59e0b" }
                                    ]}
                                    disabled={applyingEventId === item.id}
                                >
                                    <ThemedText style={styles.registerButtonText}>
                                        {applyingEventId === item.id ? "..." : isAlmostFull ? "Quick!" : "Register"}
                                    </ThemedText>
                                </Pressable>
                            )}
                        </View>
                    </BlurView>
                </Pressable>
            </Animated.View>
        );
    };

    const renderEmpty = () => (
        <View style={styles.emptyContainer}>
            <Calendar size={64} color="#757575" />
            <ThemedText style={styles.emptyTitle}>
                {filter === "managing"
                    ? "No Events to Manage"
                    : filter === "registered"
                        ? "No Registrations"
                        : "No Events"}
            </ThemedText>
            <ThemedText style={styles.emptyText}>
                {filter === "managing"
                    ? "You're not managing any events yet. Create one!"
                    : filter === "registered"
                        ? "You haven't registered for any events yet"
                        : "No events found. Check back later!"}
            </ThemedText>
            {filter === "managing" && isEventHost && (
                <Pressable
                    style={styles.createEventButton}
                    onPress={() => {
                        triggerHaptic();
                        navigation.navigate("CreateEvent");
                    }}
                >
                    <Plus size={20} color="#FFFFFF" />
                    <ThemedText style={styles.createEventButtonText}>Create Event</ThemedText>
                </Pressable>
            )}
        </View>
    );

    const renderTicketModal = () => (
        <Modal
            visible={showTicketModal}
            animationType="slide"
            transparent
            onRequestClose={() => setShowTicketModal(false)}
        >
            <View style={styles.modalOverlay}>
                <Animated.View
                    entering={ZoomIn}
                    style={styles.ticketModalContent}
                >
                    <LinearGradient
                        colors={["#1a1a2e", "#16213e"]}
                        style={styles.ticketCard}
                    >
                        {/* Close Button */}
                        <Pressable
                            onPress={() => setShowTicketModal(false)}
                            style={styles.modalCloseButton}
                        >
                            <X size={24} color="#FFFFFF" />
                        </Pressable>

                        {/* Header */}
                        <View style={styles.ticketHeader}>
                            <ThemedText style={styles.ticketLabel}>EVENT PASS</ThemedText>
                            <ThemedText style={styles.ticketEventTitle}>
                                {selectedTicket?.event.title}
                            </ThemedText>
                        </View>

                        {/* QR Code */}
                        <View style={styles.qrContainer}>
                            <LinearGradient
                                colors={["#6366f1", "#a855f7"]}
                                style={styles.qrBorder}
                            >
                                <View style={styles.qrInner}>
                                    <QRCode
                                        value={JSON.stringify({
                                            type: "nex_event_pass",
                                            code: selectedTicket?.pass,
                                            event_id: selectedTicket?.event.id,
                                        })}
                                        size={180}
                                        backgroundColor="#FFFFFF"
                                        color="#000000"
                                    />
                                </View>
                            </LinearGradient>
                            <ThemedText style={styles.passCode}>
                                {selectedTicket?.pass}
                            </ThemedText>
                        </View>

                        {/* Event Details */}
                        <View style={styles.ticketDetails}>
                            <View style={styles.ticketDetailRow}>
                                <Calendar size={16} color="#6366f1" />
                                <ThemedText style={styles.ticketDetailText}>
                                    {selectedTicket?.event && formatDate(selectedTicket.event.start_date)}
                                </ThemedText>
                            </View>
                            <View style={styles.ticketDetailRow}>
                                <Clock size={16} color="#a855f7" />
                                <ThemedText style={styles.ticketDetailText}>
                                    {selectedTicket?.event && formatTime(selectedTicket.event.start_date)}
                                </ThemedText>
                            </View>
                            {selectedTicket?.event.venue_name && (
                                <View style={styles.ticketDetailRow}>
                                    <MapPin size={16} color="#22c55e" />
                                    <ThemedText style={styles.ticketDetailText}>
                                        {selectedTicket.event.venue_name}
                                    </ThemedText>
                                </View>
                            )}
                        </View>

                        {/* Footer */}
                        <ThemedText style={styles.ticketFooterText}>
                            Show this QR code at the event entrance
                        </ThemedText>
                    </LinearGradient>
                </Animated.View>
            </View>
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
                <ThemedText style={styles.headerTitle}>Events</ThemedText>
                <View style={styles.headerPlaceholder} />
            </Animated.View>

            {/* Filters */}
            <Animated.View entering={FadeInDown.delay(100)} style={styles.filtersContainer}>
                <Pressable
                    onPress={() => {
                        triggerHaptic();
                        setFilter("upcoming");
                    }}
                    style={[styles.filterTab, filter === "upcoming" && styles.filterTabActive]}
                >
                    <ThemedText
                        style={[
                            styles.filterTabText,
                            filter === "upcoming" && styles.filterTabTextActive,
                        ]}
                    >
                        Discover
                    </ThemedText>
                </Pressable>
                {isEventHost && (
                    <Pressable
                        onPress={() => {
                            triggerHaptic();
                            setFilter("managing");
                            fetchMyManagedEvents();
                        }}
                        style={[styles.filterTab, filter === "managing" && styles.filterTabActive]}
                    >
                        <ThemedText
                            style={[
                                styles.filterTabText,
                                filter === "managing" && styles.filterTabTextActive,
                            ]}
                        >
                            Managing
                        </ThemedText>
                    </Pressable>
                )}
                <Pressable
                    onPress={() => {
                        triggerHaptic();
                        navigation.navigate("MyTickets");
                    }}
                    style={styles.filterTab}
                >
                    <ThemedText style={styles.filterTabText}>
                        My Tickets
                    </ThemedText>
                </Pressable>
                <Pressable
                    onPress={() => {
                        triggerHaptic();
                        setFilter("past");
                    }}
                    style={[styles.filterTab, filter === "past" && styles.filterTabActive]}
                >
                    <ThemedText
                        style={[
                            styles.filterTabText,
                            filter === "past" && styles.filterTabTextActive,
                        ]}
                    >
                        Past
                    </ThemedText>
                </Pressable>
            </Animated.View>

            {/* Events List */}
            <FlatList
                data={filter === "managing" ? myManagedEvents : events}
                renderItem={renderEvent}
                keyExtractor={(item) => item.id}
                contentContainerStyle={[
                    styles.listContent,
                    (filter === "managing" ? myManagedEvents : events).length === 0 && styles.listContentEmpty,
                ]}
                ListEmptyComponent={!isLoading ? renderEmpty : null}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={() => {
                            setIsRefreshing(true);
                            if (filter === "managing") {
                                fetchMyManagedEvents().finally(() => setIsRefreshing(false));
                            } else {
                                fetchEvents();
                            }
                        }}
                        tintColor="#6366f1"
                    />
                }
            />

            {/* Ticket Modal */}
            {renderTicketModal()}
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
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "#1E1E1E",
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    addButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerPlaceholder: {
        width: 48,
    },
    filtersContainer: {
        flexDirection: "row",
        paddingHorizontal: 16,
        marginBottom: 16,
        gap: 8,
    },
    filterTab: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 12,
        backgroundColor: "#1E1E1E",
        alignItems: "center",
    },
    filterTabActive: {
        backgroundColor: "#6366f1",
    },
    filterTabText: {
        fontSize: 14,
        fontWeight: "500",
        color: "#757575",
    },
    filterTabTextActive: {
        color: "#FFFFFF",
    },
    listContent: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },
    listContentEmpty: {
        flex: 1,
    },
    eventCard: {
        marginBottom: 16,
        borderRadius: 20,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "#252525",
    },
    eventCover: {
        width: "100%",
        height: 140,
    },
    eventCoverPlaceholder: {
        width: "100%",
        height: 140,
        alignItems: "center",
        justifyContent: "center",
    },
    urgencyBadges: {
        position: "absolute",
        top: 12,
        left: 12,
        flexDirection: "column",
        gap: 6,
    },
    soonBadge: {
        backgroundColor: "rgba(239, 68, 68, 0.95)",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    soonBadgeText: {
        fontSize: 11,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    almostFullBadge: {
        backgroundColor: "rgba(245, 158, 14, 0.95)",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    almostFullText: {
        fontSize: 11,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    registeredBadge: {
        position: "absolute",
        top: 12,
        right: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: "rgba(34, 197, 94, 0.9)",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    registeredText: {
        fontSize: 12,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    eventContent: {
        padding: 16,
        backgroundColor: "rgba(25, 25, 25, 0.9)",
    },
    eventTypeBadge: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        gap: 4,
        marginBottom: 8,
    },
    eventTypeText: {
        fontSize: 11,
        color: "#6366f1",
        fontWeight: "500",
    },
    eventTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 10,
    },
    eventMeta: {
        flexDirection: "row",
        gap: 16,
        marginBottom: 8,
    },
    eventMetaItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    eventMetaText: {
        fontSize: 13,
        color: "#E0E0E0",
    },
    eventLocation: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginBottom: 12,
    },
    eventLocationText: {
        fontSize: 13,
        color: "#757575",
    },
    eventFooter: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: "#252525",
    },
    attendeesContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    attendeesText: {
        fontSize: 13,
        color: "#757575",
    },
    fullBadge: {
        backgroundColor: "rgba(239, 68, 68, 0.15)",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    fullText: {
        fontSize: 12,
        color: "#ef4444",
        fontWeight: "500",
    },
    pendingBadge: {
        backgroundColor: "rgba(245, 158, 11, 0.15)",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    pendingText: {
        fontSize: 12,
        color: "#f59e0b",
        fontWeight: "500",
    },
    ticketButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: "rgba(34, 197, 94, 0.15)",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
    },
    ticketButtonText: {
        fontSize: 12,
        color: "#22c55e",
        fontWeight: "600",
    },
    registerButton: {
        backgroundColor: "#6366f1",
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 8,
    },
    registerButtonText: {
        fontSize: 13,
        color: "#FFFFFF",
        fontWeight: "600",
    },
    emptyContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 32,
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
        marginTop: 24,
    },
    emptyText: {
        fontSize: 14,
        color: "#757575",
        marginTop: 8,
        textAlign: "center",
    },
    // Ticket Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.9)",
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    ticketModalContent: {
        width: "100%",
        maxWidth: 340,
    },
    ticketCard: {
        borderRadius: 24,
        padding: 24,
        alignItems: "center",
    },
    modalCloseButton: {
        position: "absolute",
        top: 16,
        right: 16,
        zIndex: 10,
    },
    ticketHeader: {
        alignItems: "center",
        marginBottom: 24,
    },
    ticketLabel: {
        fontSize: 12,
        fontWeight: "600",
        color: "#6366f1",
        letterSpacing: 2,
        marginBottom: 8,
    },
    ticketEventTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
        textAlign: "center",
    },
    qrContainer: {
        alignItems: "center",
        marginBottom: 24,
    },
    qrBorder: {
        padding: 4,
        borderRadius: 16,
    },
    qrInner: {
        backgroundColor: "#FFFFFF",
        padding: 16,
        borderRadius: 12,
    },
    passCode: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
        marginTop: 16,
        letterSpacing: 2,
    },
    ticketDetails: {
        width: "100%",
        gap: 12,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: "rgba(255,255,255,0.1)",
    },
    ticketDetailRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    ticketDetailText: {
        fontSize: 14,
        color: "#E0E0E0",
    },
    ticketFooterText: {
        fontSize: 12,
        color: "#757575",
        marginTop: 20,
        textAlign: "center",
    },
    createEventButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#6366f1",
        paddingHorizontal: 24,
        paddingVertical: 14,
        borderRadius: 16,
        marginTop: 24,
        gap: 8,
    },
    createEventButtonText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
});
