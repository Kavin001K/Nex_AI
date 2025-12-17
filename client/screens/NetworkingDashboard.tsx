import React, { useState, useEffect, useCallback, useRef } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    Dimensions,
    Platform,
    RefreshControl,
    Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { HoloCard } from "@/components/HoloCard";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withTiming,
    interpolate,
    FadeIn,
    FadeInDown,
    SlideInRight,
    Easing,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    QrCode,
    Scan,
    Bell,
    Users,
    Calendar,
    Settings,
    ChevronRight,
    Network,
    MessageSquare,
    TrendingUp,
    MapPin,
    Building2,
    GitBranch,
    Crown,
    Plus,
    Briefcase,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuthContext } from "@/context/AuthContext";
import QRCode from "react-native-qrcode-svg";
import { CARD_THEMES } from "@/constants/CardThemes";

const { width } = Dimensions.get("window");

interface DashboardScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface Profile {
    id: string;
    full_name: string;
    headline: string;
    job_title: string;
    company_name: string;
    city: string;
    country: string;
    avatar_url: string | null;
    connection_count: number;
    professional_category: string;
    email: string;
    card_theme: string;
}

interface Connection {
    id: string;
    connected_user_id: string;
    relationship_strength: number;
    profile: {
        full_name: string;
        headline: string;
        avatar_url: string | null;
        professional_category: string;
        job_title: string;
        company_name: string;
    };
    created_at: string;
}

// Quick Actions data - Scan, My Card, Post, Events
const QUICK_ACTIONS = [
    {
        id: "scan",
        icon: Scan,
        label: "Scan",
        gradient: ["#6366f1", "#8b5cf6"],
    },
    {
        id: "mycard",
        icon: QrCode,
        label: "My Card",
        gradient: ["#06b6d4", "#0ea5e9"],
    },
    {
        id: "post",
        icon: Plus,
        label: "Post",
        gradient: ["#22c55e", "#10b981"],
    },
    {
        id: "events",
        icon: Calendar,
        label: "Events",
        gradient: ["#f59e0b", "#f97316"],
    },
];

// Inline greeting styles (no fixed header)
const greetingStyles = StyleSheet.create({
    container: {
        paddingHorizontal: 20,
        paddingTop: 8,
        paddingBottom: 16,
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    textContainer: {
        flex: 1,
    },
    greetingText: {
        fontSize: 22,
        color: 'rgba(255,255,255,0.7)',
        fontWeight: '400',
    },
    usernameText: {
        fontSize: 28,
        fontWeight: '700',
        color: '#a78bfa', // Vibrant purple that matches the app's vibe
    },
    subGreeting: {
        fontSize: 14,
        color: 'rgba(255,255,255,0.5)',
        marginTop: 2,
    },
    notificationButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(255,255,255,0.08)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    notificationDot: {
        position: 'absolute',
        top: 8,
        right: 8,
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: '#FF3B30',
        borderWidth: 2,
        borderColor: '#0a0a1a',
    },
});

export default function NetworkingDashboard({
    navigation,
}: DashboardScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuthContext();
    const [profile, setProfile] = useState<Profile | null>(null);
    const [recentConnections, setRecentConnections] = useState<Connection[]>([]);
    const [unreadNotifications, setUnreadNotifications] = useState(0);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isCardFlipped, setIsCardFlipped] = useState(false);
    const [eventStaffRole, setEventStaffRole] = useState<string | null>(null);
    const [myEventId, setMyEventId] = useState<string | null>(null);
    const [avatarError, setAvatarError] = useState(false);

    // Derived State
    const currentTheme = CARD_THEMES.find(t => t.id === profile?.card_theme) || CARD_THEMES[0];

    // Use reanimated for smooth flip
    const flipProgress = useSharedValue(0);

    // Fetch data on mount and focus
    useFocusEffect(
        useCallback(() => {
            if (user) {
                fetchAllData();
            }
        }, [user])
    );

    // Real-time subscription
    useEffect(() => {
        if (!user) return;

        const channel = supabase
            .channel("dashboard-realtime")
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "notifications",
                    filter: `user_id=eq.${user.id}`,
                },
                () => fetchUnreadNotifications()
            )
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "connections",
                    filter: `user_id=eq.${user.id}`,
                },
                () => {
                    fetchRecentConnections();
                    fetchProfile();
                }
            )
            .on(
                "postgres_changes",
                {
                    event: "UPDATE",
                    schema: "public",
                    table: "profiles",
                    filter: `id=eq.${user.id}`,
                },
                () => fetchProfile()
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [user]);

    const fetchAllData = async () => {
        await Promise.all([
            fetchProfile(),
            fetchRecentConnections(),
            fetchUnreadNotifications(),
            fetchEventStaffRole(),
        ]);
    };

    const fetchEventStaffRole = async () => {
        if (!user) return;
        try {
            // Use the new RBAC system
            const { data } = await supabase.rpc('get_my_staff_roles');

            if (data?.success && data.roles && data.roles.length > 0) {
                // Get the first active role (most recent/relevant)
                const activeRole = data.roles.find((r: any) =>
                    r.status === 'accepted' &&
                    (r.event_status === 'upcoming' || r.event_status === 'ongoing')
                );

                if (activeRole) {
                    setEventStaffRole(activeRole.role);
                    setMyEventId(activeRole.event_id);
                } else {
                    setEventStaffRole(null);
                    setMyEventId(null);
                }
            } else {
                setEventStaffRole(null);
                setMyEventId(null);
            }
        } catch (e) {
            console.log("Error fetching event staff role:", e);
        }
    };

    const fetchProfile = async () => {
        if (!user) return;

        try {
            const { data, error } = await supabase
                .from("profiles")
                .select("*")
                .eq("id", user.id)
                .maybeSingle(); // Use maybeSingle to avoid error when no profile exists

            if (data) {
                console.log("Dashboard Profile loaded, avatar_url:", data.avatar_url);
                // **CRITICAL FIX**: Reset avatar error when profile is fetched
                setAvatarError(false);
                setProfile(data);
            }
            // Don't log error for missing profile - it's expected for new users
        } catch (e) {
            console.log("Error fetching profile:", e);
        }
    };

    const fetchRecentConnections = async () => {
        if (!user) return;

        try {
            const { data } = await supabase
                .from("connections")
                .select(`
                    id,
                    connected_user_id,
                    relationship_strength,
                    created_at,
                    profile:connected_user_id (
                        full_name,
                        headline,
                        avatar_url,
                        professional_category,
                        job_title,
                        company_name
                    )
                `)
                .eq("user_id", user.id)
                .order("created_at", { ascending: false })
                .limit(5);

            if (data) {
                setRecentConnections(data as any);
            }
        } catch (e) {
            console.log("Error fetching connections:", e);
        }
    };

    const fetchUnreadNotifications = async () => {
        if (!user) return;

        try {
            const { count } = await supabase
                .from("notifications")
                .select("*", { count: "exact", head: true })
                .eq("user_id", user.id)
                .eq("is_read", false);

            setUnreadNotifications(count || 0);
        } catch (e) {
            console.log("Error fetching notifications:", e);
        }
    };

    const onRefresh = async () => {
        setIsRefreshing(true);
        await fetchAllData();
        setIsRefreshing(false);
    };

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const flipCard = () => {
        triggerHaptic();
        const newFlipped = !isCardFlipped;
        setIsCardFlipped(newFlipped);

        flipProgress.value = withTiming(newFlipped ? 1 : 0, {
            duration: 600,
            easing: Easing.bezier(0.25, 0.1, 0.25, 1),
        });
    };

    const handleQuickAction = (actionId: string) => {
        triggerHaptic();
        switch (actionId) {
            case "scan":
                navigation.navigate("Scanner");
                break;
            case "manage":
                if (myEventId && eventStaffRole) {
                    navigation.navigate("EventRoleDashboard", { eventId: myEventId });
                } else {
                    navigation.navigate("Events");
                }
                break;
            case "mycard":
                navigation.navigate("MyCard");
                break;
            case "post":
                // Navigate to Add Work / Portfolio screen
                navigation.navigate("AddWork");
                break;
            case "events":
                navigation.navigate("Events");
                break;
        }
    };

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return "Good morning";
        if (hour < 17) return "Good afternoon";
        return "Good evening";
    };

    const getFirstName = () => {
        if (!profile?.full_name) return "there";
        const parts = profile.full_name.trim().split(" ");
        const firstName = parts[0] || "there";
        return firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase();
    };

    // Front card animation style
    const frontCardStyle = useAnimatedStyle(() => {
        const rotateY = interpolate(flipProgress.value, [0, 1], [0, 180]);
        return {
            transform: [
                { perspective: 1200 },
                { rotateY: `${rotateY}deg` },
            ],
            opacity: flipProgress.value < 0.5 ? 1 : 0,
            zIndex: flipProgress.value < 0.5 ? 2 : 1,
        };
    });

    // Back card animation style
    const backCardStyle = useAnimatedStyle(() => {
        const rotateY = interpolate(flipProgress.value, [0, 1], [180, 360]);
        return {
            transform: [
                { perspective: 1200 },
                { rotateY: `${rotateY}deg` },
            ],
            opacity: flipProgress.value >= 0.5 ? 1 : 0,
            zIndex: flipProgress.value >= 0.5 ? 2 : 1,
        };
    });

    // Flippable Business Card
    const renderBusinessCard = () => (
        <HoloCard>
            <Pressable onPress={flipCard} style={styles.cardPressable}>
                {/* Front Side */}
                <Animated.View style={[styles.cardFace, frontCardStyle]}>
                    <LinearGradient
                        colors={currentTheme.colors as any}
                        style={styles.cardGradient}
                    >
                        {/* Header */}
                        <View style={styles.cardHeader}>
                            <View style={styles.brandContainer}>
                                <View style={[styles.brandDot, { backgroundColor: currentTheme.accent }]} />
                                <ThemedText style={[styles.brandText, { color: currentTheme.accent }]}>NEX</ThemedText>
                            </View>
                            <View style={styles.qrIconSmall}>
                                <QrCode size={16} color={currentTheme.accent} />
                            </View>
                        </View>

                        {/* Main Content */}
                        <View style={styles.cardMainContent}>
                            {/* Avatar */}
                            {profile?.avatar_url && profile.avatar_url.startsWith("http") && !avatarError ? (
                                <View style={[styles.cardAvatarWrapper, { borderColor: currentTheme.accent }]}>
                                    <Image
                                        key={`dashboard-avatar-${profile.avatar_url}`}
                                        source={{
                                            uri: profile.avatar_url.includes('?')
                                                ? profile.avatar_url
                                                : `${profile.avatar_url}?t=${Date.now()}`,
                                            cache: 'reload' // Force fresh load
                                        }}
                                        style={styles.cardAvatarImage}
                                        resizeMode="cover"
                                        onLoad={() => {
                                            console.log("Dashboard avatar loaded successfully");
                                            setAvatarError(false);
                                        }}
                                        onError={() => {
                                            console.log("Dashboard avatar failed to load:", profile.avatar_url);
                                            setAvatarError(true);
                                        }}
                                    />
                                </View>
                            ) : (
                                <LinearGradient
                                    colors={[currentTheme.accent, currentTheme.accent + "99"]}
                                    style={styles.cardAvatarPlaceholder}
                                >
                                    <ThemedText style={styles.cardAvatarText}>
                                        {profile?.full_name?.charAt(0)?.toUpperCase() || "?"}
                                    </ThemedText>
                                </LinearGradient>
                            )}

                            {/* Info */}
                            <View style={styles.cardInfo}>
                                <ThemedText style={[styles.cardName, { color: currentTheme.textColor }]} numberOfLines={1}>
                                    {profile?.full_name || "Complete Your Profile"}
                                </ThemedText>
                                <ThemedText style={[styles.cardHeadline, { color: currentTheme.textColor + "CC" }]} numberOfLines={1}>
                                    {profile?.headline || profile?.job_title || "Add a headline"}
                                </ThemedText>

                                <View style={styles.cardDetails}>
                                    {profile?.company_name && (
                                        <View style={styles.cardDetailItem}>
                                            <Building2 size={10} color={currentTheme.accent} />
                                            <ThemedText style={[styles.cardDetailText, { color: currentTheme.textColor + "B3" }]} numberOfLines={1}>
                                                {profile.company_name}
                                            </ThemedText>
                                        </View>
                                    )}
                                    {(profile?.city || profile?.country) && (
                                        <View style={styles.cardDetailItem}>
                                            <MapPin size={10} color={currentTheme.accent} />
                                            <ThemedText style={[styles.cardDetailText, { color: currentTheme.textColor + "B3" }]} numberOfLines={1}>
                                                {[profile.city, profile.country].filter(Boolean).join(", ")}
                                            </ThemedText>
                                        </View>
                                    )}
                                </View>
                            </View>
                        </View>

                        {/* Footer */}
                        <View style={styles.cardFooter}>
                            <View style={styles.statsRow}>
                                <View style={styles.statBox}>
                                    <ThemedText style={[styles.statNumber, { color: currentTheme.textColor }]}>
                                        {profile?.connection_count || 0}
                                    </ThemedText>
                                    <ThemedText style={[styles.statLabel, { color: currentTheme.textColor + "80" }]}>Connections</ThemedText>
                                </View>
                                <View style={[styles.footerDivider, { backgroundColor: currentTheme.textColor + "20" }]} />
                                <Pressable
                                    style={styles.viewCardButton}
                                    onPress={(e) => {
                                        e.stopPropagation();
                                        navigation.navigate("MyCard");
                                    }}
                                >
                                    <ThemedText style={[styles.viewCardText, { color: currentTheme.accent }]}>View Card</ThemedText>
                                    <ChevronRight size={14} color={currentTheme.accent} />
                                </Pressable>
                            </View>
                        </View>

                        <ThemedText style={[styles.tapHint, { color: currentTheme.textColor + "60" }]}>Tap to flip</ThemedText>
                    </LinearGradient>
                </Animated.View>

                {/* Back Side - Real QR Code */}
                <Animated.View style={[styles.cardFace, styles.cardBackFace, backCardStyle]}>
                    <LinearGradient
                        colors={[...currentTheme.colors].reverse() as any}
                        style={styles.cardGradient}
                    >
                        <View style={styles.cardHeader}>
                            <View style={styles.brandContainer}>
                                <View style={[styles.brandDot, { backgroundColor: currentTheme.accent }]} />
                                <ThemedText style={[styles.brandText, { color: currentTheme.accent }]}>NEX</ThemedText>
                            </View>
                        </View>

                        <View style={styles.qrContainer}>
                            <View style={[styles.qrBox, { borderColor: currentTheme.accent + "40" }]}>
                                {user?.id ? (
                                    <QRCode
                                        value={`nex://connect/${user.id}`}
                                        size={100}
                                        color={currentTheme.accent}
                                        backgroundColor="transparent"
                                    />
                                ) : (
                                    <QrCode size={80} color={currentTheme.accent} strokeWidth={1.5} />
                                )}
                            </View>
                            <ThemedText style={[styles.qrTitle, { color: currentTheme.textColor }]}>Scan to Connect</ThemedText>
                            <ThemedText style={[styles.qrSubtitle, { color: currentTheme.textColor + "80" }]}>
                                {profile?.full_name || "Your Digital Card"}
                            </ThemedText>
                        </View>

                        <ThemedText style={[styles.tapHint, { color: currentTheme.textColor + "60" }]}>Tap to flip back</ThemedText>
                    </LinearGradient>
                </Animated.View>
            </Pressable>
        </HoloCard>
    );

    const renderQuickActions = () => {
        // Build dynamic quick actions based on user role
        // RBAC: Only show "My Event" for Admin (chairman) or Manager (coordinator) roles
        const canManageEvent = eventStaffRole && ['chairman', 'coordinator'].includes(eventStaffRole);

        const dynamicActions = QUICK_ACTIONS.map(action => {
            // Replace Scan with "My Event" for Admin/Manager roles only
            if (action.id === "scan" && canManageEvent) {
                return {
                    id: "manage",
                    icon: Crown,
                    label: "My Event",
                    gradient: ["#f59e0b", "#d97706"] as string[],
                };
            }
            return action;
        });

        return (
            <Animated.View entering={FadeInDown.delay(300)} style={styles.quickActionsContainer}>
                <View style={styles.quickActionsGrid}>
                    {dynamicActions.map((action, index) => {
                        const Icon = action.icon;
                        return (
                            <Animated.View
                                key={action.id}
                                entering={FadeInDown.delay(300 + index * 60)}
                            >
                                <Pressable
                                    onPress={() => handleQuickAction(action.id)}
                                    style={styles.quickActionButton}
                                >
                                    <LinearGradient
                                        colors={action.gradient as any}
                                        style={styles.quickActionGradient}
                                    >
                                        <Icon size={24} color="#FFFFFF" />
                                    </LinearGradient>
                                    <ThemedText style={styles.quickActionLabel}>
                                        {action.label}
                                    </ThemedText>
                                </Pressable>
                            </Animated.View>
                        );
                    })}
                </View>
            </Animated.View>
        );
    };

    const renderRecentConnections = () => (
        <Animated.View entering={FadeInDown.delay(400)} style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
                <ThemedText style={styles.sectionTitle}>Recent Connections</ThemedText>
                <Pressable onPress={() => navigation.navigate("Connections")}>
                    <ThemedText style={styles.seeAllText}>See All</ThemedText>
                </Pressable>
            </View>

            {recentConnections.length > 0 ? (
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.connectionsScroll}
                >
                    {recentConnections.map((connection, index) => (
                        <Animated.View
                            key={connection.id}
                            entering={SlideInRight.delay(400 + index * 60)}
                        >
                            <Pressable
                                style={styles.connectionCard}
                                onPress={() => {
                                    triggerHaptic();
                                    navigation.navigate("ConnectionDetail", {
                                        id: connection.connected_user_id,
                                    });
                                }}
                            >
                                <View style={styles.connectionCardContent}>
                                    {connection.profile?.avatar_url ? (
                                        <Image
                                            source={{ uri: connection.profile.avatar_url }}
                                            style={styles.connectionAvatar}
                                            resizeMode="cover"
                                        />
                                    ) : (
                                        <LinearGradient
                                            colors={["#6366f1", "#a855f7"]}
                                            style={styles.connectionAvatarPlaceholder}
                                        >
                                            <ThemedText style={styles.connectionAvatarText}>
                                                {connection.profile?.full_name?.charAt(0) || "?"}
                                            </ThemedText>
                                        </LinearGradient>
                                    )}
                                    <ThemedText style={styles.connectionName} numberOfLines={1}>
                                        {connection.profile?.full_name || "Unknown"}
                                    </ThemedText>
                                    <ThemedText style={styles.connectionTitle} numberOfLines={1}>
                                        {connection.profile?.job_title || ""}
                                    </ThemedText>
                                </View>
                            </Pressable>
                        </Animated.View>
                    ))}
                </ScrollView>
            ) : (
                <View style={styles.emptyConnections}>
                    <Users size={32} color="#4b5563" />
                    <ThemedText style={styles.emptyText}>No connections yet</ThemedText>
                    <ThemedText style={styles.emptySubtext}>
                        Scan a QR code to connect with someone
                    </ThemedText>
                </View>
            )}
        </Animated.View>
    );

    const renderNetworkInsights = () => (
        <Animated.View entering={FadeInDown.delay(500)} style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
                <ThemedText style={styles.sectionTitle}>Network Insights</ThemedText>
            </View>

            <View style={styles.insightsGrid}>
                <Pressable
                    style={styles.insightCard}
                    onPress={() => {
                        triggerHaptic();
                        navigation.navigate("NetworkTree");
                    }}
                >
                    <View style={styles.insightCardContent}>
                        <LinearGradient
                            colors={["rgba(99, 102, 241, 0.2)", "rgba(99, 102, 241, 0.05)"]}
                            style={styles.insightIconBg}
                        >
                            <GitBranch size={20} color="#6366f1" />
                        </LinearGradient>
                        <ThemedText style={styles.insightTitle}>Network Map</ThemedText>
                        <ThemedText style={styles.insightDesc}>View connections</ThemedText>
                    </View>
                </Pressable>

                <Pressable style={styles.insightCard}>
                    <View style={styles.insightCardContent}>
                        <LinearGradient
                            colors={["rgba(34, 197, 94, 0.2)", "rgba(34, 197, 94, 0.05)"]}
                            style={styles.insightIconBg}
                        >
                            <TrendingUp size={20} color="#22c55e" />
                        </LinearGradient>
                        <ThemedText style={styles.insightTitle}>This Month</ThemedText>
                        <ThemedText style={styles.insightDesc}>
                            +{recentConnections.length} new
                        </ThemedText>
                    </View>
                </Pressable>
            </View>
        </Animated.View>
    );

    const renderBottomNav = () => {
        const handleCenterPress = () => {
            triggerHaptic();
            // Always go to Scanner for adding connections
            navigation.navigate("Scanner");
        };

        return (
            <View style={[styles.bottomNav, { paddingBottom: Math.max(insets.bottom, 12) }]}>
                {/* Top border line */}
                <View style={styles.navTopLine} />

                <View style={styles.bottomNavContent}>
                    {/* Home */}
                    <Pressable style={styles.navItem} onPress={() => { }}>
                        <Network size={22} color="#6366f1" strokeWidth={2} />
                        <ThemedText style={styles.navLabelActive}>Home</ThemedText>
                    </Pressable>

                    {/* Network */}
                    <Pressable style={styles.navItem} onPress={() => navigation.navigate("Connections")}>
                        <Users size={22} color="#9ca3af" strokeWidth={1.5} />
                        <ThemedText style={styles.navLabel}>Network</ThemedText>
                    </Pressable>

                    {/* Center Button - Scanner for adding connections */}
                    <Pressable
                        style={styles.navItemCenter}
                        onPress={handleCenterPress}
                    >
                        {/* Outer glow ring */}
                        <View style={styles.centerButtonGlow} />
                        <LinearGradient
                            colors={["#6366f1", "#8b5cf6"]}
                            style={styles.navItemCenterButton}
                        >
                            <Scan size={26} color="#FFFFFF" strokeWidth={2} />
                        </LinearGradient>
                    </Pressable>

                    {/* Chat */}
                    <Pressable style={styles.navItem} onPress={() => navigation.navigate("Chat")}>
                        <MessageSquare size={22} color="#9ca3af" strokeWidth={1.5} />
                        <ThemedText style={styles.navLabel}>Chat</ThemedText>
                    </Pressable>

                    {/* Profile (replaced Settings) */}
                    <Pressable style={styles.navItem} onPress={() => navigation.navigate("MyProfile")}>
                        <View style={styles.navProfileAvatar}>
                            {profile?.avatar_url && !avatarError ? (
                                <Image
                                    source={{ uri: profile.avatar_url }}
                                    style={styles.navProfileImage}
                                    resizeMode="cover"
                                />
                            ) : (
                                <ThemedText style={styles.navProfileInitial}>
                                    {profile?.full_name?.charAt(0) || "?"}
                                </ThemedText>
                            )}
                        </View>
                        <ThemedText style={styles.navLabel}>Profile</ThemedText>
                    </Pressable>
                </View>
            </View>
        );
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#0a0a1a", "#050510", "#020208"]}
                style={StyleSheet.absoluteFill}
            />

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 12, paddingBottom: 100 }]}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={onRefresh}
                        tintColor="#6366f1"
                    />
                }
            >
                {/* Inline Greeting - Scrolls with content */}
                <Animated.View entering={FadeIn} style={greetingStyles.container}>
                    <View style={greetingStyles.row}>
                        <View style={greetingStyles.textContainer}>
                            <ThemedText style={greetingStyles.greetingText}>
                                Hello, <ThemedText style={greetingStyles.usernameText}>{profile?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || "there"}</ThemedText>
                            </ThemedText>
                            <ThemedText style={greetingStyles.subGreeting}>Welcome back to Nex</ThemedText>
                        </View>
                        <Pressable
                            style={greetingStyles.notificationButton}
                            onPress={() => {
                                triggerHaptic();
                                navigation.navigate("Notifications");
                            }}
                        >
                            <Ionicons name="notifications-outline" size={22} color="white" />
                            {unreadNotifications > 0 && <View style={greetingStyles.notificationDot} />}
                        </Pressable>
                    </View>
                </Animated.View>

                {renderBusinessCard()}
                {renderQuickActions()}
                {renderRecentConnections()}
                {renderNetworkInsights()}
            </ScrollView>

            {renderBottomNav()}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050510",
    },
    header: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        paddingHorizontal: 20,
        paddingBottom: 16,
    },
    headerLeft: {},
    greeting: {
        fontSize: 24,
        fontWeight: "300",
        color: "#9ca3af",
        letterSpacing: 0.3,
    },
    userName: {
        fontSize: 28,
        fontWeight: "700",
        color: "#FFFFFF",
        marginTop: 2,
        letterSpacing: -0.3,
    },
    subGreeting: {
        fontSize: 14,
        color: "#6b7280",
        marginTop: 4,
    },
    notificationButton: {
        width: 46,
        height: 46,
        borderRadius: 23,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
        marginTop: 6,
    },
    notificationBadge: {
        position: "absolute",
        top: 6,
        right: 6,
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        backgroundColor: "#ef4444",
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 4,
    },
    notificationBadgeText: {
        fontSize: 10,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 20,
    },

    // Business Card - Traditional Premium Style
    businessCardContainer: {
        height: 320,
        marginBottom: 24,
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.25,
        shadowRadius: 20,
        elevation: 15,
    },
    cardPressable: {
        flex: 1,
    },
    cardFace: {
        position: "absolute",
        width: "100%",
        height: "100%",
        borderRadius: 24,
        overflow: "hidden",
        backfaceVisibility: "hidden",
    },
    cardBackFace: {
        // Back face starts rotated
    },
    cardGradient: {
        flex: 1,
        padding: 28,
        justifyContent: "space-between",
    },
    cardHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    brandContainer: {
        flexDirection: "row",
        alignItems: "center",
    },
    brandDot: {
        width: 12,
        height: 12,
        borderRadius: 6,
        backgroundColor: "#6366f1",
        marginRight: 10,
    },
    brandText: {
        fontSize: 16,
        fontWeight: "800",
        color: "#6366f1",
        letterSpacing: 4,
    },
    qrIconSmall: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: "rgba(99, 102, 241, 0.12)",
        alignItems: "center",
        justifyContent: "center",
    },
    cardMainContent: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
        paddingVertical: 16,
    },
    cardAvatar: {
        width: 110,
        height: 110,
        borderRadius: 55,
        borderWidth: 4,
        borderColor: "#6366f1",
    },
    cardAvatarWrapper: {
        width: 110,
        height: 110,
        borderRadius: 55,
        borderWidth: 4,
        borderColor: "#6366f1",
        overflow: "hidden",
    },
    cardAvatarImage: {
        width: "100%",
        height: "100%",
        borderRadius: 51, // Slightly smaller than wrapper to avoid edge artifacts
    },
    cardAvatarPlaceholder: {
        width: 110,
        height: 110,
        borderRadius: 55,
        alignItems: "center",
        justifyContent: "center",
    },
    cardAvatarText: {
        fontSize: 42,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    cardInfo: {
        flex: 1,
        marginLeft: 22,
    },
    cardName: {
        fontSize: 26,
        fontWeight: "800",
        color: "#FFFFFF",
        letterSpacing: -0.5,
    },
    cardHeadline: {
        fontSize: 16,
        color: "#d1d5db",
        marginTop: 6,
        fontWeight: "500",
    },
    cardDetails: {
        marginTop: 14,
        gap: 6,
    },
    cardDetailItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    cardDetailText: {
        fontSize: 14,
        color: "#9ca3af",
        flex: 1,
    },
    cardFooter: {
        borderTopWidth: 1,
        borderTopColor: "rgba(255, 255, 255, 0.12)",
        paddingTop: 18,
    },
    statsRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    statBox: {
        flex: 1,
    },
    statNumber: {
        fontSize: 28,
        fontWeight: "800",
        color: "#FFFFFF",
    },
    statLabel: {
        fontSize: 13,
        color: "#6b7280",
    },
    footerDivider: {
        width: 1,
        height: 32,
        backgroundColor: "rgba(255, 255, 255, 0.15)",
        marginHorizontal: 18,
    },
    viewCardButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: "rgba(99, 102, 241, 0.12)",
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
    },
    viewCardText: {
        fontSize: 14,
        fontWeight: "600",
        color: "#6366f1",
    },
    tapHint: {
        position: "absolute",
        bottom: 5,
        right: 18,
        fontSize: 9,
        color: "#4b5563",
    },

    // QR Container
    qrContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    qrBox: {
        width: 140,
        height: 140,
        borderRadius: 20,
        backgroundColor: "rgba(255, 255, 255, 0.06)",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: "rgba(99, 102, 241, 0.3)",
    },
    qrTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
        marginTop: 16,
    },
    qrSubtitle: {
        fontSize: 14,
        color: "#9ca3af",
        marginTop: 4,
    },

    // Quick Actions
    quickActionsContainer: {
        marginBottom: 28,
    },
    quickActionsGrid: {
        flexDirection: "row",
        justifyContent: "space-between",
    },
    quickActionButton: {
        alignItems: "center",
        width: (width - 50) / 5, // 5 buttons now
    },
    quickActionGradient: {
        width: 52,
        height: 52,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 6,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 5,
    },
    quickActionLabel: {
        fontSize: 11,
        fontWeight: "600",
        color: "#e5e7eb",
        letterSpacing: 0.2,
    },

    // Sections
    sectionContainer: {
        marginBottom: 24,
    },
    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 14,
    },
    sectionTitle: {
        fontSize: 17,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    seeAllText: {
        fontSize: 13,
        fontWeight: "500",
        color: "#6366f1",
    },

    // Connections
    connectionsScroll: {
        paddingRight: 20,
    },
    connectionCard: {
        width: 110,
        marginRight: 10,
        borderRadius: 14,
        overflow: "hidden",
        backgroundColor: "rgba(20, 20, 30, 0.8)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.05)",
    },
    connectionCardContent: {
        padding: 12,
        alignItems: "center",
    },
    connectionAvatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        marginBottom: 8,
        borderWidth: 1.5,
        borderColor: "rgba(99, 102, 241, 0.4)",
    },
    connectionAvatarPlaceholder: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 8,
    },
    connectionAvatarText: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    connectionName: {
        fontSize: 12,
        fontWeight: "600",
        color: "#FFFFFF",
        textAlign: "center",
    },
    connectionTitle: {
        fontSize: 10,
        color: "#6b7280",
        textAlign: "center",
        marginTop: 2,
    },
    emptyConnections: {
        alignItems: "center",
        padding: 28,
        backgroundColor: "rgba(20, 20, 30, 0.5)",
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.05)",
    },
    emptyText: {
        fontSize: 14,
        fontWeight: "600",
        color: "#d1d5db",
        marginTop: 12,
    },
    emptySubtext: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 3,
        textAlign: "center",
    },

    // Insights
    insightsGrid: {
        flexDirection: "row",
        gap: 10,
    },
    insightCard: {
        flex: 1,
        borderRadius: 14,
        overflow: "hidden",
        backgroundColor: "rgba(20, 20, 30, 0.8)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.05)",
    },
    insightCardContent: {
        padding: 14,
        alignItems: "center",
    },
    insightIconBg: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 10,
    },
    insightTitle: {
        fontSize: 13,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    insightDesc: {
        fontSize: 11,
        color: "#6b7280",
        marginTop: 3,
    },

    // Bottom Nav - Fixed position, clean design
    bottomNav: {
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: "#0f0f1a",
    },
    navTopLine: {
        height: 1,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
    },
    bottomNavContent: {
        flexDirection: "row",
        alignItems: "flex-end",
        justifyContent: "space-around",
        paddingTop: 12,
        paddingHorizontal: 12,
    },
    navItem: {
        alignItems: "center",
        paddingVertical: 4,
        minWidth: 60,
    },
    navLabel: {
        fontSize: 11,
        color: "#9ca3af",
        marginTop: 5,
        fontWeight: "500",
    },
    navLabelActive: {
        fontSize: 11,
        color: "#6366f1",
        marginTop: 5,
        fontWeight: "600",
    },
    navItemCenter: {
        alignItems: "center",
        justifyContent: "center",
        marginTop: -30,
    },
    centerButtonGlow: {
        position: "absolute",
        width: 72,
        height: 72,
        borderRadius: 36,
        backgroundColor: "rgba(99, 102, 241, 0.25)",
    },
    navItemCenterButton: {
        width: 60,
        height: 60,
        borderRadius: 30,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.45,
        shadowRadius: 12,
        elevation: 8,
    },
    centerButtonGlowManager: {
        backgroundColor: "rgba(245, 158, 11, 0.25)",
    },
    managerLabel: {
        fontSize: 10,
        color: "#f59e0b",
        marginTop: 4,
        fontWeight: "600",
    },

    // Profile Avatar in Nav
    navProfileAvatar: {
        width: 26,
        height: 26,
        borderRadius: 13,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: "rgba(99, 102, 241, 0.5)",
        overflow: "hidden",
    },
    navProfileImage: {
        width: "100%",
        height: "100%",
        borderRadius: 13,
    },
    navProfileInitial: {
        fontSize: 11,
        fontWeight: "700",
        color: "#FFFFFF",
    },
});
