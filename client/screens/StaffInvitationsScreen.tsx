import React, { useState, useCallback } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    ActivityIndicator,
    Alert,
    Image,
    RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown, FadeInRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import {
    ArrowLeft,
    Crown,
    Target,
    ClipboardList,
    Heart,
    Check,
    X,
    Calendar,
    Clock,
    User,
    ChevronRight,
    Inbox,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";

interface StaffInvite {
    id: string;
    event_id: string;
    event_title: string;
    event_cover: string | null;
    event_date: string;
    role: string;
    invited_at: string;
    invited_by: {
        id: string;
        full_name: string;
        avatar_url: string | null;
    };
}

interface StaffInvitationsScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

const ROLE_CONFIG: Record<string, { icon: any; color: string; label: string; description: string }> = {
    chairman: {
        icon: Crown,
        color: "#fbbf24",
        label: "Chairman",
        description: "Full control over the event"
    },
    coordinator: {
        icon: Target,
        color: "#f59e0b",
        label: "Coordinator",
        description: "Can approve requests, scan & edit event"
    },
    organizer: {
        icon: ClipboardList,
        color: "#22c55e",
        label: "Organizer",
        description: "Can scan tickets at the venue"
    },
    volunteer: {
        icon: Heart,
        color: "#ec4899",
        label: "Volunteer",
        description: "Can scan tickets at the venue"
    },
};

export default function StaffInvitationsScreen({ navigation }: StaffInvitationsScreenProps) {
    const insets = useSafeAreaInsets();
    const [isLoading, setIsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [respondingId, setRespondingId] = useState<string | null>(null);
    const [invites, setInvites] = useState<StaffInvite[]>([]);

    useFocusEffect(
        useCallback(() => {
            loadInvites();
        }, [])
    );

    const loadInvites = async () => {
        try {
            const { data, error } = await supabase.rpc('get_pending_staff_invites');

            if (!error && data?.success) {
                setInvites(data.invites || []);
            }
        } catch (error) {
            console.error("Error loading invites:", error);
        } finally {
            setIsLoading(false);
            setRefreshing(false);
        }
    };

    const triggerHaptic = async (type: 'light' | 'medium' | 'heavy' = 'light') => {
        try {
            const style = {
                light: Haptics.ImpactFeedbackStyle.Light,
                medium: Haptics.ImpactFeedbackStyle.Medium,
                heavy: Haptics.ImpactFeedbackStyle.Heavy,
            };
            await Haptics.impactAsync(style[type]);
        } catch { }
    };

    const handleRespond = async (invite: StaffInvite, accept: boolean) => {
        setRespondingId(invite.id);
        triggerHaptic(accept ? 'medium' : 'light');

        try {
            const { data, error } = await supabase.rpc('respond_staff_invite', {
                p_event_id: invite.event_id,
                p_accept: accept,
            });

            if (error) throw error;

            if (data?.success) {
                // Remove from list
                setInvites(prev => prev.filter(i => i.id !== invite.id));

                if (accept) {
                    Alert.alert(
                        "Welcome to the Team! 🎉",
                        `You are now a ${ROLE_CONFIG[invite.role]?.label || invite.role} for "${invite.event_title}"`,
                        [
                            { text: "View Event", onPress: () => navigation.navigate('EventRoleDashboard', { eventId: invite.event_id }) },
                            { text: "OK" }
                        ]
                    );
                } else {
                    // Silent for decline
                }
            } else {
                Alert.alert("Error", data?.error || "Failed to respond");
            }
        } catch (error: any) {
            Alert.alert("Error", error.message);
        } finally {
            setRespondingId(null);
        }
    };

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
        });
    };

    const formatTime = (dateStr: string) => {
        return new Date(dateStr).toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
        });
    };

    const timeAgo = (dateStr: string) => {
        const date = new Date(dateStr);
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const days = Math.floor(hours / 24);

        if (days > 0) return `${days}d ago`;
        if (hours > 0) return `${hours}h ago`;
        return 'Just now';
    };

    const renderInvite = (invite: StaffInvite, index: number) => {
        const config = ROLE_CONFIG[invite.role] || ROLE_CONFIG.volunteer;
        const Icon = config.icon;
        const isResponding = respondingId === invite.id;

        return (
            <Animated.View
                key={invite.id}
                entering={FadeInRight.delay(index * 100)}
                style={styles.inviteCard}
            >
                {/* Event Cover */}
                <View style={styles.inviteCover}>
                    {invite.event_cover ? (
                        <Image source={{ uri: invite.event_cover }} style={styles.coverImage} />
                    ) : (
                        <View style={styles.coverPlaceholder}>
                            <Calendar size={32} color="#374151" />
                        </View>
                    )}
                    <View style={[styles.roleBadge, { backgroundColor: config.color }]}>
                        <Icon size={12} color="#FFFFFF" />
                        <ThemedText style={styles.roleBadgeText}>{config.label}</ThemedText>
                    </View>
                </View>

                {/* Content */}
                <View style={styles.inviteContent}>
                    <ThemedText style={styles.inviteTitle}>{invite.event_title}</ThemedText>

                    <View style={styles.inviteDetails}>
                        <View style={styles.detailRow}>
                            <Calendar size={14} color="#6b7280" />
                            <ThemedText style={styles.detailText}>
                                {formatDate(invite.event_date)}
                            </ThemedText>
                        </View>
                        <View style={styles.detailRow}>
                            <Clock size={14} color="#6b7280" />
                            <ThemedText style={styles.detailText}>
                                {formatTime(invite.event_date)}
                            </ThemedText>
                        </View>
                    </View>

                    {/* Role Description */}
                    <View style={[styles.roleInfo, { backgroundColor: config.color + '10' }]}>
                        <ThemedText style={[styles.roleInfoText, { color: config.color }]}>
                            {config.description}
                        </ThemedText>
                    </View>

                    {/* Invited By */}
                    <View style={styles.invitedBy}>
                        {invite.invited_by?.avatar_url ? (
                            <Image source={{ uri: invite.invited_by.avatar_url }} style={styles.inviterAvatar} />
                        ) : (
                            <View style={styles.inviterAvatarPlaceholder}>
                                <User size={12} color="#6b7280" />
                            </View>
                        )}
                        <ThemedText style={styles.invitedByText}>
                            Invited by {invite.invited_by?.full_name || 'Event Organizer'}
                        </ThemedText>
                        <ThemedText style={styles.timeAgo}>{timeAgo(invite.invited_at)}</ThemedText>
                    </View>

                    {/* Action Buttons */}
                    <View style={styles.actionButtons}>
                        <Pressable
                            style={styles.declineButton}
                            onPress={() => handleRespond(invite, false)}
                            disabled={isResponding}
                        >
                            {isResponding && respondingId === invite.id ? (
                                <ActivityIndicator size="small" color="#6b7280" />
                            ) : (
                                <>
                                    <X size={18} color="#6b7280" />
                                    <ThemedText style={styles.declineText}>Decline</ThemedText>
                                </>
                            )}
                        </Pressable>
                        <Pressable
                            style={[styles.acceptButton, { backgroundColor: config.color }]}
                            onPress={() => handleRespond(invite, true)}
                            disabled={isResponding}
                        >
                            {isResponding && respondingId === invite.id ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                                <>
                                    <Check size={18} color="#FFFFFF" />
                                    <ThemedText style={styles.acceptText}>Accept</ThemedText>
                                </>
                            )}
                        </Pressable>
                    </View>
                </View>
            </Animated.View>
        );
    };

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
                <ThemedText style={styles.headerTitle}>Staff Invitations</ThemedText>
                <View style={{ width: 44 }} />
            </Animated.View>

            {isLoading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#6366f1" />
                </View>
            ) : invites.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <View style={styles.emptyIcon}>
                        <Inbox size={48} color="#374151" />
                    </View>
                    <ThemedText style={styles.emptyTitle}>No Pending Invitations</ThemedText>
                    <ThemedText style={styles.emptyText}>
                        When someone invites you to help manage an event, it will appear here.
                    </ThemedText>
                </View>
            ) : (
                <ScrollView
                    style={styles.content}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={() => { setRefreshing(true); loadInvites(); }}
                            tintColor="#6366f1"
                        />
                    }
                >
                    <Animated.View entering={FadeInDown}>
                        <ThemedText style={styles.subtitle}>
                            {invites.length} pending {invites.length === 1 ? 'invitation' : 'invitations'}
                        </ThemedText>
                    </Animated.View>

                    {invites.map((invite, index) => renderInvite(invite, index))}
                </ScrollView>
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
        paddingBottom: 16,
    },
    backButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    loadingContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    content: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },
    subtitle: {
        fontSize: 14,
        color: "#6b7280",
        marginBottom: 16,
    },

    // Empty State
    emptyContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 40,
    },
    emptyIcon: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: "rgba(55, 65, 81, 0.2)",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 24,
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 8,
    },
    emptyText: {
        fontSize: 14,
        color: "#6b7280",
        textAlign: "center",
        lineHeight: 20,
    },

    // Invite Card
    inviteCard: {
        backgroundColor: "#1a1a2e",
        borderRadius: 20,
        overflow: "hidden",
        marginBottom: 16,
    },
    inviteCover: {
        height: 100,
        position: "relative",
    },
    coverImage: {
        width: "100%",
        height: "100%",
    },
    coverPlaceholder: {
        width: "100%",
        height: "100%",
        backgroundColor: "#0f172a",
        alignItems: "center",
        justifyContent: "center",
    },
    roleBadge: {
        position: "absolute",
        bottom: 12,
        right: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
    },
    roleBadgeText: {
        fontSize: 12,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    inviteContent: {
        padding: 16,
    },
    inviteTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 12,
    },
    inviteDetails: {
        flexDirection: "row",
        gap: 16,
        marginBottom: 12,
    },
    detailRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    detailText: {
        fontSize: 13,
        color: "#9ca3af",
    },
    roleInfo: {
        padding: 12,
        borderRadius: 12,
        marginBottom: 12,
    },
    roleInfoText: {
        fontSize: 13,
        fontWeight: "500",
    },
    invitedBy: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginBottom: 16,
    },
    inviterAvatar: {
        width: 24,
        height: 24,
        borderRadius: 12,
    },
    inviterAvatarPlaceholder: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: "#374151",
        alignItems: "center",
        justifyContent: "center",
    },
    invitedByText: {
        flex: 1,
        fontSize: 13,
        color: "#6b7280",
    },
    timeAgo: {
        fontSize: 12,
        color: "#4b5563",
    },
    actionButtons: {
        flexDirection: "row",
        gap: 12,
    },
    declineButton: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 14,
        borderRadius: 12,
        backgroundColor: "rgba(107, 114, 128, 0.15)",
    },
    declineText: {
        fontSize: 15,
        fontWeight: "600",
        color: "#6b7280",
    },
    acceptButton: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 14,
        borderRadius: 12,
    },
    acceptText: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },
});
