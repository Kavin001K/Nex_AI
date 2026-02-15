import React, { useState, useEffect, useCallback, memo } from "react";
import {
  StyleSheet,
  View,
  Pressable,
  TextInput,
  Alert,
  Platform,
  Dimensions,
} from "react-native";
import { Image } from "expo-image";
import { FlashList } from "@shopify/flash-list";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import * as Haptics from "expo-haptics";
import {
  Search,
  Plus,
  Trash2,
  VolumeX,
  Users,
  MessageSquare,
  Pin,
  Check,
  CheckCheck,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack"; // Added import

import { ThemedText } from "@/components/ThemedText";
import { Skeleton } from "@/components/ui/Skeleton";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");

// Types
interface Chat {
  id: string;
  user1_id: string;
  user2_id: string;
  last_message_text: string;
  last_message_at: string;
  user1_unread_count: number;
  user2_unread_count: number;
  is_pinned?: boolean;
  is_muted?: boolean;
  other_user: {
    id: string;
    full_name: string;
    avatar_url: string | null;
    is_online?: boolean;
    is_typing?: boolean;
  };
}

// Component: Skeleton Loader
const ChatListSkeleton = () => (
  <View style={{ paddingHorizontal: 16 }}>
    {[1, 2, 3, 4, 5, 6].map((key) => (
      <View key={key} style={styles.skeletonRow}>
        <Skeleton width={56} height={56} borderRadius={28} />
        <View style={{ flex: 1, marginLeft: 16, justifyContent: "center" }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              marginBottom: 8,
            }}
          >
            <Skeleton width={140} height={16} borderRadius={4} />
            <Skeleton width={40} height={12} borderRadius={4} />
          </View>
          <Skeleton width="60%" height={14} borderRadius={4} />
        </View>
      </View>
    ))}
  </View>
);

// Component: Chat Item
const ChatItem = memo(
  ({
    item,
    user,
    onPress,
    onAction,
  }: {
    item: Chat;
    user: any;
    onPress: () => void;
    onAction: (action: string, chat: Chat) => void;
  }) => {
    const unreadCount =
      item.user1_id === user?.id
        ? item.user1_unread_count
        : item.user2_unread_count;
    const isUnread = unreadCount > 0;

    const renderRightActions = (_progress: any, drag: any) => {
      return (
        <View style={styles.swipeActions}>
          <Pressable
            style={[styles.actionBtn, styles.muteBtn]}
            onPress={() => onAction("mute", item)}
          >
            <VolumeX size={22} color="#FFF" />
          </Pressable>
          <Pressable
            style={[styles.actionBtn, styles.deleteBtn]}
            onPress={() => onAction("delete", item)}
          >
            <Trash2 size={22} color="#FFF" />
          </Pressable>
        </View>
      );
    };

    return (
      <Swipeable
        renderRightActions={renderRightActions}
        friction={2}
        overshootRight={false}
        rightThreshold={40}
        containerStyle={styles.swipeContainer}
      >
        <Pressable
          onPress={onPress}
          style={({ pressed }) => [
            styles.chatRow,
            pressed && styles.chatRowPressed,
          ]}
        >
          <View style={styles.avatarContainer}>
            <Image
              source={
                item.other_user.avatar_url || "https://github.com/shadcn.png"
              }
              style={styles.avatar}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
            {item.other_user.is_online && <View style={styles.onlineDot} />}
          </View>

          <View style={styles.chatContent}>
            <View style={styles.chatHeader}>
              <View style={styles.nameRow}>
                {item.is_pinned && (
                  <Pin
                    size={12}
                    color="#9ca3af"
                    style={{ marginRight: 4, transform: [{ rotate: "45deg" }] }}
                  />
                )}
                <ThemedText
                  style={[styles.name, isUnread && styles.nameUnread]}
                  numberOfLines={1}
                >
                  {item.other_user.full_name}
                </ThemedText>
              </View>
              <ThemedText style={[styles.time, isUnread && styles.timeUnread]}>
                {formatTime(item.last_message_at)}
              </ThemedText>
            </View>

            <View style={styles.chatFooter}>
              <ThemedText
                style={[styles.lastMessage, isUnread && styles.messageUnread]}
                numberOfLines={1}
              >
                {item.other_user.is_typing ? (
                  <ThemedText style={{ color: "#22c55e", fontWeight: "600" }}>
                    Typing...
                  </ThemedText>
                ) : (
                  item.last_message_text || "No messages yet"
                )}
              </ThemedText>

              {unreadCount > 0 ? (
                <View style={styles.unreadBadge}>
                  <ThemedText style={styles.unreadText}>
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </ThemedText>
                </View>
              ) : (
                // Optional: Show checkmarks for read status if desired
                <View />
              )}
            </View>
          </View>
        </Pressable>
      </Swipeable>
    );
  },
);

const formatTime = (dateStr: string) => {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    // 12-hour format e.g. 10:30 PM
    return date
      .toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      .replace(" ", "");
  }
  // Date e.g. 1 Jan
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
};

export default function ChatScreen({
  navigation,
}: {
  navigation: NativeStackNavigationProp<any>;
}) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [chats, setChats] = useState<Chat[]>([]);
  const [activeTab, setActiveTab] = useState<"chats" | "groups">("chats");
  const [searchQuery, setSearchQuery] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Animation for tab indicator
  const tabIndicatorX = useSharedValue(0);

  const fetchChats = async () => {
    if (!user) return;
    try {
      const { data: c1 } = await supabase
        .from("chats")
        .select(`*, other_user:user2_id(id, full_name, avatar_url)`)
        .eq("user1_id", user.id)
        .order("last_message_at", { ascending: false });
      const { data: c2 } = await supabase
        .from("chats")
        .select(`*, other_user:user1_id(id, full_name, avatar_url)`)
        .eq("user2_id", user.id)
        .order("last_message_at", { ascending: false });

      const combined = [...(c1 || []), ...(c2 || [])]
        .map((c) => ({
          ...c,
          other_user: Array.isArray(c.other_user)
            ? c.other_user[0]
            : c.other_user,
          is_pinned: false, // Could fetch from a 'pins' table
          is_muted: false,
        }))
        .sort(
          (a, b) =>
            new Date(b.last_message_at).getTime() -
            new Date(a.last_message_at).getTime(),
        );

      setChats(combined);
    } catch (e) {
      console.log(e);
    } finally {
      setIsRefreshing(false);
      setIsLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchChats();
    }, [user]),
  );

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel("chat-list")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "chats",
          filter: `user1_id=eq.${user.id}`,
        },
        fetchChats,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "chats",
          filter: `user2_id=eq.${user.id}`,
        },
        fetchChats,
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user]);

  const filteredChats = chats.filter(
    (c) =>
      c.other_user.full_name
        .toLowerCase()
        .includes(searchQuery.toLowerCase()) ||
      c.last_message_text.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const handleAction = (type: string, chat: Chat) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (type === "delete") {
      Alert.alert(
        "Delete Conversation",
        "This will remove the chat from your list.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: () =>
              setChats((p) => p.filter((c) => c.id !== chat.id)), // Optimistic delete
            // Trigger actual API delete here
          },
        ],
      );
    } else if (type === "mute") {
      // Toggle mute logic
    }
  };

  const handleTabChange = (tab: "chats" | "groups") => {
    setActiveTab(tab);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Animate indicator
    tabIndicatorX.value = withSpring(tab === "chats" ? 0 : 1, {
      damping: 15,
      stiffness: 150,
    });
  };

  const tabIndicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tabIndicatorX.value * ((width - 40) / 2) }],
  }));

  return (
    <View style={styles.container}>
      {/* Header Area */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.titleContainer}>
          <ThemedText style={styles.headerTitle}>Messages</ThemedText>
        </View>

        {/* Search & Add */}
        <View style={styles.searchRow}>
          <View style={styles.searchBar}>
            <Search size={18} color="#6b7280" style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search messages"
              placeholderTextColor="#6b7280"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
          <Pressable
            style={styles.addButton}
            onPress={() => navigation.navigate("Connections")}
          >
            <Plus size={24} color="#FFF" />
          </Pressable>
        </View>

        {/* Tabs */}
        <View style={styles.tabsContainer}>
          <Animated.View style={[styles.tabIndicator, tabIndicatorStyle]} />
          <Pressable
            style={styles.tabItem}
            onPress={() => handleTabChange("chats")}
          >
            <ThemedText
              style={[
                styles.tabText,
                activeTab === "chats" && styles.tabTextActive,
              ]}
            >
              Chats
            </ThemedText>
          </Pressable>
          <Pressable
            style={styles.tabItem}
            onPress={() => handleTabChange("groups")}
          >
            <ThemedText
              style={[
                styles.tabText,
                activeTab === "groups" && styles.tabTextActive,
              ]}
            >
              Groups
            </ThemedText>
          </Pressable>
        </View>
      </View>

      {/* List */}
      <View style={styles.content}>
        {activeTab === "groups" ? (
          <View style={styles.emptyState}>
            <Users size={48} color="#333" />
            <ThemedText style={styles.emptyText}>
              Group chats coming soon
            </ThemedText>
          </View>
        ) : isLoading && chats.length === 0 ? (
          <ChatListSkeleton />
        ) : (
          <FlashList
            data={filteredChats}
            renderItem={({ item }) => (
              <ChatItem
                item={item}
                user={user}
                onPress={() =>
                  navigation.navigate("ChatRoom", { chatId: item.id })
                }
                onAction={handleAction}
              />
            )}
            // @ts-ignore
            estimatedItemSize={76}
            contentContainerStyle={{ paddingBottom: 100 }}
            refreshing={isRefreshing}
            onRefresh={() => {
              setIsRefreshing(true);
              fetchChats();
            }}
            ListEmptyComponent={() => (
              <View style={styles.emptyState}>
                <MessageSquare size={48} color="#333" />
                <ThemedText style={styles.emptyText}>
                  No messages yet
                </ThemedText>
                <ThemedText style={styles.emptySubText}>
                  Tap (+) to start a conversation
                </ThemedText>
              </View>
            )}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  header: {
    paddingHorizontal: 20,
    backgroundColor: "#000000",
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#111",
  },
  titleContainer: {
    marginBottom: 16,
    marginTop: 8,
  },
  headerTitle: {
    fontSize: 34,
    fontWeight: "800",
    color: "#FFF",
    letterSpacing: -0.5,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },
  searchBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1c1c1e",
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 16,
  },
  searchInput: {
    flex: 1,
    color: "#FFF",
    fontSize: 16,
    height: "100%",
  },
  addButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#1c1c1e",
    alignItems: "center",
    justifyContent: "center",
  },
  tabsContainer: {
    flexDirection: "row",
    height: 40,
    position: "relative",
    borderBottomWidth: 1,
    borderBottomColor: "#27272a",
  },
  tabIndicator: {
    position: "absolute",
    bottom: -1,
    left: 0,
    width: "50%",
    height: 2,
    backgroundColor: "#6366f1", // Indoor Blue/Purple
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tabText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#71717a",
  },
  tabTextActive: {
    color: "#FFF",
  },
  content: {
    flex: 1,
  },

  // List Items
  swipeContainer: {
    backgroundColor: "#000",
  },
  chatRow: {
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "#000",
  },
  chatRowPressed: {
    backgroundColor: "#111",
  },
  avatarContainer: {
    marginRight: 16,
    position: "relative",
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#27272a",
  },
  onlineDot: {
    position: "absolute",
    bottom: 0,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#22c55e",
    borderWidth: 2,
    borderColor: "#000",
  },
  chatContent: {
    flex: 1,
    paddingVertical: 4,
    justifyContent: 'center',
  },
  chatHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  name: {
    fontSize: 17,
    fontWeight: "600",
    color: "#e4e4e7",
  },
  nameUnread: {
    color: "#FFF",
    fontWeight: "700",
  },
  time: {
    fontSize: 12, // Reduced size
    color: "#71717a",
  },
  timeUnread: {
    color: "#22c55e",
    fontWeight: "600",
  },
  chatFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  lastMessage: {
    fontSize: 15,
    color: "#71717a",
    flex: 1,
    marginRight: 12,
  },
  messageUnread: {
    color: "#cfcfcf",
    fontWeight: "500",
  },
  unreadBadge: {
    backgroundColor: "#22c55e",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    minWidth: 22,
    alignItems: "center",
  },
  unreadText: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#000",
  },
  swipeActions: {
    flexDirection: "row",
    width: 160,
    height: "100%",
  },
  actionBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  muteBtn: {
    backgroundColor: "#4b5563", // Gray
  },
  deleteBtn: {
    backgroundColor: "#ef4444", // Red
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#71717a",
    marginTop: 16,
  },
  emptySubText: {
    fontSize: 14,
    color: "#52525b",
    marginTop: 8,
  },
  skeletonRow: {
    flexDirection: "row",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#111",
  },
});
