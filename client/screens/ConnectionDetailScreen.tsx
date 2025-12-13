import React, { useState, useEffect } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    Dimensions,
    Platform,
    Image,
    Linking,
    Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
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
    Link,
    Linkedin,
    Globe,
    Mail,
    Phone,
    Calendar,
    Users,
    MoreVertical,
    UserMinus,
    Flag,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RouteProp } from "@react-navigation/native";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

const { width } = Dimensions.get("window");

type ConnectionDetailScreenProps = NativeStackScreenProps<RootStackParamList, "ConnectionDetail">;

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
    professional_category: string;
    skills: string[];
    connection_count: number;
}

interface Connection {
    id: string;
    relationship_strength: number;
    is_favorite: boolean;
    notes: string;
    created_at: string;
    connected_via: string;
}

export default function ConnectionDetailScreen({
    navigation,
    route,
}: ConnectionDetailScreenProps) {
    const { id: profileId } = route.params;
    const insets = useSafeAreaInsets();
    const { user } = useAuth();

    const [profile, setProfile] = useState<Profile | null>(null);
    const [connection, setConnection] = useState<Connection | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        fetchData();
    }, [profileId]);

    const fetchData = async () => {
        if (!profileId) return;

        try {
            // Fetch profile
            const { data: profileData, error: profileError } = await supabase
                .from("profiles")
                .select("*")
                .eq("id", profileId)
                .single();

            if (profileError) throw profileError;
            setProfile(profileData);

            // Check connection
            if (user) {
                const { data: connectionData } = await supabase
                    .from("connections")
                    .select("*")
                    .eq("user_id", user.id)
                    .eq("connected_user_id", profileId)
                    .single();

                if (connectionData) {
                    setConnection(connectionData);
                    setIsConnected(true);
                }
            }
        } catch (e) {
            console.log("Error fetching data:", e);
        } finally {
            setIsLoading(false);
        }
    };

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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

        try {
            // Check for existing chat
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

            // Create new chat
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
        }
    };

    const handleConnect = async () => {
        if (!user || !profileId || isConnected) return;
        triggerHaptic();

        try {
            // Create connection request
            const { error } = await supabase.from("connection_requests").insert({
                sender_id: user.id,
                receiver_id: profileId,
                request_via: "search",
            });

            if (error) throw error;

            Alert.alert("Request Sent", "Your connection request has been sent!");
        } catch (e: any) {
            if (e.code === "23505") {
                Alert.alert("Already Sent", "You've already sent a connection request.");
            } else {
                Alert.alert("Error", "Could not send request. Please try again.");
            }
        }
    };

    const handleDisconnect = async () => {
        if (!user || !profileId || !isConnected) return;

        Alert.alert(
            "Disconnect",
            `Are you sure you want to disconnect from ${profile?.full_name}?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Disconnect",
                    style: "destructive",
                    onPress: async () => {
                        triggerHaptic();
                        try {
                            const { data, error } = await supabase.rpc("disconnect_connection", {
                                p_connection_user_id: profileId
                            });

                            if (error) throw error;

                            if (data?.success) {
                                setIsConnected(false);
                                setConnection(null);
                                Alert.alert("Disconnected", "You are no longer connected.");
                            } else {
                                throw new Error(data?.error || "Failed to disconnect");
                            }
                        } catch (e: any) {
                            Alert.alert("Error", e.message || "Could not disconnect. Please try again.");
                        }
                    }
                }
            ]
        );
    };

    const handleShare = async () => {
        triggerHaptic();
        // Share profile logic
    };

    const openLink = (url: string) => {
        if (url) {
            const fullUrl = url.startsWith("http") ? url : `https://${url}`;
            Linking.openURL(fullUrl);
        }
    };

    const getStrengthLabel = (strength: number) => {
        if (strength >= 75) return "Strong";
        if (strength >= 50) return "Connected";
        if (strength >= 25) return "Contact";
        return "Acquaintance";
    };

    const getStrengthColor = (strength: number) => {
        if (strength >= 75) return "#22c55e";
        if (strength >= 50) return "#6366f1";
        if (strength >= 25) return "#f59e0b";
        return "#757575";
    };

    if (isLoading || !profile) {
        return (
            <View style={[styles.container, styles.loadingContainer]}>
                <LinearGradient
                    colors={["#0f172a", "#050505", "#050505"]}
                    style={StyleSheet.absoluteFill}
                />
            </View>
        );
    }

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
                <Pressable style={styles.moreButton}>
                    <MoreVertical size={24} color="#FFFFFF" />
                </Pressable>
            </Animated.View>

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Profile Header */}
                <Animated.View entering={FadeInDown.delay(100)} style={styles.profileHeader}>
                    {profile.avatar_url ? (
                        <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
                    ) : (
                        <View style={styles.avatarPlaceholder}>
                            <ThemedText style={styles.avatarText}>
                                {profile.full_name?.charAt(0) || "?"}
                            </ThemedText>
                        </View>
                    )}

                    <ThemedText style={styles.name}>{profile.full_name}</ThemedText>
                    <ThemedText style={styles.headline}>
                        {profile.headline || profile.job_title || "No headline"}
                    </ThemedText>

                    {/* Position Info */}
                    <View style={styles.positionContainer}>
                        {profile.job_title && (
                            <View style={styles.positionItem}>
                                <Briefcase size={14} color="#6366f1" />
                                <ThemedText style={styles.positionText}>
                                    {profile.job_title}
                                </ThemedText>
                            </View>
                        )}
                        {profile.company_name && (
                            <View style={styles.positionItem}>
                                <Building2 size={14} color="#a855f7" />
                                <ThemedText style={styles.positionText}>
                                    {profile.company_name}
                                </ThemedText>
                            </View>
                        )}
                        {(profile.city || profile.country) && (
                            <View style={styles.positionItem}>
                                <MapPin size={14} color="#22c55e" />
                                <ThemedText style={styles.positionText}>
                                    {[profile.city, profile.country].filter(Boolean).join(", ")}
                                </ThemedText>
                            </View>
                        )}
                    </View>

                    {/* Stats */}
                    <View style={styles.statsContainer}>
                        <View style={styles.statItem}>
                            <ThemedText style={styles.statValue}>
                                {profile.connection_count || 0}
                            </ThemedText>
                            <ThemedText style={styles.statLabel}>Connections</ThemedText>
                        </View>
                        {connection && (
                            <>
                                <View style={styles.statDivider} />
                                <View style={styles.statItem}>
                                    <ThemedText
                                        style={[
                                            styles.statValue,
                                            { color: getStrengthColor(connection.relationship_strength) },
                                        ]}
                                    >
                                        {connection.relationship_strength}%
                                    </ThemedText>
                                    <ThemedText style={styles.statLabel}>
                                        {getStrengthLabel(connection.relationship_strength)}
                                    </ThemedText>
                                </View>
                            </>
                        )}
                    </View>
                </Animated.View>

                {/* Action Buttons */}
                <Animated.View entering={FadeInDown.delay(200)} style={styles.actionsContainer}>
                    {isConnected ? (
                        <View style={styles.actionButtons}>
                            <Pressable onPress={handleMessage} style={styles.actionButton}>
                                <LinearGradient
                                    colors={["#6366f1", "#a855f7"]}
                                    style={styles.actionGradient}
                                >
                                    <MessageSquare size={20} color="#FFFFFF" />
                                    <ThemedText style={styles.actionText}>Message</ThemedText>
                                </LinearGradient>
                            </Pressable>

                            <Pressable onPress={toggleFavorite} style={styles.actionButtonSecondary}>
                                <Heart
                                    size={20}
                                    color={connection?.is_favorite ? "#ef4444" : "#FFFFFF"}
                                    fill={connection?.is_favorite ? "#ef4444" : "transparent"}
                                />
                            </Pressable>

                            <Pressable onPress={handleShare} style={styles.actionButtonSecondary}>
                                <Share2 size={20} color="#FFFFFF" />
                            </Pressable>

                            <Pressable onPress={handleDisconnect} style={[styles.actionButtonSecondary, { backgroundColor: "rgba(239, 68, 68, 0.15)" }]}>
                                <UserMinus size={20} color="#ef4444" />
                            </Pressable>
                        </View>
                    ) : (
                        <Pressable onPress={handleConnect} style={styles.connectButton}>
                            <LinearGradient
                                colors={["#6366f1", "#a855f7"]}
                                style={styles.connectGradient}
                            >
                                <Users size={20} color="#FFFFFF" />
                                <ThemedText style={styles.connectText}>Connect</ThemedText>
                            </LinearGradient>
                        </Pressable>
                    )}
                </Animated.View>

                {/* Bio */}
                {profile.bio && (
                    <Animated.View entering={FadeInDown.delay(300)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>About</ThemedText>
                        <ThemedText style={styles.bio}>{profile.bio}</ThemedText>
                    </Animated.View>
                )}

                {/* Skills */}
                {profile.skills && profile.skills.length > 0 && (
                    <Animated.View entering={FadeInDown.delay(400)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Skills</ThemedText>
                        <View style={styles.skillsContainer}>
                            {profile.skills.map((skill, index) => (
                                <View key={index} style={styles.skillChip}>
                                    <ThemedText style={styles.skillText}>{skill}</ThemedText>
                                </View>
                            ))}
                        </View>
                    </Animated.View>
                )}

                {/* Links */}
                {(profile.linkedin_url || profile.website_url) && (
                    <Animated.View entering={FadeInDown.delay(500)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Links</ThemedText>
                        <View style={styles.linksContainer}>
                            {profile.linkedin_url && (
                                <Pressable
                                    style={styles.linkItem}
                                    onPress={() => openLink(profile.linkedin_url)}
                                >
                                    <Linkedin size={20} color="#0077b5" />
                                    <ThemedText style={styles.linkText}>LinkedIn</ThemedText>
                                </Pressable>
                            )}
                            {profile.website_url && (
                                <Pressable
                                    style={styles.linkItem}
                                    onPress={() => openLink(profile.website_url)}
                                >
                                    <Globe size={20} color="#22c55e" />
                                    <ThemedText style={styles.linkText}>Website</ThemedText>
                                </Pressable>
                            )}
                        </View>
                    </Animated.View>
                )}

                <View style={{ height: 100 }} />
            </ScrollView>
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
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingBottom: 16,
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10,
    },
    backButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "rgba(30, 30, 30, 0.8)",
        alignItems: "center",
        justifyContent: "center",
    },
    moreButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "rgba(30, 30, 30, 0.8)",
        alignItems: "center",
        justifyContent: "center",
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 24,
        paddingTop: 100,
    },
    profileHeader: {
        alignItems: "center",
        marginBottom: 24,
    },
    avatar: {
        width: 120,
        height: 120,
        borderRadius: 60,
        borderWidth: 4,
        borderColor: "#6366f1",
    },
    avatarPlaceholder: {
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
    },
    avatarText: {
        fontSize: 48,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    name: {
        fontSize: 28,
        fontWeight: "800",
        color: "#FFFFFF",
        marginTop: 16,
        textAlign: "center",
    },
    headline: {
        fontSize: 16,
        color: "#E0E0E0",
        marginTop: 4,
        textAlign: "center",
    },
    positionContainer: {
        marginTop: 16,
        alignItems: "center",
        gap: 8,
    },
    positionItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    positionText: {
        fontSize: 14,
        color: "#FFFFFF",
    },
    statsContainer: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 24,
        backgroundColor: "#121212",
        borderRadius: 16,
        paddingVertical: 16,
        paddingHorizontal: 32,
    },
    statItem: {
        alignItems: "center",
        paddingHorizontal: 24,
    },
    statValue: {
        fontSize: 24,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    statLabel: {
        fontSize: 12,
        color: "#757575",
        marginTop: 4,
    },
    statDivider: {
        width: 1,
        height: 32,
        backgroundColor: "#252525",
    },
    actionsContainer: {
        marginBottom: 32,
    },
    actionButtons: {
        flexDirection: "row",
        gap: 12,
    },
    actionButton: {
        flex: 1,
        borderRadius: 16,
        overflow: "hidden",
    },
    actionGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 16,
        gap: 8,
    },
    actionText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    actionButtonSecondary: {
        width: 56,
        height: 56,
        borderRadius: 16,
        backgroundColor: "#1E1E1E",
        alignItems: "center",
        justifyContent: "center",
    },
    connectButton: {
        borderRadius: 16,
        overflow: "hidden",
    },
    connectGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 18,
        gap: 8,
    },
    connectText: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    section: {
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#757575",
        marginBottom: 12,
    },
    bio: {
        fontSize: 15,
        color: "#E0E0E0",
        lineHeight: 24,
    },
    skillsContainer: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    skillChip: {
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 12,
    },
    skillText: {
        fontSize: 14,
        color: "#6366f1",
        fontWeight: "500",
    },
    linksContainer: {
        gap: 12,
    },
    linkItem: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#121212",
        padding: 16,
        borderRadius: 12,
        gap: 12,
    },
    linkText: {
        fontSize: 15,
        color: "#FFFFFF",
        fontWeight: "500",
    },
});
