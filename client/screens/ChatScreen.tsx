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
    MessageSquare,
    Send,
    MoreVertical,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");

interface ChatScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface Chat {
    id: string;
    user1_id: string;
    user2_id: string;
    last_message_text: string;
    last_message_at: string;
    last_message_sender_id: string;
    user1_unread_count: number;
    user2_unread_count: number;
    other_user: {
        id: string;
        full_name: string;
        headline: string;
        avatar_url: string | null;
    };
}

export default function ChatScreen({ navigation }: ChatScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const [chats, setChats] = useState<Chat[]>([]);
    const [filteredChats, setFilteredChats] = useState<Chat[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);

    useEffect(() => {
        fetchChats();
        subscribeToChats();
    }, [user]);

    useEffect(() => {
        filterChats();
    }, [chats, searchQuery]);

    const fetchChats = async () => {
        if (!user) return;

        try {
            // Get chats where user is either user1 or user2
            const { data: chats1, error: error1 } = await supabase
                .from("chats")
                .select(`
          id,
          user1_id,
          user2_id,
          last_message_text,
          last_message_at,
          last_message_sender_id,
          user1_unread_count,
          user2_unread_count,
          other_user:user2_id (
            id,
            full_name,
            headline,
            avatar_url
          )
        `)
                .eq("user1_id", user.id)
                .eq("is_active", true)
                .order("last_message_at", { ascending: false });

            const { data: chats2, error: error2 } = await supabase
                .from("chats")
                .select(`
          id,
          user1_id,
          user2_id,
          last_message_text,
          last_message_at,
          last_message_sender_id,
          user1_unread_count,
          user2_unread_count,
          other_user:user1_id (
            id,
            full_name,
            headline,
            avatar_url
          )
        `)
                .eq("user2_id", user.id)
                .eq("is_active", true)
                .order("last_message_at", { ascending: false });

            // Helper to map chat data properly
            const mapChatData = (item: any): Chat => {
                const otherUserData = Array.isArray(item.other_user) ? item.other_user[0] : item.other_user;
                return {
                    id: item.id,
                    user1_id: item.user1_id,
                    user2_id: item.user2_id,
                    last_message_text: item.last_message_text,
                    last_message_at: item.last_message_at,
                    last_message_sender_id: item.last_message_sender_id,
                    user1_unread_count: item.user1_unread_count,
                    user2_unread_count: item.user2_unread_count,
                    other_user: otherUserData || {
                        id: '',
                        full_name: 'Unknown',
                        headline: '',
                        avatar_url: null,
                    },
                };
            };

            const allChats = [
                ...(chats1 || []).map(mapChatData),
                ...(chats2 || []).map(mapChatData),
            ].sort(
                (a, b) =>
                    new Date(b.last_message_at || 0).getTime() -
                    new Date(a.last_message_at || 0).getTime()
            );

            setChats(allChats);
        } catch (e) {
            console.log("Error fetching chats:", e);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    };

    const subscribeToChats = () => {
        if (!user) return;

        const channel = supabase
            .channel("chats-realtime")
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "chats",
                    filter: `user1_id=eq.${user.id}`,
                },
                () => fetchChats()
            )
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "chats",
                    filter: `user2_id=eq.${user.id}`,
                },
                () => fetchChats()
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    };

    const filterChats = () => {
        if (!searchQuery.trim()) {
            setFilteredChats(chats);
            return;
        }

        const query = searchQuery.toLowerCase();
        const filtered = chats.filter((c) =>
            c.other_user?.full_name?.toLowerCase().includes(query)
        );
        setFilteredChats(filtered);
    };

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const getUnreadCount = (chat: Chat) => {
        if (!user) return 0;
        return chat.user1_id === user.id
            ? chat.user1_unread_count
            : chat.user2_unread_count;
    };

    const formatTime = (dateStr: string) => {
        if (!dateStr) return "";
        const date = new Date(dateStr);
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));

        if (days === 0) {
            return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        } else if (days === 1) {
            return "Yesterday";
        } else if (days < 7) {
            return date.toLocaleDateString([], { weekday: "short" });
        } else {
            return date.toLocaleDateString([], { month: "short", day: "numeric" });
        }
    };

    const onRefresh = () => {
        setIsRefreshing(true);
        fetchChats();
    };

    const renderChat = ({ item, index }: { item: Chat; index: number }) => {
        const unreadCount = getUnreadCount(item);
        const isUnread = unreadCount > 0;

        return (
            <Animated.View entering={SlideInRight.delay(index * 50)}>
                <Pressable
                    style={styles.chatCard}
                    onPress={() => {
                        triggerHaptic();
                        navigation.navigate("ChatRoom", { chatId: item.id });
                    }}
                >
                    <BlurView intensity={20} tint="dark" style={styles.chatCardContent}>
                        {/* Avatar */}
                        {item.other_user?.avatar_url ? (
                            <Image
                                source={{ uri: item.other_user.avatar_url }}
                                style={[styles.avatar, isUnread && styles.avatarUnread]}
                            />
                        ) : (
                            <View style={[styles.avatarPlaceholder, isUnread && styles.avatarUnread]}>
                                <ThemedText style={styles.avatarText}>
                                    {item.other_user?.full_name?.charAt(0) || "?"}
                                </ThemedText>
                            </View>
                        )}

                        {/* Info */}
                        <View style={styles.infoContainer}>
                            <View style={styles.nameRow}>
                                <ThemedText
                                    style={[styles.name, isUnread && styles.nameUnread]}
                                    numberOfLines={1}
                                >
                                    {item.other_user?.full_name || "Unknown"}
                                </ThemedText>
                                <ThemedText style={styles.time}>
                                    {formatTime(item.last_message_at)}
                                </ThemedText>
                            </View>
                            <View style={styles.messageRow}>
                                <ThemedText
                                    style={[styles.message, isUnread && styles.messageUnread]}
                                    numberOfLines={1}
                                >
                                    {item.last_message_text || "No messages yet"}
                                </ThemedText>
                                {isUnread && (
                                    <View style={styles.unreadBadge}>
                                        <ThemedText style={styles.unreadText}>
                                            {unreadCount > 9 ? "9+" : unreadCount}
                                        </ThemedText>
                                    </View>
                                )}
                            </View>
                        </View>
                    </BlurView>
                </Pressable>
            </Animated.View>
        );
    };

    const renderEmpty = () => (
        <View style={styles.emptyContainer}>
            <MessageSquare size={64} color="#757575" />
            <ThemedText style={styles.emptyTitle}>No Messages Yet</ThemedText>
            <ThemedText style={styles.emptyText}>
                Connect with people to start chatting
            </ThemedText>
            <Pressable
                onPress={() => navigation.navigate("Connections")}
                style={styles.connectButton}
            >
                <LinearGradient
                    colors={["#6366f1", "#a855f7"]}
                    style={styles.connectButtonGradient}
                >
                    <ThemedText style={styles.connectButtonText}>
                        View Connections
                    </ThemedText>
                </LinearGradient>
            </Pressable>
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
                <ThemedText style={styles.headerTitle}>Messages</ThemedText>
                <View style={styles.headerRight} />
            </Animated.View>

            {/* Search Bar */}
            <Animated.View entering={FadeInDown.delay(100)} style={styles.searchContainer}>
                <View style={styles.searchBar}>
                    <SearchIcon size={20} color="#757575" />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search messages..."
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
            </Animated.View>

            {/* Chat List - FlashList for performance */}
            <FlashList
                data={filteredChats}
                renderItem={renderChat}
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
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        color: "#FFFFFF",
        marginLeft: 12,
    },
    listContent: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },
    listContentEmpty: {
        flex: 1,
    },
    chatCard: {
        marginBottom: 8,
        borderRadius: 16,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "#252525",
    },
    chatCardContent: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        backgroundColor: "rgba(25, 25, 25, 0.8)",
    },
    avatar: {
        width: 52,
        height: 52,
        borderRadius: 26,
    },
    avatarUnread: {
        borderWidth: 2,
        borderColor: "#6366f1",
    },
    avatarPlaceholder: {
        width: 52,
        height: 52,
        borderRadius: 26,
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
    nameRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 4,
    },
    name: {
        fontSize: 16,
        fontWeight: "500",
        color: "#FFFFFF",
        flex: 1,
    },
    nameUnread: {
        fontWeight: "700",
    },
    time: {
        fontSize: 12,
        color: "#757575",
        marginLeft: 8,
    },
    messageRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    message: {
        flex: 1,
        fontSize: 14,
        color: "#757575",
    },
    messageUnread: {
        color: "#E0E0E0",
    },
    unreadBadge: {
        backgroundColor: "#6366f1",
        minWidth: 20,
        height: 20,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 6,
        marginLeft: 8,
    },
    unreadText: {
        fontSize: 11,
        fontWeight: "700",
        color: "#FFFFFF",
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
    connectButton: {
        marginTop: 24,
        borderRadius: 16,
        overflow: "hidden",
    },
    connectButtonGradient: {
        paddingVertical: 16,
        paddingHorizontal: 32,
    },
    connectButtonText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
});
