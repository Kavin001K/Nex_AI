/**
 * ChatScreen.tsx
 * 
 * PREMIUM CHAT LIST SCREEN V2
 * Features:
 * - Read/Unread states with visual indicators
 * - Online status dots on avatars
 * - Sleek continuous list with dividers
 * - Pastel color palette for default avatars
 * - Search functionality
 * - Floating Action Button for new chats
 * - Swipe actions (delete, mute, archive)
 * - Long press context menu
 * - Relative timestamps
 * - Staggered entry animations
 * - Press feedback effects
 * - Typing indicators
 * - Pinned chats support
 * - Draft indicators
 */

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    Dimensions,
    Platform,
    Image,
    RefreshControl,
    TextInput,
    Modal,
    Alert,
    Animated as RNAnimated,
    PanResponder,
} from "react-native";
import { FlashList } from "@shopify/flash-list";
import { LinearGradient } from "expo-linear-gradient";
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
    withRepeat,
    withSequence,
    runOnJS,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import {
    ArrowLeft,
    MessageSquare,
    Search,
    Plus,
    PenSquare,
    Pin,
    BellOff,
    Trash2,
    Archive,
    MailOpen,
    X,
    MoreHorizontal,
    Ban,
    Volume2,
    VolumeX,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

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
    is_pinned?: boolean;
    is_muted?: boolean;
    draft?: string;
    other_user: {
        id: string;
        full_name: string;
        headline: string;
        avatar_url: string | null;
        is_online?: boolean;
        last_seen?: string;
        is_typing?: boolean;
    };
}

// Pastel color palette for default avatars
const AVATAR_COLORS = [
    ['#FF6B6B', '#FF8E8E'], // Coral
    ['#4ECDC4', '#6EE7DE'], // Teal
    ['#45B7D1', '#69C9E0'], // Sky Blue
    ['#96CEB4', '#A8E6CF'], // Mint
    ['#FFEAA7', '#FDCB6E'], // Yellow
    ['#DDA0DD', '#E6B3E6'], // Plum
    ['#98D8C8', '#B2E6D8'], // Sage
    ['#F7DC6F', '#F9E79F'], // Butter
    ['#BB8FCE', '#D2A8E0'], // Lavender
    ['#85C1E9', '#A5D8F0'], // Powder Blue
];

// Get consistent color for user
const getAvatarColor = (name: string): string[] => {
    const index = name.charCodeAt(0) % AVATAR_COLORS.length;
    return AVATAR_COLORS[index];
};

export default function ChatScreen({ navigation }: ChatScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();

    const [chats, setChats] = useState<Chat[]>([]);
    const [filteredChats, setFilteredChats] = useState<Chat[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [showSearch, setShowSearch] = useState(false);
    const [contextMenu, setContextMenu] = useState<{ visible: boolean; chat: Chat | null; x: number; y: number }>({
        visible: false,
        chat: null,
        x: 0,
        y: 0,
    });

    // Animation values
    const fabScale = useSharedValue(1);
    const searchInputWidth = useSharedValue(0);

    // Load chats on focus
    useFocusEffect(
        useCallback(() => {
            if (user) {
                fetchChats();
            }
        }, [user])
    );

    useEffect(() => {
        const cleanup = subscribeToChats();
        return () => {
            if (cleanup) cleanup();
        };
    }, [user]);

    // Filter chats based on search
    useEffect(() => {
        if (searchQuery.trim() === "") {
            setFilteredChats(sortChats(chats));
        } else {
            const query = searchQuery.toLowerCase();
            const filtered = chats.filter(chat =>
                chat.other_user?.full_name?.toLowerCase().includes(query) ||
                chat.last_message_text?.toLowerCase().includes(query)
            );
            setFilteredChats(sortChats(filtered));
        }
    }, [chats, searchQuery]);

    // Sort chats: pinned first, then by last_message_at
    const sortChats = (chatList: Chat[]) => {
        return [...chatList].sort((a, b) => {
            // Pinned chats first
            if (a.is_pinned && !b.is_pinned) return -1;
            if (!a.is_pinned && b.is_pinned) return 1;
            // Then by date
            return new Date(b.last_message_at || 0).getTime() - new Date(a.last_message_at || 0).getTime();
        });
    };

    const fetchChats = async () => {
        if (!user) return;

        try {
            const { data: chats1 } = await supabase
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

            const { data: chats2 } = await supabase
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
                    is_pinned: false, // TODO: Fetch from user preferences
                    is_muted: false,
                    other_user: otherUserData || {
                        id: '',
                        full_name: 'Unknown',
                        headline: '',
                        avatar_url: null,
                        is_online: false,
                    },
                };
            };

            const allChats = [
                ...(chats1 || []).map(mapChatData),
                ...(chats2 || []).map(mapChatData),
            ];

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
                { event: "*", schema: "public", table: "chats", filter: `user1_id=eq.${user.id}` },
                () => fetchChats()
            )
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "chats", filter: `user2_id=eq.${user.id}` },
                () => fetchChats()
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    };

    const triggerHaptic = (type: "light" | "medium" | "heavy" = "light") => {
        if (Platform.OS === "web") return;
        try {
            if (type === "heavy") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            else if (type === "medium") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const getUnreadCount = (chat: Chat) => {
        if (!user) return 0;
        return chat.user1_id === user.id ? chat.user1_unread_count : chat.user2_unread_count;
    };

    // Premium relative time formatting
    const formatTime = (dateStr: string) => {
        if (!dateStr) return "";
        const date = new Date(dateStr);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.floor(diffMs / (1000 * 60));
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffMins < 1) return "Just now";
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24 && diffDays === 0) {
            return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        }
        if (diffDays === 1) return "Yesterday";
        if (diffDays < 7) return date.toLocaleDateString([], { weekday: "short" });
        return date.toLocaleDateString([], { month: "short", day: "numeric" });
    };

    const onRefresh = () => {
        setIsRefreshing(true);
        fetchChats();
    };

    const handleFabPress = () => {
        triggerHaptic("medium");
        fabScale.value = withSequence(
            withSpring(0.9),
            withSpring(1)
        );
        navigation.navigate("Connections");
    };

    const handleLongPress = (chat: Chat, event: any) => {
        triggerHaptic("medium");
        setContextMenu({
            visible: true,
            chat,
            x: event.nativeEvent.pageX,
            y: event.nativeEvent.pageY,
        });
    };

    const handleContextAction = (action: string, chat: Chat) => {
        setContextMenu({ visible: false, chat: null, x: 0, y: 0 });
        triggerHaptic();

        switch (action) {
            case "pin":
                // Toggle pin
                setChats(prev => prev.map(c =>
                    c.id === chat.id ? { ...c, is_pinned: !c.is_pinned } : c
                ));
                break;
            case "mute":
                setChats(prev => prev.map(c =>
                    c.id === chat.id ? { ...c, is_muted: !c.is_muted } : c
                ));
                break;
            case "delete":
                Alert.alert(
                    "Delete Chat",
                    `Delete conversation with ${chat.other_user?.full_name}?`,
                    [
                        { text: "Cancel", style: "cancel" },
                        {
                            text: "Delete",
                            style: "destructive",
                            onPress: () => {
                                // TODO: Implement delete
                                setChats(prev => prev.filter(c => c.id !== chat.id));
                            }
                        }
                    ]
                );
                break;
            case "block":
                Alert.alert(
                    "Block User",
                    `Block ${chat.other_user?.full_name}? They won't be able to message you.`,
                    [
                        { text: "Cancel", style: "cancel" },
                        { text: "Block", style: "destructive", onPress: () => { } }
                    ]
                );
                break;
        }
    };

    // Typing indicator animation component
    const TypingIndicator = () => {
        const dot1 = useSharedValue(0);
        const dot2 = useSharedValue(0);
        const dot3 = useSharedValue(0);

        useEffect(() => {
            dot1.value = withRepeat(
                withSequence(withTiming(-4, { duration: 300 }), withTiming(0, { duration: 300 })),
                -1, true
            );
            setTimeout(() => {
                dot2.value = withRepeat(
                    withSequence(withTiming(-4, { duration: 300 }), withTiming(0, { duration: 300 })),
                    -1, true
                );
            }, 100);
            setTimeout(() => {
                dot3.value = withRepeat(
                    withSequence(withTiming(-4, { duration: 300 }), withTiming(0, { duration: 300 })),
                    -1, true
                );
            }, 200);
        }, []);

        const animStyle1 = useAnimatedStyle(() => ({ transform: [{ translateY: dot1.value }] }));
        const animStyle2 = useAnimatedStyle(() => ({ transform: [{ translateY: dot2.value }] }));
        const animStyle3 = useAnimatedStyle(() => ({ transform: [{ translateY: dot3.value }] }));

        return (
            <View style={styles.typingContainer}>
                <ThemedText style={styles.typingText}>typing</ThemedText>
                <View style={styles.typingDots}>
                    <Animated.View style={[styles.typingDot, animStyle1]} />
                    <Animated.View style={[styles.typingDot, animStyle2]} />
                    <Animated.View style={[styles.typingDot, animStyle3]} />
                </View>
            </View>
        );
    };

    // Swipeable Chat Item component
    const SwipeableChatItem = ({ item, index }: { item: Chat; index: number }) => {
        const unreadCount = getUnreadCount(item);
        const isUnread = unreadCount > 0;
        const translateX = useRef(new RNAnimated.Value(0)).current;
        const avatarColors = getAvatarColor(item.other_user?.full_name || "U");

        const panResponder = useRef(
            PanResponder.create({
                onMoveShouldSetPanResponder: (_, gestureState) => {
                    return Math.abs(gestureState.dx) > 10;
                },
                onPanResponderMove: (_, gestureState) => {
                    if (gestureState.dx > 0) {
                        // Swipe right - limit to 80
                        translateX.setValue(Math.min(gestureState.dx, 80));
                    } else {
                        // Swipe left - limit to -160
                        translateX.setValue(Math.max(gestureState.dx, -160));
                    }
                },
                onPanResponderRelease: (_, gestureState) => {
                    if (gestureState.dx > 60) {
                        // Trigger archive action
                        RNAnimated.spring(translateX, {
                            toValue: 80,
                            useNativeDriver: true,
                        }).start(() => {
                            triggerHaptic();
                            // Archive action
                            RNAnimated.spring(translateX, {
                                toValue: 0,
                                useNativeDriver: true,
                            }).start();
                        });
                    } else if (gestureState.dx < -100) {
                        // Show delete/mute
                        RNAnimated.spring(translateX, {
                            toValue: -160,
                            useNativeDriver: true,
                        }).start();
                    } else {
                        // Reset
                        RNAnimated.spring(translateX, {
                            toValue: 0,
                            useNativeDriver: true,
                        }).start();
                    }
                },
            })
        ).current;

        const closeSwipe = () => {
            RNAnimated.spring(translateX, {
                toValue: 0,
                useNativeDriver: true,
            }).start();
        };

        return (
            <Animated.View entering={index < 5 ? FadeIn.delay(index * 15).duration(200) : undefined}>
                <View style={styles.swipeContainer}>
                    {/* Left Action (Archive) */}
                    <View style={[styles.swipeAction, styles.swipeActionLeft]}>
                        <Archive size={24} color="#FFFFFF" />
                        <ThemedText style={styles.swipeActionText}>Archive</ThemedText>
                    </View>

                    {/* Right Actions (Mute, Delete) */}
                    <View style={[styles.swipeAction, styles.swipeActionRight]}>
                        <Pressable
                            style={styles.swipeActionButton}
                            onPress={() => {
                                closeSwipe();
                                handleContextAction("mute", item);
                            }}
                        >
                            {item.is_muted ? (
                                <Volume2 size={22} color="#FFFFFF" />
                            ) : (
                                <VolumeX size={22} color="#FFFFFF" />
                            )}
                        </Pressable>
                        <Pressable
                            style={[styles.swipeActionButton, styles.swipeActionDelete]}
                            onPress={() => {
                                closeSwipe();
                                handleContextAction("delete", item);
                            }}
                        >
                            <Trash2 size={22} color="#FFFFFF" />
                        </Pressable>
                    </View>

                    {/* Main Chat Item */}
                    <RNAnimated.View
                        style={[
                            styles.chatItem,
                            { transform: [{ translateX }] },
                        ]}
                        {...panResponder.panHandlers}
                    >
                        <Pressable
                            style={styles.chatItemPressable}
                            onPress={() => {
                                triggerHaptic();
                                navigation.navigate("ChatRoom", { chatId: item.id });
                            }}
                            onLongPress={(e) => handleLongPress(item, e)}
                            android_ripple={{ color: 'rgba(99, 102, 241, 0.1)', borderless: false }}
                        >
                            {/* Avatar with Online Status */}
                            <View style={styles.avatarContainer}>
                                {item.other_user?.avatar_url ? (
                                    <Image
                                        source={{ uri: item.other_user.avatar_url }}
                                        style={styles.avatar}
                                    />
                                ) : (
                                    <LinearGradient
                                        colors={avatarColors as [string, string]}
                                        style={styles.avatarPlaceholder}
                                    >
                                        <ThemedText style={styles.avatarText}>
                                            {item.other_user?.full_name?.charAt(0)?.toUpperCase() || "?"}
                                        </ThemedText>
                                    </LinearGradient>
                                )}
                                {/* Online Status Dot */}
                                <View style={[
                                    styles.onlineStatus,
                                    item.other_user?.is_online ? styles.online : styles.offline
                                ]} />
                            </View>

                            {/* Chat Info */}
                            <View style={styles.chatInfo}>
                                <View style={styles.topRow}>
                                    <View style={styles.nameContainer}>
                                        {item.is_pinned && (
                                            <Pin size={12} color="#6366f1" style={{ marginRight: 4 }} />
                                        )}
                                        <ThemedText
                                            style={[
                                                styles.name,
                                                isUnread && styles.nameUnread
                                            ]}
                                            numberOfLines={1}
                                        >
                                            {item.other_user?.full_name || "Unknown"}
                                        </ThemedText>
                                        {item.is_muted && (
                                            <VolumeX size={12} color="#6b7280" style={{ marginLeft: 4 }} />
                                        )}
                                    </View>
                                    <ThemedText style={[styles.time, isUnread && styles.timeUnread]}>
                                        {formatTime(item.last_message_at)}
                                    </ThemedText>
                                </View>

                                <View style={styles.bottomRow}>
                                    {/* Typing indicator or message preview */}
                                    {item.other_user?.is_typing ? (
                                        <TypingIndicator />
                                    ) : item.draft ? (
                                        <View style={styles.draftContainer}>
                                            <ThemedText style={styles.draftLabel}>Draft: </ThemedText>
                                            <ThemedText style={styles.draftText} numberOfLines={1}>
                                                {item.draft}
                                            </ThemedText>
                                        </View>
                                    ) : (
                                        <ThemedText
                                            style={[
                                                styles.messagePreview,
                                                isUnread && styles.messageUnread
                                            ]}
                                            numberOfLines={1}
                                        >
                                            {item.last_message_sender_id === user?.id ? "You: " : ""}
                                            {item.last_message_text || "No messages yet"}
                                        </ThemedText>
                                    )}

                                    {/* Unread Badge or Blue Dot */}
                                    {isUnread && (
                                        unreadCount > 1 ? (
                                            <View style={styles.unreadBadge}>
                                                <ThemedText style={styles.unreadText}>
                                                    {unreadCount > 99 ? "99+" : unreadCount}
                                                </ThemedText>
                                            </View>
                                        ) : (
                                            <View style={styles.unreadDot} />
                                        )
                                    )}
                                </View>
                            </View>
                        </Pressable>
                    </RNAnimated.View>
                </View>

                {/* Divider */}
                <View style={styles.divider} />
            </Animated.View>
        );
    };

    // FAB animated style
    const fabAnimStyle = useAnimatedStyle(() => ({
        transform: [{ scale: fabScale.value }],
    }));

    const renderEmpty = () => (
        <View style={styles.emptyContainer}>
            <Animated.View entering={FadeInDown.delay(200)}>
                <View style={styles.emptyIconContainer}>
                    <MessageSquare size={48} color="#6366f1" />
                </View>
            </Animated.View>
            <Animated.View entering={FadeInDown.delay(300)}>
                <ThemedText style={styles.emptyTitle}>No Messages Yet</ThemedText>
            </Animated.View>
            <Animated.View entering={FadeInDown.delay(400)}>
                <ThemedText style={styles.emptyText}>
                    Start connecting with people to begin conversations
                </ThemedText>
            </Animated.View>
            <Animated.View entering={FadeInUp.delay(500)}>
                <Pressable
                    onPress={() => navigation.navigate("Connections")}
                    style={styles.emptyButton}
                >
                    <LinearGradient
                        colors={["#6366f1", "#8b5cf6"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.emptyButtonGradient}
                    >
                        <ThemedText style={styles.emptyButtonText}>View Connections</ThemedText>
                    </LinearGradient>
                </Pressable>
            </Animated.View>
        </View>
    );

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#0a0a12", "#050508", "#050508"]}
                style={StyleSheet.absoluteFill}
            />

            {/* Header */}
            <Animated.View
                entering={FadeIn}
                style={[styles.header, { paddingTop: insets.top + 8 }]}
            >
                <Pressable onPress={() => navigation.goBack()} style={styles.headerButton}>
                    <ArrowLeft size={22} color="#FFFFFF" />
                </Pressable>

                {showSearch ? (
                    <Animated.View
                        entering={FadeIn.duration(200)}
                        style={styles.searchContainer}
                    >
                        <Search size={18} color="#6b7280" />
                        <TextInput
                            style={styles.searchInput}
                            placeholder="Search messages..."
                            placeholderTextColor="#6b7280"
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            autoFocus
                        />
                        <Pressable onPress={() => { setShowSearch(false); setSearchQuery(""); }}>
                            <X size={18} color="#6b7280" />
                        </Pressable>
                    </Animated.View>
                ) : (
                    <ThemedText style={styles.headerTitle}>Messages</ThemedText>
                )}

                <View style={styles.headerActions}>
                    {!showSearch && (
                        <Pressable
                            onPress={() => { triggerHaptic(); setShowSearch(true); }}
                            style={styles.headerButton}
                        >
                            <Search size={22} color="#FFFFFF" />
                        </Pressable>
                    )}
                    <Pressable
                        onPress={() => { triggerHaptic(); navigation.navigate("Connections"); }}
                        style={styles.headerButton}
                    >
                        <PenSquare size={22} color="#FFFFFF" />
                    </Pressable>
                </View>
            </Animated.View>

            {/* Chat List */}
            <FlashList
                data={filteredChats}
                renderItem={({ item, index }) => <SwipeableChatItem item={item} index={index} />}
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

            {/* Floating Action Button */}
            {filteredChats.length > 0 && (
                <Animated.View style={[styles.fabContainer, fabAnimStyle]}>
                    <Pressable onPress={handleFabPress}>
                        <LinearGradient
                            colors={["#6366f1", "#8b5cf6"]}
                            style={styles.fab}
                        >
                            <Plus size={28} color="#FFFFFF" strokeWidth={2.5} />
                        </LinearGradient>
                    </Pressable>
                </Animated.View>
            )}

            {/* Context Menu Modal */}
            <Modal
                visible={contextMenu.visible}
                transparent
                animationType="fade"
                onRequestClose={() => setContextMenu({ visible: false, chat: null, x: 0, y: 0 })}
            >
                <Pressable
                    style={styles.contextOverlay}
                    onPress={() => setContextMenu({ visible: false, chat: null, x: 0, y: 0 })}
                >
                    {contextMenu.chat && (
                        <Animated.View
                            entering={FadeIn.duration(150)}
                            style={[
                                styles.contextMenu,
                                {
                                    top: Math.min(contextMenu.y, SCREEN_HEIGHT - 250),
                                    left: Math.min(contextMenu.x - 100, SCREEN_WIDTH - 200),
                                }
                            ]}
                        >
                            <Pressable
                                style={styles.contextItem}
                                onPress={() => handleContextAction("pin", contextMenu.chat!)}
                            >
                                <Pin size={18} color="#FFFFFF" />
                                <ThemedText style={styles.contextText}>
                                    {contextMenu.chat.is_pinned ? "Unpin" : "Pin to Top"}
                                </ThemedText>
                            </Pressable>
                            <Pressable
                                style={styles.contextItem}
                                onPress={() => handleContextAction("mute", contextMenu.chat!)}
                            >
                                {contextMenu.chat.is_muted ? (
                                    <Volume2 size={18} color="#FFFFFF" />
                                ) : (
                                    <BellOff size={18} color="#FFFFFF" />
                                )}
                                <ThemedText style={styles.contextText}>
                                    {contextMenu.chat.is_muted ? "Unmute" : "Mute"}
                                </ThemedText>
                            </Pressable>
                            <View style={styles.contextDivider} />
                            <Pressable
                                style={styles.contextItem}
                                onPress={() => handleContextAction("delete", contextMenu.chat!)}
                            >
                                <Trash2 size={18} color="#ef4444" />
                                <ThemedText style={[styles.contextText, { color: "#ef4444" }]}>
                                    Delete Chat
                                </ThemedText>
                            </Pressable>
                            <Pressable
                                style={styles.contextItem}
                                onPress={() => handleContextAction("block", contextMenu.chat!)}
                            >
                                <Ban size={18} color="#ef4444" />
                                <ThemedText style={[styles.contextText, { color: "#ef4444" }]}>
                                    Block User
                                </ThemedText>
                            </Pressable>
                        </Animated.View>
                    )}
                </Pressable>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050508",
    },

    // Header
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingBottom: 12,
        gap: 12,
    },
    headerButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: {
        flex: 1,
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
        textAlign: "center",
    },
    headerActions: {
        flexDirection: "row",
        gap: 8,
    },
    searchContainer: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        borderRadius: 12,
        paddingHorizontal: 12,
        height: 40,
        gap: 8,
    },
    searchInput: {
        flex: 1,
        fontSize: 15,
        color: "#FFFFFF",
    },

    // List
    listContent: {
        paddingTop: 8,
        paddingBottom: 100,
    },

    // Swipe Container
    swipeContainer: {
        position: "relative",
        backgroundColor: "#050508",
    },
    swipeAction: {
        position: "absolute",
        top: 0,
        bottom: 0,
        justifyContent: "center",
        alignItems: "center",
        flexDirection: "row",
        gap: 8,
    },
    swipeActionLeft: {
        left: 0,
        width: 80,
        backgroundColor: "#22c55e",
    },
    swipeActionRight: {
        right: 0,
        width: 160,
        backgroundColor: "#1e1e26",
    },
    swipeActionButton: {
        width: 80,
        height: "100%",
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#f59e0b",
    },
    swipeActionDelete: {
        backgroundColor: "#ef4444",
    },
    swipeActionText: {
        fontSize: 12,
        fontWeight: "600",
        color: "#FFFFFF",
    },

    // Chat Item
    chatItem: {
        backgroundColor: "#050508",
    },
    chatItemPressable: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 14,
        paddingHorizontal: 16,
    },

    // Avatar
    avatarContainer: {
        position: "relative",
    },
    avatar: {
        width: 54,
        height: 54,
        borderRadius: 27,
    },
    avatarPlaceholder: {
        width: 54,
        height: 54,
        borderRadius: 27,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarText: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    onlineStatus: {
        position: "absolute",
        bottom: 2,
        right: 2,
        width: 14,
        height: 14,
        borderRadius: 7,
        borderWidth: 2,
        borderColor: "#050508",
    },
    online: {
        backgroundColor: "#22c55e",
    },
    offline: {
        backgroundColor: "#6b7280",
    },

    // Chat Info
    chatInfo: {
        flex: 1,
        marginLeft: 14,
    },
    topRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 4,
    },
    nameContainer: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
    },
    name: {
        fontSize: 16,
        fontWeight: "500",
        color: "#9ca3af",
        flex: 1,
    },
    nameUnread: {
        fontWeight: "700",
        color: "#FFFFFF",
    },
    time: {
        fontSize: 12,
        color: "#6b7280",
        marginLeft: 8,
    },
    timeUnread: {
        color: "#6366f1",
        fontWeight: "600",
    },
    bottomRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    messagePreview: {
        flex: 1,
        fontSize: 14,
        color: "#6b7280",
    },
    messageUnread: {
        color: "#d1d5db",
        fontWeight: "500",
    },

    // Unread indicators
    unreadBadge: {
        backgroundColor: "#6366f1",
        minWidth: 22,
        height: 22,
        borderRadius: 11,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 6,
        marginLeft: 10,
    },
    unreadText: {
        fontSize: 11,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    unreadDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: "#6366f1",
        marginLeft: 10,
    },

    // Draft
    draftContainer: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
    },
    draftLabel: {
        fontSize: 14,
        color: "#ef4444",
        fontWeight: "600",
    },
    draftText: {
        flex: 1,
        fontSize: 14,
        color: "#6b7280",
    },

    // Typing indicator
    typingContainer: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
    },
    typingText: {
        fontSize: 14,
        color: "#6366f1",
        fontStyle: "italic",
    },
    typingDots: {
        flexDirection: "row",
        marginLeft: 4,
        gap: 2,
    },
    typingDot: {
        width: 4,
        height: 4,
        borderRadius: 2,
        backgroundColor: "#6366f1",
    },

    // Divider
    divider: {
        height: 1,
        backgroundColor: "rgba(255, 255, 255, 0.06)",
        marginLeft: 84, // Align with text, after avatar
    },

    // Empty State
    emptyContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 40,
        paddingTop: 100,
    },
    emptyIconContainer: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 24,
    },
    emptyTitle: {
        fontSize: 22,
        fontWeight: "700",
        color: "#FFFFFF",
        textAlign: "center",
        marginBottom: 8,
    },
    emptyText: {
        fontSize: 15,
        color: "#6b7280",
        textAlign: "center",
        lineHeight: 22,
    },
    emptyButton: {
        marginTop: 32,
        borderRadius: 16,
        overflow: "hidden",
    },
    emptyButtonGradient: {
        paddingVertical: 16,
        paddingHorizontal: 40,
    },
    emptyButtonText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },

    // FAB
    fabContainer: {
        position: "absolute",
        bottom: 24,
        right: 20,
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 12,
        elevation: 8,
    },
    fab: {
        width: 60,
        height: 60,
        borderRadius: 30,
        alignItems: "center",
        justifyContent: "center",
    },

    // Context Menu
    contextOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.6)",
    },
    contextMenu: {
        position: "absolute",
        backgroundColor: "#1e1e28",
        borderRadius: 16,
        padding: 8,
        minWidth: 180,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.5,
        shadowRadius: 16,
        elevation: 20,
    },
    contextItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 10,
    },
    contextText: {
        fontSize: 15,
        fontWeight: "500",
        color: "#FFFFFF",
    },
    contextDivider: {
        height: 1,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        marginVertical: 4,
    },
});
