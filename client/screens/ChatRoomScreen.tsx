import React, { useState, useEffect, useRef, useCallback, memo } from "react";
import {
  StyleSheet,
  View,
  Pressable,
  TextInput,
  Platform,
  ActivityIndicator,
  Linking,
  Alert,
} from "react-native";
import { Image } from "expo-image";
import { FlashList } from "@shopify/flash-list";
import { KeyboardAvoidingView, KeyboardProvider } from "react-native-keyboard-controller";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import Animated, {
  FadeInDown,
  Layout,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  runOnJS,
} from "react-native-reanimated";
import { GestureDetector, Gesture } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowLeft,
  Send,
  MoreHorizontal, // Changed from MoreVertical to Horizontal (Screenshot shows dots)
  Paperclip,
  FileText,
  Check,
  CheckCheck,
  Reply,
  X,
  mic, // Maybe later
} from "lucide-react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

type ChatRoomScreenProps = NativeStackScreenProps<RootStackParamList, "ChatRoom">;

interface Message {
  id: string;
  chat_id: string;
  sender_id: string;
  content: string;
  message_type: "text" | "image" | "file";
  media_url?: string;
  file_name?: string;
  is_read: boolean;
  created_at: string;
  reply_to_id?: string;
  _sending?: boolean;
  _sent?: boolean;
}

interface OtherUser {
  id: string;
  full_name: string;
  avatar_url: string | null;
}

// -----------------------------------------------------------------------------
// Message Item
// -----------------------------------------------------------------------------
const MessageItem = memo(({
  item,
  user,
  onReply,
  onPressImage
}: {
  item: Message;
  user: any;
  onReply: (msg: Message) => void;
  onPressImage: (url: string) => void;
}) => {
  const isOwn = item.sender_id === user?.id;
  const translateX = useSharedValue(0);

  // Swipe Gesture
  const panGesture = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .onUpdate((e) => {
      if (e.translationX > 0) translateX.value = e.translationX * 0.4;
    })
    .onEnd(() => {
      if (translateX.value > 50) {
        runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Medium);
        runOnJS(onReply)(item);
      }
      translateX.value = withSpring(0);
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  };

  return (
    <Animated.View
      entering={FadeInDown.duration(200)}
      layout={Layout.springify()}
      style={[
        styles.messageRow,
        isOwn ? styles.rowOwn : styles.rowOther
      ]}
    >
      <GestureDetector gesture={panGesture}>
        <Animated.View style={[styles.swipeContainer, animatedStyle]}>
          {/* Avatar for Other User (Optional? Screenshot doesn't show it per message, just header. But usually nice to have or can be hidden) 
               Screenshot NO avatar next to bubble.
           */}

          <View style={[
            styles.bubble,
            isOwn ? styles.bubbleOwn : styles.bubbleOther,
            item.message_type === 'image' && { padding: 4 }
          ]}>
            {/* Image */}
            {item.message_type === "image" && item.media_url && (
              <Pressable onPress={() => onPressImage(item.media_url!)}>
                <Image
                  source={{ uri: item.media_url }}
                  style={styles.mediaImage}
                  contentFit="cover"
                />
              </Pressable>
            )}

            {/* Text */}
            {item.message_type === "text" && (
              <ThemedText style={[styles.msgText, isOwn ? styles.msgTextOwn : styles.msgTextOther]}>
                {item.content}
              </ThemedText>
            )}

            {/* Metadata: Time + Check */}
            <View style={styles.metaRow}>
              <ThemedText style={[styles.timeText, isOwn ? styles.timeOwn : styles.timeOther]}>
                {formatTime(item.created_at)}
              </ThemedText>
              {isOwn && (
                <View style={{ marginLeft: 4 }}>
                  {item._sending ? (
                    <ActivityIndicator size={10} color="#e0e7ff" />
                  ) : (
                    <CheckCheck size={14} color="#e0e7ff" />
                  )}
                </View>
              )}
            </View>
          </View>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
});

// -----------------------------------------------------------------------------
// Screen
// -----------------------------------------------------------------------------
export default function ChatRoomScreen({ navigation, route }: ChatRoomScreenProps) {
  const { chatId } = route.params;
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const listRef = useRef<FlashList<Message>>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [otherUser, setOtherUser] = useState<OtherUser | null>(null);
  const [replyTo, setReplyTo] = useState<Message | null>(null);

  // Initial Fetch & Subscribe
  useEffect(() => {
    if (!user || !chatId) return;

    // Get Chat Partner
    const fetchMeta = async () => {
      const { data: chat } = await supabase.from("chats").select("user1_id, user2_id").eq("id", chatId).single();
      if (chat) {
        const partnerId = chat.user1_id === user.id ? chat.user2_id : chat.user1_id;
        const { data: profile } = await supabase.from("profiles").select("id, full_name, avatar_url").eq("id", partnerId).single();
        if (profile) setOtherUser(profile);
      }
    };
    fetchMeta();

    // Load Messages
    const loadMsgs = async () => {
      const { data } = await supabase
        .from("messages")
        .select("*")
        .eq("chat_id", chatId)
        .eq("is_deleted", false)
        .order("created_at", { ascending: true });

      if (data) {
        setMessages(data.map(m => ({ ...m, _sent: true })));
        setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 200);
      }
    };
    loadMsgs();

    // Subscribe
    const ch = supabase.channel(`room-${chatId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `chat_id=eq.${chatId}` }, (payload) => {
        const msg = payload.new as Message;
        if (msg.sender_id !== user.id) {
          setMessages(p => [...p, { ...msg, _sent: true }]);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else {
          // Optimistic update confirmation
          setMessages(p => p.map(m => (m._sending && m.content === msg.content) ? { ...msg, _sent: true, _sending: false } : m));
        }
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
      })
      .subscribe();

    return () => { supabase.removeChannel(ch); };
  }, [chatId, user]);

  const handleSend = async () => {
    if (!newMessage.trim() || !user) return;
    const text = newMessage.trim();
    setNewMessage("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const tempId = `tmp-${Date.now()}`;
    const optimistic: Message = {
      id: tempId, chat_id: chatId, sender_id: user.id, content: text,
      message_type: 'text', is_read: false, created_at: new Date().toISOString(),
      _sending: true, reply_to_id: replyTo?.id
    };

    setMessages(p => [...p, optimistic]);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);

    await supabase.from("messages").insert({
      chat_id: chatId, sender_id: user.id, content: text,
      message_type: 'text', reply_to_id: replyTo?.id
    });

    await supabase.from("chats").update({
      last_message_text: text, last_message_at: new Date().toISOString()
    }).eq("id", chatId);
  };

  const handleAttach = async () => {
    // Placeholder for attachment
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={24} color="#FFF" />
        </Pressable>
        <View style={styles.headerProfile}>
          <Image
            source={{ uri: otherUser?.avatar_url || "https://github.com/shadcn.png" }}
            style={styles.headerAvatar}
          />
          <ThemedText style={styles.headerName}>{otherUser?.full_name || "Chat"}</ThemedText>
        </View>
        <Pressable style={styles.backBtn}>
          <MoreHorizontal size={24} color="#FFF" />
        </Pressable>
      </View>

      {/* List */}
      <FlashList
        ref={listRef}
        data={messages}
        renderItem={({ item }) => (
          <MessageItem
            item={item}
            user={user}
            onReply={setReplyTo}
            onPressImage={() => { }}
          />
        )}
        estimatedItemSize={60}
        contentContainerStyle={styles.listContent}
      />

      {/* Input */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
        style={styles.keyboardContainer}
      >
        <View style={[styles.inputBar, { paddingBottom: insets.bottom || 20 }]}>
          <Pressable onPress={handleAttach} style={styles.attachBtn}>
            <Paperclip size={24} color="#94a3b8" style={{ transform: [{ rotate: '45deg' }] }} />
          </Pressable>

          <TextInput
            style={styles.textInput}
            placeholder="Type a message..."
            placeholderTextColor="#64748b"
            value={newMessage}
            onChangeText={setNewMessage}
            multiline
          />

          <Pressable onPress={handleSend} disabled={!newMessage.trim()} style={styles.sendBtn}>
            <Send size={20} color={newMessage.trim() ? "#818cf8" : "#475569"} fill={newMessage.trim() ? "#818cf8" : "transparent"} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#050510", // Dark BG
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 16,
    backgroundColor: '#050510',
    borderBottomWidth: 1,
    borderBottomColor: '#1e1e2e'
  },
  backBtn: {
    padding: 8,
    backgroundColor: '#1e1e2e',
    borderRadius: 20
  },
  headerProfile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10
  },
  headerName: {
    fontSize: 16,
    fontWeight: '700',
    color: "#FFF"
  },

  // List
  listContent: {
    padding: 16,
    paddingBottom: 24
  },
  messageRow: {
    marginBottom: 16,
    width: '100%',
  },
  rowOwn: { alignItems: 'flex-end' },
  rowOther: { alignItems: 'flex-start' },
  swipeContainer: { flexDirection: 'row', alignItems: 'flex-end' },

  bubble: {
    maxWidth: '75%',
    padding: 12,
    position: 'relative',
  },
  bubbleOwn: {
    backgroundColor: '#6366f1',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: '#1e1e2e',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomRightRadius: 18,
    borderBottomLeftRadius: 4,
  },

  msgText: { fontSize: 16, lineHeight: 22 },
  msgTextOwn: { color: '#FFF' },
  msgTextOther: { color: '#e2e8f0' },

  metaRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 4
  },
  timeText: { fontSize: 10 },
  timeOwn: { color: '#e0e7ff' },
  timeOther: { color: '#94a3b8' },

  mediaImage: {
    width: 200,
    height: 260,
    borderRadius: 14
  },

  // Input
  keyboardContainer: {
    backgroundColor: '#050510'
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: '#050510',
    borderTopWidth: 1,
    borderTopColor: '#1e1e2e'
  },
  attachBtn: {
    padding: 8
  },
  textInput: {
    flex: 1,
    backgroundColor: '#1e1e2e',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: '#FFF',
    marginHorizontal: 10,
    fontSize: 16,
    maxHeight: 100
  },
  sendBtn: {
    padding: 8
  }
});
