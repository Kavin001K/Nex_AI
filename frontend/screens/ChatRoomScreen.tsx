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
  Keyboard,
} from "react-native";
import { Image } from "expo-image";
import { FlashList } from "@shopify/flash-list";
import { KeyboardAvoidingView, KeyboardProvider } from "react-native-keyboard-controller";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import * as Clipboard from 'expo-clipboard';
import { ChatMenuModal } from "@/components/ChatMenuModal";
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
  MoreVertical,
  Paperclip,
  Check,
  CheckCheck,
  X,
  Smile,
  Instagram,
  Phone,
  Video
} from "lucide-react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Dimensions } from "react-native";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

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
      style={[
        styles.messageRow,
        isOwn ? styles.rowOwn : styles.rowOther
      ]}
    >
      <GestureDetector gesture={panGesture}>
        <Animated.View style={[styles.swipeContainer, animatedStyle]}>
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
                    <CheckCheck size={14} color={item.is_read ? "#2E4A7D" : "#e0e7ff"} />
                  )}
                </View>
              )}
            </View>

            {/* Bubble Tail for own messages */}
            {isOwn && <View style={styles.tailOwn} />}
            {!isOwn && <View style={styles.tailOther} />}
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

  const listRef = useRef<any>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [otherUser, setOtherUser] = useState<OtherUser | null>(null);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [isMenuVisible, setIsMenuVisible] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setIsKeyboardVisible(false));
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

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
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Add real attachment logic here if needed
  };

  const handleMenuOption = async (optionId: string) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    switch (optionId) {
      case 'view_profile':
        if (otherUser) navigation.navigate('UserProfile', { userId: otherUser.id });
        break;
      case 'clear':
        Alert.alert("Clear Chat", "Are you sure you want to clear all messages?", [
          { text: "Cancel", style: "cancel" },
          {
            text: "Clear", style: "destructive", onPress: async () => {
              await supabase.from("messages").update({ is_deleted: true }).eq("chat_id", chatId);
              setMessages([]);
            }
          }
        ]);
        break;
      case 'block':
        Alert.alert("Block User", `Are you sure you want to block ${otherUser?.full_name}?`, [
          { text: "Cancel", style: "cancel" },
          { text: "Block", style: "destructive", onPress: () => { /* Add block logic */ } }
        ]);
        break;
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={["#071629", "#0a0a1f", "#071629"]}
        style={StyleSheet.absoluteFill}
      />

      {/* Header - Premium WhatsApp Style */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerLeft}>
          <Pressable onPress={() => navigation.goBack()} style={styles.headerBackBtn}>
            <ArrowLeft size={22} color="#FFF" />
          </Pressable>
          <Pressable
            onPress={() => otherUser && navigation.navigate('UserProfile', { userId: otherUser.id })}
            style={styles.headerProfile}
          >
            <Image
              source={{ uri: otherUser?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(otherUser?.full_name || 'User')}&background=random` }}
              style={styles.headerAvatar}
            />
            <View>
              <ThemedText style={styles.headerName}>{otherUser?.full_name || "Chat"}</ThemedText>
              <View style={styles.statusRow}>
                <View style={styles.statusDot} />
                <ThemedText style={styles.statusText}>Online</ThemedText>
              </View>
            </View>
          </Pressable>
        </View>

        <View style={styles.headerActions}>
          <Pressable style={styles.actionIcon}><Video size={20} color="#818cf8" /></Pressable>
          <Pressable style={styles.actionIcon}><Phone size={20} color="#818cf8" /></Pressable>
          <Pressable onPress={() => { Keyboard.dismiss(); setIsMenuVisible(true); }} style={styles.actionIcon}>
            <MoreVertical size={20} color="#FFF" />
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === "ios" ? 65 : 0}
      >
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
          // @ts-ignore
          estimatedItemSize={80}
          contentContainerStyle={styles.listContent}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          onTouchStart={() => Keyboard.dismiss()}
        />

        {/* Input Container */}
        <View style={[styles.inputContainer, { paddingBottom: isKeyboardVisible ? 10 : Math.max(insets.bottom, 10) }]}>
          <View style={styles.inputBar}>
            <Pressable onPress={() => { }} style={styles.iconBtn}>
              <Smile size={24} color="#8DA4C4" />
            </Pressable>

            <TextInput
              style={styles.textInput}
              placeholder="Type a message..."
              placeholderTextColor="#3A5A8F"
              value={newMessage}
              onChangeText={setNewMessage}
              multiline
              onFocus={() => setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 150)}
            />

            <Pressable onPress={handleAttach} style={styles.iconBtn}>
              <Paperclip size={22} color="#8DA4C4" style={{ transform: [{ rotate: '45deg' }] }} />
            </Pressable>

            {!newMessage.trim() && (
              <Pressable style={styles.iconBtn}>
                <Instagram size={22} color="#8DA4C4" />
              </Pressable>
            )}
          </View>

          <Pressable
            onPress={handleSend}
            disabled={!newMessage.trim()}
            style={[styles.circleSendBtn, newMessage.trim() && styles.sendBtnActive]}
          >
            <Send size={18} color="#FFF" fill={newMessage.trim() ? "#FFF" : "transparent"} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <ChatMenuModal
        isVisible={isMenuVisible}
        onClose={() => setIsMenuVisible(false)}
        userName={otherUser?.full_name || "User"}
        onOptionPress={handleMenuOption}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#071629" },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 15,
    backgroundColor: 'rgba(5, 5, 16, 0.98)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  headerBackBtn: { padding: 8, marginRight: 2 },
  headerProfile: { flexDirection: 'row', alignItems: 'center' },
  headerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginRight: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  headerName: { fontSize: 16, fontWeight: '700', color: "#FFF" },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 1 },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#22c55e', marginRight: 4 },
  statusText: { fontSize: 11, color: '#8DA4C4' },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  actionIcon: { padding: 8, marginHorizontal: 2 },

  // List
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 30
  },
  messageRow: { marginBottom: 12, width: '100%' },
  rowOwn: { alignItems: 'flex-end' },
  rowOther: { alignItems: 'flex-start' },
  swipeContainer: { flexDirection: 'row', alignItems: 'flex-end' },

  bubble: {
    maxWidth: '82%',
    padding: 10,
    paddingHorizontal: 12,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  bubbleOwn: {
    backgroundColor: '#6366f1',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 2,
    marginRight: 4,
  },
  bubbleOther: {
    backgroundColor: '#1e1e2e',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomRightRadius: 18,
    borderBottomLeftRadius: 2,
    marginLeft: 4,
  },

  tailOwn: {
    position: 'absolute',
    bottom: 0,
    right: -5,
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 12,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#6366f1',
    transform: [{ rotate: '180deg' }],
    zIndex: -1,
  },
  tailOther: {
    position: 'absolute',
    bottom: 0,
    left: -5,
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 12,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#1e1e2e',
    transform: [{ rotate: '180deg' }],
    zIndex: -1,
  },

  msgText: { fontSize: 15, lineHeight: 21 },
  msgTextOwn: { color: '#FFF' },
  msgTextOther: { color: '#C5D0E3' },

  metaRow: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', marginTop: 2 },
  timeText: { fontSize: 10 },
  timeOwn: { color: 'rgba(255,255,255,0.6)' },
  timeOther: { color: '#8DA4C4' },

  mediaImage: { width: SCREEN_WIDTH * 0.6, height: SCREEN_WIDTH * 0.8, borderRadius: 14 },

  // Input
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 8,
    paddingVertical: 10,
    backgroundColor: 'transparent'
  },
  inputBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#1e1e2e',
    borderRadius: 26,
    paddingHorizontal: 6,
    marginRight: 7,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)'
  },
  iconBtn: { padding: 10 },
  textInput: {
    flex: 1,
    paddingHorizontal: 2,
    paddingVertical: 10,
    color: '#FFF',
    fontSize: 16,
    maxHeight: 120,
    textAlignVertical: 'center'
  },
  circleSendBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1e1e2e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnActive: {
    backgroundColor: '#6366f1',
    elevation: 3,
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  }
});
