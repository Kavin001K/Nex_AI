/**
 * MyProfileScreen.tsx
 * 
 * PREMIUM PERSONAL PROFILE V3
 * Features:
 * - Mesh gradient header background
 * - Holographic NEX ID card with flip animation (tap to reveal QR)
 * - Verified badge for high trust score
 * - Skills/tags horizontal scroll
 * - Trust score breakdown popup
 * - Social badges row
 * - Animated trust score ring
 * - Parallax scroll effect
 * - Share button in header
 * - Premium glassmorphism throughout
 */

import React, { useState, useCallback, useRef, useEffect } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    Dimensions,
    Platform,
    Linking,
    Alert,
    Share,
    ActivityIndicator,
    Image,
    Modal,
    RefreshControl,
    ScrollView,
} from "react-native";
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
    FadeInRight,
    SlideInUp,
    useSharedValue,
    useAnimatedStyle,
    useAnimatedScrollHandler,
    withSpring,
    withTiming,
    withRepeat,
    withSequence,
    withDelay,
    interpolate,
    Extrapolation,
    Easing,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import {
    ArrowLeft,
    MapPin,
    Linkedin,
    Globe,
    Github,
    Twitter,
    Users,
    Shield,
    MoreVertical,
    Copy,
    Briefcase,
    ExternalLink,
    Plus,
    Settings,
    Edit,
    QrCode,
    Share2,
    Bell,
    HelpCircle,
    LogOut,
    ChevronRight,
    Crown,
    Sparkles,
    Calendar,
    Building2,
    CheckCircle2,
    BadgeCheck,
    Mail,
    Phone,
    Link as LinkIcon,
    X,
    Check,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from "react-native-svg";
import QRCode from "react-native-qrcode-svg";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
const HEADER_MAX_HEIGHT = 340;
const HEADER_MIN_HEIGHT = 100;
const HEADER_SCROLL_DISTANCE = HEADER_MAX_HEIGHT - HEADER_MIN_HEIGHT;

interface MyProfileScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface Profile {
    id: string;
    nex_id?: string;
    full_name: string;
    headline: string;
    bio: string;
    job_title: string;
    company_name: string;
    city: string;
    country: string;
    avatar_url: string | null;
    linkedin_url: string;
    website_url: string;
    twitter_url: string;
    github_url: string;
    phone: string;
    email: string;
    professional_category: string;
    skills: string[];
    is_premium: boolean;
    banner_url: string | null;
}

interface TrustScoreBreakdown {
    label: string;
    points: number;
    earned: boolean;
    icon: any;
}

export default function MyProfileScreen({ navigation }: MyProfileScreenProps) {
    const insets = useSafeAreaInsets();
    const { user, signOut } = useAuth();

    const [profile, setProfile] = useState<Profile | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [showMenu, setShowMenu] = useState(false);
    const [portfolioItems, setPortfolioItems] = useState<any[]>([]);
    const [avatarError, setAvatarError] = useState(false);
    const [cardFlipped, setCardFlipped] = useState(false);
    const [showTrustBreakdown, setShowTrustBreakdown] = useState(false);
    const [copiedToast, setCopiedToast] = useState(false);

    // Stats
    const [stats, setStats] = useState({
        connections: 0,
        events: 0,
        trustScore: 0,
    });

    // Trust Score Breakdown
    const [trustBreakdown, setTrustBreakdown] = useState<TrustScoreBreakdown[]>([]);

    // Animation Values
    const scrollY = useSharedValue(0);
    const cardRotation = useSharedValue(0);
    const shimmerPosition = useSharedValue(-1);

    // Default banner image
    const DEFAULT_BANNER = Image.resolveAssetSource(require('@/assets/images/default_banner.png')).uri;

    // Load profile on focus
    useFocusEffect(
        useCallback(() => {
            if (user) {
                loadProfileData();
            }
        }, [user])
    );

    // Start shimmer animation
    useEffect(() => {
        shimmerPosition.value = withRepeat(
            withTiming(1, { duration: 2500, easing: Easing.inOut(Easing.ease) }),
            -1,
            false
        );
    }, []);

    const loadProfileData = async () => {
        if (!user) return;

        try {
            // Fetch Profile
            const { data: profileData } = await supabase
                .from("profiles")
                .select("*")
                .eq("id", user.id)
                .single();

            if (profileData) {
                setProfile(profileData);
                setAvatarError(false);

                // Calculate Trust Score with breakdown
                const breakdown: TrustScoreBreakdown[] = [
                    { label: "Profile Photo", points: 15, earned: !!profileData.avatar_url, icon: Users },
                    { label: "Bio Added", points: 15, earned: !!profileData.bio, icon: Edit },
                    { label: "LinkedIn Connected", points: 15, earned: !!profileData.linkedin_url, icon: Linkedin },
                    { label: "NEX ID Generated", points: 10, earned: !!profileData.nex_id, icon: Shield },
                    { label: "Headline Set", points: 10, earned: !!profileData.headline, icon: Briefcase },
                    { label: "Company Added", points: 10, earned: !!profileData.company_name, icon: Building2 },
                    { label: "Skills Added", points: 10, earned: (profileData.skills?.length || 0) > 0, icon: Sparkles },
                    { label: "Email Verified", points: 15, earned: true, icon: Mail }, // Assuming email is always verified
                ];

                const score = breakdown.reduce((acc, item) => acc + (item.earned ? item.points : 0), 0);
                setTrustBreakdown(breakdown);
                setStats(prev => ({ ...prev, trustScore: Math.min(score, 100) }));
            }

            // Fetch Connection Count
            const { count: connectionCount } = await supabase
                .from("connections")
                .select("*", { count: "exact", head: true })
                .eq("user_id", user.id);

            // Fetch Events Count
            const { count: eventsCount } = await supabase
                .from("event_registrations")
                .select("*", { count: "exact", head: true })
                .eq("user_id", user.id);

            setStats(prev => ({
                ...prev,
                connections: connectionCount || 0,
                events: eventsCount || 0,
            }));

            // Fetch Portfolio Items
            try {
                const { data } = await supabase.rpc('get_user_portfolio', { p_user_id: user.id });
                if (data?.success) setPortfolioItems(data.items || []);
            } catch (e) {
                console.log('Portfolio fetch error:', e);
            }

        } catch (e) {
            console.error("Error loading profile:", e);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    };

    const onRefresh = async () => {
        setIsRefreshing(true);
        await loadProfileData();
    };

    const triggerHaptic = (type: "light" | "medium" | "success" = "light") => {
        if (Platform.OS === 'web') return;
        try {
            if (type === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            else if (type === "medium") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const handleCopyId = async () => {
        const idToCopy = profile?.nex_id || profile?.id || "";
        await Clipboard.setStringAsync(idToCopy);
        triggerHaptic("success");
        setCopiedToast(true);
        setTimeout(() => setCopiedToast(false), 2000);
    };

    const handleFlipCard = () => {
        triggerHaptic("medium");
        const newFlipped = !cardFlipped;
        setCardFlipped(newFlipped);
        cardRotation.value = withSpring(newFlipped ? 180 : 0, { damping: 15, stiffness: 100 });
    };

    const handleShareProfile = async () => {
        triggerHaptic();
        try {
            await Share.share({
                message: `Connect with ${profile?.full_name || "me"} on NEX! ID: ${profile?.nex_id || profile?.id}`,
                title: "Share Profile",
            });
        } catch (e) {
            console.log("Share error:", e);
        }
        setShowMenu(false);
    };

    const handleSignOut = () => {
        setShowMenu(false);
        Alert.alert("Sign Out", "Are you sure you want to sign out?", [
            { text: "Cancel", style: "cancel" },
            { text: "Sign Out", style: "destructive", onPress: async () => await signOut() },
        ]);
    };

    const openLink = (url?: string) => {
        if (!url) return;
        triggerHaptic();
        Linking.openURL(url.startsWith("http") ? url : `https://${url}`);
    };

    // Animated Styles
    const scrollHandler = useAnimatedScrollHandler({
        onScroll: (event) => { scrollY.value = event.contentOffset.y; }
    });

    const headerStyle = useAnimatedStyle(() => ({
        height: interpolate(
            scrollY.value,
            [0, HEADER_SCROLL_DISTANCE],
            [HEADER_MAX_HEIGHT, HEADER_MIN_HEIGHT],
            Extrapolation.CLAMP
        ),
    }));

    const headerOpacity = useAnimatedStyle(() => ({
        opacity: interpolate(scrollY.value, [0, HEADER_SCROLL_DISTANCE / 2], [1, 0], Extrapolation.CLAMP),
    }));

    const avatarStyle = useAnimatedStyle(() => ({
        transform: [
            { scale: interpolate(scrollY.value, [0, HEADER_SCROLL_DISTANCE], [1, 0.5], Extrapolation.CLAMP) },
            { translateY: interpolate(scrollY.value, [0, HEADER_SCROLL_DISTANCE], [0, 40], Extrapolation.CLAMP) }
        ],
        opacity: interpolate(scrollY.value, [0, HEADER_SCROLL_DISTANCE * 0.7], [1, 0.4], Extrapolation.CLAMP),
    }));

    const compactHeaderStyle = useAnimatedStyle(() => ({
        opacity: interpolate(scrollY.value, [HEADER_SCROLL_DISTANCE * 0.6, HEADER_SCROLL_DISTANCE], [0, 1], Extrapolation.CLAMP),
    }));

    // Card flip animation
    const cardFrontStyle = useAnimatedStyle(() => ({
        transform: [{ perspective: 1000 }, { rotateY: `${cardRotation.value}deg` }],
        backfaceVisibility: 'hidden',
        opacity: interpolate(cardRotation.value, [0, 90], [1, 0], Extrapolation.CLAMP),
    }));

    const cardBackStyle = useAnimatedStyle(() => ({
        transform: [{ perspective: 1000 }, { rotateY: `${cardRotation.value - 180}deg` }],
        backfaceVisibility: 'hidden',
        opacity: interpolate(cardRotation.value, [90, 180], [0, 1], Extrapolation.CLAMP),
    }));

    // Shimmer animation
    const shimmerStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: interpolate(shimmerPosition.value, [-1, 1], [-200, SCREEN_WIDTH + 200]) }],
    }));

    // Is verified (trust score >= 80)
    const isVerified = stats.trustScore >= 80;

    // Menu Items
    const menuItems = [
        { icon: Edit, label: "Edit Profile", onPress: () => { setShowMenu(false); navigation.navigate("EditProfile"); } },
        { icon: QrCode, label: "My Card", onPress: () => { setShowMenu(false); navigation.navigate("MyCard"); } },
        { icon: Share2, label: "Share Profile", onPress: handleShareProfile },
        { icon: Bell, label: "Notifications", onPress: () => { setShowMenu(false); navigation.navigate("NotificationSettings"); } },
        { icon: Settings, label: "Settings", onPress: () => { setShowMenu(false); navigation.navigate("Settings"); }, divider: true },
        { icon: HelpCircle, label: "Help Center", onPress: () => { setShowMenu(false); navigation.navigate("HelpCenter"); } },
        { icon: LogOut, label: "Sign Out", onPress: handleSignOut, danger: true },
    ];

    // Social links
    const socialLinks = [
        { url: profile?.linkedin_url, icon: Linkedin, color: "#0077b5", label: "LinkedIn" },
        { url: profile?.github_url, icon: Github, color: "#FFFFFF", label: "GitHub" },
        { url: profile?.twitter_url, icon: Twitter, color: "#1DA1F2", label: "Twitter" },
        { url: profile?.website_url, icon: Globe, color: "#10b981", label: "Website" },
    ].filter(link => link.url);

    if (isLoading && !profile) {
        return (
            <View style={styles.loadingContainer}>
                <LinearGradient colors={["#0f172a", "#1e1b4b"]} style={StyleSheet.absoluteFill} />
                <ActivityIndicator size="large" color="#6366f1" />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <LinearGradient colors={["#0f172a", "#1e1b4b", "#0f172a"]} style={StyleSheet.absoluteFill} />

            {/* ANIMATED HEADER with Banner or Mesh Gradient */}
            <Animated.View style={[styles.header, headerStyle]}>
                {/* Banner Image or Mesh Gradient Background */}
                <View style={styles.meshGradientContainer}>
                    {profile?.banner_url || DEFAULT_BANNER ? (
                        <Image
                            source={{ uri: profile?.banner_url || DEFAULT_BANNER }}
                            style={styles.bannerImage}
                            resizeMode="cover"
                        />
                    ) : (
                        <View style={StyleSheet.absoluteFill}>
                            <LinearGradient
                                colors={["#4f46e5", "#7c3aed", "#ec4899"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={styles.meshGradient}
                            />
                            <View style={styles.meshOverlay}>
                                <View style={[styles.meshCircle, { top: -40, left: -30, backgroundColor: "rgba(99, 102, 241, 0.4)" }]} />
                                <View style={[styles.meshCircle, { top: 20, right: -40, backgroundColor: "rgba(168, 85, 247, 0.3)" }]} />
                                <View style={[styles.meshCircle, { bottom: -50, left: 60, backgroundColor: "rgba(236, 72, 153, 0.25)" }]} />
                            </View>
                        </View>
                    )}
                    <LinearGradient
                        colors={["transparent", "rgba(15, 23, 42, 0.6)", "#0f172a"]}
                        style={styles.meshFade}
                    />
                </View>

                {/* Header Top Bar */}
                <View style={[styles.headerTop, { paddingTop: insets.top }]}>
                    <Pressable onPress={() => navigation.goBack()} style={styles.iconButton}>
                        <ArrowLeft color="white" size={22} />
                    </Pressable>

                    {/* Compact Header Title */}
                    <Animated.View style={[styles.compactHeader, compactHeaderStyle]}>
                        {profile?.avatar_url && !avatarError && (
                            <Image source={{ uri: profile.avatar_url }} style={styles.compactAvatar} />
                        )}
                        <ThemedText style={styles.compactName} numberOfLines={1}>{profile?.full_name}</ThemedText>
                        {isVerified && <BadgeCheck size={18} color="#60a5fa" fill="#60a5fa" />}
                    </Animated.View>

                    <View style={styles.headerActions}>
                        <Pressable onPress={handleShareProfile} style={styles.iconButton}>
                            <Share2 color="white" size={20} />
                        </Pressable>
                        <Pressable onPress={() => { triggerHaptic(); setShowMenu(true); }} style={styles.iconButton}>
                            <MoreVertical color="white" size={22} />
                        </Pressable>
                    </View>
                </View>

                {/* Header Content - Avatar */}
                <Animated.View style={[styles.headerContent, headerOpacity]}>
                    <Animated.View style={[styles.avatarContainer, avatarStyle]}>
                        {profile?.avatar_url && !avatarError ? (
                            <Image
                                source={{ uri: profile.avatar_url }}
                                style={styles.avatar}
                                onError={() => setAvatarError(true)}
                            />
                        ) : (
                            <LinearGradient colors={["#6366f1", "#a855f7"]} style={[styles.avatar, styles.avatarPlaceholder]}>
                                <ThemedText style={styles.avatarInitial}>
                                    {profile?.full_name?.charAt(0)?.toUpperCase() || "?"}
                                </ThemedText>
                            </LinearGradient>
                        )}
                        {profile?.is_premium && (
                            <View style={styles.premiumBadge}>
                                <Crown size={10} color="#fbbf24" fill="#fbbf24" />
                            </View>
                        )}
                    </Animated.View>
                </Animated.View>
            </Animated.View>

            {/* SCROLLABLE CONTENT */}
            <Animated.ScrollView
                onScroll={scrollHandler}
                scrollEventThrottle={16}
                contentContainerStyle={{ paddingTop: HEADER_MAX_HEIGHT + 20, paddingBottom: 120 }}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#6366f1" progressViewOffset={HEADER_MAX_HEIGHT} />
                }
            >
                <View style={styles.content}>
                    {/* Name & Verified Badge */}
                    <Animated.View entering={FadeInDown.delay(100)} style={styles.profileInfo}>
                        <View style={styles.nameRow}>
                            <ThemedText style={styles.name}>{profile?.full_name || "Your Name"}</ThemedText>
                            {isVerified && (
                                <View style={styles.verifiedBadge}>
                                    <BadgeCheck size={22} color="#60a5fa" fill="#60a5fa" />
                                </View>
                            )}
                        </View>

                        {/* Headline - Grey & Italic */}
                        <ThemedText style={styles.headline}>
                            {profile?.headline || profile?.job_title || "Add a headline"}
                        </ThemedText>

                        {/* Location & Company - Clickable with icons */}
                        <View style={styles.detailsRow}>
                            {profile?.company_name && (
                                <Pressable style={styles.detailItem} onPress={() => triggerHaptic()}>
                                    <Briefcase size={14} color="#6366f1" />
                                    <ThemedText style={styles.detailText}>{profile.company_name}</ThemedText>
                                </Pressable>
                            )}
                            {(profile?.city || profile?.country) && (
                                <Pressable style={styles.detailItem} onPress={() => triggerHaptic()}>
                                    <MapPin size={14} color="#ec4899" />
                                    <ThemedText style={styles.detailText}>
                                        {[profile.city, profile.country].filter(Boolean).join(", ")}
                                    </ThemedText>
                                </Pressable>
                            )}
                        </View>

                        {/* Social Badges Row */}
                        {socialLinks.length > 0 && (
                            <View style={styles.socialBadges}>
                                {socialLinks.map((link, index) => {
                                    const Icon = link.icon;
                                    return (
                                        <Pressable
                                            key={index}
                                            style={styles.socialBadge}
                                            onPress={() => openLink(link.url)}
                                        >
                                            <Icon size={16} color={link.color} />
                                        </Pressable>
                                    );
                                })}
                            </View>
                        )}
                    </Animated.View>

                    {/* HOLOGRAPHIC NEX ID CARD - Tap to flip */}
                    <Animated.View entering={FadeInDown.delay(150)} style={styles.idCardContainer}>
                        <Pressable onPress={handleFlipCard} onLongPress={handleCopyId}>
                            {/* Holographic Border */}
                            <LinearGradient
                                colors={["#6366f1", "#a855f7", "#ec4899", "#f59e0b", "#22c55e", "#6366f1"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={styles.holographicBorder}
                            >
                                {/* Card Front */}
                                <Animated.View style={[styles.idCardFront, cardFrontStyle]}>
                                    <LinearGradient
                                        colors={["rgba(30, 27, 75, 0.95)", "rgba(15, 23, 42, 0.98)"]}
                                        style={styles.idCardInner}
                                    >
                                        {/* Shimmer Effect */}
                                        <Animated.View style={[styles.shimmer, shimmerStyle]}>
                                            <LinearGradient
                                                colors={["transparent", "rgba(255,255,255,0.15)", "transparent"]}
                                                start={{ x: 0, y: 0 }}
                                                end={{ x: 1, y: 0 }}
                                                style={styles.shimmerGradient}
                                            />
                                        </Animated.View>

                                        <View style={styles.idCardContent}>
                                            <View style={styles.idCardLeft}>
                                                <View style={styles.idCardChip}>
                                                    <Shield size={16} color="#a5b4fc" fill="#4f46e5" />
                                                </View>
                                                <View>
                                                    <ThemedText style={styles.idLabel}>NEX ID</ThemedText>
                                                    <ThemedText style={styles.idText}>
                                                        {profile?.nex_id || "Generating..."}
                                                    </ThemedText>
                                                </View>
                                            </View>
                                            <View style={styles.idCardRight}>
                                                <Copy size={16} color="#9ca3af" />
                                                <ThemedText style={styles.tapHint}>Tap to flip</ThemedText>
                                            </View>
                                        </View>
                                    </LinearGradient>
                                </Animated.View>

                                {/* Card Back - QR Code */}
                                <Animated.View style={[styles.idCardBack, cardBackStyle]}>
                                    <LinearGradient
                                        colors={["rgba(30, 27, 75, 0.95)", "rgba(15, 23, 42, 0.98)"]}
                                        style={styles.idCardInner}
                                    >
                                        <View style={styles.qrContainer}>
                                            <View style={styles.qrWrapper}>
                                                <QRCode
                                                    value={`nex://profile/${profile?.nex_id || profile?.id}`}
                                                    size={100}
                                                    backgroundColor="transparent"
                                                    color="#FFFFFF"
                                                />
                                            </View>
                                            <ThemedText style={styles.qrHint}>Scan to connect</ThemedText>
                                        </View>
                                    </LinearGradient>
                                </Animated.View>
                            </LinearGradient>
                        </Pressable>
                    </Animated.View>

                    {/* Copied Toast */}
                    {copiedToast && (
                        <Animated.View entering={SlideInUp.duration(200)} style={styles.copiedToast}>
                            <Check size={16} color="#22c55e" />
                            <ThemedText style={styles.copiedToastText}>Copied to clipboard!</ThemedText>
                        </Animated.View>
                    )}

                    {/* Skills Pills */}
                    {profile?.skills && profile.skills.length > 0 && (
                        <Animated.View entering={FadeInDown.delay(200)} style={styles.skillsSection}>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.skillsScroll}>
                                {profile.skills.map((skill, index) => (
                                    <View key={index} style={styles.skillPill}>
                                        <ThemedText style={styles.skillText}>#{skill}</ThemedText>
                                    </View>
                                ))}
                            </ScrollView>
                        </Animated.View>
                    )}

                    {/* Action Buttons */}
                    <Animated.View entering={FadeInDown.delay(250)} style={styles.actionButtons}>
                        <Pressable
                            style={styles.primaryButton}
                            onPress={() => { triggerHaptic(); navigation.navigate("EditProfile"); }}
                        >
                            <LinearGradient colors={["#6366f1", "#8b5cf6"]} style={styles.buttonGradient}>
                                <Edit size={18} color="white" />
                                <ThemedText style={styles.buttonText}>Edit Profile</ThemedText>
                            </LinearGradient>
                        </Pressable>
                        <Pressable
                            style={styles.secondaryButton}
                            onPress={() => { triggerHaptic(); navigation.navigate("MyCard"); }}
                        >
                            <QrCode size={18} color="#6366f1" />
                            <ThemedText style={styles.secondaryButtonText}>My Card</ThemedText>
                        </Pressable>
                    </Animated.View>

                    {/* Stats Row with Animated Trust Score */}
                    <Animated.View entering={FadeInDown.delay(300)} style={styles.statsRow}>
                        <Pressable
                            style={styles.statCard}
                            onPress={() => { triggerHaptic(); navigation.navigate("Connections"); }}
                        >
                            <Users size={20} color="#6366f1" />
                            <ThemedText style={styles.statValue}>{stats.connections}</ThemedText>
                            <ThemedText style={styles.statLabel}>Connections</ThemedText>
                        </Pressable>

                        {/* Trust Score with Ring Animation */}
                        <Pressable
                            style={styles.statCard}
                            onPress={() => { triggerHaptic("medium"); setShowTrustBreakdown(true); }}
                        >
                            <View style={styles.trustRingContainer}>
                                <Svg width={48} height={48} style={styles.trustRingSvg}>
                                    <Defs>
                                        <SvgLinearGradient id="trustGradient" x1="0" y1="0" x2="1" y2="1">
                                            <Stop offset="0%" stopColor="#f59e0b" />
                                            <Stop offset="100%" stopColor="#22c55e" />
                                        </SvgLinearGradient>
                                    </Defs>
                                    <Circle cx="24" cy="24" r="20" stroke="rgba(255,255,255,0.1)" strokeWidth="4" fill="none" />
                                    <Circle
                                        cx="24"
                                        cy="24"
                                        r="20"
                                        stroke="url(#trustGradient)"
                                        strokeWidth="4"
                                        fill="none"
                                        strokeLinecap="round"
                                        strokeDasharray={`${2 * Math.PI * 20 * (stats.trustScore / 100)} ${2 * Math.PI * 20}`}
                                        rotation="-90"
                                        origin="24, 24"
                                    />
                                </Svg>
                                <View style={styles.trustRingInner}>
                                    <Shield size={16} color="#f59e0b" />
                                </View>
                            </View>
                            <ThemedText style={styles.statValue}>{stats.trustScore}%</ThemedText>
                            <ThemedText style={styles.statLabel}>Trust Score</ThemedText>
                        </Pressable>

                        <Pressable
                            style={styles.statCard}
                            onPress={() => { triggerHaptic(); navigation.navigate("MyTickets"); }}
                        >
                            <Calendar size={20} color="#22c55e" />
                            <ThemedText style={styles.statValue}>{stats.events}</ThemedText>
                            <ThemedText style={styles.statLabel}>Events</ThemedText>
                        </Pressable>
                    </Animated.View>

                    {/* About Section */}
                    <Animated.View entering={FadeInDown.delay(350)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>About</ThemedText>
                        <View style={styles.bioCard}>
                            <ThemedText style={styles.bioText}>
                                {profile?.bio || "Tell the world about yourself. Add a bio to help others get to know you better."}
                            </ThemedText>
                            {!profile?.bio && (
                                <Pressable
                                    style={styles.addBioButton}
                                    onPress={() => { triggerHaptic(); navigation.navigate("EditProfile"); }}
                                >
                                    <Plus size={14} color="#6366f1" />
                                    <ThemedText style={styles.addBioText}>Add Bio</ThemedText>
                                </Pressable>
                            )}
                        </View>
                    </Animated.View>

                    {/* Work Section */}
                    <Animated.View entering={FadeInDown.delay(400)} style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <ThemedText style={styles.sectionTitle}>Work</ThemedText>
                            <Pressable
                                onPress={() => { triggerHaptic(); navigation.navigate("AddWork"); }}
                                style={styles.addButton}
                            >
                                <Plus size={16} color="#6366f1" />
                                <ThemedText style={styles.addButtonText}>Add</ThemedText>
                            </Pressable>
                        </View>

                        {portfolioItems.length > 0 ? (
                            <View style={styles.portfolioGrid}>
                                {portfolioItems.slice(0, 6).map((item, index) => (
                                    <Animated.View key={item.id} entering={FadeInRight.delay(400 + index * 50)}>
                                        <Pressable
                                            style={styles.portfolioItem}
                                            onPress={() => { triggerHaptic(); navigation.navigate("WorkDetail", { item }); }}
                                        >
                                            {item.image_url ? (
                                                <Image source={{ uri: item.image_url }} style={styles.portfolioImage} />
                                            ) : (
                                                <View style={styles.portfolioPlaceholder}>
                                                    <Briefcase size={24} color="#6366f1" />
                                                </View>
                                            )}
                                            {item.additional_images?.length > 0 && (
                                                <View style={styles.multiImageBadge}>
                                                    <ThemedText style={styles.multiImageText}>+{item.additional_images.length + 1}</ThemedText>
                                                </View>
                                            )}
                                            <View style={styles.portfolioOverlay}>
                                                <ThemedText style={styles.portfolioTitle} numberOfLines={1}>{item.title || 'Untitled'}</ThemedText>
                                                {item.link_url && <ExternalLink size={12} color="#FFFFFF" />}
                                            </View>
                                        </Pressable>
                                    </Animated.View>
                                ))}
                            </View>
                        ) : (
                            <Pressable
                                onPress={() => { triggerHaptic(); navigation.navigate("AddWork"); }}
                                style={styles.emptyWork}
                            >
                                <LinearGradient colors={['rgba(99, 102, 241, 0.1)', 'rgba(168, 85, 247, 0.1)']} style={styles.emptyWorkGradient}>
                                    <View style={styles.emptyWorkIcon}>
                                        <Plus size={28} color="#a78bfa" />
                                    </View>
                                    <ThemedText style={styles.emptyWorkTitle}>Showcase Your Work</ThemedText>
                                    <ThemedText style={styles.emptyWorkSubtitle}>Add projects, photos, and links to stand out</ThemedText>
                                </LinearGradient>
                            </Pressable>
                        )}
                    </Animated.View>
                </View>
            </Animated.ScrollView>

            {/* TRUST SCORE BREAKDOWN MODAL */}
            <Modal visible={showTrustBreakdown} transparent animationType="fade" onRequestClose={() => setShowTrustBreakdown(false)}>
                <Pressable style={styles.modalOverlay} onPress={() => setShowTrustBreakdown(false)}>
                    <Animated.View entering={SlideInUp.duration(300)} style={styles.trustModal}>
                        <BlurView intensity={60} tint="dark" style={styles.trustModalContent}>
                            <Pressable style={styles.modalClose} onPress={() => setShowTrustBreakdown(false)}>
                                <X size={20} color="#9ca3af" />
                            </Pressable>

                            <View style={styles.trustModalHeader}>
                                <Shield size={32} color="#f59e0b" />
                                <ThemedText style={styles.trustModalTitle}>{stats.trustScore}% Trust Score</ThemedText>
                                <ThemedText style={styles.trustModalSubtitle}>Complete your profile to increase trust</ThemedText>
                            </View>

                            <View style={styles.trustBreakdownList}>
                                {trustBreakdown.map((item, index) => {
                                    const Icon = item.icon;
                                    return (
                                        <View key={index} style={styles.trustBreakdownItem}>
                                            <View style={styles.trustBreakdownLeft}>
                                                <View style={[styles.trustBreakdownIcon, { backgroundColor: item.earned ? "rgba(34, 197, 94, 0.2)" : "rgba(255, 255, 255, 0.05)" }]}>
                                                    <Icon size={16} color={item.earned ? "#22c55e" : "#6b7280"} />
                                                </View>
                                                <ThemedText style={[styles.trustBreakdownLabel, !item.earned && { color: "#6b7280" }]}>
                                                    {item.label}
                                                </ThemedText>
                                            </View>
                                            <View style={styles.trustBreakdownRight}>
                                                <ThemedText style={[styles.trustBreakdownPoints, item.earned && { color: "#22c55e" }]}>
                                                    +{item.points}
                                                </ThemedText>
                                                {item.earned ? (
                                                    <CheckCircle2 size={18} color="#22c55e" />
                                                ) : (
                                                    <View style={styles.trustBreakdownPending} />
                                                )}
                                            </View>
                                        </View>
                                    );
                                })}
                            </View>

                            <Pressable
                                style={styles.completeProfileButton}
                                onPress={() => { setShowTrustBreakdown(false); navigation.navigate("EditProfile"); }}
                            >
                                <LinearGradient colors={["#6366f1", "#8b5cf6"]} style={styles.completeProfileGradient}>
                                    <ThemedText style={styles.completeProfileText}>Complete Profile</ThemedText>
                                </LinearGradient>
                            </Pressable>
                        </BlurView>
                    </Animated.View>
                </Pressable>
            </Modal>

            {/* 3-DOT MENU MODAL */}
            <Modal visible={showMenu} transparent animationType="fade" onRequestClose={() => setShowMenu(false)}>
                <Pressable style={styles.menuOverlay} onPress={() => setShowMenu(false)}>
                    <Animated.View
                        entering={FadeIn.duration(200)}
                        style={[styles.menuContainer, { top: insets.top + 50, right: 16 }]}
                    >
                        {menuItems.map((item, index) => {
                            const Icon = item.icon;
                            return (
                                <React.Fragment key={item.label}>
                                    {item.divider && <View style={styles.menuDivider} />}
                                    <Pressable
                                        style={styles.menuItem}
                                        onPress={() => { triggerHaptic(); item.onPress(); }}
                                    >
                                        <Icon size={20} color={item.danger ? "#ef4444" : "#FFFFFF"} />
                                        <ThemedText style={[styles.menuText, item.danger && { color: "#ef4444" }]}>
                                            {item.label}
                                        </ThemedText>
                                        {!item.danger && <ChevronRight size={16} color="#6b7280" />}
                                    </Pressable>
                                </React.Fragment>
                            );
                        })}
                    </Animated.View>
                </Pressable>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0f172a' },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' },

    // Header
    header: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, overflow: 'hidden', backgroundColor: '#0f172a' },
    meshGradientContainer: { ...StyleSheet.absoluteFillObject },
    bannerImage: { width: '100%', height: '100%' },
    meshGradient: { flex: 1 },
    meshOverlay: { ...StyleSheet.absoluteFillObject },
    meshCircle: { position: 'absolute', width: 180, height: 180, borderRadius: 90, opacity: 0.5 },
    meshFade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 120 },
    headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, zIndex: 10 },
    headerActions: { flexDirection: 'row', gap: 8 },
    iconButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0, 0, 0, 0.35)', alignItems: 'center', justifyContent: 'center' },
    compactHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    compactAvatar: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: '#6366f1' },
    compactName: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
    headerContent: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 30 },

    // Avatar - Larger size for prominent display
    avatarContainer: { position: 'relative' },
    avatar: { width: 110, height: 110, borderRadius: 55, borderWidth: 4, borderColor: '#FFFFFF' },
    avatarPlaceholder: { alignItems: 'center', justifyContent: 'center' },
    avatarInitial: { fontSize: 42, fontWeight: '700', color: '#FFFFFF' },
    premiumBadge: { position: 'absolute', bottom: 2, right: 2, width: 26, height: 26, borderRadius: 13, backgroundColor: '#1e1b4b', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fbbf24' },

    // Content
    content: { paddingHorizontal: 20 },
    profileInfo: { alignItems: 'center', marginBottom: 16 },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
    name: { fontSize: 26, fontWeight: '800', color: 'white', textAlign: 'center' },
    verifiedBadge: { marginTop: 2 },
    headline: { fontSize: 15, color: '#9ca3af', textAlign: 'center', fontStyle: 'italic', marginBottom: 10 },
    detailsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16, marginBottom: 12 },
    detailItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    detailText: { fontSize: 13, color: '#cbd5e1' },
    socialBadges: { flexDirection: 'row', gap: 10, marginTop: 4 },
    socialBadge: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255, 255, 255, 0.1)', alignItems: 'center', justifyContent: 'center' },

    // Holographic ID Card
    idCardContainer: { marginBottom: 16, height: 90 },
    holographicBorder: { borderRadius: 18, padding: 2 },
    idCardFront: { position: 'absolute', width: '100%', borderRadius: 16, overflow: 'hidden' },
    idCardBack: { position: 'absolute', width: '100%', borderRadius: 16, overflow: 'hidden' },
    idCardInner: { paddingVertical: 18, paddingHorizontal: 20, borderRadius: 16, overflow: 'hidden' },
    shimmer: { position: 'absolute', top: 0, bottom: 0, width: 200 },
    shimmerGradient: { flex: 1 },
    idCardContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    idCardLeft: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    idCardChip: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(99, 102, 241, 0.2)', alignItems: 'center', justifyContent: 'center' },
    idLabel: { fontSize: 10, color: '#a5b4fc', fontWeight: '600', letterSpacing: 1.5 },
    idText: { fontSize: 16, color: 'white', fontWeight: 'bold', fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', letterSpacing: 1 },
    idCardRight: { alignItems: 'flex-end' },
    tapHint: { fontSize: 10, color: '#6b7280', marginTop: 4 },
    qrContainer: { alignItems: 'center', paddingVertical: 8 },
    qrWrapper: { padding: 8, backgroundColor: 'rgba(255, 255, 255, 0.05)', borderRadius: 12 },
    qrHint: { fontSize: 11, color: '#9ca3af', marginTop: 8 },

    // Copied Toast
    copiedToast: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12, backgroundColor: 'rgba(34, 197, 94, 0.15)', borderRadius: 12, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(34, 197, 94, 0.3)' },
    copiedToastText: { fontSize: 13, fontWeight: '600', color: '#22c55e' },

    // Skills
    skillsSection: { marginBottom: 16 },
    skillsScroll: { paddingRight: 20, gap: 8 },
    skillPill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, backgroundColor: 'rgba(99, 102, 241, 0.15)', borderWidth: 1, borderColor: 'rgba(99, 102, 241, 0.3)' },
    skillText: { fontSize: 13, fontWeight: '500', color: '#a5b4fc' },

    // Action Buttons
    actionButtons: { flexDirection: 'row', gap: 12, marginBottom: 20 },
    primaryButton: { flex: 1, borderRadius: 14, overflow: 'hidden' },
    buttonGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14 },
    buttonText: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
    secondaryButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(99, 102, 241, 0.4)', backgroundColor: 'rgba(99, 102, 241, 0.1)' },
    secondaryButtonText: { fontSize: 15, fontWeight: '600', color: '#6366f1' },

    // Stats
    statsRow: { flexDirection: 'row', gap: 10, marginBottom: 24 },
    statCard: { flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.04)', borderRadius: 16, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.06)' },
    statValue: { fontSize: 20, fontWeight: '700', color: '#FFFFFF', marginTop: 6 },
    statLabel: { fontSize: 11, color: '#6b7280', marginTop: 2 },
    trustRingContainer: { position: 'relative', width: 48, height: 48 },
    trustRingSvg: { position: 'absolute' },
    trustRingInner: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },

    // Sections
    section: { marginBottom: 24 },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    sectionTitle: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
    bioCard: { backgroundColor: 'rgba(255, 255, 255, 0.04)', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.06)' },
    bioText: { fontSize: 14, color: '#cbd5e1', lineHeight: 22 },
    addBioButton: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, alignSelf: 'flex-start' },
    addBioText: { fontSize: 13, fontWeight: '600', color: '#6366f1' },
    addButton: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    addButtonText: { fontSize: 14, fontWeight: '600', color: '#6366f1' },

    // Portfolio
    portfolioGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    portfolioItem: { width: (SCREEN_WIDTH - 64) / 3, height: (SCREEN_WIDTH - 64) / 3, borderRadius: 14, overflow: 'hidden', backgroundColor: 'rgba(255, 255, 255, 0.05)' },
    portfolioImage: { width: '100%', height: '100%' },
    portfolioPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    portfolioOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 8, backgroundColor: 'rgba(0,0,0,0.6)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    portfolioTitle: { fontSize: 11, fontWeight: '600', color: '#FFFFFF', flex: 1, marginRight: 4 },
    multiImageBadge: { position: 'absolute', top: 6, right: 6, backgroundColor: 'rgba(0,0,0,0.7)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },
    multiImageText: { fontSize: 10, fontWeight: '700', color: '#FFFFFF' },
    emptyWork: { borderRadius: 16, overflow: 'hidden' },
    emptyWorkGradient: { padding: 32, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(99, 102, 241, 0.2)', borderRadius: 16, borderStyle: 'dashed' },
    emptyWorkIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(167, 139, 250, 0.2)', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
    emptyWorkTitle: { fontSize: 16, fontWeight: '700', color: '#FFFFFF', marginBottom: 4 },
    emptyWorkSubtitle: { fontSize: 13, color: '#9ca3af', textAlign: 'center' },

    // Trust Modal
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center' },
    trustModal: { width: SCREEN_WIDTH - 40, maxWidth: 360 },
    trustModalContent: { borderRadius: 24, padding: 24, borderWidth: 1, borderColor: 'rgba(99, 102, 241, 0.3)' },
    modalClose: { position: 'absolute', top: 16, right: 16, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center', zIndex: 10 },
    trustModalHeader: { alignItems: 'center', marginBottom: 24 },
    trustModalTitle: { fontSize: 24, fontWeight: '800', color: '#FFFFFF', marginTop: 12 },
    trustModalSubtitle: { fontSize: 14, color: '#9ca3af', marginTop: 4 },
    trustBreakdownList: { gap: 12 },
    trustBreakdownItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    trustBreakdownLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    trustBreakdownIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    trustBreakdownLabel: { fontSize: 14, fontWeight: '500', color: '#FFFFFF' },
    trustBreakdownRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    trustBreakdownPoints: { fontSize: 14, fontWeight: '600', color: '#6b7280' },
    trustBreakdownPending: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: '#4b5563' },
    completeProfileButton: { marginTop: 24, borderRadius: 14, overflow: 'hidden' },
    completeProfileGradient: { paddingVertical: 14, alignItems: 'center' },
    completeProfileText: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },

    // Menu
    menuOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
    menuContainer: { position: 'absolute', backgroundColor: '#1a1a2e', borderRadius: 20, padding: 8, minWidth: 220, borderWidth: 1, borderColor: 'rgba(99, 102, 241, 0.2)', shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 16, elevation: 12 },
    menuItem: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 12, gap: 14 },
    menuText: { flex: 1, fontSize: 15, fontWeight: '500', color: '#FFFFFF' },
    menuDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.1)', marginVertical: 4, marginHorizontal: 8 },
});
