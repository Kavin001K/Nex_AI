import React, { useState, useEffect } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    FlatList,
    Dimensions,
    Platform,
    RefreshControl,
} from "react-native";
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
    Bell,
    BellOff,
    Users,
    MessageSquare,
    Calendar,
    Check,
    Trash2,
    UserPlus,
    Sparkles,
    Crown,
    ChevronRight,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");

interface NotificationsScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface Notification {
    id: string;
    title: string;
    message: string;
    type: string;
    is_read: boolean;
    created_at: string;
    related_user_id: string | null;
    related_event_id: string | null;
}

export default function NotificationsScreen({
    navigation,
}: NotificationsScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [pendingStaffInvites, setPendingStaffInvites] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);

    useEffect(() => {
        fetchNotifications();
        fetchPendingStaffInvites();
    }, [user]);

    const fetchNotifications = async () => {
        if (!user) return;

        try {
            const { data, error } = await supabase
                .from("notifications")
                .select("*")
                .eq("user_id", user.id)
                .order("created_at", { ascending: false })
                .limit(50);

            if (error) throw error;
            setNotifications(data || []);
        } catch (e) {
            console.log("Error fetching notifications:", e);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    };

    const fetchPendingStaffInvites = async () => {
        if (!user) return;
        try {
            const { data } = await supabase.rpc('get_pending_staff_invites');
            if (data?.success && data.invites) {
                setPendingStaffInvites(data.invites.length);
            }
        } catch (e) {
            console.log("Error fetching staff invites:", e);
        }
    };

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const markAsRead = async (id: string) => {
        triggerHaptic();
        setNotifications((prev) =>
            prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
        );

        await supabase
            .from("notifications")
            .update({ is_read: true, read_at: new Date().toISOString() })
            .eq("id", id);
    };

    const markAllAsRead = async () => {
        triggerHaptic();
        setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));

        if (!user) return;
        await supabase
            .from("notifications")
            .update({ is_read: true, read_at: new Date().toISOString() })
            .eq("user_id", user.id)
            .eq("is_read", false);
    };

    const deleteNotification = async (id: string) => {
        triggerHaptic();
        setNotifications((prev) => prev.filter((n) => n.id !== id));

        await supabase.from("notifications").delete().eq("id", id);
    };

    const onRefresh = () => {
        setIsRefreshing(true);
        fetchNotifications();
    };

    const getIcon = (type: string) => {
        switch (type) {
            case "connection_request":
                return <UserPlus size={20} color="#6366f1" />;
            case "connection_accepted":
                return <Users size={20} color="#22c55e" />;
            case "message":
                return <MessageSquare size={20} color="#a855f7" />;
            case "event_invite":
            case "event_reminder":
                return <Calendar size={20} color="#f59e0b" />;
            case "staff_invite":
            case "staff_response":
                return <Crown size={20} color="#fbbf24" />;
            case "system":
                return <Sparkles size={20} color="#06b6d4" />;
            default:
                return <Bell size={20} color="#757575" />;
        }
    };

    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr);
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const minutes = Math.floor(diff / (1000 * 60));
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));

        if (minutes < 1) return "Just now";
        if (minutes < 60) return `${minutes}m ago`;
        if (hours < 24) return `${hours}h ago`;
        if (days < 7) return `${days}d ago`;
        return date.toLocaleDateString([], { month: "short", day: "numeric" });
    };

    const handleNotificationPress = (notification: Notification) => {
        markAsRead(notification.id);

        // Handle different notification types
        if (notification.type === "system" || notification.title.includes("Welcome")) {
            // Welcome notification - show app tour
            navigation.navigate("AppTour");
        } else if (notification.type === "staff_invite") {
            // Staff invite - go to invitations screen
            navigation.navigate("StaffInvitations");
        } else if (notification.type === "staff_response" && notification.related_event_id) {
            // Staff response - go to event dashboard
            navigation.navigate("EventRoleDashboard", { eventId: notification.related_event_id });
        } else if (notification.related_user_id) {
            navigation.navigate("ConnectionDetail", { id: notification.related_user_id });
        } else if (notification.related_event_id) {
            navigation.navigate("EventDetail", { eventId: notification.related_event_id });
        }
    };

    const renderNotification = ({ item, index }: { item: Notification; index: number }) => (
        <Animated.View entering={SlideInRight.delay(index * 30)}>
            <Pressable
                style={[styles.notificationCard, !item.is_read && styles.notificationCardUnread]}
                onPress={() => handleNotificationPress(item)}
            >
                <BlurView intensity={20} tint="dark" style={styles.notificationContent}>
                    <View
                        style={[
                            styles.iconContainer,
                            !item.is_read && styles.iconContainerUnread,
                        ]}
                    >
                        {getIcon(item.type)}
                    </View>

                    <View style={styles.textContainer}>
                        <ThemedText
                            style={[styles.title, !item.is_read && styles.titleUnread]}
                            numberOfLines={1}
                        >
                            {item.title}
                        </ThemedText>
                        <ThemedText style={styles.message} numberOfLines={2}>
                            {item.message}
                        </ThemedText>
                        <ThemedText style={styles.time}>{formatTime(item.created_at)}</ThemedText>
                    </View>

                    <View style={styles.actions}>
                        {!item.is_read && (
                            <Pressable
                                onPress={() => markAsRead(item.id)}
                                style={styles.actionButton}
                            >
                                <Check size={16} color="#22c55e" />
                            </Pressable>
                        )}
                        <Pressable
                            onPress={() => deleteNotification(item.id)}
                            style={styles.actionButton}
                        >
                            <Trash2 size={16} color="#ef4444" />
                        </Pressable>
                    </View>
                </BlurView>
            </Pressable>
        </Animated.View>
    );

    const renderEmpty = () => (
        <View style={styles.emptyContainer}>
            <BellOff size={64} color="#757575" />
            <ThemedText style={styles.emptyTitle}>No Notifications</ThemedText>
            <ThemedText style={styles.emptyText}>
                You're all caught up! Check back later.
            </ThemedText>
        </View>
    );

    const unreadCount = notifications.filter((n) => !n.is_read).length;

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
                <ThemedText style={styles.headerTitle}>Notifications</ThemedText>
                {unreadCount > 0 ? (
                    <Pressable onPress={markAllAsRead} style={styles.markAllButton}>
                        <Check size={20} color="#6366f1" />
                    </Pressable>
                ) : (
                    <View style={styles.headerRight} />
                )}
            </Animated.View>

            {/* Unread Count */}
            {unreadCount > 0 && (
                <Animated.View entering={FadeInDown.delay(100)} style={styles.unreadBanner}>
                    <ThemedText style={styles.unreadText}>
                        {unreadCount} unread notification{unreadCount > 1 ? "s" : ""}
                    </ThemedText>
                </Animated.View>
            )}

            {/* Staff Invites Banner */}
            {pendingStaffInvites > 0 && (
                <Animated.View entering={FadeInDown.delay(150)}>
                    <Pressable
                        style={styles.staffInviteBanner}
                        onPress={() => {
                            triggerHaptic();
                            navigation.navigate("StaffInvitations");
                        }}
                    >
                        <View style={styles.staffInviteIcon}>
                            <Crown size={20} color="#fbbf24" />
                        </View>
                        <View style={styles.staffInviteContent}>
                            <ThemedText style={styles.staffInviteTitle}>
                                Staff Invitations
                            </ThemedText>
                            <ThemedText style={styles.staffInviteText}>
                                {pendingStaffInvites} pending {pendingStaffInvites === 1 ? 'invite' : 'invites'}
                            </ThemedText>
                        </View>
                        <ChevronRight size={20} color="#fbbf24" />
                    </Pressable>
                </Animated.View>
            )}

            {/* Notifications List */}
            <FlatList
                data={notifications}
                renderItem={renderNotification}
                keyExtractor={(item) => item.id}
                contentContainerStyle={[
                    styles.listContent,
                    notifications.length === 0 && styles.listContentEmpty,
                ]}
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
    markAllButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        alignItems: "center",
        justifyContent: "center",
    },
    unreadBanner: {
        backgroundColor: "rgba(99, 102, 241, 0.1)",
        paddingVertical: 12,
        paddingHorizontal: 16,
        marginHorizontal: 16,
        borderRadius: 12,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.2)",
    },
    unreadText: {
        fontSize: 14,
        color: "#6366f1",
        fontWeight: "500",
        textAlign: "center",
    },
    listContent: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },
    listContentEmpty: {
        flex: 1,
    },
    notificationCard: {
        marginBottom: 8,
        borderRadius: 16,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "#252525",
    },
    notificationCardUnread: {
        borderColor: "rgba(99, 102, 241, 0.3)",
    },
    notificationContent: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        backgroundColor: "rgba(25, 25, 25, 0.8)",
    },
    iconContainer: {
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: "#1E1E1E",
        alignItems: "center",
        justifyContent: "center",
    },
    iconContainerUnread: {
        backgroundColor: "rgba(99, 102, 241, 0.15)",
    },
    textContainer: {
        flex: 1,
        marginLeft: 12,
    },
    title: {
        fontSize: 15,
        fontWeight: "500",
        color: "#FFFFFF",
        marginBottom: 4,
    },
    titleUnread: {
        fontWeight: "700",
    },
    message: {
        fontSize: 13,
        color: "#757575",
        lineHeight: 18,
    },
    time: {
        fontSize: 11,
        color: "#757575",
        marginTop: 6,
    },
    actions: {
        flexDirection: "row",
        gap: 8,
    },
    actionButton: {
        width: 32,
        height: 32,
        borderRadius: 8,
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
    staffInviteBanner: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(251, 191, 36, 0.1)",
        marginHorizontal: 16,
        marginBottom: 16,
        padding: 16,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "rgba(251, 191, 36, 0.3)",
    },
    staffInviteIcon: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(251, 191, 36, 0.2)",
        alignItems: "center",
        justifyContent: "center",
    },
    staffInviteContent: {
        flex: 1,
        marginLeft: 12,
    },
    staffInviteTitle: {
        fontSize: 16,
        fontWeight: "700",
        color: "#fbbf24",
    },
    staffInviteText: {
        fontSize: 13,
        color: "#9ca3af",
        marginTop: 2,
    },
});
