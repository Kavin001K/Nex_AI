import React, { useState, useEffect, useRef, useCallback } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    FlatList,
    TextInput,
    Dimensions,
    Platform,
    KeyboardAvoidingView,
    Alert,
    Modal,
    ActivityIndicator,
    Keyboard,
    Image,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import Animated, {
    FadeIn,
    FadeInDown,
    FadeInUp,
    FadeInLeft,
    FadeInRight,
    SlideInUp,
    SlideInDown,
    ZoomIn,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Send,
    MoreVertical,
    Phone,
    Video,
    Info,
    ImageIcon,
    Paperclip,
    X,
    FileText,
    Check,
    CheckCheck,
    User,
    Trash2,
    Ban,
    Share2,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RouteProp } from "@react-navigation/native";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

const { width, height } = Dimensions.get("window");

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
    // Local state for optimistic updates
    _sending?: boolean;
    _sent?: boolean;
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
    const subscriptionRef = useRef<any>(null);
    const inputRef = useRef<TextInput>(null);

    const [messages, setMessages] = useState<Message[]>([]);
    const [newMessage, setNewMessage] = useState("");
    const [otherUser, setOtherUser] = useState<OtherUser | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSending, setIsSending] = useState(false);
    const [showAttachmentPicker, setShowAttachmentPicker] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [showMenu, setShowMenu] = useState(false);
    const [keyboardVisible, setKeyboardVisible] = useState(false);
    const [keyboardHeight, setKeyboardHeight] = useState(0);

    // **CRITICAL FIX FOR ANDROID KEYBOARD**
    // Listen to keyboard events and adjust input position
    useEffect(() => {
        const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

        const showSub = Keyboard.addListener(showEvent, (e) => {
            setKeyboardVisible(true);
            setKeyboardHeight(e.endCoordinates.height);
            // Scroll to bottom when keyboard opens
            setTimeout(() => {
                flatListRef.current?.scrollToEnd({ animated: true });
            }, 100);
        });

        const hideSub = Keyboard.addListener(hideEvent, () => {
            setKeyboardVisible(false);
            setKeyboardHeight(0);
        });

        return () => {
            showSub.remove();
            hideSub.remove();
        };
    }, []);

    useEffect(() => {
        if (user && chatId) {
            fetchChatDetails();
            fetchMessages();
            markAsRead();
        }

        return () => {
            // Cleanup subscription on unmount
            if (subscriptionRef.current) {
                supabase.removeChannel(subscriptionRef.current);
            }
        };
    }, [chatId, user]);

    // **CRITICAL: Real-time subscription for instant messages**
    useEffect(() => {
        if (!chatId || !user?.id) return;

        console.log(`[ChatRoom] Setting up real-time subscription for chat: ${chatId}`);

        // Create subscription channel with unique identifier
        const channelName = `chat-room-${chatId}-${Date.now()}`;
        const channel = supabase
            .channel(channelName)
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "messages",
                    filter: `chat_id=eq.${chatId}`,
                },
                (payload) => {
                    console.log("[ChatRoom] Real-time INSERT received:", payload);
                    const newMsg = payload.new as Message;

                    // Only process messages from other users (not our own optimistic updates)
                    if (newMsg.sender_id === user?.id) {
                        // Update our optimistic message with the real one
                        setMessages((prev) =>
                            prev.map(m => {
                                if (m._sending && m.content === newMsg.content && m.sender_id === newMsg.sender_id) {
                                    return { ...newMsg, _sent: true, _sending: false };
                                }
                                if (m.id === newMsg.id) {
                                    return { ...newMsg, _sent: true };
                                }
                                return m;
                            })
                        );
                    } else {
                        // Message from other user - add it directly
                        setMessages((prev) => {
                            // Check if already exists
                            if (prev.some(m => m.id === newMsg.id)) {
                                return prev;
                            }
                            return [...prev, { ...newMsg, _sent: true }];
                        });

                        // Mark as read immediately
                        markAsRead();
                    }

                    // **CRITICAL: Auto-scroll to bottom on new message**
                    setTimeout(() => {
                        flatListRef.current?.scrollToEnd({ animated: true });
                    }, 100);
                }
            )
            .on(
                "postgres_changes",
                {
                    event: "UPDATE",
                    schema: "public",
                    table: "messages",
                    filter: `chat_id=eq.${chatId}`,
                },
                (payload) => {
                    const updatedMsg = payload.new as Message;
                    setMessages((prev) =>
                        prev.map((m) => (m.id === updatedMsg.id ? { ...updatedMsg, _sent: true } : m))
                    );
                }
            )
            .subscribe((status) => {
                console.log(`[ChatRoom] Subscription status: ${status}`);
            });

        subscriptionRef.current = channel;

        return () => {
            console.log(`[ChatRoom] Cleaning up subscription for channel: ${channelName}`);
            supabase.removeChannel(channel);
        };
    }, [chatId, user?.id]);

    const fetchChatDetails = async () => {
        if (!user || !chatId) return;

        try {
            const { data, error: chatError } = await supabase
                .from("chats")
                .select("user1_id, user2_id")
                .eq("id", chatId)
                .single();

            if (chatError) {
                console.log("Error fetching chat:", chatError);
                return;
            }

            if (data) {
                const otherUserId =
                    data.user1_id === user.id ? data.user2_id : data.user1_id;

                const { data: profile, error: profileError } = await supabase
                    .from("profiles")
                    .select("id, full_name, headline, avatar_url")
                    .eq("id", otherUserId)
                    .maybeSingle();

                if (profile) {
                    setOtherUser(profile);
                } else {
                    setOtherUser({
                        id: otherUserId,
                        full_name: "Unknown User",
                        headline: "",
                        avatar_url: null,
                    });
                }
            }
        } catch (e) {
            console.log("Error fetching chat details:", e);
            setOtherUser({
                id: "",
                full_name: "Unknown User",
                headline: "",
                avatar_url: null,
            });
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
            // Mark all fetched messages as sent (delivered)
            setMessages((data || []).map(m => ({ ...m, _sent: true })));

            // Scroll to bottom after loading
            setTimeout(() => {
                flatListRef.current?.scrollToEnd({ animated: false });
            }, 200);
        } catch (e) {
            console.log("Error fetching messages:", e);
        } finally {
            setIsLoading(false);
        }
    };

    const markAsRead = async () => {
        if (!user || !chatId) return;

        try {
            // Mark messages as read (no UI indicator shown - keeping it "mysterious")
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
        const messageText = newMessage.trim();
        setNewMessage("");

        // Create optimistic message with temporary ID
        const optimisticId = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const optimisticMessage: Message = {
            id: optimisticId,
            chat_id: chatId,
            sender_id: user.id,
            content: messageText,
            message_type: "text",
            is_read: false,
            created_at: new Date().toISOString(),
            _sending: true,
            _sent: false,
        };

        // Add optimistic message immediately
        setMessages((prev) => [...prev, optimisticMessage]);

        // **CRITICAL: Scroll to bottom immediately after sending**
        setTimeout(() => {
            flatListRef.current?.scrollToEnd({ animated: true });
        }, 50);

        setIsSending(true);

        try {
            // Insert message
            const { data: insertedMsg, error: insertError } = await supabase
                .from("messages")
                .insert({
                    chat_id: chatId,
                    sender_id: user.id,
                    content: messageText,
                    message_type: "text",
                })
                .select()
                .single();

            if (insertError) throw insertError;

            // Update the optimistic message with real data (grey double tick shows delivery)
            setMessages((prev) =>
                prev.map((m) =>
                    m.id === optimisticId
                        ? { ...insertedMsg, _sending: false, _sent: true }
                        : m
                )
            );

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
            // Remove the failed optimistic message and restore input
            setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
            setNewMessage(messageText);
            Alert.alert("Error", "Failed to send message. Please try again.");
        } finally {
            setIsSending(false);
        }
    };

    const pickImage = async () => {
        triggerHaptic();
        setShowAttachmentPicker(false);

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            quality: 0.8,
        });

        if (!result.canceled && result.assets[0]) {
            await uploadAndSendMedia(result.assets[0].uri, "image");
        }
    };

    const pickDocument = async () => {
        triggerHaptic();
        setShowAttachmentPicker(false);

        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
                copyToCacheDirectory: true,
            });

            if (!result.canceled && result.assets[0]) {
                await uploadAndSendMedia(
                    result.assets[0].uri,
                    "file",
                    result.assets[0].name
                );
            }
        } catch (e) {
            console.log("Document picker error:", e);
        }
    };

    const uploadAndSendMedia = async (uri: string, type: "image" | "file", fileName?: string) => {
        if (!user || !chatId) return;

        setIsSending(true);
        setUploadProgress(0);

        // Create optimistic message
        const optimisticId = `temp-${Date.now()}`;
        const optimisticMessage: Message = {
            id: optimisticId,
            chat_id: chatId,
            sender_id: user.id,
            content: type === "image" ? "📷 Photo" : `📎 ${fileName || "File"}`,
            message_type: type,
            media_url: uri, // Use local URI initially
            file_name: fileName,
            is_read: false,
            created_at: new Date().toISOString(),
            _sending: true,
            _sent: false,
        };

        setMessages((prev) => [...prev, optimisticMessage]);
        flatListRef.current?.scrollToEnd({ animated: true });

        try {
            // Fetch the file
            const response = await fetch(uri);
            const blob = await response.blob();
            const arrayBuffer = await new Response(blob).arrayBuffer();

            // Generate filename
            const ext = type === "image" ? "jpg" : uri.split(".").pop() || "file";
            const filename = `${chatId}/${user.id}/${Date.now()}.${ext}`;

            // Upload to Supabase Storage
            const { data: uploadData, error: uploadError } = await supabase.storage
                .from("chat_media")
                .upload(filename, arrayBuffer, {
                    contentType: type === "image" ? "image/jpeg" : "application/octet-stream",
                    upsert: false,
                });

            if (uploadError) {
                console.log("Upload error:", uploadError);
                setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
                Alert.alert("Upload Failed", "Could not upload the file. Please try again.");
                return;
            }

            // Get public URL
            const { data: urlData } = supabase.storage
                .from("chat_media")
                .getPublicUrl(filename);

            // Insert message to database
            const { data: insertedMsg, error: insertError } = await supabase
                .from("messages")
                .insert({
                    chat_id: chatId,
                    sender_id: user.id,
                    content: type === "image" ? "📷 Photo" : `📎 ${fileName || "File"}`,
                    message_type: type,
                    media_url: urlData.publicUrl,
                    file_name: fileName,
                })
                .select()
                .single();

            if (insertError) throw insertError;

            // Update the optimistic message
            setMessages((prev) =>
                prev.map((m) =>
                    m.id === optimisticId
                        ? { ...insertedMsg, _sending: false, _sent: true }
                        : m
                )
            );

            // Update chat
            await supabase
                .from("chats")
                .update({
                    last_message_text: type === "image" ? "📷 Photo" : "📎 File",
                    last_message_at: new Date().toISOString(),
                    last_message_sender_id: user.id,
                })
                .eq("id", chatId);

        } catch (e) {
            console.log("Error uploading media:", e);
            setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
            Alert.alert("Error", "Failed to send media. Please try again.");
        } finally {
            setIsSending(false);
            setUploadProgress(0);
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

        // Fast, subtle animation - no delay, short duration
        const messageAnimation = FadeIn.duration(150);

        return (
            <Animated.View
                entering={messageAnimation}
                style={[styles.messageContainer, isOwn && styles.messageContainerOwn]}
            >
                {!isOwn && showAvatar && (
                    <Pressable
                        style={styles.messageAvatarContainer}
                        onPress={() => otherUser && navigation.navigate("ConnectionDetail", { id: otherUser.id })}
                    >
                        {otherUser?.avatar_url ? (
                            <Image
                                source={{ uri: otherUser.avatar_url }}
                                style={styles.messageAvatar}
                                resizeMode="cover"
                            />
                        ) : (
                            <View style={styles.messageAvatarPlaceholder}>
                                <ThemedText style={styles.messageAvatarText}>
                                    {otherUser?.full_name?.charAt(0) || "?"}
                                </ThemedText>
                            </View>
                        )}
                    </Pressable>
                )}
                {!isOwn && !showAvatar && <View style={styles.messageAvatarSpacer} />}

                <View
                    style={[
                        styles.messageBubble,
                        isOwn ? styles.messageBubbleOwn : styles.messageBubbleOther,
                        item.message_type === "image" && styles.messageBubbleImage,
                    ]}
                >
                    {/* Image Message */}
                    {item.message_type === "image" && item.media_url && (
                        <Pressable onPress={() => setPreviewImage(item.media_url!)}>
                            <Image
                                source={{ uri: item.media_url }}
                                style={styles.messageImage}
                                resizeMode="cover"
                            />
                        </Pressable>
                    )}

                    {/* File Message */}
                    {item.message_type === "file" && (
                        <Pressable
                            style={styles.fileMessage}
                            onPress={() => item.media_url && require("react-native").Linking.openURL(item.media_url)}
                        >
                            <View style={styles.fileIcon}>
                                <FileText size={24} color="#6366f1" />
                            </View>
                            <View style={styles.fileInfo}>
                                <ThemedText style={styles.fileName} numberOfLines={1}>
                                    {item.file_name || "Document"}
                                </ThemedText>
                                <ThemedText style={styles.fileTap}>Tap to open</ThemedText>
                            </View>
                        </Pressable>
                    )}

                    {/* Text Message */}
                    {item.message_type === "text" && (
                        <ThemedText
                            style={[
                                styles.messageText,
                                isOwn ? styles.messageTextOwn : styles.messageTextOther,
                            ]}
                        >
                            {item.content}
                        </ThemedText>
                    )}

                    {/* Time and Delivery Status */}
                    {/* REMOVED: "Read" (blue tick) indicators - keeping it mysterious */}
                    {/* KEPT: Grey double tick for delivery confirmation only */}
                    <View style={styles.messageFooter}>
                        <ThemedText style={styles.messageTime}>
                            {formatTime(item.created_at)}
                        </ThemedText>
                        {isOwn && (
                            item._sending ? (
                                <ActivityIndicator size={10} color="#9ca3af" style={{ marginLeft: 4 }} />
                            ) : item._sent ? (
                                // Grey double tick = message delivered (NO blue for read - mysterious)
                                <CheckCheck size={14} color="#9ca3af" style={{ marginLeft: 4 }} />
                            ) : (
                                // Single tick = sending
                                <Check size={14} color="#6b7280" style={{ marginLeft: 4 }} />
                            )
                        )}
                    </View>
                </View>
            </Animated.View>
        );
    };

    // Calculate input container padding for Android
    // This ensures the input stays above the keyboard
    const inputBottomPadding = Platform.select({
        ios: insets.bottom + 8,
        android: keyboardVisible ? 8 : Math.max(insets.bottom + 8, 16),
        default: 16,
    });

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
        >
            <LinearGradient
                colors={["#0f172a", "#050505", "#050505"]}
                style={StyleSheet.absoluteFill}
            />

            {/* Header - REMOVED "Active Now" status indicator */}
            <Animated.View
                entering={FadeInDown.duration(300).springify()}
                style={[styles.header, { paddingTop: insets.top + 10 }]}
            >
                <BlurView intensity={60} tint="dark" style={styles.headerBlur}>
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
                                resizeMode="cover"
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
                            {/* REMOVED: "Active now" status - keeping it mysterious */}
                        </View>
                    </Pressable>

                    <Pressable style={styles.moreButton} onPress={() => setShowMenu(true)}>
                        <MoreVertical size={24} color="#FFFFFF" />
                    </Pressable>
                </BlurView>
            </Animated.View>

            {/* Messages */}
            <FlatList
                ref={flatListRef}
                data={messages}
                renderItem={renderMessage}
                keyExtractor={(item) => item.id}
                contentContainerStyle={[
                    styles.messagesList,
                    { paddingBottom: Platform.OS === 'android' ? 12 : 12 }
                ]}
                showsVerticalScrollIndicator={false}
                onContentSizeChange={() =>
                    flatListRef.current?.scrollToEnd({ animated: false })
                }
                onLayout={() =>
                    flatListRef.current?.scrollToEnd({ animated: false })
                }
                maintainVisibleContentPosition={{
                    minIndexForVisible: 0,
                    autoscrollToTopThreshold: 100,
                }}
                // Performance optimizations
                removeClippedSubviews={Platform.OS === 'android'}
                maxToRenderPerBatch={15}
                windowSize={21}
                initialNumToRender={20}
                getItemLayout={undefined}
                ListEmptyComponent={
                    !isLoading ? (
                        <Animated.View
                            entering={FadeIn.delay(200).duration(400)}
                            style={styles.emptyStateContainer}
                        >
                            <View style={styles.emptyStateIcon}>
                                <Send size={32} color="#6366f1" />
                            </View>
                            <ThemedText style={styles.emptyStateTitle}>
                                Start the conversation
                            </ThemedText>
                            <ThemedText style={styles.emptyStateText}>
                                Send a message to {otherUser?.full_name?.split(' ')[0] || 'connect'}
                            </ThemedText>
                        </Animated.View>
                    ) : null
                }
            />

            {/* Input - CRITICAL: Fixed for Android keyboard */}
            <Animated.View
                entering={SlideInUp}
                style={[
                    styles.inputContainer,
                    {
                        paddingBottom: inputBottomPadding,
                    }
                ]}
            >
                <BlurView intensity={40} tint="dark" style={styles.inputBlur}>
                    <TextInput
                        ref={inputRef}
                        style={styles.input}
                        placeholder="Type a message..."
                        placeholderTextColor="#757575"
                        value={newMessage}
                        onChangeText={setNewMessage}
                        multiline
                        maxLength={1000}
                        returnKeyType="default"
                    />

                    {/* Attachment Button */}
                    <Pressable
                        onPress={() => setShowAttachmentPicker(true)}
                        style={styles.attachButton}
                    >
                        <Paperclip size={22} color="#9ca3af" />
                    </Pressable>

                    {/* Send Button */}
                    <Pressable
                        onPress={handleSend}
                        disabled={!newMessage.trim() || isSending}
                        style={[
                            styles.sendButton,
                            (!newMessage.trim() || isSending) && styles.sendButtonDisabled,
                        ]}
                    >
                        {isSending ? (
                            <ActivityIndicator size="small" color="#6366f1" />
                        ) : (
                            <LinearGradient
                                colors={
                                    newMessage.trim()
                                        ? ["#6366f1", "#a855f7"]
                                        : ["#252525", "#252525"]
                                }
                                style={styles.sendButtonGradient}
                            >
                                <Send
                                    size={20}
                                    color={newMessage.trim() ? "#FFFFFF" : "#757575"}
                                />
                            </LinearGradient>
                        )}
                    </Pressable>
                </BlurView>
            </Animated.View>

            {/* Attachment Picker Modal */}
            <Modal
                visible={showAttachmentPicker}
                transparent
                animationType="slide"
                onRequestClose={() => setShowAttachmentPicker(false)}
            >
                <Pressable
                    style={styles.attachmentOverlay}
                    onPress={() => setShowAttachmentPicker(false)}
                >
                    <Animated.View
                        entering={SlideInDown.springify()}
                        style={[styles.attachmentPicker, { paddingBottom: insets.bottom + 20 }]}
                    >
                        <View style={styles.attachmentHandle} />
                        <ThemedText style={styles.attachmentTitle}>Share</ThemedText>

                        <View style={styles.attachmentOptions}>
                            <Pressable style={styles.attachmentOption} onPress={pickImage}>
                                <LinearGradient
                                    colors={["#6366f1", "#a855f7"]}
                                    style={styles.attachmentIconBg}
                                >
                                    <ImageIcon size={28} color="#FFFFFF" />
                                </LinearGradient>
                                <ThemedText style={styles.attachmentLabel}>Photo</ThemedText>
                            </Pressable>

                            <Pressable style={styles.attachmentOption} onPress={pickDocument}>
                                <LinearGradient
                                    colors={["#22c55e", "#16a34a"]}
                                    style={styles.attachmentIconBg}
                                >
                                    <FileText size={28} color="#FFFFFF" />
                                </LinearGradient>
                                <ThemedText style={styles.attachmentLabel}>Document</ThemedText>
                            </Pressable>
                        </View>
                    </Animated.View>
                </Pressable>
            </Modal>

            {/* Image Preview Modal */}
            <Modal
                visible={!!previewImage}
                transparent
                animationType="fade"
                onRequestClose={() => setPreviewImage(null)}
            >
                <View style={styles.imagePreviewContainer}>
                    <Pressable
                        style={styles.closePreviewButton}
                        onPress={() => setPreviewImage(null)}
                    >
                        <X size={28} color="#FFFFFF" />
                    </Pressable>
                    {previewImage && (
                        <Image
                            source={{ uri: previewImage }}
                            style={styles.imagePreview}
                            resizeMode="contain"
                        />
                    )}
                </View>
            </Modal>

            {/* Menu Modal */}
            <Modal
                visible={showMenu}
                transparent
                animationType="fade"
                onRequestClose={() => setShowMenu(false)}
            >
                <Pressable
                    style={styles.menuOverlay}
                    onPress={() => setShowMenu(false)}
                >
                    <Animated.View
                        entering={FadeIn.duration(200)}
                        style={[styles.menuContainer, { top: insets.top + 50 }]}
                    >
                        <Pressable
                            style={styles.menuItem}
                            onPress={() => {
                                setShowMenu(false);
                                if (otherUser) navigation.navigate("ConnectionDetail", { id: otherUser.id });
                            }}
                        >
                            <User size={20} color="#FFFFFF" />
                            <ThemedText style={styles.menuText}>View Profile</ThemedText>
                        </Pressable>

                        <View style={styles.menuDivider} />

                        <Pressable
                            style={styles.menuItem}
                            onPress={() => {
                                setShowMenu(false);
                                Alert.alert("Report User", "This user has been reported.");
                            }}
                        >
                            <Info size={20} color="#FFFFFF" />
                            <ThemedText style={styles.menuText}>Report</ThemedText>
                        </Pressable>

                        <Pressable
                            style={styles.menuItem}
                            onPress={() => {
                                setShowMenu(false);
                                Alert.alert("Block User", "This user has been blocked.");
                            }}
                        >
                            <Ban size={20} color="#ef4444" />
                            <ThemedText style={[styles.menuText, { color: "#ef4444" }]}>Block</ThemedText>
                        </Pressable>
                    </Animated.View>
                </Pressable>
            </Modal>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050505",
    },
    menuOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
    },
    menuContainer: {
        position: "absolute",
        right: 16,
        backgroundColor: "#1a1a2e",
        borderRadius: 16,
        padding: 8,
        minWidth: 180,
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.2)",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
    },
    menuItem: {
        flexDirection: "row",
        alignItems: "center",
        padding: 12,
        borderRadius: 8,
        gap: 12,
    },
    menuText: {
        fontSize: 15,
        color: "#FFFFFF",
        fontWeight: "500",
    },
    menuDivider: {
        height: 1,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        marginVertical: 4,
    },
    header: {
        borderBottomWidth: 1,
        borderBottomColor: "rgba(99, 102, 241, 0.15)",
        overflow: "hidden",
    },
    headerBlur: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingBottom: 14,
        paddingTop: 8,
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerInfo: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        marginLeft: 14,
    },
    headerAvatar: {
        width: 46,
        height: 46,
        borderRadius: 23,
        borderWidth: 2,
        borderColor: "#6366f1",
    },
    headerAvatarPlaceholder: {
        width: 46,
        height: 46,
        borderRadius: 23,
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
        flex: 1,
    },
    headerName: {
        fontSize: 17,
        fontWeight: "600",
        color: "#FFFFFF",
        letterSpacing: 0.3,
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
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        alignItems: "center",
        justifyContent: "center",
    },
    messagesList: {
        padding: 16,
        paddingBottom: 12,
        flexGrow: 1,
    },
    messageContainer: {
        flexDirection: "row",
        marginBottom: 10,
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
        paddingHorizontal: 14,
        borderRadius: 18,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    messageBubbleOwn: {
        backgroundColor: "#6366f1",
        borderBottomRightRadius: 6,
        borderWidth: 1,
        borderColor: "rgba(139, 92, 246, 0.3)",
    },
    messageBubbleOther: {
        backgroundColor: "#1a1a2e",
        borderBottomLeftRadius: 6,
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.15)",
    },
    messageText: {
        fontSize: 15,
        lineHeight: 22,
        letterSpacing: 0.2,
    },
    messageTextOwn: {
        color: "#FFFFFF",
    },
    messageTextOther: {
        color: "#f0f0f5",
    },
    messageTime: {
        fontSize: 10,
        color: "rgba(255, 255, 255, 0.5)",
        marginTop: 4,
        alignSelf: "flex-end",
    },
    inputContainer: {
        paddingHorizontal: 12,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: "rgba(99, 102, 241, 0.1)",
        backgroundColor: "#050505",
    },
    inputBlur: {
        flexDirection: "row",
        alignItems: "flex-end",
        backgroundColor: "rgba(26, 26, 46, 0.95)",
        borderRadius: 28,
        paddingLeft: 18,
        paddingRight: 6,
        paddingVertical: 6,
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.2)",
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 4,
    },
    input: {
        flex: 1,
        fontSize: 16,
        color: "#FFFFFF",
        maxHeight: 120,
        paddingVertical: 10,
        lineHeight: 22,
    },
    sendButton: {
        marginLeft: 6,
        marginBottom: 2,
    },
    sendButtonDisabled: {
        opacity: 0.4,
    },
    sendButtonGradient: {
        width: 42,
        height: 42,
        borderRadius: 21,
        alignItems: "center",
        justifyContent: "center",
    },
    attachButton: {
        padding: 8,
        marginRight: 4,
        marginBottom: 4,
    },
    messageBubbleImage: {
        padding: 4,
        backgroundColor: "transparent",
    },
    messageImage: {
        width: width * 0.6,
        height: width * 0.6,
        borderRadius: 12,
    },
    messageFooter: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "flex-end",
        marginTop: 4,
    },
    fileMessage: {
        flexDirection: "row",
        alignItems: "center",
        padding: 12,
        minWidth: 200,
        gap: 12,
    },
    fileIcon: {
        width: 44,
        height: 44,
        borderRadius: 10,
        backgroundColor: "rgba(99, 102, 241, 0.2)",
        alignItems: "center",
        justifyContent: "center",
    },
    fileInfo: {
        flex: 1,
    },
    fileName: {
        fontSize: 14,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    fileTap: {
        fontSize: 12,
        color: "#9ca3af",
        marginTop: 2,
    },
    attachmentOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        justifyContent: "flex-end",
    },
    attachmentPicker: {
        backgroundColor: "#1a1a2e",
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 20,
    },
    attachmentHandle: {
        width: 40,
        height: 4,
        backgroundColor: "rgba(255, 255, 255, 0.2)",
        borderRadius: 2,
        alignSelf: "center",
        marginBottom: 16,
    },
    attachmentTitle: {
        fontSize: 18,
        fontWeight: "600",
        color: "#FFFFFF",
        textAlign: "center",
        marginBottom: 24,
    },
    attachmentOptions: {
        flexDirection: "row",
        justifyContent: "center",
        gap: 32,
    },
    attachmentOption: {
        alignItems: "center",
        gap: 8,
    },
    attachmentIconBg: {
        width: 64,
        height: 64,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
    },
    attachmentLabel: {
        fontSize: 14,
        color: "#9ca3af",
    },
    imagePreviewContainer: {
        flex: 1,
        backgroundColor: "#000000",
        justifyContent: "center",
        alignItems: "center",
    },
    closePreviewButton: {
        position: "absolute",
        top: 60,
        right: 20,
        zIndex: 10,
        padding: 10,
    },
    imagePreview: {
        width: "100%",
        height: "100%",
    },
    emptyStateContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        paddingVertical: 80,
        paddingHorizontal: 40,
    },
    emptyStateIcon: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 20,
    },
    emptyStateTitle: {
        fontSize: 20,
        fontWeight: "600",
        color: "#FFFFFF",
        marginBottom: 8,
        textAlign: "center",
    },
    emptyStateText: {
        fontSize: 15,
        color: "#9ca3af",
        textAlign: "center",
        lineHeight: 22,
    },
});
