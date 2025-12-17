import React, { useState, useEffect, useCallback } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    Dimensions,
    Platform,
    Image,
    RefreshControl,
    TextInput,
} from "react-native";
import { FlashList } from "@shopify/flash-list";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
    FadeInUp,
    SlideInRight,
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming,
    interpolate,
    Layout,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import {
    ArrowLeft,
    Users,
    Star,
    MessageSquare,
    Heart,
    Search,
    Grid3X3,
    List,
    X,
    UserPlus,
    Filter,
    SortAsc,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");
const CARD_WIDTH = (width - 48) / 2;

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

type ViewMode = 'grid' | 'list';
type FilterType = 'all' | 'favorites' | 'recent';
type SortType = 'name' | 'recent' | 'strength';

export default function ConnectionsScreen({
    navigation,
}: ConnectionsScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const [connections, setConnections] = useState<Connection[]>([]);
    const [filteredConnections, setFilteredConnections] = useState<Connection[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [filter, setFilter] = useState<FilterType>("all");
    const [viewMode, setViewMode] = useState<ViewMode>("grid");
    const [searchQuery, setSearchQuery] = useState("");
    const [sortBy, setSortBy] = useState<SortType>("recent");
    const [showSearch, setShowSearch] = useState(false);

    // Animation values
    const searchBarHeight = useSharedValue(0);

    useFocusEffect(
        useCallback(() => {
            fetchConnections();
        }, [user])
    );

    useEffect(() => {
        filterAndSortConnections();
    }, [connections, filter, searchQuery, sortBy]);

    useEffect(() => {
        searchBarHeight.value = withSpring(showSearch ? 56 : 0, {
            damping: 15,
            stiffness: 100,
        });
    }, [showSearch]);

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

    const filterAndSortConnections = () => {
        let filtered = [...connections];

        // Apply filter
        if (filter === "favorites") {
            filtered = filtered.filter((c) => c.is_favorite);
        } else if (filter === "recent") {
            const oneWeekAgo = new Date();
            oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
            filtered = filtered.filter((c) => new Date(c.created_at) > oneWeekAgo);
        }

        // Apply search
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter((c) =>
                c.profile?.full_name?.toLowerCase().includes(query) ||
                c.profile?.headline?.toLowerCase().includes(query) ||
                c.profile?.company_name?.toLowerCase().includes(query) ||
                c.profile?.job_title?.toLowerCase().includes(query)
            );
        }

        // Apply sort
        filtered.sort((a, b) => {
            switch (sortBy) {
                case 'name':
                    return (a.profile?.full_name || '').localeCompare(b.profile?.full_name || '');
                case 'strength':
                    return (b.relationship_strength || 0) - (a.relationship_strength || 0);
                case 'recent':
                default:
                    return new Date(b.last_interaction_at || b.created_at).getTime() -
                        new Date(a.last_interaction_at || a.created_at).getTime();
            }
        });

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

        setConnections((prev) =>
            prev.map((c) =>
                c.id === connection.id ? { ...c, is_favorite: newValue } : c
            )
        );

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

    const openChat = async (connection: Connection) => {
        triggerHaptic();
        if (!user) return;

        try {
            const { data: existingChat } = await supabase
                .from("chats")
                .select("id")
                .or(
                    `and(user1_id.eq.${user.id},user2_id.eq.${connection.connected_user_id}),and(user1_id.eq.${connection.connected_user_id},user2_id.eq.${user.id})`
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
                    user2_id: connection.connected_user_id,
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
    };

    const searchBarStyle = useAnimatedStyle(() => ({
        height: searchBarHeight.value,
        opacity: interpolate(searchBarHeight.value, [0, 56], [0, 1]),
        overflow: 'hidden',
    }));

    // Grid Card Component
    const GridCard = ({ item, index }: { item: Connection; index: number }) => (
        <Animated.View
            entering={FadeInUp.delay(Math.min(index * 50, 200)).springify()}
            style={styles.gridCard}
        >
            <Pressable
                style={styles.gridCardPressable}
                onPress={() => {
                    triggerHaptic();
                    navigation.navigate("ConnectionDetail", { id: item.connected_user_id });
                }}
            >
                <LinearGradient
                    colors={["#1a1a2e", "#16213e"]}
                    style={styles.gridCardGradient}
                >
                    {/* Favorite Badge */}
                    <Pressable
                        onPress={(e) => {
                            e.stopPropagation();
                            toggleFavorite(item);
                        }}
                        style={styles.favoriteButton}
                    >
                        <Heart
                            size={16}
                            color={item.is_favorite ? "#ef4444" : "#6b7280"}
                            fill={item.is_favorite ? "#ef4444" : "transparent"}
                        />
                    </Pressable>

                    {/* Avatar */}
                    <View style={styles.gridAvatarContainer}>
                        {item.profile?.avatar_url ? (
                            <Image
                                source={{ uri: item.profile.avatar_url }}
                                style={styles.gridAvatar}
                            />
                        ) : (
                            <LinearGradient
                                colors={["#6366f1", "#a855f7"]}
                                style={styles.gridAvatarPlaceholder}
                            >
                                <ThemedText style={styles.gridAvatarText}>
                                    {item.profile?.full_name?.charAt(0) || "?"}
                                </ThemedText>
                            </LinearGradient>
                        )}
                        {/* Strength indicator ring */}
                        <View
                            style={[
                                styles.strengthRing,
                                { borderColor: getStrengthColor(item.relationship_strength || 50) }
                            ]}
                        />
                    </View>

                    {/* Info */}
                    <ThemedText style={styles.gridName} numberOfLines={1}>
                        {item.profile?.full_name || "Unknown"}
                    </ThemedText>
                    <ThemedText style={styles.gridHeadline} numberOfLines={2}>
                        {item.profile?.headline || item.profile?.job_title || "No headline"}
                    </ThemedText>

                    {/* Quick Actions */}
                    <View style={styles.gridActions}>
                        <Pressable
                            style={styles.gridActionButton}
                            onPress={(e) => {
                                e.stopPropagation();
                                openChat(item);
                            }}
                        >
                            <MessageSquare size={16} color="#6366f1" />
                        </Pressable>
                    </View>
                </LinearGradient>
            </Pressable>
        </Animated.View>
    );

    // List Card Component
    const ListCard = ({ item, index }: { item: Connection; index: number }) => (
        <Animated.View
            entering={SlideInRight.delay(Math.min(index * 40, 200)).springify()}
        >
            <Pressable
                style={styles.listCard}
                onPress={() => {
                    triggerHaptic();
                    navigation.navigate("ConnectionDetail", { id: item.connected_user_id });
                }}
            >
                <BlurView intensity={20} tint="dark" style={styles.listCardContent}>
                    {/* Avatar */}
                    {item.profile?.avatar_url ? (
                        <Image
                            source={{ uri: item.profile.avatar_url }}
                            style={styles.listAvatar}
                        />
                    ) : (
                        <LinearGradient
                            colors={["#6366f1", "#a855f7"]}
                            style={styles.listAvatarPlaceholder}
                        >
                            <ThemedText style={styles.listAvatarText}>
                                {item.profile?.full_name?.charAt(0) || "?"}
                            </ThemedText>
                        </LinearGradient>
                    )}

                    {/* Info */}
                    <View style={styles.listInfoContainer}>
                        <View style={styles.listNameRow}>
                            <ThemedText style={styles.listName} numberOfLines={1}>
                                {item.profile?.full_name || "Unknown"}
                            </ThemedText>
                            {item.is_favorite && (
                                <Heart size={14} color="#ef4444" fill="#ef4444" />
                            )}
                        </View>
                        <ThemedText style={styles.listHeadline} numberOfLines={1}>
                            {item.profile?.headline || item.profile?.job_title || "No headline"}
                        </ThemedText>
                        {item.profile?.company_name && (
                            <ThemedText style={styles.listCompany} numberOfLines={1}>
                                {item.profile.company_name}
                            </ThemedText>
                        )}
                    </View>

                    {/* Actions */}
                    <View style={styles.listActions}>
                        <Pressable
                            onPress={(e) => {
                                e.stopPropagation();
                                toggleFavorite(item);
                            }}
                            style={styles.listActionButton}
                        >
                            <Heart
                                size={18}
                                color={item.is_favorite ? "#ef4444" : "#6b7280"}
                                fill={item.is_favorite ? "#ef4444" : "transparent"}
                            />
                        </Pressable>
                        <Pressable
                            onPress={(e) => {
                                e.stopPropagation();
                                openChat(item);
                            }}
                            style={styles.listActionButton}
                        >
                            <MessageSquare size={18} color="#6366f1" />
                        </Pressable>
                    </View>
                </BlurView>
            </Pressable>
        </Animated.View>
    );

    const renderEmpty = () => (
        <Animated.View entering={FadeIn.delay(200)} style={styles.emptyContainer}>
            <LinearGradient
                colors={["rgba(99, 102, 241, 0.1)", "rgba(168, 85, 247, 0.05)"]}
                style={styles.emptyIconBg}
            >
                <Users size={48} color="#6366f1" />
            </LinearGradient>
            <ThemedText style={styles.emptyTitle}>
                {filter === "favorites"
                    ? "No Favorites Yet"
                    : searchQuery
                        ? "No Results Found"
                        : "No Connections Yet"}
            </ThemedText>
            <ThemedText style={styles.emptyText}>
                {filter === "favorites"
                    ? "Tap the heart on connections you want to keep close"
                    : searchQuery
                        ? "Try a different search term"
                        : "Scan QR codes to build your network"}
            </ThemedText>
            {filter === "all" && !searchQuery && (
                <Pressable
                    onPress={() => navigation.navigate("Scanner")}
                    style={styles.emptyButton}
                >
                    <LinearGradient
                        colors={["#6366f1", "#a855f7"]}
                        style={styles.emptyButtonGradient}
                    >
                        <UserPlus size={18} color="#FFFFFF" />
                        <ThemedText style={styles.emptyButtonText}>
                            Add Connection
                        </ThemedText>
                    </LinearGradient>
                </Pressable>
            )}
        </Animated.View>
    );

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#0a0a1a", "#050510", "#020208"]}
                style={StyleSheet.absoluteFill}
            />

            {/* Header */}
            <Animated.View
                entering={FadeIn}
                style={[styles.header, { paddingTop: insets.top + 8 }]}
            >
                <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
                    <ArrowLeft size={22} color="#FFFFFF" />
                </Pressable>

                <ThemedText style={styles.headerTitle}>My Network</ThemedText>

                <View style={styles.headerActions}>
                    <Pressable
                        onPress={() => {
                            triggerHaptic();
                            setShowSearch(!showSearch);
                            if (showSearch) setSearchQuery("");
                        }}
                        style={styles.headerActionButton}
                    >
                        {showSearch ? (
                            <X size={20} color="#FFFFFF" />
                        ) : (
                            <Search size={20} color="#FFFFFF" />
                        )}
                    </Pressable>
                    <Pressable
                        onPress={() => {
                            triggerHaptic();
                            setViewMode(viewMode === 'grid' ? 'list' : 'grid');
                        }}
                        style={styles.headerActionButton}
                    >
                        {viewMode === 'grid' ? (
                            <List size={20} color="#FFFFFF" />
                        ) : (
                            <Grid3X3 size={20} color="#FFFFFF" />
                        )}
                    </Pressable>
                </View>
            </Animated.View>

            {/* Search Bar */}
            <Animated.View style={[styles.searchBarContainer, searchBarStyle]}>
                <View style={styles.searchInputWrapper}>
                    <Search size={18} color="#6b7280" />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search connections..."
                        placeholderTextColor="#6b7280"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        autoFocus={showSearch}
                    />
                    {searchQuery.length > 0 && (
                        <Pressable onPress={() => setSearchQuery("")}>
                            <X size={18} color="#6b7280" />
                        </Pressable>
                    )}
                </View>
            </Animated.View>

            {/* Filter Tabs */}
            <Animated.View entering={FadeInDown.delay(100)} style={styles.filterContainer}>
                <View style={styles.filterTabs}>
                    {(['all', 'favorites', 'recent'] as FilterType[]).map((f) => (
                        <Pressable
                            key={f}
                            onPress={() => {
                                triggerHaptic();
                                setFilter(f);
                            }}
                            style={[
                                styles.filterTab,
                                filter === f && styles.filterTabActive,
                            ]}
                        >
                            {f === 'favorites' && <Star size={14} color={filter === f ? "#FFFFFF" : "#6b7280"} />}
                            {f === 'all' && <Users size={14} color={filter === f ? "#FFFFFF" : "#6b7280"} />}
                            {f === 'recent' && <SortAsc size={14} color={filter === f ? "#FFFFFF" : "#6b7280"} />}
                            <ThemedText
                                style={[
                                    styles.filterTabText,
                                    filter === f && styles.filterTabTextActive,
                                ]}
                            >
                                {f.charAt(0).toUpperCase() + f.slice(1)}
                            </ThemedText>
                        </Pressable>
                    ))}
                </View>

                {/* Connection Count */}
                <View style={styles.countBadge}>
                    <ThemedText style={styles.countText}>
                        {filteredConnections.length}
                    </ThemedText>
                </View>
            </Animated.View>

            {/* Connections List */}
            {viewMode === 'grid' ? (
                <FlashList
                    data={filteredConnections}
                    renderItem={({ item, index }) => <GridCard item={item} index={index} />}
                    keyExtractor={(item) => item.id}
                    numColumns={2}
                    contentContainerStyle={styles.gridContent}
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
            ) : (
                <FlashList
                    data={filteredConnections}
                    renderItem={({ item, index }) => <ListCard item={item} index={index} />}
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
            )}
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
        paddingBottom: 12,
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    headerActions: {
        flexDirection: "row",
        gap: 8,
    },
    headerActionButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
    },

    // Search Bar
    searchBarContainer: {
        paddingHorizontal: 16,
        marginBottom: 8,
    },
    searchInputWrapper: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        borderRadius: 12,
        paddingHorizontal: 16,
        gap: 12,
        height: 48,
    },
    searchInput: {
        flex: 1,
        color: "#FFFFFF",
        fontSize: 15,
    },

    // Filter Tabs
    filterContainer: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        marginBottom: 16,
    },
    filterTabs: {
        flexDirection: "row",
        gap: 8,
    },
    filterTab: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: 20,
        backgroundColor: "rgba(255, 255, 255, 0.05)",
        gap: 6,
    },
    filterTabActive: {
        backgroundColor: "#6366f1",
    },
    filterTabText: {
        fontSize: 13,
        color: "#6b7280",
        fontWeight: "600",
    },
    filterTabTextActive: {
        color: "#FFFFFF",
    },
    countBadge: {
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
    },
    countText: {
        fontSize: 14,
        fontWeight: "700",
        color: "#6366f1",
    },

    // Grid View
    gridContent: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },
    gridCard: {
        width: CARD_WIDTH,
        margin: 4,
    },
    gridCardPressable: {
        borderRadius: 20,
        overflow: "hidden",
    },
    gridCardGradient: {
        padding: 16,
        alignItems: "center",
        minHeight: 180,
    },
    favoriteButton: {
        position: "absolute",
        top: 12,
        right: 12,
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: "rgba(0, 0, 0, 0.3)",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1,
    },
    gridAvatarContainer: {
        position: "relative",
        marginBottom: 12,
    },
    gridAvatar: {
        width: 64,
        height: 64,
        borderRadius: 32,
    },
    gridAvatarPlaceholder: {
        width: 64,
        height: 64,
        borderRadius: 32,
        alignItems: "center",
        justifyContent: "center",
    },
    gridAvatarText: {
        fontSize: 24,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    strengthRing: {
        position: "absolute",
        top: -3,
        left: -3,
        width: 70,
        height: 70,
        borderRadius: 35,
        borderWidth: 3,
    },
    gridName: {
        fontSize: 15,
        fontWeight: "700",
        color: "#FFFFFF",
        textAlign: "center",
        marginBottom: 4,
    },
    gridHeadline: {
        fontSize: 12,
        color: "#9ca3af",
        textAlign: "center",
        lineHeight: 16,
    },
    gridActions: {
        marginTop: 12,
    },
    gridActionButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        alignItems: "center",
        justifyContent: "center",
    },

    // List View
    listContent: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },
    listCard: {
        marginBottom: 4,
        borderRadius: 16,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.05)",
    },
    listCardContent: {
        flexDirection: "row",
        alignItems: "center",
        padding: 14,
        backgroundColor: "rgba(26, 26, 46, 0.8)",
    },
    listAvatar: {
        width: 52,
        height: 52,
        borderRadius: 26,
        borderWidth: 2,
        borderColor: "#6366f1",
    },
    listAvatarPlaceholder: {
        width: 52,
        height: 52,
        borderRadius: 26,
        alignItems: "center",
        justifyContent: "center",
    },
    listAvatarText: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    listInfoContainer: {
        flex: 1,
        marginLeft: 14,
    },
    listNameRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    listName: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    listHeadline: {
        fontSize: 13,
        color: "#d1d5db",
        marginTop: 2,
    },
    listCompany: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 2,
    },
    listStrengthContainer: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 8,
        gap: 8,
    },
    listStrengthBar: {
        flex: 1,
        height: 4,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        borderRadius: 2,
        overflow: "hidden",
    },
    listStrengthFill: {
        height: "100%",
        borderRadius: 2,
    },
    listStrengthText: {
        fontSize: 11,
        color: "#6b7280",
        fontWeight: "600",
    },
    listActions: {
        flexDirection: "row",
        gap: 8,
    },
    listActionButton: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
    },

    // Empty State
    emptyContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 32,
        paddingTop: 80,
    },
    emptyIconBg: {
        width: 100,
        height: 100,
        borderRadius: 50,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 24,
    },
    emptyTitle: {
        fontSize: 22,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 8,
    },
    emptyText: {
        fontSize: 15,
        color: "#6b7280",
        textAlign: "center",
        lineHeight: 22,
    },
    emptyButton: {
        marginTop: 24,
        borderRadius: 16,
        overflow: "hidden",
    },
    emptyButtonGradient: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingVertical: 14,
        paddingHorizontal: 24,
    },
    emptyButtonText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
});
