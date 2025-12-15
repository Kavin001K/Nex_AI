import React, { useState, useEffect, useCallback } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    Dimensions,
    Platform,
    Image,
    Alert,
    Modal,
    Share,
    RefreshControl,
    ActivityIndicator,
    FlatList,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
    FadeInUp,
    ZoomIn,
    SlideInRight,
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Calendar,
    Clock,
    MapPin,
    Users,
    Share2,
    Video,
    Building2,
    QrCode,
    CheckCircle,
    Ticket,
    UserPlus,
    ChevronRight,
    Crown,
    Shield,
    Star,
    Sparkles,
    X,
    ExternalLink,
    Navigation,
    Image as ImageIcon,
    Play,
    Camera,
    Edit3,
    MoreVertical,
    Settings,
    AlertCircle,
    Check,
} from "lucide-react-native";
import QRCode from "react-native-qrcode-svg";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width, height } = Dimensions.get("window");

interface MediaItem {
    id: string;
    url: string;
    thumbnail?: string;
    title?: string;
    type?: string;
    duration?: number;
}

interface EventData {
    id: string;
    title: string;
    description: string;
    cover_image: string | null;
    event_type: string;
    category: string;
    start_date: string;
    end_date: string;
    venue_name: string;
    address: string;
    city: string;
    country: string;
    virtual_link: string | null;
    max_attendees: number | null;
    current_attendees: number;
    is_public: boolean;
    is_paid: boolean;
    price: number | null;
    status?: string;
}

interface Organizer {
    id: string;
    name: string;
    avatar: string | null;
    headline: string;
    title: string;
    company: string;
}

interface MyRegistration {
    id: string;
    status: string;
    entry_pass: string | null;
    entry_time: string | null;
    attendance_marked: boolean;
    applied_at: string;
}

interface ConnectionAtEvent {
    id: string;
    name: string;
    avatar: string | null;
    title: string;
}

interface Stats {
    registered: number;
    approved: number;
    checked_in: number;
    spots_left: number | null;
}

export default function EventDetailScreen({ navigation, route }: { navigation: any; route: any }) {
    const { eventId } = route.params;
    const insets = useSafeAreaInsets();
    const { user } = useAuth();

    const [event, setEvent] = useState<EventData | null>(null);
    const [organizer, setOrganizer] = useState<Organizer | null>(null);
    const [myRegistration, setMyRegistration] = useState<MyRegistration | null>(null);
    const [myRole, setMyRole] = useState<string | null>(null);
    const [connections, setConnections] = useState<ConnectionAtEvent[]>([]);
    const [media, setMedia] = useState<{
        poster: MediaItem[];
        gallery: MediaItem[];
        videos: MediaItem[];
        previous: MediaItem[];
    }>({ poster: [], gallery: [], videos: [], previous: [] });
    const [stats, setStats] = useState<Stats | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isRegistering, setIsRegistering] = useState(false);
    const [showQRModal, setShowQRModal] = useState(false);
    const [showGalleryModal, setShowGalleryModal] = useState(false);
    const [selectedMediaIndex, setSelectedMediaIndex] = useState(0);
    const [showTicketReveal, setShowTicketReveal] = useState(false);

    // Animation values
    const pulseAnim = useSharedValue(1);

    useEffect(() => {
        pulseAnim.value = withRepeat(
            withTiming(1.1, { duration: 1000 }),
            -1,
            true
        );
    }, []);

    const pulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: pulseAnim.value }],
    }));

    useEffect(() => {
        fetchEventDetails();
    }, [eventId]);

    const fetchEventDetails = async () => {
        if (!eventId) return;

        try {
            // Try RPC first
            const { data, error } = await supabase.rpc("get_event_details", {
                p_event_id: eventId
            });

            if (!error && data?.event) {
                // Map event data - handle both cover_image and cover_image_url
                const eventInfo = data.event;
                setEvent({
                    ...eventInfo,
                    cover_image: eventInfo.cover_image_url || eventInfo.cover_image || null,
                    is_paid: eventInfo.is_paid,
                    price: eventInfo.price,
                });

                // Map organizer
                if (data.organizer) {
                    setOrganizer({
                        id: data.organizer.id,
                        name: data.organizer.full_name,
                        avatar: data.organizer.avatar_url,
                        headline: data.organizer.headline || "",
                        title: data.organizer.job_title || "",
                        company: data.organizer.company_name || "",
                    });
                }

                // Map registration
                if (data.my_application) {
                    setMyRegistration({
                        id: data.my_application.id,
                        status: data.my_application.status,
                        entry_pass: data.my_application.entry_pass,
                        entry_time: null,
                        attendance_marked: !!data.my_application.scanned_at,
                        applied_at: "",
                    });
                }

                setMyRole(data.my_role || null);
                setConnections(data.connected_attendees || []);

                // Map media
                if (data.media) {
                    setMedia({
                        poster: data.media.poster || [],
                        gallery: data.media.gallery || [],
                        videos: data.media.videos || [],
                        previous: data.media.previous_photos || [],
                    });
                }

                // Map stats
                if (data.stats) {
                    setStats({
                        registered: data.stats.total_registered || 0,
                        approved: data.stats.total_registered || 0,
                        checked_in: 0,
                        spots_left: data.stats.spots_left,
                    });
                }
            } else {
                // Fallback: Direct queries if RPC doesn't work
                console.log("RPC failed or no event, using fallback:", error?.message);
                await fetchEventDirectly();
            }
        } catch (e: any) {
            console.log("Error fetching event:", e);
            // Fallback to direct queries
            await fetchEventDirectly();
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    };

    const fetchEventDirectly = async () => {
        try {
            // Get event
            const { data: eventData, error: eventError } = await supabase
                .from("events")
                .select("*")
                .eq("id", eventId)
                .single();

            if (eventError) throw eventError;

            setEvent({
                id: eventData.id,
                title: eventData.title,
                description: eventData.description,
                cover_image: eventData.cover_image_url,
                event_type: eventData.event_type,
                category: eventData.category,
                start_date: eventData.start_date,
                end_date: eventData.end_date,
                venue_name: eventData.venue_name,
                address: eventData.address,
                city: eventData.city,
                country: eventData.country,
                virtual_link: eventData.virtual_link,
                max_attendees: eventData.max_attendees,
                current_attendees: eventData.current_attendees,
                is_public: eventData.is_public,
                is_paid: eventData.is_paid,
                price: eventData.price,
                status: eventData.status,
            });

            // Get organizer
            const { data: organizerData } = await supabase
                .from("profiles")
                .select("id, full_name, avatar_url, headline, job_title, company_name")
                .eq("id", eventData.organizer_id)
                .single();

            if (organizerData) {
                setOrganizer({
                    id: organizerData.id,
                    name: organizerData.full_name,
                    avatar: organizerData.avatar_url,
                    headline: organizerData.headline,
                    title: organizerData.job_title,
                    company: organizerData.company_name,
                });
            }

            // Get my registration
            if (user) {
                const { data: appData } = await supabase
                    .from("event_applications")
                    .select("id, status, entry_pass_code, entry_time, attendance_marked_at, applied_at")
                    .eq("event_id", eventId)
                    .eq("user_id", user.id)
                    .single();

                if (appData) {
                    setMyRegistration({
                        id: appData.id,
                        status: appData.status,
                        entry_pass: appData.entry_pass_code,
                        entry_time: appData.entry_time,
                        attendance_marked: !!appData.attendance_marked_at,
                        applied_at: appData.applied_at,
                    });
                }

                // Get my role using RBAC system
                const { data: roleData } = await supabase.rpc('get_user_event_role', {
                    p_event_id: eventId
                });

                if (roleData?.success && roleData.role) {
                    setMyRole(roleData.role);
                } else if (eventData.organizer_id === user.id) {
                    setMyRole("chairman");
                }
            }

            // Set stats
            setStats({
                registered: eventData.current_attendees || 0,
                approved: eventData.current_attendees || 0,
                checked_in: 0,
                spots_left: eventData.max_attendees
                    ? Math.max(0, eventData.max_attendees - (eventData.current_attendees || 0))
                    : null,
            });

            // Fetch media from event_media table
            const { data: mediaData } = await supabase
                .from("event_media")
                .select("id, media_url, media_type, title, thumbnail_url, is_featured, display_order")
                .eq("event_id", eventId)
                .order("display_order", { ascending: true });

            if (mediaData && mediaData.length > 0) {
                const poster = mediaData.filter(m => m.media_type === "poster").map(m => ({ id: m.id, url: m.media_url, title: m.title }));
                const gallery = mediaData.filter(m => m.media_type === "gallery").map(m => ({ id: m.id, url: m.media_url, title: m.title, is_featured: m.is_featured }));
                const videos = mediaData.filter(m => m.media_type === "video").map(m => ({ id: m.id, url: m.media_url, title: m.title, thumbnail: m.thumbnail_url }));
                const previous = mediaData.filter(m => m.media_type === "previous_photo").map(m => ({ id: m.id, url: m.media_url, title: m.title }));

                setMedia({ poster, gallery, videos, previous });
            }

        } catch (e: any) {
            console.log("Error in fallback fetch:", e);
            Alert.alert("Error", e.message || "Could not load event");
        }
    };

    const onRefresh = useCallback(() => {
        setIsRefreshing(true);
        fetchEventDetails();
    }, [eventId]);

    const triggerHaptic = async (type: "light" | "success" | "error" = "light") => {
        if (Platform.OS === "web") return;
        try {
            if (type === "success") {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } else if (type === "error") {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            } else {
                await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }
        } catch { }
    };

    const initiatePayment = async (amount: number): Promise<{ success: boolean; paymentId?: string }> => {
        return new Promise((resolve) => {
            // Mock payment delay
            setTimeout(() => {
                const isSuccess = true; // Simulate success
                if (isSuccess) {
                    resolve({
                        success: true,
                        paymentId: `pay_${Math.random().toString(36).substring(7)}`,
                    });
                } else {
                    resolve({ success: false });
                }
            }, 2000);
        });
    };

    const handleRegister = async () => {
        if (!user || !event) return;

        triggerHaptic();
        setIsRegistering(true);

        try {
            let paymentId = null;

            // Payment Logic
            // Check both is_paid flag and price > 0 to be safe
            if ((event.is_paid || event.price) && Number(event.price) > 0) {
                const price = typeof event.price === 'string' ? parseFloat(event.price) : event.price;

                // console.log("Initiating payment for:", price);
                // Trigger Mock Payment
                const paymentResult = await initiatePayment(price || 0);

                if (!paymentResult.success) {
                    Alert.alert("Payment Failed", "The transaction could not be completed.");
                    setIsRegistering(false);
                    return;
                }

                paymentId = paymentResult.paymentId;
            }

            // Try RPC first
            const { data, error } = await supabase.rpc("register_for_event", {
                p_event_id: event.id,
                p_payment_id: paymentId
            });

            if (!error && data?.success) {
                triggerHaptic("success");

                // Normalizing response data
                const newReg: MyRegistration = {
                    id: data.ticket?.id || data.application_id,
                    status: data.ticket?.status || data.status || "approved",
                    entry_pass: data.ticket?.entry_pass || data.entry_pass,
                    entry_time: null,
                    attendance_marked: false,
                    applied_at: new Date().toISOString(),
                };

                setMyRegistration(newReg);
                setMyRole("participant");

                // Trigger Reveal Animation
                setShowTicketReveal(true);

                // Refresh to get updated stats
                fetchEventDetails();
            } else {
                // Fallback: Direct insert
                await registerDirectly(paymentId);
            }
        } catch (e: any) {
            console.log("RPC error, trying fallback:", e);
            await registerDirectly();
        } finally {
            setIsRegistering(false);
        }
    };

    const registerDirectly = async (paymentId: string | null = null) => {
        if (!user || !event) return;

        try {
            // Check if already registered
            const { data: existing } = await supabase
                .from("event_applications")
                .select("id")
                .eq("event_id", event.id)
                .eq("user_id", user.id)
                .single();

            if (existing) {
                Alert.alert("Already Registered", "You are already registered for this event.");
                return;
            }

            // Generate entry pass
            const passCode = `NEX-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;

            const insertPayload: any = {
                event_id: event.id,
                user_id: user.id,
                status: "approved",
                entry_pass_code: passCode,
                applied_at: new Date().toISOString(),
                payment_status: paymentId ? 'completed' : 'not_required'
            };

            if (paymentId) {
                insertPayload.payment_id = paymentId;
                insertPayload.payment_amount = event.price;
            }

            // Create application
            const { data: appData, error: appError } = await supabase
                .from("event_applications")
                .insert(insertPayload)
                .select()
                .single();

            if (appError) throw appError;

            // Update event attendee count
            await supabase
                .from("events")
                .update({ current_attendees: (event.current_attendees || 0) + 1 })
                .eq("id", event.id);

            triggerHaptic("success");
            setMyRegistration({
                id: appData.id,
                status: "approved",
                entry_pass: passCode,
                entry_time: null,
                attendance_marked: false,
                applied_at: new Date().toISOString(),
            });
            setMyRole("participant");

            fetchEventDetails();
        } catch (e: any) {
            triggerHaptic("error");
            Alert.alert("Error", e.message || "Could not register");
        }
    };

    const handleShare = async () => {
        triggerHaptic();
        try {
            await Share.share({
                message: `Check out this event: ${event?.title}\n\nDate: ${formatDate(event?.start_date || "")}\nLocation: ${event?.city || "Virtual"}`,
                title: event?.title,
            });
        } catch { }
    };

    const openGallery = (index: number) => {
        triggerHaptic();
        setSelectedMediaIndex(index);
        setShowGalleryModal(true);
    };

    const formatDate = (dateStr: string) => {
        if (!dateStr) return "";
        const date = new Date(dateStr);
        return date.toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
        });
    };

    const formatTime = (dateStr: string) => {
        if (!dateStr) return "";
        const date = new Date(dateStr);
        return date.toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    const getRoleIcon = (role: string) => {
        switch (role) {
            case "chairman": return Crown;
            case "coordinator": return Shield;
            case "organizer": return Star;
            case "volunteer": return Sparkles;
            default: return Users;
        }
    };

    const getRoleColor = (role: string) => {
        switch (role) {
            case "chairman": return "#f59e0b";
            case "coordinator": return "#22c55e";
            case "organizer": return "#6366f1";
            case "volunteer": return "#a855f7";
            default: return "#6b7280";
        }
    };



    const renderTicketReveal = () => {
        if (!showTicketReveal || !myRegistration) return null;

        return (
            <Modal
                visible={showTicketReveal}
                transparent
                animationType="fade"
                onRequestClose={() => setShowTicketReveal(false)}
            >
                <View style={styles.revealContainer}>
                    <LinearGradient
                        colors={["rgba(5, 5, 5, 0.95)", "rgba(15, 23, 42, 0.98)"]}
                        style={StyleSheet.absoluteFill}
                    />

                    <Animated.View
                        entering={FadeInDown.springify()}
                        style={styles.revealContent}
                    >
                        {/* Success Header */}
                        <View style={styles.revealHeader}>
                            <View style={styles.revealIconContainer}>
                                <LinearGradient
                                    colors={["#22c55e", "#16a34a"]}
                                    style={StyleSheet.absoluteFill}
                                />
                                <Check size={40} color="#FFFFFF" strokeWidth={4} />
                            </View>
                            <ThemedText style={styles.revealTitle}>You're In!</ThemedText>
                            <ThemedText style={styles.revealSubtitle}>
                                Registration Successful
                            </ThemedText>
                        </View>

                        {/* Ticket Card */}
                        <Animated.View
                            entering={ZoomIn.delay(500).springify()}
                            style={styles.revealCard}
                        >
                            <LinearGradient
                                colors={["#1e1b4b", "#312e81"]}
                                style={StyleSheet.absoluteFill}
                            />

                            <View style={styles.revealCardHeader}>
                                <ThemedText style={styles.revealEventTitle}>{event?.title}</ThemedText>
                                <ThemedText style={styles.revealDate}>
                                    {event?.start_date && new Date(event.start_date).toDateString()}
                                </ThemedText>
                            </View>

                            <View style={styles.revealDivider}>
                                <View style={[styles.punchHole, styles.punchLeft]} />
                                <View style={styles.dashedLine} />
                                <View style={[styles.punchHole, styles.punchRight]} />
                            </View>

                            <View style={styles.revealQrSection}>
                                <View style={styles.qrContainer}>
                                    <QRCode
                                        value={myRegistration.entry_pass || "PENDING"}
                                        size={140}
                                        backgroundColor="transparent"
                                        color="#FFFFFF"
                                    />
                                </View>
                                <ThemedText style={styles.revealPassCode}>
                                    {myRegistration.entry_pass}
                                </ThemedText>
                                <ThemedText style={styles.revealHint}>
                                    Show this at the entrance
                                </ThemedText>
                            </View>
                        </Animated.View>

                        <Pressable
                            style={styles.revealCloseButton}
                            onPress={() => setShowTicketReveal(false)}
                        >
                            <ThemedText style={styles.revealCloseText}>Done</ThemedText>
                        </Pressable>
                    </Animated.View>
                </View>
            </Modal>
        );
    };

    if (isLoading || !event) {
        return (
            <View style={[styles.container, styles.loadingContainer]}>
                <LinearGradient
                    colors={["#0f172a", "#050505", "#050505"]}
                    style={StyleSheet.absoluteFill}
                />
                <ActivityIndicator size="large" color="#6366f1" />
                <ThemedText style={styles.loadingText}>Loading event...</ThemedText>
            </View>
        );
    }

    const isRegistered = !!myRegistration;
    const hasEntryPass = myRegistration?.entry_pass;
    const isStaff = myRole && myRole !== "participant";
    const eventDate = new Date(event.start_date);
    const isUpcoming = eventDate > new Date();
    const allGalleryMedia = [...media.gallery, ...media.previous];
    const RoleIcon = myRole ? getRoleIcon(myRole) : Users;

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#050505", "#050505", "#050505"]}
                style={StyleSheet.absoluteFill}
            />



            {renderTicketReveal()}

            {/* Cancelled Banner */}
            {event.status === 'cancelled' && (
                <Animated.View entering={FadeInDown.delay(200)} style={styles.cancelledBanner}>
                    <AlertCircle size={20} color="#FFFFFF" />
                    <ThemedText style={styles.cancelledText}>
                        This event has been cancelled.
                    </ThemedText>
                </Animated.View>
            )}

            {/* Header */}
            <Animated.View
                entering={FadeIn}
                style={[styles.header, { paddingTop: insets.top + 8 }]}
            >
                <Pressable onPress={() => navigation.goBack()} style={styles.headerButton}>
                    <ArrowLeft size={24} color="#FFFFFF" />
                </Pressable>
                <View style={styles.headerActions}>
                    <Pressable onPress={handleShare} style={styles.headerButton}>
                        <Share2 size={24} color="#FFFFFF" />
                    </Pressable>
                    {isStaff && (
                        <Pressable
                            onPress={() => {
                                triggerHaptic();
                                navigation.navigate("CreateEvent", {
                                    editMode: true,
                                    eventId: event.id,
                                    eventData: event
                                });
                            }}
                            style={styles.headerButton}
                        >
                            <Edit3 size={22} color="#FFFFFF" />
                        </Pressable>
                    )}
                </View>
            </Animated.View>

            <ScrollView
                style={styles.scrollView}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 120 }}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={() => { setIsRefreshing(true); fetchEventDetails(); }}
                        tintColor="#6366f1"
                    />
                }
            >
                {/* Hero Section */}
                <View style={styles.heroContainer}>
                    {event.cover_image ? (
                        <Image source={{ uri: event.cover_image }} style={styles.heroImage} />
                    ) : (
                        <View style={styles.heroPlaceholder} />
                    )}
                    <LinearGradient
                        colors={['transparent', '#050505']}
                        style={styles.heroGradient}
                        locations={[0.4, 1]}
                    />

                    <View style={styles.heroContent}>
                        <View style={styles.pillContainer}>
                            <View style={styles.categoryPill}>
                                <ThemedText style={styles.categoryText}>{event.category || "Event"}</ThemedText>
                            </View>
                            {allGalleryMedia.length > 0 && (
                                <Pressable
                                    style={styles.photoPill}
                                    onPress={() => openGallery(0)}
                                >
                                    <Camera size={14} color="#d1d5db" />
                                    <ThemedText style={styles.photoPillText}>{allGalleryMedia.length} photos</ThemedText>
                                </Pressable>
                            )}
                        </View>
                        <ThemedText style={styles.heroTitle}>{event.title}</ThemedText>
                    </View>
                </View>

                {/* Info Grid */}
                <View style={styles.contentContainer}>
                    <View style={styles.gridContainer}>
                        <View style={styles.gridItem}>
                            <Calendar size={28} color="#6366f1" strokeWidth={1.5} style={{ marginBottom: 10 }} />
                            <ThemedText style={styles.gridTitle}>
                                {new Date(event.start_date).getDate()} {new Date(event.start_date).toLocaleString('default', { month: 'short' })}
                            </ThemedText>
                            <ThemedText style={styles.gridSub}>Date</ThemedText>
                        </View>

                        <View style={styles.gridItem}>
                            <Clock size={28} color="#a855f7" strokeWidth={1.5} style={{ marginBottom: 10 }} />
                            <ThemedText style={styles.gridTitle}>
                                {formatTime(event.start_date)}
                            </ThemedText>
                            <ThemedText style={styles.gridSub}>Start</ThemedText>
                        </View>

                        <View style={styles.gridItem}>
                            <Users size={28} color="#22c55e" strokeWidth={1.5} style={{ marginBottom: 10 }} />
                            <ThemedText style={styles.gridTitle}>
                                {event.current_attendees}
                            </ThemedText>
                            <ThemedText style={styles.gridSub}>Going</ThemedText>
                        </View>
                    </View>

                    {/* About */}
                    <View style={styles.section}>
                        <ThemedText style={styles.sectionTitleFormal}>About Event</ThemedText>
                        <View style={styles.aboutCard}>
                            <ThemedText style={styles.description}>
                                {event.description || "No description provided."}
                            </ThemedText>
                        </View>
                    </View>

                    {/* Gallery Preview */}
                    {allGalleryMedia.length > 0 && (
                        <View style={styles.section}>
                            <View style={styles.sectionHeader}>
                                <ThemedText style={styles.sectionTitleFormal}>Gallery</ThemedText>
                                <Pressable style={styles.seeAllButton} onPress={() => openGallery(0)}>
                                    <ThemedText style={styles.seeAllButtonText}>See All</ThemedText>
                                </Pressable>
                            </View>
                            <View style={styles.galleryGrid}>
                                {allGalleryMedia.slice(0, 4).map((item, index) => (
                                    <Pressable
                                        key={index}
                                        onPress={() => openGallery(index)}
                                        style={styles.galleryPreviewItem}
                                    >
                                        <Image source={{ uri: item.url }} style={styles.galleryPreviewImage} />
                                        {index === 3 && allGalleryMedia.length > 4 && (
                                            <View style={styles.galleryMoreOverlay}>
                                                <ThemedText style={styles.galleryMoreText}>+{allGalleryMedia.length - 4}</ThemedText>
                                            </View>
                                        )}
                                    </Pressable>
                                ))}
                            </View>
                        </View>
                    )}

                    {/* Organizer */}
                    {organizer && (
                        <View style={styles.section}>
                            <ThemedText style={styles.sectionTitleFormal}>Organizer</ThemedText>
                            <Pressable
                                style={styles.organizerCard}
                                onPress={() => navigation.navigate("ConnectionDetail", { id: organizer.id })}
                            >
                                {organizer.avatar ? (
                                    <Image source={{ uri: organizer.avatar }} style={styles.organizerAvatar} />
                                ) : (
                                    <View style={styles.organizerAvatarPlaceholder}>
                                        <ThemedText style={styles.organizerInitial}>
                                            {organizer.name.charAt(0)}
                                        </ThemedText>
                                    </View>
                                )}
                                <View style={styles.organizerInfo}>
                                    <ThemedText style={styles.organizerName}>{organizer.name}</ThemedText>
                                    <ThemedText style={styles.organizerHeadline}>
                                        {organizer.title || organizer.headline || "Event Organizer"}
                                    </ThemedText>
                                </View>
                                <ChevronRight size={20} color="#6b7280" />
                            </Pressable>
                        </View>
                    )}

                    {/* Location */}
                    <View style={styles.section}>
                        <ThemedText style={styles.sectionTitleFormal}>Location</ThemedText>
                        <View style={styles.locationCard}>
                            <View style={styles.locationRow}>
                                <MapPin size={24} color="#f59e0b" />
                                <View style={{ flex: 1 }}>
                                    <ThemedText style={styles.locationName}>
                                        {event.venue_name || "Virtual Event"}
                                    </ThemedText>
                                    <ThemedText style={styles.locationAddress}>
                                        {event.address || event.city}
                                    </ThemedText>
                                </View>
                            </View>
                        </View>
                    </View>
                </View>
            </ScrollView>

            {/* Bottom Action Bar for Participants */}
            {!isRegistered && !isStaff && isUpcoming && event.status !== 'cancelled' && (
                <View style={[styles.stickyFooter, { paddingBottom: Math.max(insets.bottom, 20) }]}>
                    <View>
                        <ThemedText style={styles.footerLabel}>Price</ThemedText>
                        <ThemedText style={styles.footerPrice}>
                            {event.is_paid ? `$${event.price}` : "Free"}
                        </ThemedText>
                    </View>
                    <Pressable
                        onPress={handleRegister}
                        disabled={isRegistering || (stats?.spots_left === 0)}
                        style={[styles.footerButton, styles.footerButtonRegister, stats?.spots_left === 0 && { opacity: 0.5 }]}
                    >
                        {isRegistering ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                            <>
                                <ThemedText style={styles.footerButtonText}>
                                    {stats?.spots_left === 0 ? "Waitlist" : (event.is_paid ? `Pay $${event.price}` : "Register")}
                                </ThemedText>
                                <UserPlus size={20} color="#FFFFFF" />
                            </>
                        )}
                    </Pressable>
                </View>
            )}

            {/* View Ticket Bar */}
            {isRegistered && !isStaff && (
                <View style={[styles.stickyFooter, { paddingBottom: Math.max(insets.bottom, 20) }]}>
                    <View>
                        <ThemedText style={styles.footerLabel}>Status</ThemedText>
                        <ThemedText style={{ color: "#22c55e", fontSize: 16, fontWeight: "700" }}>
                            Given Access
                        </ThemedText>
                    </View>
                    <Pressable
                        onPress={() => {
                            triggerHaptic("success");
                            setShowQRModal(true);
                        }}
                        style={[styles.footerButton, styles.footerButtonTicket]}
                    >
                        <ThemedText style={styles.footerButtonText}>View Ticket</ThemedText>
                        <Ticket size={20} color="#FFFFFF" />
                    </Pressable>
                </View>
            )}

            {/* Staff Bottom Bar */}
            {isStaff && (
                <View style={styles.bottomBar}>
                    <BlurView intensity={80} tint="dark" style={[styles.bottomBarBlur, { paddingBottom: Math.max(insets.bottom, 20) }]}>
                        <View style={styles.bottomBarContent}>
                            <View style={styles.bottomBarInfo}>
                                <View style={styles.roleContainer}>
                                    {myRole === "chairman" && <Crown size={14} color="#f59e0b" fill="#f59e0b" />}
                                    <ThemedText style={[styles.staffRoleText, { color: getRoleColor(myRole) }]}>
                                        {myRole?.toUpperCase()}
                                    </ThemedText>
                                </View>
                                <ThemedText style={styles.freeText}>
                                    {stats?.registered || 0} registered • Staff Ops
                                </ThemedText>
                            </View>
                            <Pressable
                                onPress={() => {
                                    triggerHaptic();
                                    navigation.navigate("EventRoleDashboard", { eventId: event.id });
                                }}
                                style={styles.manageButton}
                            >
                                <LinearGradient
                                    colors={myRole === "chairman" ? ["#fbbf24", "#f59e0b"] :
                                        myRole === "coordinator" ? ["#f59e0b", "#d97706"] :
                                            ["#22c55e", "#16a34a"]}
                                    style={styles.registerButtonGradient}
                                >
                                    <Settings size={20} color="#FFFFFF" />
                                    <ThemedText style={styles.registerButtonText}>Manage</ThemedText>
                                </LinearGradient>
                            </Pressable>
                        </View>
                    </BlurView>
                </View>
            )}

            {/* Modals */}
            <Modal
                visible={showQRModal}
                animationType="slide"
                transparent
                onRequestClose={() => setShowQRModal(false)}
            >
                <View style={styles.qrModal}>
                    <Animated.View entering={ZoomIn} style={styles.qrModalContent}>
                        <LinearGradient
                            colors={["#1c1c1e", "#1c1c1e"]}
                            style={styles.qrCard}
                        >
                            <Pressable
                                style={styles.qrCloseButton}
                                onPress={() => setShowQRModal(false)}
                            >
                                <X size={20} color="#FFFFFF" />
                            </Pressable>

                            <View style={styles.qrHeader}>
                                <ThemedText style={styles.qrTitle}>OFFICIAL ENTRY PASS</ThemedText>
                                <ThemedText style={styles.qrEventTitle}>{event.title}</ThemedText>
                            </View>

                            <View style={styles.qrCodeContainer}>
                                <View style={styles.qrCodeBorder}>
                                    <View style={styles.qrCodeInner}>
                                        <QRCode
                                            value={JSON.stringify({
                                                type: "nex_event_pass",
                                                code: myRegistration?.entry_pass,
                                                event_id: event.id,
                                            })}
                                            size={200}
                                            backgroundColor="#FFFFFF"
                                            color="#000000"
                                        />
                                    </View>
                                </View>
                                <ThemedText style={styles.qrPassCode}>
                                    {myRegistration?.entry_pass}
                                </ThemedText>
                            </View>

                            <View style={styles.qrDetails}>
                                <View style={styles.detailRow}>
                                    <Calendar size={16} color="#6366f1" />
                                    <ThemedText style={styles.detailText}>
                                        {formatDate(event.start_date)}
                                    </ThemedText>
                                </View>
                                <View style={styles.detailRow}>
                                    <Clock size={16} color="#a855f7" />
                                    <ThemedText style={styles.detailText}>
                                        {formatTime(event.start_date)}
                                    </ThemedText>
                                </View>
                                <View style={styles.detailRow}>
                                    <MapPin size={16} color="#22c55e" />
                                    <ThemedText style={styles.detailText}>
                                        {event.venue_name || "Virtual Event"}
                                    </ThemedText>
                                </View>
                            </View>

                            <ThemedText style={styles.qrFooter}>
                                Show this QR code at the entrance
                            </ThemedText>
                        </LinearGradient>
                    </Animated.View>
                </View>
            </Modal>

            {/* Gallery Modal */}
            <Modal
                visible={showGalleryModal}
                animationType="fade"
                transparent
                onRequestClose={() => setShowGalleryModal(false)}
            >
                <View style={styles.galleryModal}>
                    <Pressable
                        style={styles.galleryCloseButton}
                        onPress={() => setShowGalleryModal(false)}
                    >
                        <X size={28} color="#FFFFFF" />
                    </Pressable>
                    <FlatList
                        data={allGalleryMedia}
                        horizontal
                        pagingEnabled
                        showsHorizontalScrollIndicator={false}
                        initialScrollIndex={selectedMediaIndex}
                        getItemLayout={(_, index) => ({
                            length: width,
                            offset: width * index,
                            index,
                        })}
                        renderItem={({ item }) => (
                            <View style={styles.galleryModalItem}>
                                <Image
                                    source={{ uri: item.url }}
                                    style={styles.galleryModalImage}
                                    resizeMode="contain"
                                />
                                {item.title && (
                                    <ThemedText style={styles.galleryModalTitle}>{item.title}</ThemedText>
                                )}
                            </View>
                        )}
                        keyExtractor={(item) => item.id}
                    />
                </View>
            </Modal>
        </View>
    );

}



const styles = StyleSheet.create({
    cancelledBanner: {
        position: 'absolute',
        bottom: 100, // Above footer or floating
        left: 20,
        right: 20,
        backgroundColor: '#ef4444',
        padding: 16,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        zIndex: 90,
        elevation: 10,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
    },
    cancelledText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
    },
    container: {
        flex: 1,
        backgroundColor: "#050505",
    },
    header: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        flexDirection: "row",
        justifyContent: "space-between",
        paddingHorizontal: 20,
        paddingBottom: 20,
        zIndex: 50,
    },
    headerButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(0, 0, 0, 0.3)",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    headerActions: {
        flexDirection: "row",
        gap: 12,
    },
    scrollView: {
        flex: 1,
    },
    heroContainer: {
        height: width * 1.1,
        width: width,
        position: "relative",
        justifyContent: "flex-end",
    },
    heroImage: {
        width: "100%",
        height: "100%",
        position: "absolute",
        top: 0,
        left: 0,
        resizeMode: "cover",
    },
    heroPlaceholder: {
        width: "100%",
        height: "100%",
        backgroundColor: "#1a1a1a",
        position: "absolute",
        top: 0,
        left: 0,
    },
    heroGradient: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
    },
    heroContent: {
        paddingHorizontal: 20,
        paddingBottom: 40,
        zIndex: 20,
    },
    pillContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginBottom: 16,
    },
    categoryPill: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 100,
        backgroundColor: "rgba(99, 102, 241, 0.9)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.2)",
    },
    categoryText: {
        fontSize: 12,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    photoPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 100,
        backgroundColor: "rgba(0, 0, 0, 0.6)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.2)",
    },
    photoPillText: {
        fontSize: 12,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    heroTitle: {
        fontSize: 32,
        fontWeight: "700",
        color: "#FFFFFF",
        lineHeight: 40,
        textShadowColor: "rgba(0, 0, 0, 0.5)",
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 4,
    },
    contentContainer: {
        paddingHorizontal: 20,
        transform: [{ translateY: -20 }],
    },
    gridContainer: {
        flexDirection: "row",
        gap: 12,
        marginBottom: 32,
    },
    gridItem: {
        flex: 1,
        backgroundColor: "#111111",
        borderRadius: 20,
        padding: 16,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    gridTitle: {
        fontSize: 15,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 2,
        textAlign: "center",
    },
    gridSub: {
        fontSize: 12,
        color: "#9ca3af",
        textTransform: "uppercase",
        letterSpacing: 0.5,
    },
    section: {
        marginBottom: 32,
    },
    sectionTitleFormal: {
        fontSize: 13,
        fontWeight: "700",
        color: "#6b7280",
        textTransform: "uppercase",
        letterSpacing: 1.5,
        marginBottom: 16,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    aboutCard: {
        backgroundColor: "rgba(255, 255, 255, 0.03)",
        padding: 24,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.05)",
    },
    description: {
        fontSize: 16,
        color: "#d1d5db",
        lineHeight: 26,
    },
    galleryGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        marginBottom: 16,
    },
    galleryPreviewItem: {
        width: (width - 48) / 2,
        height: 120,
        borderRadius: 12,
        overflow: "hidden",
        position: "relative",
    },
    galleryPreviewImage: {
        width: "100%",
        height: "100%",
        resizeMode: "cover",
    },
    galleryMoreOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(0, 0, 0, 0.7)",
        alignItems: "center",
        justifyContent: "center",
    },
    galleryMoreText: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    seeAllButton: {
        alignSelf: "flex-start",
        paddingVertical: 10,
    },
    seeAllButtonText: {
        fontSize: 14,
        fontWeight: "600",
        color: "#6366f1",
    },
    emptyGalleryText: {
        color: "#6b7280",
        fontSize: 14,
        fontStyle: "italic",
    },
    organizerCard: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#111111",
        padding: 16,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.08)",
    },
    organizerAvatar: {
        width: 56,
        height: 56,
        borderRadius: 28,
        borderWidth: 2,
        borderColor: "#6366f1",
    },
    organizerAvatarPlaceholder: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: "#1e1b4b",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: "#6366f1",
    },
    organizerInitial: {
        fontSize: 22,
        fontWeight: "700",
        color: "#6366f1",
    },
    organizerInfo: {
        flex: 1,
        marginLeft: 16,
    },
    organizerName: {
        fontSize: 17,
        fontWeight: "600",
        color: "#FFFFFF",
        marginBottom: 4,
    },
    organizerHeadline: {
        fontSize: 13,
        color: "#9ca3af",
    },
    locationCard: {
        backgroundColor: "#111111",
        borderRadius: 20,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.08)",
    },
    locationRow: {
        flexDirection: "row",
        alignItems: "center",
        padding: 20,
        gap: 16,
    },
    locationName: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
        marginBottom: 4,
    },
    locationAddress: {
        fontSize: 14,
        color: "#9ca3af",
        lineHeight: 20,
    },
    stickyFooter: {
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: "#050505",
        borderTopWidth: 1,
        borderTopColor: "rgba(255, 255, 255, 0.1)",
        paddingTop: 16,
        paddingHorizontal: 20,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        zIndex: 100,
    },
    footerLabel: {
        fontSize: 12,
        color: "#9ca3af",
        marginBottom: 2,
    },
    footerPrice: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    footerButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 24,
        paddingVertical: 14,
        borderRadius: 16,
        minWidth: 160,
        justifyContent: "center",
    },
    footerButtonRegister: {
        backgroundColor: "#6366f1",
    },
    footerButtonTicket: {
        backgroundColor: "#22c55e",
    },
    footerButtonText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    bottomBar: {
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: "#050505",
        zIndex: 100,
    },
    bottomBarBlur: {
        paddingTop: 16,
        paddingHorizontal: 20,
        paddingBottom: 40,
        borderTopWidth: 1,
        borderTopColor: "rgba(255, 255, 255, 0.1)",
    },
    bottomBarContent: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    bottomBarInfo: {
        flex: 1,
    },
    spotsText: {
        fontSize: 14,
        color: "#22c55e",
        fontWeight: "600",
        marginBottom: 2,
    },
    freeText: {
        fontSize: 13,
        color: "#9ca3af",
    },
    registerButton: {
        borderRadius: 14,
        overflow: "hidden",
        elevation: 8,
    },
    eventPassButton: {
        borderRadius: 14,
        overflow: "hidden",
        elevation: 8,
    },
    registerButtonGradient: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 24,
        paddingVertical: 14,
        justifyContent: "center",
    },
    registerButtonText: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    roleContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginBottom: 4,
    },
    staffRoleText: {
        fontSize: 12,
        fontWeight: "700",
        letterSpacing: 0.5,
    },
    manageButton: {
        borderRadius: 14,
        overflow: "hidden",
    },
    qrModal: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.9)",
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    qrModalContent: {
        width: "100%",
        maxWidth: 360,
    },
    qrCard: {
        borderRadius: 24,
        padding: 0,
        alignItems: "center",
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    qrCloseButton: {
        position: "absolute",
        top: 20,
        right: 20,
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 20,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    qrHeader: {
        width: "100%",
        paddingVertical: 24,
        alignItems: "center",
        backgroundColor: "rgba(99, 102, 241, 0.1)",
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255, 255, 255, 0.05)",
    },
    qrTitle: {
        fontSize: 14,
        fontWeight: "700",
        color: "#6366f1",
        letterSpacing: 2,
        textTransform: "uppercase",
        marginBottom: 8,
    },
    qrEventTitle: {
        fontSize: 22,
        fontWeight: "700",
        color: "#FFFFFF",
        textAlign: "center",
        paddingHorizontal: 20,
    },
    qrCodeContainer: {
        alignItems: "center",
        marginVertical: 32,
    },
    // Ticket Reveal Styles
    revealContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    revealContent: {
        width: "100%",
        alignItems: "center",
    },
    revealHeader: {
        alignItems: "center",
        marginBottom: 32,
    },
    revealIconContainer: {
        width: 80,
        height: 80,
        borderRadius: 40,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 16,
        overflow: "hidden",
        elevation: 10,
        shadowColor: "#22c55e",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.5,
        shadowRadius: 16,
    },
    revealTitle: {
        fontSize: 32,
        fontWeight: "800",
        color: "#FFFFFF",
        marginBottom: 8,
    },
    revealSubtitle: {
        fontSize: 16,
        color: "#9ca3af",
    },
    revealCard: {
        width: "100%",
        maxWidth: 340,
        borderRadius: 24,
        overflow: "hidden",
        backgroundColor: "#1e1b4b",
        elevation: 10,
    },
    revealCardHeader: {
        padding: 24,
        alignItems: "center",
    },
    revealEventTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
        textAlign: "center",
        marginBottom: 8,
    },
    revealDate: {
        fontSize: 14,
        color: "#a5b4fc",
    },
    revealDivider: {
        height: 24,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
    },
    punchHole: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: "#05070a", // Matches modal bg mostly
        position: "absolute",
        top: 0,
    },
    punchLeft: {
        left: -12,
    },
    punchRight: {
        right: -12,
    },
    dashedLine: {
        flex: 1,
        height: 1,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.2)",
        borderStyle: "dashed",
        marginHorizontal: 24,
    },
    revealQrSection: {
        padding: 24,
        alignItems: "center",
        backgroundColor: "rgba(0, 0, 0, 0.2)",
    },
    qrContainer: {
        padding: 16,
        backgroundColor: "#FFFFFF",
        borderRadius: 16,
        marginBottom: 16,
    },
    revealPassCode: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
        letterSpacing: 2,
        marginBottom: 4,
    },
    revealHint: {
        fontSize: 12,
        color: "#9ca3af",
    },
    revealCloseButton: {
        marginTop: 32,
        paddingHorizontal: 32,
        paddingVertical: 12,
        borderRadius: 20,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
    },
    revealCloseText: {
        color: "#FFFFFF",
        fontSize: 16,
        fontWeight: "600",
    },
    qrCodeBorder: {
        padding: 12,
        borderRadius: 24,
        backgroundColor: "#FFFFFF",
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
        shadowRadius: 16,
        elevation: 12,
    },
    qrCodeInner: {
        backgroundColor: "#FFFFFF",
        borderRadius: 16,
        overflow: "hidden",
    },
    qrPassCode: {
        fontFamily: Platform.OS === "ios" ? "Courier New" : "monospace",
        fontSize: 18,
        fontWeight: "700",
        color: "#9ca3af",
        marginTop: 24,
        letterSpacing: 3,
        backgroundColor: "rgba(255, 255, 255, 0.05)",
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 8,
        overflow: "hidden",
    },
    qrDetails: {
        width: "100%",
        paddingHorizontal: 24,
        paddingBottom: 32,
        gap: 20,
    },
    detailRow: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(255, 255, 255, 0.03)",
        padding: 16,
        borderRadius: 16,
        gap: 16,
    },
    detailText: {
        fontSize: 15,
        color: "#FFFFFF",
        flex: 1,
    },
    detailTextSecondary: {
        fontSize: 14,
        color: "#9ca3af",
        flex: 1,
    },
    qrFooter: {
        fontSize: 12,
        color: "#6b7280",
        textAlign: "center",
    },
    galleryModal: {
        flex: 1,
        backgroundColor: "#000",
    },
    galleryCloseButton: {
        position: "absolute",
        top: 60,
        right: 20,
        zIndex: 50,
        padding: 8,
        backgroundColor: "rgba(0,0,0,0.5)",
        borderRadius: 20,
    },
    galleryModalItem: {
        width: width,
        height: height,
        justifyContent: "center",
        alignItems: "center",
    },
    galleryModalImage: {
        width: width,
        height: width * 1.5,
    },
    galleryModalTitle: {
        position: "absolute",
        bottom: 80,
        left: 20,
        right: 20,
        color: "#FFF",
        textAlign: "center",
        fontSize: 16,
        fontWeight: "500",
    },
    loadingContainer: {
        justifyContent: "center",
        alignItems: "center",
    },
    loadingText: {
        marginTop: 12,
        color: "#6b7280",
    },
});
