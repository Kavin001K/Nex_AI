import React, { useState, useEffect, useRef } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    FlatList,
    TextInput,
    Dimensions,
    Platform,
    Image,
    KeyboardAvoidingView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
    SlideInUp,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Send,
    MoreVertical,
    Phone,
    Video,
    Info,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RouteProp } from "@react-navigation/native";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

const { width } = Dimensions.get("window");

type ChatRoomScreenProps = NativeStackScreenProps<RootStackParamList, "ChatRoom">;

interface Message {
    id: string;
    chat_id: string;
    sender_id: string;
    content: string;
    message_type: string;
    is_read: boolean;
    created_at: string;
}

interface OtherUser {
    id: string;
    full_name: string;
    headline: string;
    avatar_url: string | null;
}

export default function ChatRoomScreen({
    navigation,
    route,
}: ChatRoomScreenProps) {
    const { chatId } = route.params;
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const flatListRef = useRef<FlatList>(null);

    const [messages, setMessages] = useState<Message[]>([]);
    const [newMessage, setNewMessage] = useState("");
    const [otherUser, setOtherUser] = useState<OtherUser | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSending, setIsSending] = useState(false);

    useEffect(() => {
        fetchChatDetails();
        fetchMessages();
        subscribeToMessages();
        markAsRead();
    }, [chatId]);

    const fetchChatDetails = async () => {
        if (!user || !chatId) return;

        try {
            const { data } = await supabase
                .from("chats")
                .select("user1_id, user2_id")
                .eq("id", chatId)
                .single();

            if (data) {
                const otherUserId =
                    data.user1_id === user.id ? data.user2_id : data.user1_id;

                const { data: profile } = await supabase
                    .from("profiles")
                    .select("id, full_name, headline, avatar_url")
                    .eq("id", otherUserId)
                    .single();

                if (profile) setOtherUser(profile);
            }
        } catch (e) {
            console.log("Error fetching chat details:", e);
        }
    };

    const fetchMessages = async () => {
        if (!chatId) return;

        try {
            const { data, error } = await supabase
                .from("messages")
                .select("*")
                .eq("chat_id", chatId)
                .eq("is_deleted", false)
                .order("created_at", { ascending: true });

            if (error) throw error;
            setMessages(data || []);
        } catch (e) {
            console.log("Error fetching messages:", e);
        } finally {
            setIsLoading(false);
        }
    };

    const subscribeToMessages = () => {
        if (!chatId) return;

        const channel = supabase
            .channel(`chat-${chatId}`)
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "messages",
                    filter: `chat_id=eq.${chatId}`,
                },
                (payload) => {
                    setMessages((prev) => [...prev, payload.new as Message]);
                    setTimeout(() => {
                        flatListRef.current?.scrollToEnd({ animated: true });
                    }, 100);
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    };

    const markAsRead = async () => {
        if (!user || !chatId) return;

        try {
            // Mark messages as read
            await supabase
                .from("messages")
                .update({ is_read: true, read_at: new Date().toISOString() })
                .eq("chat_id", chatId)
                .neq("sender_id", user.id)
                .eq("is_read", false);

            // Reset unread count
            const { data: chat } = await supabase
                .from("chats")
                .select("user1_id, user2_id")
                .eq("id", chatId)
                .single();

            if (chat) {
                const updateField =
                    chat.user1_id === user.id ? "user1_unread_count" : "user2_unread_count";
                await supabase.from("chats").update({ [updateField]: 0 }).eq("id", chatId);
            }
        } catch (e) {
            console.log("Error marking as read:", e);
        }
    };

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const handleSend = async () => {
        if (!newMessage.trim() || !user || !chatId) return;

        triggerHaptic();
        setIsSending(true);
        const messageText = newMessage.trim();
        setNewMessage("");

        try {
            // Insert message
            const { error: insertError } = await supabase.from("messages").insert({
                chat_id: chatId,
                sender_id: user.id,
                content: messageText,
                message_type: "text",
            });

            if (insertError) throw insertError;

            // Update chat with last message
            const { data: chat } = await supabase
                .from("chats")
                .select("user1_id, user2_id, user1_unread_count, user2_unread_count")
                .eq("id", chatId)
                .single();

            if (chat) {
                const otherUserField =
                    chat.user1_id === user.id ? "user2_unread_count" : "user1_unread_count";
                const currentCount =
                    chat.user1_id === user.id
                        ? (chat.user2_unread_count as number)
                        : (chat.user1_unread_count as number);

                await supabase
                    .from("chats")
                    .update({
                        last_message_text: messageText,
                        last_message_at: new Date().toISOString(),
                        last_message_sender_id: user.id,
                        [otherUserField]: (currentCount || 0) + 1,
                    })
                    .eq("id", chatId);
            }
        } catch (e) {
            console.log("Error sending message:", e);
            setNewMessage(messageText); // Restore message on error
        } finally {
            setIsSending(false);
        }
    };

    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    };

    const renderMessage = ({ item, index }: { item: Message; index: number }) => {
        const isOwn = item.sender_id === user?.id;
        const showAvatar =
            !isOwn && (index === 0 || messages[index - 1]?.sender_id !== item.sender_id);

        return (
            <View
                style={[styles.messageContainer, isOwn && styles.messageContainerOwn]}
            >
                {!isOwn && showAvatar && (
                    <View style={styles.messageAvatarContainer}>
                        {otherUser?.avatar_url ? (
                            <Image
                                source={{ uri: otherUser.avatar_url }}
                                style={styles.messageAvatar}
                            />
                        ) : (
                            <View style={styles.messageAvatarPlaceholder}>
                                <ThemedText style={styles.messageAvatarText}>
                                    {otherUser?.full_name?.charAt(0) || "?"}
                                </ThemedText>
                            </View>
                        )}
                    </View>
                )}
                {!isOwn && !showAvatar && <View style={styles.messageAvatarSpacer} />}

                <View
                    style={[
                        styles.messageBubble,
                        isOwn ? styles.messageBubbleOwn : styles.messageBubbleOther,
                    ]}
                >
                    <ThemedText
                        style={[
                            styles.messageText,
                            isOwn ? styles.messageTextOwn : styles.messageTextOther,
                        ]}
                    >
                        {item.content}
                    </ThemedText>
                    <ThemedText style={styles.messageTime}>
                        {formatTime(item.created_at)}
                    </ThemedText>
                </View>
            </View>
        );
    };

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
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

                <Pressable
                    style={styles.headerInfo}
                    onPress={() => {
                        if (otherUser) {
                            navigation.navigate("ConnectionDetail", { id: otherUser.id });
                        }
                    }}
                >
                    {otherUser?.avatar_url ? (
                        <Image
                            source={{ uri: otherUser.avatar_url }}
                            style={styles.headerAvatar}
                        />
                    ) : (
                        <View style={styles.headerAvatarPlaceholder}>
                            <ThemedText style={styles.headerAvatarText}>
                                {otherUser?.full_name?.charAt(0) || "?"}
                            </ThemedText>
                        </View>
                    )}
                    <View style={styles.headerTextContainer}>
                        <ThemedText style={styles.headerName}>
                            {otherUser?.full_name || "Loading..."}
                        </ThemedText>
                        <ThemedText style={styles.headerStatus}>Active now</ThemedText>
                    </View>
                </Pressable>

                <Pressable style={styles.moreButton}>
                    <MoreVertical size={24} color="#FFFFFF" />
                </Pressable>
            </Animated.View>

            {/* Messages */}
            <FlatList
                ref={flatListRef}
                data={messages}
                renderItem={renderMessage}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.messagesList}
                showsVerticalScrollIndicator={false}
                onContentSizeChange={() =>
                    flatListRef.current?.scrollToEnd({ animated: false })
                }
            />

            {/* Input */}
            <Animated.View
                entering={SlideInUp}
                style={[styles.inputContainer, { paddingBottom: insets.bottom + 8 }]}
            >
                <BlurView intensity={40} tint="dark" style={styles.inputBlur}>
                    <TextInput
                        style={styles.input}
                        placeholder="Type a message..."
                        placeholderTextColor="#757575"
                        value={newMessage}
                        onChangeText={setNewMessage}
                        multiline
                        maxLength={1000}
                    />
                    <Pressable
                        onPress={handleSend}
                        disabled={!newMessage.trim() || isSending}
                        style={[
                            styles.sendButton,
                            (!newMessage.trim() || isSending) && styles.sendButtonDisabled,
                        ]}
                    >
                        <LinearGradient
                            colors={
                                newMessage.trim() && !isSending
                                    ? ["#6366f1", "#a855f7"]
                                    : ["#252525", "#252525"]
                            }
                            style={styles.sendButtonGradient}
                        >
                            <Send
                                size={20}
                                color={newMessage.trim() && !isSending ? "#FFFFFF" : "#757575"}
                            />
                        </LinearGradient>
                    </Pressable>
                </BlurView>
            </Animated.View>
        </KeyboardAvoidingView>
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
        paddingHorizontal: 16,
        paddingBottom: 16,
        borderBottomWidth: 1,
        borderBottomColor: "#1E1E1E",
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "#1E1E1E",
        alignItems: "center",
        justifyContent: "center",
    },
    headerInfo: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        marginLeft: 12,
    },
    headerAvatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth: 2,
        borderColor: "#6366f1",
    },
    headerAvatarPlaceholder: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
    },
    headerAvatarText: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    headerTextContainer: {
        marginLeft: 12,
    },
    headerName: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    headerStatus: {
        fontSize: 12,
        color: "#22c55e",
        marginTop: 2,
    },
    moreButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "#1E1E1E",
        alignItems: "center",
        justifyContent: "center",
    },
    messagesList: {
        padding: 16,
        paddingBottom: 8,
    },
    messageContainer: {
        flexDirection: "row",
        marginBottom: 8,
        alignItems: "flex-end",
    },
    messageContainerOwn: {
        justifyContent: "flex-end",
    },
    messageAvatarContainer: {
        marginRight: 8,
    },
    messageAvatar: {
        width: 28,
        height: 28,
        borderRadius: 14,
    },
    messageAvatarPlaceholder: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
    },
    messageAvatarText: {
        fontSize: 12,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    messageAvatarSpacer: {
        width: 36,
    },
    messageBubble: {
        maxWidth: width * 0.75,
        padding: 12,
        borderRadius: 20,
    },
    messageBubbleOwn: {
        backgroundColor: "#6366f1",
        borderBottomRightRadius: 4,
    },
    messageBubbleOther: {
        backgroundColor: "#1E1E1E",
        borderBottomLeftRadius: 4,
    },
    messageText: {
        fontSize: 15,
        lineHeight: 20,
    },
    messageTextOwn: {
        color: "#FFFFFF",
    },
    messageTextOther: {
        color: "#E0E0E0",
    },
    messageTime: {
        fontSize: 10,
        color: "rgba(255, 255, 255, 0.5)",
        marginTop: 4,
        alignSelf: "flex-end",
    },
    inputContainer: {
        paddingHorizontal: 16,
        paddingTop: 8,
        borderTopWidth: 1,
        borderTopColor: "#1E1E1E",
    },
    inputBlur: {
        flexDirection: "row",
        alignItems: "flex-end",
        backgroundColor: "rgba(30, 30, 30, 0.8)",
        borderRadius: 24,
        paddingLeft: 16,
        paddingRight: 4,
        paddingVertical: 4,
    },
    input: {
        flex: 1,
        fontSize: 16,
        color: "#FFFFFF",
        maxHeight: 100,
        paddingVertical: 12,
    },
    sendButton: {
        marginLeft: 8,
    },
    sendButtonDisabled: {
        opacity: 0.5,
    },
    sendButtonGradient: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
    },
});
