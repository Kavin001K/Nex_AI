import React, { useState, useEffect, useCallback, memo } from "react";
import {
  StyleSheet,
  View,
  Pressable,
  TextInput,
  Alert,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { FlashList } from "@shopify/flash-list";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import * as Haptics from "expo-haptics";
import {
  Search,
  Plus,
  Trash2,
  Archive,
  Volume2,
  VolumeX,
  X,
  Pin,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { Skeleton } from "@/components/ui/Skeleton";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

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
  <View style={{ padding: 20 }}>
    {[1, 2, 3, 4, 5].map((key) => (
      <View key={key} style={styles.skeletonRow}>
        <Skeleton width={52} height={52} borderRadius={26} />
        <View style={{ flex: 1, marginLeft: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Skeleton width={120} height={16} borderRadius={4} />
            <Skeleton width={40} height={12} borderRadius={4} />
          </View>
          <Skeleton width="80%" height={14} borderRadius={4} />
        </View>
      </View>
    ))}
  </View>
);

// Component: Chat Item
const ChatItem = memo(({
  item,
  user,
  onPress,
  onAction
}: {
  item: Chat;
  user: any;
  onPress: () => void;
  onAction: (action: string, chat: Chat) => void;
}) => {
  const unreadCount = item.user1_id === user?.id ? item.user1_unread_count : item.user2_unread_count;
  const isUnread = unreadCount > 0;

  const renderRightActions = (_progress: any, drag: any) => {
    return (
      <View style={styles.swipeActions}>
        <Pressable
          style={[styles.actionBtn, { backgroundColor: "#fbbf24" }]}
          onPress={() => onAction("mute", item)}
        >
          {item.is_muted ? <Volume2 size={20} color="#000" /> : <VolumeX size={20} color="#000" />}
        </Pressable>
        <Pressable
          style={[styles.actionBtn, { backgroundColor: "#ef4444" }]}
          onPress={() => onAction("delete", item)}
        >
          <Trash2 size={20} color="#FFF" />
        </Pressable>
      </View>
    );
  };

  const renderLeftActions = (_progress: any, drag: any) => {
    return (
      <View style={styles.swipeActionsLeft}>
        <Pressable
          style={[styles.actionBtn, { backgroundColor: "#6366f1" }]}
          onPress={() => onAction("archive", item)}
        >
          <Archive size={20} color="#FFF" />
        </Pressable>
      </View>
    );
  };

  return (
    <Swipeable
      renderRightActions={renderRightActions}
      renderLeftActions={renderLeftActions}
      friction={2}
      overshootRight={false}
      rightThreshold={40}
    >
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.chatRow, pressed && styles.chatRowPressed]}
      >
        <View style={styles.avatarContainer}>
          <Image
            source={item.other_user.avatar_url || "https://github.com/shadcn.png"}
            style={styles.avatar}
            contentFit="cover"
            transition={500}
            cachePolicy="memory-disk"
          />
          {item.other_user.is_online && <View style={styles.onlineDot} />}
        </View>

        <View style={styles.chatContent}>
          <View style={styles.chatHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {item.is_pinned && <Pin size={12} color="#6366f1" style={{ marginRight: 4 }} />}
              <ThemedText style={[styles.name, isUnread && styles.nameUnread]}>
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
                <ThemedText style={{ color: "#6366f1" }}>Typing...</ThemedText>
              ) : (
                item.last_message_text || "No messages yet"
              )}
            </ThemedText>

            {unreadCount > 0 && (
              <View style={styles.unreadBadge}>
                <ThemedText style={styles.unreadText}>{unreadCount}</ThemedText>
              </View>
            )}
          </View>
        </View>
      </Pressable>
    </Swipeable>
  );
});

const formatTime = (dateStr: string) => {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

export default function ChatScreen({ navigation }: { navigation: NativeStackNavigationProp<any> }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [chats, setChats] = useState<Chat[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const fetchChats = async () => {
    if (!user) return;
    try {
      const { data: c1 } = await supabase.from("chats").select(`*, other_user:user2_id(id, full_name, avatar_url)`).eq("user1_id", user.id).order("last_message_at", { ascending: false });
      const { data: c2 } = await supabase.from("chats").select(`*, other_user:user1_id(id, full_name, avatar_url)`).eq("user2_id", user.id).order("last_message_at", { ascending: false });

      const combined = [...(c1 || []), ...(c2 || [])].map(c => ({
        ...c,
        other_user: Array.isArray(c.other_user) ? c.other_user[0] : c.other_user,
        is_pinned: false,
        is_muted: false
      })).sort((a, b) => new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime());

      setChats(combined);
    } catch (e) {
      console.log(e);
    } finally {
      setIsRefreshing(false);
      setIsLoading(false);
    }
  };

  useFocusEffect(useCallback(() => {
    fetchChats();
  }, [user]));

  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel('chat-list')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chats', filter: `user1_id=eq.${user.id}` }, fetchChats)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chats', filter: `user2_id=eq.${user.id}` }, fetchChats)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  const filteredChats = chats.filter(c =>
    c.other_user.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.last_message_text.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAction = (type: string, chat: Chat) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (type === 'delete') {
      Alert.alert("Delete Chat", "Are you sure?", [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => setChats(p => p.filter(c => c.id !== chat.id)) }
      ]);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <ThemedText style={styles.headerTitle}>Messages</ThemedText>
        <View style={styles.headerActions}>
          <Pressable onPress={() => setShowSearch(!showSearch)} style={styles.iconBtn}>
            <Search size={22} color="#FFF" />
          </Pressable>
          <Pressable onPress={() => navigation.navigate("Connections")} style={styles.iconBtn}>
            <Plus size={24} color="#FFF" />
          </Pressable>
        </View>
      </View>

      {showSearch && (
        <Animated.View entering={FadeInDown.duration(200)} style={styles.searchBar}>
          <Search size={16} color="#9ca3af" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search..."
            placeholderTextColor="#6b7280"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
          />
          <Pressable onPress={() => { setShowSearch(false); setSearchQuery(""); }}>
            <X size={16} color="#9ca3af" />
          </Pressable>
        </Animated.View>
      )}

      {isLoading && chats.length === 0 ? (
        <ChatListSkeleton />
      ) : (
        <FlashList
          data={filteredChats}
          renderItem={({ item }) => (
            <ChatItem
              item={item}
              user={user}
              onPress={() => navigation.navigate("ChatRoom", { chatId: item.id })}
              onAction={handleAction}
            />
          )}
          estimatedItemSize={72}
          contentContainerStyle={{ paddingBottom: 24 }}
          refreshing={isRefreshing}
          onRefresh={() => { setIsRefreshing(true); fetchChats(); }}
          ListEmptyComponent={() => (
            <View style={styles.emptyState}>
              <ThemedText style={styles.emptyText}>No messages yet</ThemedText>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050505" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: "#050505",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#FFF",
    letterSpacing: -0.5,
  },
  headerActions: { flexDirection: "row", gap: 16 },
  iconBtn: { padding: 4 },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1a1a2e",
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 10,
    borderRadius: 12,
  },
  searchInput: { flex: 1, color: "#FFF", fontSize: 16 },
  chatRow: {
    flexDirection: "row",
    paddingVertical: 14,
    paddingHorizontal: 20,
    backgroundColor: "#050505",
    borderBottomWidth: 1,
    borderBottomColor: "#1e1e2e",
  },
  chatRowPressed: { backgroundColor: "#0f0f12" },
  avatarContainer: { position: "relative", marginRight: 16 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#1e1e2e" },
  onlineDot: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#22c55e",
    borderWidth: 2,
    borderColor: "#050505",
  },
  chatContent: { flex: 1, justifyContent: "center" },
  chatHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  name: { fontSize: 16, fontWeight: "600", color: "#e2e8f0" },
  nameUnread: { color: "#FFF", fontWeight: "700" },
  time: { fontSize: 12, color: "#64748b" },
  timeUnread: { color: "#6366f1", fontWeight: "600" },
  chatFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  lastMessage: { fontSize: 14, color: "#94a3b8", flex: 1, marginRight: 8 },
  messageUnread: { color: "#FFF", fontWeight: "500" },
  unreadBadge: {
    backgroundColor: "#6366f1",
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 20,
    alignItems: "center",
  },
  unreadText: { fontSize: 10, fontWeight: "700", color: "#FFF" },
  swipeActions: { flexDirection: "row", alignItems: "center", width: 140 }, // Expanded for 2 buttons
  swipeActionsLeft: { width: 80, alignItems: "center", justifyContent: "center" },
  actionBtn: { flex: 1, justifyContent: "center", alignItems: "center", height: "100%" },
  emptyState: { alignItems: "center", marginTop: 100 },
  emptyText: { color: "#64748b" },
  // Skeleton
  skeletonRow: {
    flexDirection: 'row',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1e1e2e',
  },
});
