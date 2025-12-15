import React, { useState, useEffect } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    TextInput,
    Dimensions,
    Platform,
    Image,
    RefreshControl,
} from "react-native";
import { FlashList } from "@shopify/flash-list";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
    SlideInRight,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Search as SearchIcon,
    X,
    Users,
    Star,
    MessageSquare,
    Heart,
    HeartOff,
    MoreVertical,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");

interface ConnectionsScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface Connection {
    id: string;
    connected_user_id: string;
    relationship_strength: number;
    is_favorite: boolean;
    last_interaction_at: string;
    created_at: string;
    notes: string;
    profile: {
        id: string;
        full_name: string;
        headline: string;
        avatar_url: string | null;
        job_title: string;
        company_name: string;
        professional_category: string;
    };
}

export default function ConnectionsScreen({
    navigation,
}: ConnectionsScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const [connections, setConnections] = useState<Connection[]>([]);
    const [filteredConnections, setFilteredConnections] = useState<Connection[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [filter, setFilter] = useState<"all" | "favorites">("all");

    useEffect(() => {
        fetchConnections();

        // Set up real-time subscription for new connections
        if (!user) return;

        const channel = supabase
            .channel("connections-realtime")
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "connections",
                    filter: `user_id=eq.${user.id}`,
                },
                () => {
                    fetchConnections();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [user]);

    useEffect(() => {
        filterConnections();
    }, [connections, searchQuery, filter]);

    const fetchConnections = async () => {
        if (!user) return;

        try {
            const { data, error } = await supabase
                .from("connections")
                .select(`
          id,
          connected_user_id,
          relationship_strength,
          is_favorite,
          last_interaction_at,
          created_at,
          notes,
          profile:connected_user_id (
            id,
            full_name,
            headline,
            avatar_url,
            job_title,
            company_name,
            professional_category
          )
        `)
                .eq("user_id", user.id)
                .order("last_interaction_at", { ascending: false });

            if (error) throw error;

            // Properly map Supabase join data (profile can be array or object)
            const mappedConnections: Connection[] = (data || []).map((item) => {
                const profileData = Array.isArray(item.profile) ? item.profile[0] : item.profile;
                return {
                    id: item.id,
                    connected_user_id: item.connected_user_id,
                    relationship_strength: item.relationship_strength,
                    is_favorite: item.is_favorite,
                    last_interaction_at: item.last_interaction_at,
                    created_at: item.created_at,
                    notes: item.notes,
                    profile: profileData || {
                        id: item.connected_user_id,
                        full_name: 'Unknown',
                        headline: '',
                        avatar_url: null,
                        job_title: '',
                        company_name: '',
                        professional_category: '',
                    },
                };
            });

            setConnections(mappedConnections);
        } catch (e) {
            console.log("Error fetching connections:", e);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    };

    const filterConnections = () => {
        let filtered = connections;

        // Apply search filter
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter(
                (c) =>
                    c.profile?.full_name?.toLowerCase().includes(query) ||
                    c.profile?.headline?.toLowerCase().includes(query) ||
                    c.profile?.company_name?.toLowerCase().includes(query)
            );
        }

        // Apply favorites filter
        if (filter === "favorites") {
            filtered = filtered.filter((c) => c.is_favorite);
        }

        setFilteredConnections(filtered);
    };

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const toggleFavorite = async (connection: Connection) => {
        triggerHaptic();
        const newValue = !connection.is_favorite;

        // Optimistic update
        setConnections((prev) =>
            prev.map((c) =>
                c.id === connection.id ? { ...c, is_favorite: newValue } : c
            )
        );

        // Update in database
        await supabase
            .from("connections")
            .update({ is_favorite: newValue })
            .eq("id", connection.id);
    };

    const onRefresh = () => {
        setIsRefreshing(true);
        fetchConnections();
    };

    const getStrengthColor = (strength: number) => {
        if (strength >= 75) return "#22c55e";
        if (strength >= 50) return "#6366f1";
        if (strength >= 25) return "#f59e0b";
        return "#757575";
    };

    const renderConnection = ({ item, index }: { item: Connection; index: number }) => (
        <Animated.View entering={SlideInRight.delay(index * 50)}>
            <Pressable
                style={styles.connectionCard}
                onPress={() => {
                    triggerHaptic();
                    navigation.navigate("ConnectionDetail", { id: item.connected_user_id });
                }}
            >
                <BlurView intensity={20} tint="dark" style={styles.connectionCardContent}>
                    {/* Avatar */}
                    {item.profile?.avatar_url ? (
                        <Image
                            source={{ uri: item.profile.avatar_url }}
                            style={styles.avatar}
                        />
                    ) : (
                        <View style={styles.avatarPlaceholder}>
                            <ThemedText style={styles.avatarText}>
                                {item.profile?.full_name?.charAt(0) || "?"}
                            </ThemedText>
                        </View>
                    )}

                    {/* Info */}
                    <View style={styles.infoContainer}>
                        <ThemedText style={styles.name} numberOfLines={1}>
                            {item.profile?.full_name || "Unknown"}
                        </ThemedText>
                        <ThemedText style={styles.headline} numberOfLines={1}>
                            {item.profile?.headline ||
                                item.profile?.job_title ||
                                "No headline"}
                        </ThemedText>
                        {item.profile?.company_name && (
                            <ThemedText style={styles.company} numberOfLines={1}>
                                {item.profile.company_name}
                            </ThemedText>
                        )}

                        {/* Relationship Strength Bar */}
                        <View style={styles.strengthContainer}>
                            <View style={styles.strengthBar}>
                                <View
                                    style={[
                                        styles.strengthFill,
                                        {
                                            width: `${item.relationship_strength || 50}%`,
                                            backgroundColor: getStrengthColor(item.relationship_strength || 50),
                                        },
                                    ]}
                                />
                            </View>
                            <ThemedText style={styles.strengthText}>
                                {item.relationship_strength || 50}%
                            </ThemedText>
                        </View>
                    </View>

                    {/* Actions */}
                    <View style={styles.actions}>
                        <Pressable
                            onPress={() => toggleFavorite(item)}
                            style={styles.actionButton}
                        >
                            {item.is_favorite ? (
                                <Heart size={20} color="#ef4444" fill="#ef4444" />
                            ) : (
                                <Heart size={20} color="#757575" />
                            )}
                        </Pressable>
                        <Pressable
                            onPress={async () => {
                                triggerHaptic();
                                if (!user) return;

                                try {
                                    // Check for existing chat
                                    const { data: existingChat } = await supabase
                                        .from("chats")
                                        .select("id")
                                        .or(
                                            `and(user1_id.eq.${user.id},user2_id.eq.${item.connected_user_id}),and(user1_id.eq.${item.connected_user_id},user2_id.eq.${user.id})`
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
                                            user2_id: item.connected_user_id,
                                        })
                                        .select("id")
                                        .single();

                                    if (error) throw error;
                                    if (newChat) {
                                        navigation.navigate("ChatRoom", { chatId: newChat.id });
                                    }
                                } catch (e) {
                                    console.log("Error opening chat:", e);
                                }
                            }}
                            style={styles.actionButton}
                        >
                            <MessageSquare size={20} color="#6366f1" />
                        </Pressable>
                    </View>
                </BlurView>
            </Pressable>
        </Animated.View>
    );

    const renderEmpty = () => (
        <View style={styles.emptyContainer}>
            <Users size={64} color="#757575" />
            <ThemedText style={styles.emptyTitle}>
                {filter === "favorites" ? "No Favorites Yet" : "No Connections Yet"}
            </ThemedText>
            <ThemedText style={styles.emptyText}>
                {filter === "favorites"
                    ? "Heart your favorite connections to see them here"
                    : "Scan QR codes to connect with people"}
            </ThemedText>
            {filter === "all" && (
                <Pressable
                    onPress={() => navigation.navigate("Scanner")}
                    style={styles.scanButton}
                >
                    <LinearGradient
                        colors={["#6366f1", "#a855f7"]}
                        style={styles.scanButtonGradient}
                    >
                        <ThemedText style={styles.scanButtonText}>
                            Scan to Connect
                        </ThemedText>
                    </LinearGradient>
                </Pressable>
            )}
        </View>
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
                <ThemedText style={styles.headerTitle}>My Network</ThemedText>
                <View style={styles.headerRight}>
                    <ThemedText style={styles.connectionCount}>
                        {connections.length}
                    </ThemedText>
                </View>
            </Animated.View>

            {/* Search Bar */}
            <Animated.View entering={FadeInDown.delay(100)} style={styles.searchContainer}>
                <View style={styles.searchBar}>
                    <SearchIcon size={20} color="#757575" />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search connections..."
                        placeholderTextColor="#757575"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                    {searchQuery.length > 0 && (
                        <Pressable onPress={() => setSearchQuery("")}>
                            <X size={20} color="#757575" />
                        </Pressable>
                    )}
                </View>

                {/* Filter Tabs */}
                <View style={styles.filterTabs}>
                    <Pressable
                        onPress={() => setFilter("all")}
                        style={[
                            styles.filterTab,
                            filter === "all" && styles.filterTabActive,
                        ]}
                    >
                        <Users size={16} color={filter === "all" ? "#6366f1" : "#757575"} />
                        <ThemedText
                            style={[
                                styles.filterTabText,
                                filter === "all" && styles.filterTabTextActive,
                            ]}
                        >
                            All
                        </ThemedText>
                    </Pressable>
                    <Pressable
                        onPress={() => setFilter("favorites")}
                        style={[
                            styles.filterTab,
                            filter === "favorites" && styles.filterTabActive,
                        ]}
                    >
                        <Star
                            size={16}
                            color={filter === "favorites" ? "#6366f1" : "#757575"}
                        />
                        <ThemedText
                            style={[
                                styles.filterTabText,
                                filter === "favorites" && styles.filterTabTextActive,
                            ]}
                        >
                            Favorites
                        </ThemedText>
                    </Pressable>
                </View>
            </Animated.View>

            {/* Connections List - FlashList for performance */}
            <FlashList
                data={filteredConnections}
                renderItem={renderConnection}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={renderEmpty}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={onRefresh}
                        tintColor="#6366f1"
                    />
                }
            />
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
    headerRight: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "#1E1E1E",
        alignItems: "center",
        justifyContent: "center",
    },
    connectionCount: {
        fontSize: 18,
        fontWeight: "700",
        color: "#6366f1",
    },
    searchContainer: {
        paddingHorizontal: 16,
        marginBottom: 16,
    },
    searchBar: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#1E1E1E",
        borderRadius: 12,
        paddingHorizontal: 16,
        height: 48,
        marginBottom: 12,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        color: "#FFFFFF",
        marginLeft: 12,
    },
    filterTabs: {
        flexDirection: "row",
        gap: 12,
    },
    filterTab: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: 20,
        backgroundColor: "#1E1E1E",
        gap: 6,
    },
    filterTabActive: {
        backgroundColor: "rgba(99, 102, 241, 0.15)",
    },
    filterTabText: {
        fontSize: 14,
        color: "#757575",
        fontWeight: "500",
    },
    filterTabTextActive: {
        color: "#6366f1",
    },
    listContent: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },
    listContentEmpty: {
        flex: 1,
    },
    connectionCard: {
        marginBottom: 12,
        borderRadius: 16,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "#252525",
    },
    connectionCardContent: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        backgroundColor: "rgba(25, 25, 25, 0.8)",
    },
    avatar: {
        width: 56,
        height: 56,
        borderRadius: 28,
        borderWidth: 2,
        borderColor: "#6366f1",
    },
    avatarPlaceholder: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
    },
    avatarText: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    infoContainer: {
        flex: 1,
        marginLeft: 12,
    },
    name: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    headline: {
        fontSize: 13,
        color: "#E0E0E0",
        marginTop: 2,
    },
    company: {
        fontSize: 12,
        color: "#757575",
        marginTop: 2,
    },
    strengthContainer: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 8,
        gap: 8,
    },
    strengthBar: {
        flex: 1,
        height: 4,
        backgroundColor: "#252525",
        borderRadius: 2,
        overflow: "hidden",
    },
    strengthFill: {
        height: "100%",
        borderRadius: 2,
    },
    strengthText: {
        fontSize: 11,
        color: "#757575",
        fontWeight: "500",
    },
    actions: {
        flexDirection: "row",
        gap: 8,
    },
    actionButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "#252525",
        alignItems: "center",
        justifyContent: "center",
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
    scanButton: {
        marginTop: 24,
        borderRadius: 16,
        overflow: "hidden",
    },
    scanButtonGradient: {
        paddingVertical: 16,
        paddingHorizontal: 32,
    },
    scanButtonText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
});
