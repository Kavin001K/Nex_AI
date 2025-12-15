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
    Modal,
    Share,
    ActivityIndicator,
    RefreshControl,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
    FadeInUp,
    SlideInRight,
    ZoomIn,
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withRepeat,
    withTiming,
    interpolateColor,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    MessageSquare,
    Heart,
    Share2,
    MapPin,
    Briefcase,
    Building2,
    Linkedin,
    Globe,
    Mail,
    Phone,
    Calendar,
    Users,
    MoreVertical,
    UserMinus,
    Flag,
    FileText,
    Github,
    Twitter,
    X,
    Copy,
    ExternalLink,
    Shield,
    Award,
    Star,
    CheckCircle,
    UserPlus,
    Ban,
    Sparkles,
    TrendingUp,
    Zap,
    Clock,
    Link2,
    Instagram,
} from "lucide-react-native";

import { ThemedText } from "@/components/ThemedText";
import ConnectionSuccessModal from "@/components/ConnectionSuccessModal";
import { supabase } from "@/lib/supabase";
import { useAuthContext } from "@/context/AuthContext";
import NetworkService, { ConnectionStatus } from "@/lib/NetworkService";

const { width } = Dimensions.get("window");

interface Profile {
    id: string;
    full_name: string;
    headline: string;
    bio: string;
    avatar_url: string | null;
    cover_photo_url: string | null;
    job_title: string;
    company_name: string;
    city: string;
    country: string;
    email: string;
    phone: string;
    linkedin_url: string;
    website_url: string;
    github_url: string;
    twitter_url: string;
    professional_category: string;
    skills: string[];
    interests: string[];
    connection_count: number;
    resume_url: string | null;
    resume_visible: boolean;
    years_of_experience: number;
    industry: string;
}

interface Connection {
    id: string;
    relationship_strength: number;
    is_favorite: boolean;
    notes: string;
    created_at: string;
    connected_via: string;
}

export default function ConnectionDetailScreen({ navigation, route }: { navigation: any; route: any }) {
    const { id: profileId } = route.params;
    const insets = useSafeAreaInsets();
    const { userId } = useAuthContext();
    // Also keep user object if needed elsewhere, but userId is primary for checks
    const { user } = useAuthContext();

    const [profile, setProfile] = useState<Profile | null>(null);
    const [connection, setConnection] = useState<Connection | null>(null);
    // Updated state to include "self"
    const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus | "self">("not_connected");
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [showMenu, setShowMenu] = useState(false);
    const [isActionLoading, setIsActionLoading] = useState(false);
    const [mutualConnections, setMutualConnections] = useState<any[]>([]);
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [myProfile, setMyProfile] = useState<{ full_name: string; avatar_url: string | null } | null>(null);

    // Derived state for cleaner conditionals
    const isConnected = connectionStatus === "connected";
    const hasPendingRequest = connectionStatus === "pending_sent";

    // Animation values
    const pulseAnim = useSharedValue(1);
    const glowAnim = useSharedValue(0);

    useEffect(() => {
        pulseAnim.value = withRepeat(
            withTiming(1.05, { duration: 1500 }),
            -1,
            true
        );
        glowAnim.value = withRepeat(
            withTiming(1, { duration: 2000 }),
            -1,
            true
        );
    }, []);

    const pulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: pulseAnim.value }],
    }));

    const glowStyle = useAnimatedStyle(() => ({
        opacity: 0.5 + glowAnim.value * 0.5,
    }));

    useEffect(() => {
        fetchData();
    }, [profileId]);

    const fetchData = async () => {
        if (!profileId) return;

        try {
            // Get profile
            const { data: profileData, error: profileError } = await supabase
                .from("profiles")
                .select("*")
                .eq("id", profileId)
                .single();

            if (profileError) throw profileError;
            console.log("Profile loaded:", profileData?.full_name, "| avatar_url:", profileData?.avatar_url);
            setProfile(profileData);

            if (userId) {
                // 1. CRITICAL: Check if looking at yourself
                if (userId === profileId) {
                    setConnectionStatus("self");
                    // Continue to load other data if needed, or return if we only care about profile
                } else {
                    // Use NetworkService for smart connection status check
                    const statusResult = await NetworkService.checkConnectionStatus(userId, profileId);
                    setConnectionStatus(statusResult.status);

                    // If connected, fetch connection details
                    if (statusResult.status === "connected" && statusResult.connectionId) {
                        const { data: connectionData } = await supabase
                            .from("connections")
                            .select("*")
                            .eq("id", statusResult.connectionId)
                            .single();

                        if (connectionData) {
                            setConnection(connectionData);
                        }
                    } else {
                        setConnection(null);
                    }
                }

                // Fetch my profile for success modal
                const myProfileData = await NetworkService.getUserProfile(userId);
                if (myProfileData) {
                    setMyProfile({
                        full_name: myProfileData.full_name,
                        avatar_url: myProfileData.avatar_url,
                    });
                }

                // Get mutual connections (simplified)
                const { data: mutuals } = await supabase
                    .from("connections")
                    .select("connected_user_id, profiles:connected_user_id(id, full_name, avatar_url)")
                    .eq("user_id", userId)
                    .limit(5);

                // Filter to find actual mutuals (for demo, just show some connections)
                if (mutuals) {
                    setMutualConnections(mutuals.slice(0, 3).map(m => m.profiles));
                }
            }
        } catch (e) {
            console.log("Error fetching data:", e);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    };

    const onRefresh = useCallback(() => {
        setIsRefreshing(true);
        fetchData();
    }, [profileId]);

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

    const toggleFavorite = async () => {
        if (!connection) return;
        triggerHaptic();

        const newValue = !connection.is_favorite;
        setConnection((prev) => prev ? { ...prev, is_favorite: newValue } : null);

        await supabase
            .from("connections")
            .update({ is_favorite: newValue })
            .eq("id", connection.id);
    };

    const handleMessage = async () => {
        if (!user || !profileId) return;
        triggerHaptic();
        setIsActionLoading(true);

        try {
            const { data: existingChat } = await supabase
                .from("chats")
                .select("id")
                .or(
                    `and(user1_id.eq.${user.id},user2_id.eq.${profileId}),and(user1_id.eq.${profileId},user2_id.eq.${user.id})`
                )
                .single();

            if (existingChat) {
                navigation.navigate("ChatRoom", { chatId: existingChat.id });
                return;
            }

            const { data: newChat, error } = await supabase
                .from("chats")
                .insert({
                    user1_id: user.id,
                    user2_id: profileId,
                })
                .select("id")
                .single();

            if (error) throw error;
            if (newChat) {
                navigation.navigate("ChatRoom", { chatId: newChat.id });
            }
        } catch (e) {
            console.log("Error creating chat:", e);
            Alert.alert("Error", "Could not start chat. Please try again.");
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleConnect = async () => {
        if (!user || !profileId || isConnected || hasPendingRequest) return;
        triggerHaptic();
        setIsActionLoading(true);

        try {
            const result = await NetworkService.sendConnectionRequest(profileId, "profile");

            if (result.success) {
                if (result.autoAccepted) {
                    // They had sent us a request, so we're now connected!
                    setConnectionStatus("connected");
                    triggerHaptic("success");
                    setShowSuccessModal(true);
                    await fetchData(); // Refresh to get connection details
                } else {
                    setConnectionStatus("pending_sent");
                    triggerHaptic("success");
                    Alert.alert("Request Sent! 🎉", "Your connection request has been sent!");
                }
            } else {
                if (result.message.includes("already")) {
                    setConnectionStatus("pending_sent");
                }
                Alert.alert("Notice", result.message);
            }
        } catch (e: any) {
            Alert.alert("Error", "Could not send request. Please try again.");
        } finally {
            setIsActionLoading(false);
        }
    };

    // Instant Connect (for QR scans or direct connects)
    const handleInstantConnect = async () => {
        if (!user || !profileId || isConnected) return;
        triggerHaptic();
        setIsActionLoading(true);

        try {
            const result = await NetworkService.instantConnect(profileId, "profile");

            if (result.success) {
                setConnectionStatus("connected");
                triggerHaptic("success");

                // Show celebration modal!
                if (!result.data?.alreadyConnected) {
                    setShowSuccessModal(true);
                }

                // Refresh to get connection details
                await fetchData();
            } else {
                Alert.alert("Error", result.message);
            }
        } catch (e: any) {
            Alert.alert("Error", "Could not connect. Please try again.");
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleDisconnect = async () => {
        if (!user || !profileId || !isConnected) return;
        setShowMenu(false);

        Alert.alert(
            "Remove Connection",
            `Are you sure you want to disconnect from ${profile?.full_name}?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Disconnect",
                    style: "destructive",
                    onPress: async () => {
                        triggerHaptic("error");
                        setIsActionLoading(true);
                        try {
                            // Use NetworkService for clean disconnection
                            const result = await NetworkService.disconnectUser(profileId);

                            if (result.success) {
                                setConnectionStatus("not_connected");
                                setConnection(null);
                                triggerHaptic("success");
                            } else {
                                Alert.alert("Error", result.message);
                            }
                        } catch (e: any) {
                            Alert.alert("Error", e.message || "Could not disconnect.");
                        } finally {
                            setIsActionLoading(false);
                        }
                    }
                }
            ]
        );
    };

    const handleShare = async () => {
        triggerHaptic();
        setShowMenu(false);
        try {
            await Share.share({
                message: `Connect with ${profile?.full_name} on NEX Networking!\n\n${profile?.headline || ""}`,
                title: `${profile?.full_name}'s Profile`,
            });
        } catch { }
    };

    const openLink = async (url: string | null, type: string) => {
        if (!url) {
            Alert.alert("Not Available", `No ${type} link available.`);
            return;
        }
        triggerHaptic();
        try {
            await Linking.openURL(url);
        } catch {
            Alert.alert("Error", "Could not open link.");
        }
    };

    const viewResume = async () => {
        if (profile?.resume_url) {
            triggerHaptic();
            setShowMenu(false);
            try {
                await Linking.openURL(profile.resume_url);
            } catch {
                Alert.alert("Error", "Could not open resume.");
            }
        }
    };

    const formatConnectionDate = (dateStr: string) => {
        const date = new Date(dateStr);
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));

        if (days === 0) return "Today";
        if (days === 1) return "Yesterday";
        if (days < 7) return `${days} days ago`;
        if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
        if (days < 365) return `${Math.floor(days / 30)} months ago`;
        return `${Math.floor(days / 365)} years ago`;
    };

    const getStrengthInfo = (strength: number) => {
        if (strength >= 80) return { label: "Strong", color: "#22c55e", icon: Zap };
        if (strength >= 60) return { label: "Active", color: "#6366f1", icon: TrendingUp };
        if (strength >= 40) return { label: "Growing", color: "#a855f7", icon: Sparkles };
        return { label: "New", color: "#f59e0b", icon: Star };
    };

    if (isLoading || !profile) {
        return (
            <View style={[styles.container, styles.loadingContainer]}>
                <LinearGradient colors={["#0f172a", "#050505"]} style={StyleSheet.absoluteFill} />
                <ActivityIndicator size="large" color="#6366f1" />
                <ThemedText style={styles.loadingText}>Loading profile...</ThemedText>
            </View>
        );
    }

    const strengthInfo = connection ? getStrengthInfo(connection.relationship_strength || 50) : null;
    const isOwnProfile = userId === profileId || connectionStatus === "self";
    return (
        <View style={styles.container}>
            <LinearGradient colors={["#0f172a", "#080818", "#050505"]} style={StyleSheet.absoluteFill} />

            {/* Header */}
            <Animated.View entering={FadeIn} style={[styles.header, { paddingTop: insets.top + 8 }]}>
                <Pressable onPress={() => navigation.goBack()} style={styles.headerButton}>
                    <ArrowLeft size={24} color="#FFFFFF" />
                </Pressable>
                <ThemedText style={styles.headerTitle}>{profile.full_name.split(" ")[0]}</ThemedText>
                {!isOwnProfile && (
                    <Pressable onPress={() => setShowMenu(true)} style={styles.headerButton}>
                        <MoreVertical size={24} color="#FFFFFF" />
                    </Pressable>
                )}
            </Animated.View>

            {/* Menu Modal */}
            <Modal visible={showMenu} transparent animationType="fade" onRequestClose={() => setShowMenu(false)}>
                <Pressable style={styles.menuOverlay} onPress={() => setShowMenu(false)}>
                    <Animated.View entering={ZoomIn.duration(200)} style={[styles.menuContainer, { top: insets.top + 60 }]}>
                        <Pressable style={styles.menuItem} onPress={handleShare}>
                            <Share2 size={20} color="#6366f1" />
                            <ThemedText style={styles.menuText}>Share Profile</ThemedText>
                        </Pressable>

                        {profile.resume_visible && profile.resume_url && (
                            <Pressable style={styles.menuItem} onPress={viewResume}>
                                <FileText size={20} color="#22c55e" />
                                <ThemedText style={styles.menuText}>View Resume</ThemedText>
                            </Pressable>
                        )}

                        <View style={styles.menuDivider} />

                        {isConnected ? (
                            <Pressable style={styles.menuItem} onPress={handleDisconnect}>
                                <UserMinus size={20} color="#ef4444" />
                                <ThemedText style={[styles.menuText, { color: "#ef4444" }]}>
                                    Disconnect
                                </ThemedText>
                            </Pressable>
                        ) : !hasPendingRequest && (
                            <Pressable style={styles.menuItem} onPress={() => { setShowMenu(false); handleConnect(); }}>
                                <UserPlus size={20} color="#22c55e" />
                                <ThemedText style={[styles.menuText, { color: "#22c55e" }]}>
                                    Send Request
                                </ThemedText>
                            </Pressable>
                        )}

                        <View style={styles.menuDivider} />

                        <Pressable style={styles.menuItem} onPress={() => { setShowMenu(false); Alert.alert("Blocked", "User blocked."); }}>
                            <Ban size={20} color="#f59e0b" />
                            <ThemedText style={[styles.menuText, { color: "#f59e0b" }]}>Block</ThemedText>
                        </Pressable>

                        <Pressable style={styles.menuItem} onPress={() => { setShowMenu(false); Alert.alert("Reported", "Profile reported."); }}>
                            <Flag size={20} color="#ef4444" />
                            <ThemedText style={[styles.menuText, { color: "#ef4444" }]}>Report</ThemedText>
                        </Pressable>
                    </Animated.View>
                </Pressable>
            </Modal>

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 20 }]}
                showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#6366f1" />}
            >
                {/* Instagram-Style Profile Header */}
                <Animated.View entering={FadeInDown.delay(100)} style={styles.profileHeader}>
                    {/* Avatar with Gradient Ring */}
                    <View style={styles.avatarSection}>
                        <Animated.View style={[styles.avatarGlow, glowStyle]}>
                            <LinearGradient
                                colors={isConnected ? ["#22c55e", "#10b981", "#059669"] : ["#6366f1", "#a855f7", "#ec4899"]}
                                style={styles.avatarRing}
                            >
                                {profile.avatar_url && profile.avatar_url.trim() !== "" ? (
                                    <Image
                                        source={{ uri: profile.avatar_url }}
                                        style={styles.avatar}
                                        contentFit="cover"
                                        transition={200}
                                        onError={() => console.log("Avatar load error for:", profile.avatar_url)}
                                    />
                                ) : (
                                    <View style={styles.avatarPlaceholder}>
                                        <ThemedText style={styles.avatarText}>
                                            {profile.full_name?.charAt(0) || "?"}
                                        </ThemedText>
                                    </View>
                                )}
                            </LinearGradient>
                        </Animated.View>

                        {/* Connection Badge */}
                        {isConnected && (
                            <Animated.View entering={ZoomIn.delay(200)} style={styles.connectedBadge}>
                                <CheckCircle size={18} color="#FFFFFF" fill="#22c55e" />
                            </Animated.View>
                        )}
                    </View>

                    {/* Stats Row - Instagram Style */}
                    <View style={styles.statsRow}>
                        <View style={styles.statItem}>
                            <ThemedText style={styles.statValue}>{profile.connection_count || 0}</ThemedText>
                            <ThemedText style={styles.statLabel}>Connections</ThemedText>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <ThemedText style={styles.statValue}>{profile.years_of_experience || 0}+</ThemedText>
                            <ThemedText style={styles.statLabel}>Years Exp</ThemedText>
                        </View>
                        {isConnected && strengthInfo && (
                            <>
                                <View style={styles.statDivider} />
                                <View style={styles.statItem}>
                                    <strengthInfo.icon size={18} color={strengthInfo.color} />
                                    <ThemedText style={[styles.statValue, { color: strengthInfo.color, fontSize: 14, marginTop: 2 }]}>
                                        {strengthInfo.label}
                                    </ThemedText>
                                </View>
                            </>
                        )}
                    </View>
                </Animated.View>

                {/* Name & Bio Section */}
                <Animated.View entering={FadeInDown.delay(150)} style={styles.nameSection}>
                    <ThemedText style={styles.name}>{profile.full_name}</ThemedText>

                    {profile.headline && (
                        <ThemedText style={styles.headline}>{profile.headline}</ThemedText>
                    )}

                    {(profile.job_title || profile.company_name) && (
                        <View style={styles.workInfo}>
                            <Briefcase size={14} color="#6b7280" />
                            <ThemedText style={styles.workText}>
                                {profile.job_title}{profile.company_name ? ` at ${profile.company_name}` : ""}
                            </ThemedText>
                        </View>
                    )}

                    {(profile.city || profile.country) && (
                        <View style={styles.locationInfo}>
                            <MapPin size={14} color="#6b7280" />
                            <ThemedText style={styles.locationText}>
                                {[profile.city, profile.country].filter(Boolean).join(", ")}
                            </ThemedText>
                        </View>
                    )}

                    {/* Mutual Connections */}
                    {mutualConnections.length > 0 && !isConnected && (
                        <View style={styles.mutualRow}>
                            <View style={styles.mutualAvatars}>
                                {mutualConnections.slice(0, 3).map((m: any, i: number) => (
                                    <Image
                                        key={m?.id || i}
                                        source={{ uri: m?.avatar_url || "https://via.placeholder.com/24" }}
                                        style={[styles.mutualAvatar, { marginLeft: i > 0 ? -8 : 0 }]}
                                    />
                                ))}
                            </View>
                            <ThemedText style={styles.mutualText}>
                                {mutualConnections.length} mutual connection{mutualConnections.length > 1 ? "s" : ""}
                            </ThemedText>
                        </View>
                    )}
                </Animated.View>

                {/* Action Buttons - Clear Connect/Disconnect */}
                {!isOwnProfile && (
                    <Animated.View entering={FadeInDown.delay(200)} style={styles.actionSection}>
                        {isConnected ? (
                            // CONNECTED: Show Message + Favorite + Disconnect
                            <>
                                <View style={styles.connectedActions}>
                                    <Pressable style={styles.messageButton} onPress={handleMessage} disabled={isActionLoading}>
                                        <LinearGradient colors={["#6366f1", "#a855f7"]} style={styles.messageButtonGradient}>
                                            {isActionLoading ? (
                                                <ActivityIndicator size="small" color="#FFFFFF" />
                                            ) : (
                                                <>
                                                    <MessageSquare size={18} color="#FFFFFF" />
                                                    <ThemedText style={styles.messageButtonText}>Message</ThemedText>
                                                </>
                                            )}
                                        </LinearGradient>
                                    </Pressable>

                                    <Pressable style={styles.favoriteButton} onPress={toggleFavorite}>
                                        <Heart
                                            size={22}
                                            color={connection?.is_favorite ? "#ef4444" : "#9ca3af"}
                                            fill={connection?.is_favorite ? "#ef4444" : "transparent"}
                                        />
                                    </Pressable>
                                </View>

                                {/* Prominent Disconnect Button */}
                                <Pressable style={styles.disconnectButtonLarge} onPress={handleDisconnect}>
                                    <UserMinus size={18} color="#ef4444" />
                                    <ThemedText style={styles.disconnectButtonText}>Disconnect</ThemedText>
                                </Pressable>
                            </>
                        ) : hasPendingRequest ? (
                            // PENDING: Show pending state
                            <View style={styles.pendingCard}>
                                <Clock size={20} color="#f59e0b" />
                                <ThemedText style={styles.pendingText}>Request Pending</ThemedText>
                            </View>
                        ) : (
                            // NOT CONNECTED: Show Connect button
                            <Pressable style={styles.connectButton} onPress={handleConnect} disabled={isActionLoading}>
                                <LinearGradient colors={["#6366f1", "#a855f7"]} style={styles.connectButtonGradient}>
                                    {isActionLoading ? (
                                        <ActivityIndicator size="small" color="#FFFFFF" />
                                    ) : (
                                        <>
                                            <Animated.View style={pulseStyle}>
                                                <UserPlus size={22} color="#FFFFFF" />
                                            </Animated.View>
                                            <ThemedText style={styles.connectButtonText}>Connect</ThemedText>
                                        </>
                                    )}
                                </LinearGradient>
                            </Pressable>
                        )}
                    </Animated.View>
                )}

                {/* Connection Info Card */}
                {isConnected && connection && (
                    <Animated.View entering={FadeInDown.delay(250)} style={styles.connectionCard}>
                        <View style={styles.connectionHeader}>
                            <View style={styles.connectionBadge}>
                                <Shield size={14} color="#22c55e" />
                                <ThemedText style={styles.connectionBadgeText}>Connected</ThemedText>
                            </View>
                            <ThemedText style={styles.connectionDate}>
                                {formatConnectionDate(connection.created_at)}
                            </ThemedText>
                        </View>
                        {connection.connected_via && (
                            <ThemedText style={styles.connectionVia}>
                                via {connection.connected_via.replace("_", " ")}
                            </ThemedText>
                        )}
                    </Animated.View>
                )}

                {/* Bio Section */}
                {profile.bio && (
                    <Animated.View entering={FadeInDown.delay(300)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>About</ThemedText>
                        <View style={styles.sectionCard}>
                            <ThemedText style={styles.bioText}>{profile.bio}</ThemedText>
                        </View>
                    </Animated.View>
                )}

                {/* Skills Section */}
                {profile.skills && profile.skills.length > 0 && (
                    <Animated.View entering={FadeInDown.delay(350)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Skills</ThemedText>
                        <View style={styles.tagsContainer}>
                            {profile.skills.slice(0, 10).map((skill, index) => (
                                <Animated.View
                                    key={index}
                                    entering={SlideInRight.delay(350 + index * 30)}
                                    style={styles.skillTag}
                                >
                                    <ThemedText style={styles.skillText}>{skill}</ThemedText>
                                </Animated.View>
                            ))}
                        </View>
                    </Animated.View>
                )}

                {/* Interests Section */}
                {profile.interests && profile.interests.length > 0 && (
                    <Animated.View entering={FadeInDown.delay(400)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Interests</ThemedText>
                        <View style={styles.tagsContainer}>
                            {profile.interests.slice(0, 8).map((interest, index) => (
                                <View key={index} style={styles.interestTag}>
                                    <ThemedText style={styles.interestText}>{interest}</ThemedText>
                                </View>
                            ))}
                        </View>
                    </Animated.View>
                )}

                {/* Social Links */}
                {(profile.linkedin_url || profile.github_url || profile.website_url || profile.twitter_url) && (
                    <Animated.View entering={FadeInDown.delay(450)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Links</ThemedText>
                        <View style={styles.linksGrid}>
                            {profile.linkedin_url && (
                                <Pressable style={styles.linkButton} onPress={() => openLink(profile.linkedin_url, "LinkedIn")}>
                                    <Linkedin size={22} color="#0A66C2" />
                                    <ThemedText style={styles.linkText}>LinkedIn</ThemedText>
                                </Pressable>
                            )}
                            {profile.github_url && (
                                <Pressable style={styles.linkButton} onPress={() => openLink(profile.github_url, "GitHub")}>
                                    <Github size={22} color="#FFFFFF" />
                                    <ThemedText style={styles.linkText}>GitHub</ThemedText>
                                </Pressable>
                            )}
                            {profile.website_url && (
                                <Pressable style={styles.linkButton} onPress={() => openLink(profile.website_url, "Website")}>
                                    <Globe size={22} color="#6366f1" />
                                    <ThemedText style={styles.linkText}>Website</ThemedText>
                                </Pressable>
                            )}
                            {profile.twitter_url && (
                                <Pressable style={styles.linkButton} onPress={() => openLink(profile.twitter_url, "Twitter")}>
                                    <Twitter size={22} color="#1DA1F2" />
                                    <ThemedText style={styles.linkText}>Twitter</ThemedText>
                                </Pressable>
                            )}
                        </View>
                    </Animated.View>
                )}

                {/* Contact Section - Only for connected users */}
                {isConnected && (profile.email || profile.phone) && (
                    <Animated.View entering={FadeInDown.delay(500)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Contact</ThemedText>
                        <View style={styles.contactCard}>
                            {profile.email && (
                                <Pressable style={styles.contactRow} onPress={() => Linking.openURL(`mailto:${profile.email}`)}>
                                    <Mail size={18} color="#6366f1" />
                                    <ThemedText style={styles.contactText}>{profile.email}</ThemedText>
                                    <ExternalLink size={14} color="#6b7280" />
                                </Pressable>
                            )}
                            {profile.phone && (
                                <Pressable style={styles.contactRow} onPress={() => Linking.openURL(`tel:${profile.phone}`)}>
                                    <Phone size={18} color="#22c55e" />
                                    <ThemedText style={styles.contactText}>{profile.phone}</ThemedText>
                                    <ExternalLink size={14} color="#6b7280" />
                                </Pressable>
                            )}
                        </View>
                    </Animated.View>
                )}
            </ScrollView>

            {/* Connection Success Celebration Modal */}
            <ConnectionSuccessModal
                visible={showSuccessModal}
                onDismiss={() => setShowSuccessModal(false)}
                currentUserName={myProfile?.full_name || "You"}
                currentUserAvatar={myProfile?.avatar_url}
                connectedUserName={profile?.full_name || "User"}
                connectedUserAvatar={profile?.avatar_url}
            />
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
        flexDirection: "row",
        alignItems: "center",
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
    headerTitle: {
        fontSize: 18,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 16,
    },

    // Profile Header - Instagram Style
    profileHeader: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 20,
    },
    avatarSection: {
        position: "relative",
    },
    avatarGlow: {
        borderRadius: 52,
        padding: 2,
    },
    avatarRing: {
        width: 100,
        height: 100,
        borderRadius: 50,
        padding: 3,
        alignItems: "center",
        justifyContent: "center",
    },
    avatar: {
        width: 94,
        height: 94,
        borderRadius: 47,
        borderWidth: 3,
        borderColor: "#050505",
    },
    avatarPlaceholder: {
        width: 94,
        height: 94,
        borderRadius: 47,
        backgroundColor: "#1E1E1E",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 3,
        borderColor: "#050505",
    },
    avatarText: {
        fontSize: 36,
        fontWeight: "700",
        color: "#6366f1",
    },
    connectedBadge: {
        position: "absolute",
        bottom: 4,
        right: 4,
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: "#050505",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: "#22c55e",
    },
    statsRow: {
        flex: 1,
        flexDirection: "row",
        justifyContent: "space-around",
        alignItems: "center",
        marginLeft: 20,
    },
    statItem: {
        alignItems: "center",
        paddingHorizontal: 8,
    },
    statValue: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    statLabel: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 2,
    },
    statDivider: {
        width: 1,
        height: 28,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
    },

    // Name Section
    nameSection: {
        marginBottom: 16,
    },
    name: {
        fontSize: 24,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 4,
    },
    headline: {
        fontSize: 14,
        color: "#d1d5db",
        marginBottom: 8,
        lineHeight: 20,
    },
    workInfo: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginTop: 4,
    },
    workText: {
        fontSize: 13,
        color: "#9ca3af",
    },
    locationInfo: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginTop: 4,
    },
    locationText: {
        fontSize: 13,
        color: "#9ca3af",
    },
    mutualRow: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 12,
        gap: 8,
    },
    mutualAvatars: {
        flexDirection: "row",
    },
    mutualAvatar: {
        width: 24,
        height: 24,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: "#050505",
    },
    mutualText: {
        fontSize: 12,
        color: "#6b7280",
    },

    // Action Section
    actionSection: {
        marginBottom: 20,
    },
    connectedActions: {
        flexDirection: "row",
        gap: 10,
    },
    messageButton: {
        flex: 1,
        borderRadius: 12,
        overflow: "hidden",
    },
    messageButtonGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 14,
    },
    messageButtonText: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    favoriteButton: {
        width: 50,
        height: 50,
        borderRadius: 12,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    disconnectButton: {
        width: 50,
        height: 50,
        borderRadius: 12,
        backgroundColor: "rgba(239, 68, 68, 0.1)",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(239, 68, 68, 0.3)",
    },
    disconnectButtonLarge: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        marginTop: 12,
        paddingVertical: 12,
        borderRadius: 12,
        backgroundColor: "rgba(239, 68, 68, 0.1)",
        borderWidth: 1,
        borderColor: "rgba(239, 68, 68, 0.3)",
    },
    disconnectButtonText: {
        fontSize: 14,
        fontWeight: "600",
        color: "#ef4444",
    },
    connectButton: {
        borderRadius: 12,
        overflow: "hidden",
    },
    connectButtonGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        paddingVertical: 16,
    },
    connectButtonText: {
        fontSize: 17,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    pendingCard: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 14,
        backgroundColor: "rgba(245, 158, 14, 0.1)",
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "rgba(245, 158, 14, 0.3)",
    },
    pendingText: {
        fontSize: 15,
        fontWeight: "600",
        color: "#f59e0b",
    },

    // Connection Card
    connectionCard: {
        backgroundColor: "rgba(34, 197, 94, 0.08)",
        borderRadius: 14,
        padding: 14,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: "rgba(34, 197, 94, 0.2)",
    },
    connectionHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    connectionBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    connectionBadgeText: {
        fontSize: 13,
        fontWeight: "600",
        color: "#22c55e",
    },
    connectionDate: {
        fontSize: 12,
        color: "#6b7280",
    },
    connectionVia: {
        fontSize: 11,
        color: "#6b7280",
        marginTop: 6,
        textTransform: "capitalize",
    },

    // Sections
    section: {
        marginBottom: 20,
    },
    sectionTitle: {
        fontSize: 13,
        fontWeight: "600",
        color: "#6b7280",
        textTransform: "uppercase",
        letterSpacing: 0.5,
        marginBottom: 10,
    },
    sectionCard: {
        backgroundColor: "rgba(255, 255, 255, 0.04)",
        borderRadius: 14,
        padding: 16,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.06)",
    },
    bioText: {
        fontSize: 15,
        color: "#d1d5db",
        lineHeight: 24,
    },

    // Tags
    tagsContainer: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    skillTag: {
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.3)",
    },
    skillText: {
        fontSize: 13,
        color: "#a5b4fc",
    },
    interestTag: {
        backgroundColor: "rgba(168, 85, 247, 0.15)",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: "rgba(168, 85, 247, 0.3)",
    },
    interestText: {
        fontSize: 13,
        color: "#d8b4fe",
    },

    // Links
    linksGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 10,
    },
    linkButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: "rgba(255, 255, 255, 0.04)",
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.08)",
    },
    linkText: {
        fontSize: 13,
        color: "#FFFFFF",
    },

    // Contact
    contactCard: {
        backgroundColor: "rgba(255, 255, 255, 0.04)",
        borderRadius: 14,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.06)",
    },
    contactRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 14,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255, 255, 255, 0.06)",
    },
    contactText: {
        flex: 1,
        fontSize: 14,
        color: "#d1d5db",
    },

    // Menu Modal
    menuOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.6)",
    },
    menuContainer: {
        position: "absolute",
        right: 16,
        backgroundColor: "#1a1a2e",
        borderRadius: 16,
        padding: 8,
        minWidth: 200,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    menuItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 10,
    },
    menuText: {
        fontSize: 15,
        color: "#FFFFFF",
    },
    menuDivider: {
        height: 1,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        marginVertical: 4,
    },
});
