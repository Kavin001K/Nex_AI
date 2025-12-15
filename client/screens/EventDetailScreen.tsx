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
} from "lucide-react-native";
import QRCode from "react-native-qrcode-svg";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");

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

    const handleRegister = async () => {
        if (!user || !event) return;

        triggerHaptic();
        setIsRegistering(true);

        try {
            // Try RPC first
            const { data, error } = await supabase.rpc("register_for_event", {
                p_event_id: event.id,
                p_message: null
            });

            if (!error && data?.success) {
                triggerHaptic("success");
                setMyRegistration({
                    id: data.application_id,
                    status: data.status,
                    entry_pass: data.entry_pass,
                    entry_time: null,
                    attendance_marked: false,
                    applied_at: new Date().toISOString(),
                });
                setMyRole("participant");

                if (data.entry_pass) {
                    Alert.alert(
                        "Registered! 🎉",
                        data.message,
                        [{ text: "View Entry Pass", onPress: () => setShowQRModal(true) }]
                    );
                } else {
                    Alert.alert("Registration", data.message);
                }

                // Refresh to get updated stats
                fetchEventDetails();
            } else {
                // Fallback: Direct insert
                await registerDirectly();
            }
        } catch (e: any) {
            console.log("RPC error, trying fallback:", e);
            await registerDirectly();
        } finally {
            setIsRegistering(false);
        }
    };

    const registerDirectly = async () => {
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

            // Create application
            const { data: appData, error: appError } = await supabase
                .from("event_applications")
                .insert({
                    event_id: event.id,
                    user_id: user.id,
                    status: "approved",
                    entry_pass_code: passCode,
                    applied_at: new Date().toISOString(),
                })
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

            Alert.alert(
                "Registered! 🎉",
                "You're all set! Your entry pass is ready.",
                [{ text: "View Entry Pass", onPress: () => setShowQRModal(true) }]
            );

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
                colors={["#0f172a", "#050510", "#050505"]}
                style={StyleSheet.absoluteFill}
            />

            {/* Header */}
            <Animated.View
                entering={FadeIn}
                style={[styles.header, { paddingTop: insets.top + 8 }]}
            >
                <Pressable onPress={() => navigation.goBack()} style={styles.headerButton}>
                    <ArrowLeft size={24} color="#FFFFFF" />
                </Pressable>
                <View style={styles.headerActions}>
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
                            <Edit3 size={22} color="#6366f1" />
                        </Pressable>
                    )}
                    <Pressable onPress={handleShare} style={styles.headerButton}>
                        <Share2 size={24} color="#FFFFFF" />
                    </Pressable>
                </View>
            </Animated.View>

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 120 }]}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#6366f1" />
                }
            >
                {/* Cover Image / Poster */}
                <Animated.View entering={FadeIn}>
                    {event.cover_image || media.poster.length > 0 ? (
                        <Pressable onPress={() => openGallery(0)}>
                            <Image
                                source={{ uri: event.cover_image || media.poster[0]?.url }}
                                style={styles.coverImage}
                            />
                            {media.gallery.length > 0 && (
                                <View style={styles.galleryBadge}>
                                    <Camera size={14} color="#FFFFFF" />
                                    <ThemedText style={styles.galleryBadgeText}>
                                        {media.gallery.length} photos
                                    </ThemedText>
                                </View>
                            )}
                        </Pressable>
                    ) : (
                        <LinearGradient
                            colors={["#6366f1", "#a855f7"]}
                            style={styles.coverPlaceholder}
                        >
                            <Calendar size={60} color="#FFFFFF" />
                        </LinearGradient>
                    )}

                    {/* Category Badge */}
                    <View style={styles.categoryBadge}>
                        <ThemedText style={styles.categoryText}>{event.category}</ThemedText>
                    </View>
                </Animated.View>

                {/* Event Title & Role Badge */}
                <Animated.View entering={FadeInDown.delay(100)} style={styles.titleSection}>
                    <ThemedText style={styles.title}>{event.title}</ThemedText>

                    {myRole && (
                        <View style={[styles.roleBadge, { backgroundColor: getRoleColor(myRole) + "20" }]}>
                            <RoleIcon size={14} color={getRoleColor(myRole)} />
                            <ThemedText style={[styles.roleText, { color: getRoleColor(myRole) }]}>
                                {myRole.charAt(0).toUpperCase() + myRole.slice(1)}
                            </ThemedText>
                        </View>
                    )}
                </Animated.View>

                {/* Quick Info Cards */}
                <Animated.View entering={FadeInDown.delay(150)} style={styles.quickInfoRow}>
                    <View style={styles.quickInfoCard}>
                        <Calendar size={20} color="#6366f1" />
                        <ThemedText style={styles.quickInfoValue}>
                            {new Date(event.start_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                        </ThemedText>
                        <ThemedText style={styles.quickInfoLabel}>Date</ThemedText>
                    </View>

                    <View style={styles.quickInfoCard}>
                        <Clock size={20} color="#a855f7" />
                        <ThemedText style={styles.quickInfoValue}>{formatTime(event.start_date)}</ThemedText>
                        <ThemedText style={styles.quickInfoLabel}>Start</ThemedText>
                    </View>

                    <View style={styles.quickInfoCard}>
                        <Users size={20} color="#22c55e" />
                        <ThemedText style={styles.quickInfoValue}>
                            {event.current_attendees}{event.max_attendees ? `/${event.max_attendees}` : ""}
                        </ThemedText>
                        <ThemedText style={styles.quickInfoLabel}>Going</ThemedText>
                    </View>
                </Animated.View>

                {/* Registration Status / Entry Pass */}
                {isRegistered && hasEntryPass && (
                    <Animated.View entering={FadeInDown.delay(200)}>
                        <Pressable
                            onPress={() => { triggerHaptic(); setShowQRModal(true); }}
                            style={styles.entryPassCard}
                        >
                            <LinearGradient
                                colors={["rgba(34, 197, 94, 0.15)", "rgba(34, 197, 94, 0.05)"]}
                                style={styles.entryPassGradient}
                            >
                                <View style={styles.entryPassLeft}>
                                    <CheckCircle size={24} color="#22c55e" />
                                    <View>
                                        <ThemedText style={styles.entryPassTitle}>You're Registered!</ThemedText>
                                        <ThemedText style={styles.entryPassSubtitle}>Tap to view your entry pass</ThemedText>
                                    </View>
                                </View>
                                <Animated.View style={pulseStyle}>
                                    <QrCode size={32} color="#22c55e" />
                                </Animated.View>
                            </LinearGradient>
                        </Pressable>
                    </Animated.View>
                )}

                {/* Connections Attending */}
                {connections.length > 0 && (
                    <Animated.View entering={FadeInDown.delay(250)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>
                            {connections.length} Connection{connections.length > 1 ? "s" : ""} Going
                        </ThemedText>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            <View style={styles.connectionsRow}>
                                {connections.map((conn, index) => (
                                    <Animated.View
                                        key={conn.id}
                                        entering={SlideInRight.delay(index * 50)}
                                    >
                                        <Pressable
                                            style={styles.connectionAvatar}
                                            onPress={() => navigation.navigate("ConnectionDetail", { id: conn.id })}
                                        >
                                            {conn.avatar ? (
                                                <Image source={{ uri: conn.avatar }} style={styles.connectionImage} />
                                            ) : (
                                                <View style={styles.connectionImagePlaceholder}>
                                                    <ThemedText style={styles.connectionInitial}>
                                                        {conn.name.charAt(0)}
                                                    </ThemedText>
                                                </View>
                                            )}
                                            <ThemedText style={styles.connectionName} numberOfLines={1}>
                                                {conn.name.split(" ")[0]}
                                            </ThemedText>
                                        </Pressable>
                                    </Animated.View>
                                ))}
                            </View>
                        </ScrollView>
                    </Animated.View>
                )}

                {/* Event Gallery Preview */}
                {allGalleryMedia.length > 0 && (
                    <Animated.View entering={FadeInDown.delay(280)} style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <ThemedText style={styles.sectionTitle}>Gallery</ThemedText>
                            <Pressable onPress={() => openGallery(0)}>
                                <ThemedText style={styles.seeAllText}>See All</ThemedText>
                            </Pressable>
                        </View>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            <View style={styles.galleryRow}>
                                {allGalleryMedia.slice(0, 5).map((item, index) => (
                                    <Pressable
                                        key={item.id}
                                        onPress={() => openGallery(index)}
                                        style={styles.galleryItem}
                                    >
                                        <Image
                                            source={{ uri: item.thumbnail || item.url }}
                                            style={styles.galleryImage}
                                        />
                                        {item.type?.includes("video") && (
                                            <View style={styles.videoOverlay}>
                                                <Play size={24} color="#FFFFFF" fill="#FFFFFF" />
                                            </View>
                                        )}
                                    </Pressable>
                                ))}
                                {allGalleryMedia.length > 5 && (
                                    <Pressable onPress={() => openGallery(5)} style={styles.moreGallery}>
                                        <ThemedText style={styles.moreGalleryText}>
                                            +{allGalleryMedia.length - 5}
                                        </ThemedText>
                                    </Pressable>
                                )}
                            </View>
                        </ScrollView>
                    </Animated.View>
                )}

                {/* Videos Section */}
                {media.videos.length > 0 && (
                    <Animated.View entering={FadeInDown.delay(300)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Videos</ThemedText>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            <View style={styles.videosRow}>
                                {media.videos.map((video) => (
                                    <Pressable key={video.id} style={styles.videoCard}>
                                        <Image
                                            source={{ uri: video.thumbnail || video.url }}
                                            style={styles.videoThumbnail}
                                        />
                                        <View style={styles.videoPlayButton}>
                                            <Play size={24} color="#FFFFFF" fill="#FFFFFF" />
                                        </View>
                                        {video.duration && (
                                            <View style={styles.videoDuration}>
                                                <ThemedText style={styles.videoDurationText}>
                                                    {Math.floor(video.duration / 60)}:{String(video.duration % 60).padStart(2, "0")}
                                                </ThemedText>
                                            </View>
                                        )}
                                        {video.title && (
                                            <ThemedText style={styles.videoTitle} numberOfLines={1}>
                                                {video.title}
                                            </ThemedText>
                                        )}
                                    </Pressable>
                                ))}
                            </View>
                        </ScrollView>
                    </Animated.View>
                )}

                {/* About Section */}
                <Animated.View entering={FadeInDown.delay(320)} style={styles.section}>
                    <ThemedText style={styles.sectionTitle}>About</ThemedText>
                    <View style={styles.sectionCard}>
                        <ThemedText style={styles.description}>{event.description}</ThemedText>
                    </View>
                </Animated.View>

                {/* Date & Time Section */}
                <Animated.View entering={FadeInDown.delay(350)} style={styles.section}>
                    <ThemedText style={styles.sectionTitle}>Date & Time</ThemedText>
                    <View style={styles.sectionCard}>
                        <View style={styles.detailRow}>
                            <Calendar size={18} color="#6366f1" />
                            <ThemedText style={styles.detailText}>{formatDate(event.start_date)}</ThemedText>
                        </View>
                        <View style={styles.detailRow}>
                            <Clock size={18} color="#a855f7" />
                            <ThemedText style={styles.detailText}>
                                {formatTime(event.start_date)} - {formatTime(event.end_date)}
                            </ThemedText>
                        </View>
                    </View>
                </Animated.View>

                {/* Location Section */}
                {event.event_type !== "virtual" && (
                    <Animated.View entering={FadeInDown.delay(380)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Location</ThemedText>
                        <Pressable style={styles.sectionCard}>
                            <View style={styles.detailRow}>
                                <Building2 size={18} color="#22c55e" />
                                <ThemedText style={styles.detailText}>{event.venue_name || "Venue TBA"}</ThemedText>
                            </View>
                            {event.address && (
                                <View style={styles.detailRow}>
                                    <MapPin size={18} color="#6b7280" />
                                    <ThemedText style={styles.detailTextSecondary}>{event.address}</ThemedText>
                                </View>
                            )}
                            <View style={styles.detailRow}>
                                <Navigation size={18} color="#6b7280" />
                                <ThemedText style={styles.detailTextSecondary}>
                                    {[event.city, event.country].filter(Boolean).join(", ") || "Location TBA"}
                                </ThemedText>
                            </View>
                            <View style={styles.mapButton}>
                                <ThemedText style={styles.mapButtonText}>Open in Maps</ThemedText>
                                <ExternalLink size={14} color="#6366f1" />
                            </View>
                        </Pressable>
                    </Animated.View>
                )}

                {/* Virtual Link (only for registered users) */}
                {event.event_type !== "in_person" && event.virtual_link && isRegistered && (
                    <Animated.View entering={FadeInDown.delay(400)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Virtual Meeting</ThemedText>
                        <Pressable style={[styles.sectionCard, styles.virtualCard]}>
                            <Video size={24} color="#6366f1" />
                            <View style={{ flex: 1 }}>
                                <ThemedText style={styles.virtualTitle}>Join Online</ThemedText>
                                <ThemedText style={styles.virtualLink} numberOfLines={1}>
                                    {event.virtual_link}
                                </ThemedText>
                            </View>
                            <ExternalLink size={20} color="#6366f1" />
                        </Pressable>
                    </Animated.View>
                )}

                {/* Organizer Section */}
                {organizer && (
                    <Animated.View entering={FadeInDown.delay(420)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Organizer</ThemedText>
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
                    </Animated.View>
                )}

                {/* Staff Actions */}
                {isStaff && (
                    <Animated.View entering={FadeInDown.delay(450)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Staff Actions</ThemedText>
                        <View style={styles.staffActionsRow}>
                            <Pressable
                                style={styles.staffAction}
                                onPress={() => navigation.navigate("EventScanner", { eventId: event.id })}
                            >
                                <LinearGradient
                                    colors={["#6366f1", "#a855f7"]}
                                    style={styles.staffActionGradient}
                                >
                                    <QrCode size={24} color="#FFFFFF" />
                                    <ThemedText style={styles.staffActionText}>Scan Entry</ThemedText>
                                </LinearGradient>
                            </Pressable>
                            <Pressable
                                style={styles.staffAction}
                                onPress={() => navigation.navigate("EventAttendees", { eventId: event.id })}
                            >
                                <View style={styles.staffActionOutline}>
                                    <Users size={24} color="#6366f1" />
                                    <ThemedText style={styles.staffActionTextOutline}>Attendees</ThemedText>
                                </View>
                            </Pressable>
                        </View>
                    </Animated.View>
                )}
            </ScrollView>

            {/* Bottom Action Bar - Only for non-registered, non-staff, upcoming events */}
            {!isRegistered && !isStaff && isUpcoming && (
                <Animated.View
                    entering={FadeInUp}
                    style={[styles.bottomBar, { paddingBottom: insets.bottom + 16 }]}
                >
                    <BlurView intensity={80} tint="dark" style={styles.bottomBarBlur}>
                        <View style={styles.bottomBarContent}>
                            <View style={styles.bottomBarInfo}>
                                {stats && stats.spots_left !== null && stats.spots_left !== undefined && (
                                    <ThemedText style={styles.spotsText}>
                                        {stats.spots_left > 0 ? `${stats.spots_left} spots left` : "Event Full"}
                                    </ThemedText>
                                )}
                                <ThemedText style={styles.freeText}>Free Event</ThemedText>
                            </View>
                            <Pressable
                                onPress={handleRegister}
                                disabled={isRegistering || (stats?.spots_left === 0)}
                                style={[styles.registerButton, stats?.spots_left === 0 && { opacity: 0.5 }]}
                            >
                                <LinearGradient
                                    colors={["#6366f1", "#a855f7"]}
                                    style={styles.registerButtonGradient}
                                >
                                    {isRegistering ? (
                                        <ActivityIndicator size="small" color="#FFFFFF" />
                                    ) : (
                                        <>
                                            <UserPlus size={20} color="#FFFFFF" />
                                            <ThemedText style={styles.registerButtonText}>
                                                {stats?.spots_left === 0 ? "Join Waitlist" : "Register"}
                                            </ThemedText>
                                        </>
                                    )}
                                </LinearGradient>
                            </Pressable>
                        </View>
                    </BlurView>
                </Animated.View>
            )}

            {/* Bottom Bar for Registered Users - Show Event Pass */}
            {isRegistered && !isStaff && (
                <Animated.View
                    entering={FadeInUp}
                    style={[styles.bottomBar, { paddingBottom: insets.bottom + 16 }]}
                >
                    <BlurView intensity={80} tint="dark" style={styles.bottomBarBlur}>
                        <View style={styles.bottomBarContent}>
                            <View style={styles.bottomBarInfo}>
                                <ThemedText style={styles.registeredText}>✓ You're Registered!</ThemedText>
                                <ThemedText style={styles.freeText}>
                                    {myRegistration?.entry_pass || "Pass Ready"}
                                </ThemedText>
                            </View>
                            <Pressable
                                onPress={() => {
                                    triggerHaptic("success");
                                    setShowQRModal(true);
                                }}
                                style={styles.eventPassButton}
                            >
                                <LinearGradient
                                    colors={["#22c55e", "#16a34a"]}
                                    style={styles.registerButtonGradient}
                                >
                                    <Ticket size={20} color="#FFFFFF" />
                                    <ThemedText style={styles.registerButtonText}>Event Pass</ThemedText>
                                </LinearGradient>
                            </Pressable>
                        </View>
                    </BlurView>
                </Animated.View>
            )}

            {/* Bottom Bar for Staff - Event Management */}
            {isStaff && (
                <Animated.View
                    entering={FadeInUp}
                    style={[styles.bottomBar, { paddingBottom: insets.bottom + 16 }]}
                >
                    <BlurView intensity={80} tint="dark" style={styles.bottomBarBlur}>
                        <View style={styles.bottomBarContent}>
                            <View style={styles.bottomBarInfo}>
                                <ThemedText style={styles.staffRoleText}>
                                    {myRole === "chairman" ? "👑 Chairman" :
                                        myRole === "coordinator" ? "🎯 Coordinator" :
                                            myRole === "organizer" ? "📋 Organizer" : "🙋 Volunteer"}
                                </ThemedText>
                                <ThemedText style={styles.freeText}>
                                    {myRole === "chairman" || myRole === "coordinator"
                                        ? "Tap to manage your event"
                                        : `${stats?.registered || 0} registered`}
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
                                    <ThemedText style={styles.registerButtonText}>
                                        {myRole === "chairman" || myRole === "coordinator" ? "Manage" : "Check-In"}
                                    </ThemedText>
                                </LinearGradient>
                            </Pressable>
                        </View>
                    </BlurView>
                </Animated.View>
            )}

            {/* QR Code Modal */}
            <Modal
                visible={showQRModal}
                animationType="slide"
                transparent
                onRequestClose={() => setShowQRModal(false)}
            >
                <View style={styles.qrModal}>
                    <Animated.View entering={ZoomIn} style={styles.qrModalContent}>
                        <LinearGradient
                            colors={["#1a1a2e", "#16213e"]}
                            style={styles.qrCard}
                        >
                            <Pressable
                                style={styles.qrCloseButton}
                                onPress={() => setShowQRModal(false)}
                            >
                                <X size={24} color="#FFFFFF" />
                            </Pressable>

                            <View style={styles.qrHeader}>
                                <Ticket size={24} color="#22c55e" />
                                <ThemedText style={styles.qrTitle}>Entry Pass</ThemedText>
                            </View>

                            <ThemedText style={styles.qrEventTitle}>{event.title}</ThemedText>

                            <View style={styles.qrCodeContainer}>
                                <LinearGradient
                                    colors={["#6366f1", "#a855f7"]}
                                    style={styles.qrCodeBorder}
                                >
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
                                </LinearGradient>
                                <ThemedText style={styles.qrPassCode}>
                                    {myRegistration?.entry_pass}
                                </ThemedText>
                            </View>

                            <View style={styles.qrDetails}>
                                <View style={styles.qrDetailRow}>
                                    <Calendar size={16} color="#6366f1" />
                                    <ThemedText style={styles.qrDetailText}>
                                        {formatDate(event.start_date)}
                                    </ThemedText>
                                </View>
                                <View style={styles.qrDetailRow}>
                                    <Clock size={16} color="#a855f7" />
                                    <ThemedText style={styles.qrDetailText}>
                                        {formatTime(event.start_date)}
                                    </ThemedText>
                                </View>
                                <View style={styles.qrDetailRow}>
                                    <MapPin size={16} color="#22c55e" />
                                    <ThemedText style={styles.qrDetailText}>
                                        {event.venue_name || event.city || "Virtual Event"}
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
    container: {
        flex: 1,
        backgroundColor: "#050505",
    },
    loadingContainer: {
        justifyContent: "center",
        alignItems: "center",
    },
    loadingText: {
        marginTop: 12,
        color: "#6b7280",
    },
    header: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        flexDirection: "row",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingBottom: 12,
        zIndex: 10,
    },
    headerButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerActions: {
        flexDirection: "row",
        gap: 10,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 16,
    },
    coverImage: {
        width: width,
        height: 280,
        marginLeft: -16,
    },
    coverPlaceholder: {
        width: width,
        height: 280,
        marginLeft: -16,
        alignItems: "center",
        justifyContent: "center",
    },
    galleryBadge: {
        position: "absolute",
        bottom: 12,
        right: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: "rgba(0, 0, 0, 0.6)",
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 16,
    },
    galleryBadgeText: {
        fontSize: 12,
        color: "#FFFFFF",
    },
    categoryBadge: {
        position: "absolute",
        bottom: 16,
        left: 0,
        backgroundColor: "rgba(99, 102, 241, 0.9)",
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 20,
    },
    categoryText: {
        fontSize: 12,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    titleSection: {
        marginTop: 20,
        marginBottom: 16,
    },
    title: {
        fontSize: 28,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 8,
    },
    roleBadge: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
    },
    roleText: {
        fontSize: 13,
        fontWeight: "600",
    },
    quickInfoRow: {
        flexDirection: "row",
        gap: 10,
        marginBottom: 20,
    },
    quickInfoCard: {
        flex: 1,
        backgroundColor: "rgba(255, 255, 255, 0.04)",
        borderRadius: 14,
        padding: 14,
        alignItems: "center",
        gap: 6,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.06)",
    },
    quickInfoValue: {
        fontSize: 16,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    quickInfoLabel: {
        fontSize: 11,
        color: "#6b7280",
    },
    entryPassCard: {
        marginBottom: 20,
        borderRadius: 16,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(34, 197, 94, 0.3)",
    },
    entryPassGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: 16,
    },
    entryPassLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    entryPassTitle: {
        fontSize: 15,
        fontWeight: "700",
        color: "#22c55e",
    },
    entryPassSubtitle: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 2,
    },
    section: {
        marginBottom: 20,
    },
    sectionHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 10,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: "600",
        color: "#6b7280",
        textTransform: "uppercase",
        letterSpacing: 0.5,
        marginBottom: 10,
    },
    seeAllText: {
        fontSize: 13,
        color: "#6366f1",
        fontWeight: "600",
        marginBottom: 10,
    },
    sectionCard: {
        backgroundColor: "rgba(255, 255, 255, 0.04)",
        borderRadius: 14,
        padding: 16,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.06)",
    },
    description: {
        fontSize: 15,
        color: "#d1d5db",
        lineHeight: 24,
    },
    detailRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 8,
    },
    detailText: {
        fontSize: 15,
        color: "#FFFFFF",
    },
    detailTextSecondary: {
        fontSize: 14,
        color: "#9ca3af",
    },
    mapButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginTop: 8,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: "rgba(255, 255, 255, 0.1)",
    },
    mapButtonText: {
        fontSize: 14,
        color: "#6366f1",
        fontWeight: "600",
    },
    virtualCard: {
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
    },
    virtualTitle: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    virtualLink: {
        fontSize: 13,
        color: "#6b7280",
        marginTop: 2,
    },
    organizerCard: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(255, 255, 255, 0.04)",
        borderRadius: 14,
        padding: 14,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.06)",
    },
    organizerAvatar: {
        width: 50,
        height: 50,
        borderRadius: 25,
    },
    organizerAvatarPlaceholder: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
    },
    organizerInitial: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    organizerInfo: {
        flex: 1,
        marginLeft: 12,
    },
    organizerName: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    organizerHeadline: {
        fontSize: 13,
        color: "#6b7280",
        marginTop: 2,
    },
    connectionsRow: {
        flexDirection: "row",
        gap: 12,
    },
    connectionAvatar: {
        alignItems: "center",
        width: 70,
    },
    connectionImage: {
        width: 56,
        height: 56,
        borderRadius: 28,
        borderWidth: 2,
        borderColor: "#6366f1",
    },
    connectionImagePlaceholder: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: "#1E1E1E",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: "#6366f1",
    },
    connectionInitial: {
        fontSize: 20,
        fontWeight: "700",
        color: "#6366f1",
    },
    connectionName: {
        fontSize: 12,
        color: "#9ca3af",
        marginTop: 6,
        textAlign: "center",
    },
    galleryRow: {
        flexDirection: "row",
        gap: 10,
    },
    galleryItem: {
        width: 120,
        height: 90,
        borderRadius: 12,
        overflow: "hidden",
    },
    galleryImage: {
        width: "100%",
        height: "100%",
    },
    videoOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(0, 0, 0, 0.4)",
        alignItems: "center",
        justifyContent: "center",
    },
    moreGallery: {
        width: 80,
        height: 90,
        borderRadius: 12,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        alignItems: "center",
        justifyContent: "center",
    },
    moreGalleryText: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    videosRow: {
        flexDirection: "row",
        gap: 12,
    },
    videoCard: {
        width: 200,
    },
    videoThumbnail: {
        width: 200,
        height: 112,
        borderRadius: 12,
        backgroundColor: "#1E1E1E",
    },
    videoPlayButton: {
        position: "absolute",
        top: 40,
        left: 88,
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(99, 102, 241, 0.9)",
        alignItems: "center",
        justifyContent: "center",
    },
    videoDuration: {
        position: "absolute",
        bottom: 36,
        right: 8,
        backgroundColor: "rgba(0, 0, 0, 0.7)",
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    videoDurationText: {
        fontSize: 11,
        color: "#FFFFFF",
    },
    videoTitle: {
        fontSize: 13,
        color: "#d1d5db",
        marginTop: 8,
    },
    staffActionsRow: {
        flexDirection: "row",
        gap: 12,
    },
    staffAction: {
        flex: 1,
        borderRadius: 14,
        overflow: "hidden",
    },
    staffActionGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        paddingVertical: 16,
    },
    staffActionText: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    staffActionOutline: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        paddingVertical: 16,
        borderWidth: 1,
        borderColor: "#6366f1",
        borderRadius: 14,
    },
    staffActionTextOutline: {
        fontSize: 15,
        fontWeight: "600",
        color: "#6366f1",
    },
    bottomBar: {
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 100,
        backgroundColor: "rgba(5, 5, 5, 0.95)",
    },
    bottomBarBlur: {
        paddingTop: 16,
        paddingHorizontal: 20,
        borderTopWidth: 1,
        borderTopColor: "rgba(255, 255, 255, 0.1)",
        overflow: "hidden",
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
    },
    freeText: {
        fontSize: 12,
        color: "#6b7280",
    },
    registerButton: {
        borderRadius: 14,
        overflow: "hidden",
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
    },
    registerButtonGradient: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 32,
        paddingVertical: 16,
    },
    registerButtonText: {
        fontSize: 16,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    registeredText: {
        fontSize: 14,
        color: "#22c55e",
        fontWeight: "700",
    },
    eventPassButton: {
        borderRadius: 14,
        overflow: "hidden",
        shadowColor: "#22c55e",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
    },
    staffRoleText: {
        fontSize: 14,
        color: "#f59e0b",
        fontWeight: "700",
    },
    manageButton: {
        borderRadius: 14,
        overflow: "hidden",
        shadowColor: "#f59e0b",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
    },
    qrModal: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.85)",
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
        padding: 24,
        alignItems: "center",
    },
    qrCloseButton: {
        position: "absolute",
        top: 16,
        right: 16,
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        alignItems: "center",
        justifyContent: "center",
    },
    qrHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginBottom: 8,
    },
    qrTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#22c55e",
    },
    qrEventTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
        textAlign: "center",
        marginBottom: 24,
    },
    qrCodeContainer: {
        alignItems: "center",
        marginBottom: 24,
    },
    qrCodeBorder: {
        padding: 4,
        borderRadius: 16,
    },
    qrCodeInner: {
        backgroundColor: "#FFFFFF",
        borderRadius: 12,
        padding: 12,
    },
    qrPassCode: {
        fontSize: 18,
        fontWeight: "700",
        color: "#6366f1",
        letterSpacing: 2,
        marginTop: 16,
    },
    qrDetails: {
        width: "100%",
        gap: 12,
        marginBottom: 20,
    },
    qrDetailRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    qrDetailText: {
        fontSize: 14,
        color: "#d1d5db",
    },
    qrFooter: {
        fontSize: 12,
        color: "#6b7280",
        textAlign: "center",
    },
    galleryModal: {
        flex: 1,
        backgroundColor: "#000000",
    },
    galleryCloseButton: {
        position: "absolute",
        top: 50,
        right: 20,
        zIndex: 10,
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255, 255, 255, 0.2)",
        alignItems: "center",
        justifyContent: "center",
    },
    galleryModalItem: {
        width: width,
        justifyContent: "center",
        alignItems: "center",
    },
    galleryModalImage: {
        width: width,
        height: width,
    },
    galleryModalTitle: {
        fontSize: 14,
        color: "#FFFFFF",
        marginTop: 16,
        paddingHorizontal: 20,
        textAlign: "center",
    },
});
