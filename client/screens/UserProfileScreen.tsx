/**
 * UserProfileScreen.tsx
 * 
 * PREMIUM PROFILE VIEWER V2
 * Refactored for Robust Identity Management & Bidirectional Connections.
 */

import React, { useState, useEffect, useCallback } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    Dimensions,
    Platform,
    Linking,
    Alert,
    Share,
    ActivityIndicator,
    Text,
    Image,
} from "react-native";
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeInDown,
    useSharedValue,
    useAnimatedStyle,
    useAnimatedScrollHandler,
    withRepeat,
    withTiming,
    withSequence,
    interpolate,
    Extrapolation,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    MessageSquare,
    Link as LinkIcon,
    MapPin,
    Linkedin,
    Globe,
    Github,
    Twitter,
    X,
    UserPlus,
    UserMinus,
    Check,
    Clock,
    Users,
    Calendar,
    TrendingUp,
    Shield,
    Heart,
    Instagram,
    MoreVertical,
    Copy,
    Briefcase,
    ExternalLink,
    Plus,
} from "lucide-react-native";

import { ThemedText } from "@/components/ThemedText";
import ConnectionSuccessModal from "@/components/ConnectionSuccessModal";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import NetworkService from "@/lib/NetworkService";
import { ConnectionStatus, Profile } from "@/types/nex";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const HEADER_MAX_HEIGHT = 280;
const HEADER_MIN_HEIGHT = 100;
const HEADER_SCROLL_DISTANCE = HEADER_MAX_HEIGHT - HEADER_MIN_HEIGHT;

// ============================================
// COMPONENT
// ============================================

export default function UserProfileScreen({ navigation, route }: any) {
    const { id: paramId } = route.params || {};
    const insets = useSafeAreaInsets();
    const { user: currentUser } = useAuth();

    // 1. STRICT ID SEPARATION
    const currentUserId = currentUser?.id;
    // Fallback to current user if no param provided (Viewing own profile)
    const profileId = paramId || currentUserId;
    const isOwnProfile = currentUserId === profileId;

    // State
    const [profile, setProfile] = useState<Profile | null>(null);
    const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("none");
    const [isLoading, setIsLoading] = useState(true);
    const [isActionLoading, setIsActionLoading] = useState(false);
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [portfolioItems, setPortfolioItems] = useState<any[]>([]);

    // Dynamic Stats
    const [stats, setStats] = useState({
        connections: 0,
        events: 0,
        trustScore: 85
    });

    // Animation Values
    const scrollY = useSharedValue(0);
    const pulseScale = useSharedValue(1);

    // ============================================
    // INITIALIZATION
    // ============================================

    useEffect(() => {
        console.log(`[UserProfile:Mount] Viewer: ${currentUserId} -> Target: ${profileId}`);
        if (!currentUserId) return;

        loadProfileData();

        // Pulsing animation for connect button
        pulseScale.value = withRepeat(
            withSequence(
                withTiming(1.02, { duration: 1000 }),
                withTiming(1, { duration: 1000 })
            ),
            -1,
            true
        );
    }, [profileId, currentUserId]);

    const loadProfileData = async () => {
        setIsLoading(true);
        try {
            // A. Fetch Profile
            const profileData = await NetworkService.getUserProfile(profileId);
            setProfile(profileData);

            if (profileData) {
                // Determine Trust Score (Simple algo)
                let score = 50;
                if (profileData.avatar_url) score += 10;
                if (profileData.bio) score += 10;
                if (profileData.linkedin_url) score += 10;
                if (profileData.nex_id) score += 5;
                setStats(prev => ({ ...prev, trustScore: Math.min(score, 100) }));
            }

            // B. Check Connection Status (Only if strictly NOT me)
            if (!isOwnProfile && currentUserId) {
                const statusResult = await NetworkService.checkConnectionStatus(currentUserId, profileId);
                console.log(`[Connection:Check] Result:`, statusResult);
                setConnectionStatus(statusResult.status);
            }

        } catch (e) {
            console.error("Error loading profile:", e);
            Alert.alert("Error", "Could not load profile.");
        } finally {
            setIsLoading(false);
        }

        // C. Fetch Portfolio Items
        try {
            const { data } = await supabase.rpc('get_user_portfolio', {
                p_user_id: profileId,
            });
            if (data?.success) {
                setPortfolioItems(data.items || []);
            }
        } catch (e) {
            console.log('Error fetching portfolio:', e);
        }
    };

    // ============================================
    // HANDLERS
    // ============================================

    const handleConnect = async () => {
        if (!currentUserId || isOwnProfile) return;

        triggerHaptic("medium");
        // Optimistic Update
        const previousStatus = connectionStatus;
        setConnectionStatus("request_sent");

        const result = await NetworkService.sendConnectionRequest(profileId);

        if (!result.success) {
            setConnectionStatus(previousStatus); // Revert
            Alert.alert("Notice", result.message);
        } else {
            triggerHaptic("success");
            // If auto-accepted (e.g. they already invited), status might need update
            if (result.message.includes("connected")) {
                setConnectionStatus("connected");
                setShowSuccessModal(true);
            }
        }
    };

    const handleAccept = async () => {
        triggerHaptic("medium");
        const previousStatus = connectionStatus;
        setConnectionStatus("connected"); // Optimistic

        const result = await NetworkService.acceptRequest(profileId);

        if (result.success) {
            triggerHaptic("success");
            setShowSuccessModal(true);
        } else {
            setConnectionStatus(previousStatus);
            Alert.alert("Error", "Failed to accept.");
        }
    };

    const handleDisconnect = () => {
        Alert.alert(
            "Disconnect",
            `Remove connection with ${profile?.full_name}?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Disconnect",
                    style: "destructive",
                    onPress: async () => {
                        triggerHaptic("medium");
                        setConnectionStatus("none");
                        await NetworkService.disconnectUser(profileId);
                    }
                }
            ]
        );
    };

    const handleCancelRequest = async () => {
        triggerHaptic("light");
        setConnectionStatus("none");
        await NetworkService.cancelRequest(profileId);
    };

    const triggerHaptic = (type: "light" | "medium" | "success" = "light") => {
        if (Platform.OS === 'web') return;
        if (type === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        else if (type === "medium") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    };

    const handleCopyId = async (id: string) => {
        await Clipboard.setStringAsync(id);
        triggerHaptic("success");
        Alert.alert("Copied!", "NEX ID copied to clipboard.");
    };

    const openLink = (url?: string) => {
        if (!url) return;
        Linking.openURL(url.startsWith("http") ? url : `https://${url}`);
    };

    // ============================================
    // RENDERERS
    // ============================================

    // Animated Styles
    const scrollHandler = useAnimatedScrollHandler({
        onScroll: (event) => { scrollY.value = event.contentOffset.y; }
    });

    const headerStyle = useAnimatedStyle(() => ({
        height: interpolate(scrollY.value, [0, HEADER_SCROLL_DISTANCE], [HEADER_MAX_HEIGHT, HEADER_MIN_HEIGHT], Extrapolation.CLAMP),
    }));

    const avatarStyle = useAnimatedStyle(() => ({
        transform: [
            { scale: interpolate(scrollY.value, [0, HEADER_SCROLL_DISTANCE], [1, 0.6], Extrapolation.CLAMP) },
            { translateY: interpolate(scrollY.value, [0, HEADER_SCROLL_DISTANCE], [0, -40], Extrapolation.CLAMP) }
        ]
    }));

    if (isLoading && !profile) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#6366f1" />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <LinearGradient colors={["#0f172a", "#1e1b4b"]} style={StyleSheet.absoluteFill} />

            {/* PARALLAX HEADER */}
            <Animated.View style={[styles.header, headerStyle]}>
                {profile?.avatar_url && (
                    <Image
                        key={`${profile.avatar_url}-blur`}
                        source={{ uri: profile.avatar_url }}
                        style={StyleSheet.absoluteFill}
                        resizeMode="cover"
                        blurRadius={10}
                    />
                )}
                <View style={styles.headerOverlay} />
                <View style={[styles.headerTop, { paddingTop: insets.top }]}>
                    <Pressable onPress={() => navigation.goBack()} style={styles.iconButton}>
                        <ArrowLeft color="white" size={24} />
                    </Pressable>
                    <Pressable style={styles.iconButton}>
                        <MoreVertical color="white" size={24} />
                    </Pressable>
                </View>
            </Animated.View>

            {/* SCROLL CONTENT */}
            <Animated.ScrollView
                onScroll={scrollHandler}
                scrollEventThrottle={16}
                contentContainerStyle={{ paddingTop: HEADER_MAX_HEIGHT - 60, paddingBottom: 100 }}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.content}>

                    {/* AVATAR & INFO */}
                    <View style={styles.profileHeader}>
                        <Animated.View style={[styles.avatarContainer, avatarStyle]}>
                            {profile?.avatar_url ? (
                                <Image
                                    key={profile.avatar_url}
                                    source={{ uri: profile.avatar_url }}
                                    style={styles.avatar}
                                    resizeMode="cover"
                                />
                            ) : (
                                <View style={[styles.avatar, styles.placeholderAvatar]}>
                                    <Text style={styles.initials}>{profile?.full_name?.charAt(0)}</Text>
                                </View>
                            )}
                        </Animated.View>

                        <ThemedText style={styles.name}>{profile?.full_name}</ThemedText>
                        <ThemedText style={styles.headline}>{profile?.headline || profile?.job_title || "Digital Professional"}</ThemedText>

                        {/* PREMIUM ID BADGE */}
                        <Pressable
                            onPress={() => handleCopyId(profile?.nex_id || profile?.id || "")}
                            style={styles.prominentIdTag}
                        >
                            <LinearGradient
                                colors={["rgba(99, 102, 241, 0.2)", "rgba(139, 92, 246, 0.2)"]}
                                style={StyleSheet.absoluteFill}
                                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                            />
                            <View style={styles.idIconContainer}>
                                <Shield size={14} color="#a5b4fc" fill="#4f46e5" />
                            </View>
                            <View style={styles.idTextContainer}>
                                <ThemedText style={styles.idLabel}>NEX ID</ThemedText>
                                <ThemedText style={styles.prominentIdText}>
                                    {profile?.nex_id || (profile?.id ? `UUID-${profile.id.substring(0, 8)}` : "Generating...")}
                                </ThemedText>
                            </View>
                            <View style={styles.copyIconContainer}>
                                <Copy size={14} color="#94a3b8" />
                            </View>
                        </Pressable>
                        {profile?.company_name && (
                            <ThemedText style={styles.company}>@ {profile.company_name}</ThemedText>
                        )}

                        {/* SMART ACTION BUTTON */}
                        {!isOwnProfile && (
                            <View style={styles.actionRow}>
                                {connectionStatus === 'none' && (
                                    <Pressable onPress={handleConnect} style={styles.primaryButton}>
                                        <LinearGradient
                                            colors={["#6366f1", "#8b5cf6"]}
                                            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                                            style={styles.gradientButton}
                                        >
                                            <UserPlus size={18} color="white" />
                                            <Text style={styles.buttonText}>Connect</Text>
                                        </LinearGradient>
                                    </Pressable>
                                )}

                                {connectionStatus === 'request_sent' && (
                                    <Pressable onPress={handleCancelRequest} style={styles.secondaryButton}>
                                        <Clock size={16} color="#94a3b8" />
                                        <Text style={[styles.buttonText, { color: '#94a3b8' }]}>Requested</Text>
                                    </Pressable>
                                )}

                                {connectionStatus === 'request_received' && (
                                    <View style={{ flexDirection: 'row', gap: 10 }}>
                                        <Pressable onPress={handleAccept} style={[styles.primaryButton, { flex: 1 }]}>
                                            <LinearGradient colors={["#22c55e", "#16a34a"]} style={styles.gradientButton}>
                                                <Check size={18} color="white" />
                                                <Text style={styles.buttonText}>Accept</Text>
                                            </LinearGradient>
                                        </Pressable>
                                        <Pressable onPress={handleCancelRequest} style={[styles.secondaryButton, { width: 50 }]}>
                                            <X size={20} color="#ef4444" />
                                        </Pressable>
                                    </View>
                                )}

                                {connectionStatus === 'connected' && (
                                    <View style={{ flexDirection: 'row', gap: 10 }}>
                                        <Pressable style={[styles.primaryButton, { flex: 1 }]}>
                                            <LinearGradient colors={["#3b82f6", "#2563eb"]} style={styles.gradientButton}>
                                                <MessageSquare size={18} color="white" />
                                                <Text style={styles.buttonText}>Message</Text>
                                            </LinearGradient>
                                        </Pressable>
                                        <Pressable onPress={handleDisconnect} style={[styles.secondaryButton, { width: 50 }]}>
                                            <UserMinus size={20} color="#ef4444" />
                                        </Pressable>
                                    </View>
                                )}
                            </View>
                        )}

                        {isOwnProfile && (
                            <Pressable
                                onPress={() => navigation.navigate("EditProfile")}
                                style={styles.secondaryButton}
                            >
                                <Text style={[styles.buttonText, { color: 'white' }]}>Edit Profile</Text>
                            </Pressable>
                        )}
                    </View>

                    {/* STATS */}
                    <Animated.View entering={FadeInDown.delay(100)} style={styles.statsContainer}>
                        <BlurView intensity={20} tint="light" style={styles.statCard}>
                            <Users size={20} color="#6366f1" />
                            <Text style={styles.statValue}>{stats.connections}</Text>
                            <Text style={styles.statLabel}>Connections</Text>
                        </BlurView>
                        <BlurView intensity={20} tint="light" style={styles.statCard}>
                            <Shield size={20} color="#f59e0b" />
                            <Text style={styles.statValue}>{stats.trustScore}%</Text>
                            <Text style={styles.statLabel}>Trust Score</Text>
                        </BlurView>
                    </Animated.View>

                    {/* ABOUT */}
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>About</Text>
                        <Text style={styles.bioText}>{profile?.bio || "No bio added yet."}</Text>
                    </View>

                    {/* PORTFOLIO / WORK */}
                    {(portfolioItems.length > 0 || isOwnProfile) && (
                        <View style={styles.section}>
                            <View style={styles.sectionHeader}>
                                <Text style={styles.sectionTitle}>Work</Text>
                                {isOwnProfile && (
                                    <Pressable
                                        onPress={() => navigation.navigate("AddWork")}
                                        style={styles.addWorkButton}
                                    >
                                        <Plus size={16} color="#6366f1" />
                                        <Text style={styles.addWorkText}>Add</Text>
                                    </Pressable>
                                )}
                            </View>

                            {portfolioItems.length > 0 ? (
                                <View style={styles.portfolioGrid}>
                                    {portfolioItems.slice(0, 6).map((item, index) => {
                                        const hasMultipleImages = item.additional_images && item.additional_images.length > 0;
                                        const totalImages = 1 + (item.additional_images?.length || 0);

                                        return (
                                            <Pressable
                                                key={item.id}
                                                style={styles.portfolioItem}
                                                onPress={() => {
                                                    triggerHaptic();
                                                    navigation.navigate("WorkDetail", { item });
                                                }}
                                            >
                                                {item.image_url ? (
                                                    <Image
                                                        source={{ uri: item.image_url }}
                                                        style={styles.portfolioImage}
                                                        resizeMode="cover"
                                                    />
                                                ) : (
                                                    <View style={styles.portfolioPlaceholder}>
                                                        <Briefcase size={24} color="#6366f1" />
                                                    </View>
                                                )}

                                                {/* Multiple images badge */}
                                                {hasMultipleImages && (
                                                    <View style={styles.multiImageBadge}>
                                                        <Text style={styles.multiImageBadgeText}>
                                                            +{totalImages}
                                                        </Text>
                                                    </View>
                                                )}

                                                <View style={styles.portfolioOverlay}>
                                                    <Text style={styles.portfolioTitle} numberOfLines={1}>
                                                        {item.title || 'Untitled'}
                                                    </Text>
                                                    {item.link_url && (
                                                        <ExternalLink size={12} color="#FFFFFF" />
                                                    )}
                                                </View>
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            ) : isOwnProfile ? (
                                <Pressable
                                    onPress={() => navigation.navigate("AddWork")}
                                    style={styles.emptyPortfolio}
                                >
                                    <LinearGradient
                                        colors={['rgba(99, 102, 241, 0.1)', 'rgba(168, 85, 247, 0.1)']}
                                        style={styles.emptyPortfolioGradient}
                                    >
                                        <View style={styles.emptyPortfolioIcon}>
                                            <Plus size={28} color="#a78bfa" />
                                        </View>
                                        <Text style={styles.emptyPortfolioText}>Showcase Your Work</Text>
                                        <Text style={styles.emptyPortfolioSubtext}>
                                            Add projects, photos, and links to stand out
                                        </Text>
                                        <View style={styles.emptyPortfolioCta}>
                                            <Text style={styles.emptyPortfolioCtaText}>Add Your First Work</Text>
                                        </View>
                                    </LinearGradient>
                                </Pressable>
                            ) : null}
                        </View>
                    )}

                    {/* LINKS */}
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Links</Text>
                        <View style={styles.linksRow}>
                            {profile?.linkedin_url && (
                                <Pressable onPress={() => openLink(profile.linkedin_url)} style={styles.linkButton}>
                                    <Linkedin size={20} color="#0077b5" />
                                </Pressable>
                            )}
                            {profile?.github_url && (
                                <Pressable onPress={() => openLink(profile.github_url)} style={styles.linkButton}>
                                    <Github size={20} color="white" />
                                </Pressable>
                            )}
                            {profile?.twitter_url && (
                                <Pressable onPress={() => openLink(profile.twitter_url)} style={styles.linkButton}>
                                    <Twitter size={20} color="#1DA1F2" />
                                </Pressable>
                            )}
                            {profile?.website_url && (
                                <Pressable onPress={() => openLink(profile.website_url)} style={styles.linkButton}>
                                    <Globe size={20} color="#10b981" />
                                </Pressable>
                            )}
                        </View>
                    </View>
                </View>
            </Animated.ScrollView>

            <ConnectionSuccessModal
                visible={showSuccessModal}
                onDismiss={() => setShowSuccessModal(false)}
                connectedUserName={profile?.full_name || "User"}
                connectedUserAvatar={profile?.avatar_url}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0f172a' },
    centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },
    header: { position: 'absolute', top: 0, left: 0, right: 0, width: '100%', zIndex: 10 },
    headerOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.3)' },
    headerTop: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20 },
    iconButton: { padding: 8, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.1)' },
    content: { alignItems: 'center' },
    profileHeader: { alignItems: 'center', width: '100%', paddingHorizontal: 20, marginBottom: 20 },
    avatarContainer: { marginTop: -60, marginBottom: 15, position: 'relative' },
    avatar: { width: 120, height: 120, borderRadius: 60, borderWidth: 4, borderColor: '#1e1b4b' },
    placeholderAvatar: { backgroundColor: '#334155', justifyContent: 'center', alignItems: 'center' },
    initials: { fontSize: 40, color: 'white', fontWeight: 'bold' },
    nexIdTag: {
        position: 'absolute', bottom: 0, right: 0,
        backgroundColor: '#1e293b', paddingHorizontal: 8, paddingVertical: 4,
        borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 4,
        borderWidth: 1, borderColor: '#334155'
    },
    nexIdText: { color: '#cbd5e1', fontSize: 10, fontWeight: 'bold' },
    name: { fontSize: 24, fontWeight: 'bold', color: 'white', marginBottom: 4 },
    headline: { fontSize: 16, color: '#94a3b8', textAlign: 'center', marginBottom: 4 },
    company: { fontSize: 14, color: '#6366f1', fontWeight: 'bold', marginBottom: 20 },

    actionRow: { flexDirection: 'row', width: '100%', maxWidth: 300, gap: 10, marginTop: 10 },
    primaryButton: { flex: 1, borderRadius: 12, overflow: 'hidden', height: 44 },
    gradientButton: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
    secondaryButton: {
        flex: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: '#334155',
        justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 8
    },
    buttonText: { fontSize: 16, fontWeight: '600', color: 'white' },

    statsContainer: { flexDirection: 'row', gap: 15, marginBottom: 25 },
    statCard: {
        padding: 15, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.05)',
        alignItems: 'center', width: 110, overflow: 'hidden'
    },
    statValue: { fontSize: 20, fontWeight: 'bold', color: 'white', marginTop: 5 },
    statLabel: { fontSize: 12, color: '#94a3b8' },

    section: { width: '100%', paddingHorizontal: 25, marginBottom: 25 },
    sectionTitle: { fontSize: 18, fontWeight: 'bold', color: 'white', marginBottom: 10 },
    bioText: { fontSize: 15, color: '#cbd5e1', lineHeight: 22 },
    linksRow: { flexDirection: 'row', gap: 15 },
    linkButton: {
        width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.1)',
        justifyContent: 'center', alignItems: 'center'
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    addWorkButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: 'rgba(99, 102, 241, 0.15)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
    },
    addWorkText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#6366f1',
    },
    portfolioGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    portfolioItem: {
        width: (SCREEN_WIDTH - 70) / 3,
        height: (SCREEN_WIDTH - 70) / 3,
        borderRadius: 12,
        overflow: 'hidden',
        backgroundColor: 'rgba(255,255,255,0.05)',
    },
    portfolioImage: {
        width: '100%',
        height: '100%',
    },
    portfolioPlaceholder: {
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(99, 102, 241, 0.1)',
    },
    multiImageBadge: {
        position: 'absolute',
        top: 6,
        right: 6,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 8,
    },
    multiImageBadgeText: {
        fontSize: 10,
        fontWeight: '700',
        color: '#FFFFFF',
    },
    portfolioOverlay: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'rgba(0,0,0,0.6)',
        paddingHorizontal: 6,
        paddingVertical: 4,
    },
    portfolioTitle: {
        flex: 1,
        fontSize: 10,
        color: 'white',
        fontWeight: '500',
    },
    emptyPortfolio: {
        borderRadius: 20,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(99, 102, 241, 0.2)',
    },
    emptyPortfolioGradient: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 48,
        paddingHorizontal: 32,
    },
    emptyPortfolioIcon: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: 'rgba(167, 139, 250, 0.15)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    emptyPortfolioText: {
        fontSize: 18,
        fontWeight: '700',
        color: '#e5e7eb',
        marginTop: 4,
    },
    emptyPortfolioSubtext: {
        fontSize: 14,
        color: '#9ca3af',
        marginTop: 8,
        textAlign: 'center',
    },
    emptyPortfolioCta: {
        marginTop: 20,
        paddingHorizontal: 24,
        paddingVertical: 12,
        backgroundColor: 'rgba(99, 102, 241, 0.2)',
        borderRadius: 24,
        borderWidth: 1,
        borderColor: 'rgba(99, 102, 241, 0.4)',
    },
    emptyPortfolioCtaText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#a78bfa',
    },
    prominentIdTag: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 20,
        gap: 12,
        marginBottom: 16,
        alignSelf: 'center',
        overflow: 'hidden',
        minWidth: 200,
        backgroundColor: 'rgba(99, 102, 241, 0.1)',
        borderWidth: 1,
        borderColor: 'rgba(99, 102, 241, 0.3)',
    },
    idIconContainer: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: 'rgba(99, 102, 241, 0.2)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    idTextContainer: {
        flex: 1,
        alignItems: 'center',
    },
    idLabel: {
        fontSize: 10,
        color: '#a5b4fc',
        fontWeight: '600',
        letterSpacing: 1.5,
        marginBottom: 2,
    },
    prominentIdText: {
        fontSize: 14,
        color: 'white',
        fontWeight: 'bold',
        fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
        letterSpacing: 1,
    },
    copyIconContainer: {
        opacity: 0.7,
    }
});
