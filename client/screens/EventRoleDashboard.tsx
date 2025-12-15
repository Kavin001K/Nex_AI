import React, { useState, useCallback } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    ActivityIndicator,
    Alert,
    RefreshControl,
    Image,
    Modal,
    Share,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import {
    ArrowLeft,
    Crown,
    Target,
    ClipboardList,
    Heart,
    Users,
    UserCheck,
    QrCode,
    Edit3,
    BarChart3,
    XCircle,
    Calendar,
    Clock,
    MapPin,
    CheckCircle,
    AlertCircle,
    MoreVertical,
    Settings,
    Share2,
    Eye,
    HelpCircle,
    X,
    Plus,
    ChevronRight,
    ChevronDown,
    Repeat,
    ScanLine,
} from "lucide-react-native";
import { ZoomIn } from "react-native-reanimated";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RouteProp } from "@react-navigation/native";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

interface EventPermissions {
    has_role: boolean;
    role: string | null;
    can_approve_requests: boolean;
    can_scan_tickets: boolean;
    can_manage_staff: boolean;
    can_edit_event: boolean;
    can_cancel_event: boolean;
    can_view_analytics: boolean;
}

interface EventDetails {
    id: string;
    title: string;
    cover_image_url: string | null;
    start_date: string;
    end_date: string;
    location_name: string;
    current_attendees: number;
    max_attendees: number | null;
    status: string;
}

// Use proper navigation types - import from RootStackParamList
import type { RootStackParamList } from '@/navigation/RootStackNavigator';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

type EventRoleDashboardProps = NativeStackScreenProps<RootStackParamList, 'EventRoleDashboard'>;

const ROLE_CONFIG: Record<string, { icon: any; color: string; label: string }> = {
    chairman: { icon: Crown, color: "#fbbf24", label: "Chairman" },
    coordinator: { icon: Target, color: "#f59e0b", label: "Coordinator" },
    organizer: { icon: ClipboardList, color: "#22c55e", label: "Organizer" },
    volunteer: { icon: Heart, color: "#ec4899", label: "Volunteer" },
};

export default function EventRoleDashboard({ navigation, route }: EventRoleDashboardProps) {
    const { eventId } = route.params;
    const insets = useSafeAreaInsets();
    const { user } = useAuth();

    const [isLoading, setIsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [permissions, setPermissions] = useState<EventPermissions | null>(null);
    const [event, setEvent] = useState<EventDetails | null>(null);
    const [stats, setStats] = useState({
        pending_requests: 0,
        checked_in: 0,
        total_staff: 0,
    });
    const [otherEvents, setOtherEvents] = useState<any[]>([]);
    const [showEventSelector, setShowEventSelector] = useState(false);
    const [showMenu, setShowMenu] = useState(false);
    const [staffPreview, setStaffPreview] = useState<any[]>([]);

    const loadData = useCallback(async () => {
        try {
            // Get permissions
            const { data: permData } = await supabase.rpc('get_event_permissions', {
                p_event_id: eventId,
            });
            setPermissions(permData);

            // Get event details
            const { data: eventData, error: eventError } = await supabase
                .from('events')
                .select('*')
                .eq('id', eventId)
                .single();

            if (eventError) {
                console.log("Error fetching event details:", eventError);
            }

            if (eventData) setEvent(eventData);

            // Get stats if coordinator or above
            if (permData?.can_approve_requests) {
                const { count: pendingCount } = await supabase
                    .from('event_applications')
                    .select('*', { count: 'exact', head: true })
                    .eq('event_id', eventId)
                    .eq('status', 'pending');

                const { count: checkedInCount } = await supabase
                    .from('event_applications')
                    .select('*', { count: 'exact', head: true })
                    .eq('event_id', eventId)
                    .not('entry_time', 'is', null);

                const { data: staffData } = await supabase.rpc('get_event_staff', { p_event_id: eventId });

                setStats({
                    pending_requests: pendingCount || 0,
                    checked_in: checkedInCount || 0,
                    total_staff: staffData?.staff?.length || 0,
                });

                if (staffData?.staff) {
                    setStaffPreview(staffData.staff.slice(0, 4));
                }
            }

            // Fetch other managed events for switching (exclude cancelled)
            const { data: myEvents } = await supabase
                .from('event_roles')
                .select('event:events(id, title, start_date, cover_image_url, status)')
                .eq('user_id', user?.id);

            const { data: hostedEvents } = await supabase
                .from('events')
                .select('id, title, start_date, cover_image_url, status')
                .eq('organizer_id', user?.id)
                .neq('status', 'cancelled');

            const allEventsMap = new Map();

            // Add hosted events (already filtered by neq status cancelled)
            hostedEvents?.forEach(e => {
                if (e.id !== eventId) allEventsMap.set(e.id, e);
            });

            // Add role-based events (filter out cancelled)
            myEvents?.forEach((item: any) => {
                const e = item.event;
                if (e && e.id !== eventId && e.status !== 'cancelled') {
                    allEventsMap.set(e.id, e);
                }
            });

            setOtherEvents(Array.from(allEventsMap.values()));
        } catch (error) {
            console.error("Error loading data:", error);
        } finally {
            setIsLoading(false);
            setRefreshing(false);
        }
    }, [eventId, user?.id]);

    useFocusEffect(
        useCallback(() => {
            loadData();
        }, [loadData])
    );

    const triggerHaptic = useCallback(async () => {
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    }, []);

    const handleCancelEvent = useCallback(() => {
        Alert.alert(
            "Cancel Event",
            "Are you sure you want to cancel this event? This action cannot be undone.",
            [
                { text: "No, Keep it", style: "cancel" },
                {
                    text: "Yes, Cancel",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            const { data, error } = await supabase.rpc('cancel_event_and_notify', {
                                p_event_id: eventId
                            });

                            if (error) throw error;
                            if (data && !data.success) throw new Error(data.error);

                            Alert.alert("Event Cancelled", "The event has been cancelled and attendees will be notified.");
                            navigation.goBack();
                        } catch (error: any) {
                            Alert.alert("Error", error.message);
                        }
                    }
                }
            ]
        );
    }, [eventId, navigation]);

    const handleShare = useCallback(async () => {
        setShowMenu(false);
        try {
            await Share.share({
                title: event?.title || 'Check out this event!',
                message: `Check out "${event?.title}" on Nex AI! 🎉`,
            });
        } catch (error) {
            console.log('Share error:', error);
        }
    }, [event?.title]);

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

    if (isLoading) {
        return (
            <View style={[styles.container, styles.loadingContainer]}>
                <ActivityIndicator size="large" color="#6366f1" />
            </View>
        );
    }

    if (!permissions?.has_role) {
        return (
            <View style={[styles.container, styles.loadingContainer]}>
                <AlertCircle size={48} color="#ef4444" />
                <ThemedText style={styles.errorText}>No access to this event</ThemedText>
                <Pressable style={styles.backLink} onPress={() => navigation.goBack()}>
                    <ThemedText style={styles.backLinkText}>Go Back</ThemedText>
                </Pressable>
            </View>
        );
    }

    if (!event) {
        return (
            <View style={styles.container}>
                <LinearGradient
                    colors={["#0f172a", "#050505"]}
                    style={StyleSheet.absoluteFill}
                />
                <View style={styles.errorContainer}>
                    <View style={styles.errorIconContainer}>
                        <AlertCircle size={48} color="#ef4444" />
                    </View>
                    <ThemedText style={styles.errorTitle}>Oops!</ThemedText>
                    <ThemedText style={styles.errorMessage}>
                        We couldn't load the event details. It might have been deleted or you may have connection issues.
                    </ThemedText>

                    <Pressable style={styles.retryButton} onPress={() => { setIsLoading(true); loadData(); }}>
                        <ThemedText style={styles.retryButtonText}>Try Again</ThemedText>
                    </Pressable>

                    <Pressable style={styles.backButtonSecondary} onPress={() => navigation.goBack()}>
                        <ThemedText style={styles.backButtonSecondaryText}>Go Back</ThemedText>
                    </Pressable>
                </View>
            </View>
        );
    }

    const RoleIcon = ROLE_CONFIG[permissions.role || 'volunteer']?.icon || ClipboardList;
    const roleColor = ROLE_CONFIG[permissions.role || 'volunteer']?.color || "#6b7280";
    const roleLabel = ROLE_CONFIG[permissions.role || 'volunteer']?.label || "Staff";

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
                <Pressable onPress={() => navigation.goBack()} style={styles.headerButton}>
                    <ArrowLeft size={24} color="#FFFFFF" />
                </Pressable>

                <Pressable
                    onPress={() => {
                        if (otherEvents.length > 0) {
                            triggerHaptic();
                            setShowEventSelector(true);
                        }
                    }}
                    style={styles.headerTitleContainer}
                >
                    <ThemedText style={styles.headerTitle}>Dashboard</ThemedText>
                    {otherEvents.length > 0 && <ChevronDown size={16} color="#FFFFFF" style={{ opacity: 0.8 }} />}
                </Pressable>

                <Pressable onPress={() => setShowMenu(true)} style={styles.headerButton}>
                    <MoreVertical size={24} color="#FFFFFF" />
                </Pressable>
            </Animated.View>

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
                        style={[styles.menuContainer, { top: insets.top + 60 }]}
                    >
                        {/* View Event Page */}
                        <Pressable
                            style={styles.menuItem}
                            onPress={() => {
                                setShowMenu(false);
                                navigation.navigate('EventDetail', { eventId });
                            }}
                        >
                            <Eye size={20} color="#9ca3af" />
                            <ThemedText style={styles.menuItemText}>View Event Page</ThemedText>
                        </Pressable>

                        {/* Switch Event */}
                        {otherEvents.length > 0 && (
                            <Pressable
                                style={styles.menuItem}
                                onPress={() => {
                                    setShowMenu(false);
                                    setTimeout(() => setShowEventSelector(true), 250);
                                }}
                            >
                                <Repeat size={20} color="#6366f1" />
                                <ThemedText style={[styles.menuItemText, { color: '#6366f1' }]}>Switch Event</ThemedText>
                            </Pressable>
                        )}

                        {/* Share Event */}
                        <Pressable style={styles.menuItem} onPress={handleShare}>
                            <Share2 size={20} color="#9ca3af" />
                            <ThemedText style={styles.menuItemText}>Share Event</ThemedText>
                        </Pressable>

                        {/* Create New Event - Chairman only */}
                        {permissions?.can_cancel_event && (
                            <Pressable
                                style={styles.menuItem}
                                onPress={() => {
                                    setShowMenu(false);
                                    navigation.navigate('CreateEvent');
                                }}
                            >
                                <Plus size={20} color="#22c55e" />
                                <ThemedText style={[styles.menuItemText, { color: '#22c55e' }]}>
                                    Create New Event
                                </ThemedText>
                            </Pressable>
                        )}

                        {/* Edit Settings - Chairman/Coordinator */}
                        {permissions?.can_edit_event && (
                            <Pressable
                                style={styles.menuItem}
                                onPress={() => {
                                    setShowMenu(false);
                                    navigation.navigate('CreateEvent', { eventId, mode: 'edit' });
                                }}
                            >
                                <Settings size={20} color="#6366f1" />
                                <ThemedText style={[styles.menuItemText, { color: '#6366f1' }]}>
                                    Event Settings
                                </ThemedText>
                            </Pressable>
                        )}

                        <View style={styles.menuDivider} />

                        {/* Help */}
                        <Pressable
                            style={styles.menuItem}
                            onPress={() => {
                                setShowMenu(false);
                                navigation.navigate('HelpCenter');
                            }}
                        >
                            <HelpCircle size={20} color="#6b7280" />
                            <ThemedText style={styles.menuItemText}>Help & Support</ThemedText>
                        </Pressable>
                    </Animated.View>
                </Pressable>
            </Modal>

            <ScrollView
                style={styles.content}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => { setRefreshing(true); loadData(); }}
                        tintColor="#6366f1"
                    />
                }
            >
                {/* Event Card */}
                {/* Event Card */}
                <Animated.View entering={FadeInDown.delay(100)} style={styles.eventCard}>
                    {/* Background Image with Gradient Overlay */}
                    {event?.cover_image_url ? (
                        <>
                            <Image source={{ uri: event.cover_image_url }} style={StyleSheet.absoluteFill} />
                            <LinearGradient
                                colors={['rgba(0,0,0,0.1)', 'rgba(0,0,0,0.8)']}
                                style={StyleSheet.absoluteFill}
                            />
                        </>
                    ) : (
                        <LinearGradient
                            colors={['#4f46e5', '#7c3aed']}
                            style={StyleSheet.absoluteFill}
                        />
                    )}

                    <View style={styles.eventCardContent}>
                        <View style={styles.eventCardHeader}>
                            <View style={[styles.roleBadge, { backgroundColor: roleColor + '30', borderColor: roleColor + '50', borderWidth: 1 }]}>
                                <RoleIcon size={12} color={roleColor} />
                                <ThemedText style={[styles.roleBadgeText, { color: roleColor }]}>
                                    {roleLabel}
                                </ThemedText>
                            </View>

                            {otherEvents.length > 0 && (
                                <Pressable
                                    onPress={() => {
                                        triggerHaptic();
                                        setShowEventSelector(true);
                                    }}
                                    style={styles.changeEventButton}
                                >
                                    <ThemedText style={styles.changeEventText}>Switch Event</ThemedText>
                                    <ChevronRight size={14} color="#FFFFFF" />
                                </Pressable>
                            )}
                        </View>

                        <View style={styles.eventCardMain}>
                            <ThemedText style={styles.eventTitleLarge}>{event?.title || "Loading..."}</ThemedText>

                            {/* CANCELLED STAMP */}
                            {event?.status === 'cancelled' && (
                                <View style={styles.cancelledStamp}>
                                    <View style={styles.cancelledStampInner}>
                                        <XCircle size={16} color="#ef4444" />
                                        <ThemedText style={styles.cancelledStampText}>CANCELLED</ThemedText>
                                    </View>
                                </View>
                            )}

                            <View style={styles.eventMetaRow}>
                                <View style={styles.eventMetaTag}>
                                    <Calendar size={14} color="#e5e5e5" />
                                    <ThemedText style={styles.eventMetaText}>
                                        {event?.start_date ? formatDate(event.start_date) : 'TBD'}
                                    </ThemedText>
                                </View>
                                <View style={styles.eventMetaTag}>
                                    <Clock size={14} color="#e5e5e5" />
                                    <ThemedText style={styles.eventMetaText}>
                                        {event?.start_date ? formatTime(event.start_date) : 'TBD'}
                                    </ThemedText>
                                </View>
                                {event?.location_name && (
                                    <View style={styles.eventMetaTag}>
                                        <MapPin size={14} color="#e5e5e5" />
                                        <ThemedText style={styles.eventMetaText} numberOfLines={1}>
                                            {event.location_name}
                                        </ThemedText>
                                    </View>
                                )}
                            </View>
                        </View>
                    </View>
                </Animated.View>

                {/* Stats (visible to coordinators+) */}
                {permissions.can_approve_requests && (
                    <Animated.View entering={FadeInDown.delay(150)} style={styles.statsRow}>
                        {/* Capacity / Registered Card */}
                        <View style={[styles.statCard, styles.statCardWide]}>
                            <View style={styles.statHeader}>
                                <View>
                                    <ThemedText style={styles.statNumber}>{event?.current_attendees || 0}</ThemedText>
                                    <ThemedText style={styles.statLabel}>Total Attendees</ThemedText>
                                </View>
                                <View style={[styles.iconCircle, { backgroundColor: 'rgba(99, 102, 241, 0.15)' }]}>
                                    <Users size={20} color="#6366f1" />
                                </View>
                            </View>

                            {/* Capacity Bar */}
                            {event?.max_attendees && (
                                <View style={styles.capacityContainer}>
                                    <View style={styles.capacityBarBG}>
                                        <View
                                            style={[
                                                styles.capacityBarFill,
                                                { width: `${Math.min(((event.current_attendees || 0) / event.max_attendees) * 100, 100)}%` }
                                            ]}
                                        />
                                    </View>
                                    <View style={styles.capacityMeta}>
                                        <ThemedText style={styles.capacityText}>
                                            {Math.round(((event.current_attendees || 0) / event.max_attendees) * 100)}% Full
                                        </ThemedText>
                                        <ThemedText style={styles.capacityText}>
                                            {event.max_attendees - (event.current_attendees || 0)} spots left
                                        </ThemedText>
                                    </View>
                                </View>
                            )}
                        </View>

                        {/* Smaller Stats Column */}
                        <View style={styles.statsColumn}>
                            <View style={styles.statCardSmall}>
                                <View>
                                    <ThemedText style={[styles.statNumberSmall, { color: "#22c55e" }]}>{stats.checked_in}</ThemedText>
                                    <ThemedText style={styles.statLabelSmall}>Checked In</ThemedText>
                                </View>
                                <CheckCircle size={16} color="#22c55e" opacity={0.6} />
                            </View>
                            <View style={styles.statCardSmall}>
                                <View>
                                    <ThemedText style={[styles.statNumberSmall, { color: "#f59e0b" }]}>{stats.pending_requests}</ThemedText>
                                    <ThemedText style={styles.statLabelSmall}>Pending</ThemedText>
                                </View>
                                <AlertCircle size={16} color="#f59e0b" opacity={0.6} />
                            </View>
                        </View>
                    </Animated.View>
                )}

                {/* Action Buttons - Dynamic based on role */}
                <Animated.View entering={FadeInDown.delay(200)} style={styles.actionsSection}>
                    <ThemedText style={styles.sectionTitle}>Quick Actions</ThemedText>

                    {/* SCAN TICKETS - All roles */}
                    {permissions.can_scan_tickets && (
                        <Pressable
                            style={styles.actionCard}
                            onPress={() => {
                                triggerHaptic();
                                navigation.navigate('EventScanner', { eventId, mode: 'check-in' });
                            }}
                        >
                            <LinearGradient
                                colors={["#6366f1", "#8b5cf6"]}
                                style={styles.actionGradient}
                            >
                                <QrCode size={28} color="#FFFFFF" />
                            </LinearGradient>
                            <View style={styles.actionInfo}>
                                <ThemedText style={styles.actionTitle}>Scan Tickets</ThemedText>
                                <ThemedText style={styles.actionDesc}>Check-in attendees</ThemedText>
                            </View>
                        </Pressable>
                    )}

                    {/* APPROVE REQUESTS - Coordinator + Chairman */}
                    {permissions.can_approve_requests && (
                        <Pressable
                            style={styles.actionCard}
                            onPress={() => {
                                triggerHaptic();
                                navigation.navigate('EventAttendees', { eventId });
                            }}
                        >
                            <View style={[styles.actionIcon, { backgroundColor: 'rgba(34, 197, 94, 0.15)' }]}>
                                <UserCheck size={28} color="#22c55e" />
                            </View>
                            <View style={styles.actionInfo}>
                                <ThemedText style={styles.actionTitle}>Manage Requests</ThemedText>
                                <ThemedText style={styles.actionDesc}>
                                    {stats.pending_requests > 0
                                        ? `${stats.pending_requests} pending approvals`
                                        : 'View & approve registrations'
                                    }
                                </ThemedText>
                            </View>
                            {stats.pending_requests > 0 && (
                                <View style={styles.badge}>
                                    <ThemedText style={styles.badgeText}>{stats.pending_requests}</ThemedText>
                                </View>
                            )}
                        </Pressable>
                    )}

                    {/* MANAGE STAFF - Chairman only */}
                    {permissions.can_manage_staff && (
                        <Pressable
                            style={styles.actionCard}
                            onPress={() => {
                                triggerHaptic();
                                navigation.navigate('StaffManagement', {
                                    eventId,
                                    eventTitle: event?.title
                                });
                            }}
                        >
                            <View style={[styles.actionIcon, { backgroundColor: 'rgba(168, 85, 247, 0.15)' }]}>
                                <Users size={28} color="#a855f7" />
                            </View>
                            <View style={styles.actionInfo}>
                                <ThemedText style={styles.actionTitle}>Manage Team</ThemedText>
                                {staffPreview.length > 0 ? (
                                    <View style={styles.staffPreviewRow}>
                                        {staffPreview.map((member, i) => (
                                            <Image
                                                key={i}
                                                source={{ uri: member.avatar_url || 'https://via.placeholder.com/40' }}
                                                style={[styles.staffAvatar, { marginLeft: i > 0 ? -12 : 0, zIndex: 4 - i }]}
                                            />
                                        ))}
                                        {stats.total_staff > 4 && (
                                            <View style={[styles.staffMoreBadge, { marginLeft: -12, zIndex: 0 }]}>
                                                <ThemedText style={styles.staffMoreText}>+{stats.total_staff - 4}</ThemedText>
                                            </View>
                                        )}
                                    </View>
                                ) : (
                                    <ThemedText style={styles.actionDesc}>
                                        {stats.total_staff} staff members
                                    </ThemedText>
                                )}
                            </View>
                        </Pressable>
                    )}

                    {/* EDIT EVENT - Coordinator + Chairman */}
                    {permissions.can_edit_event && (
                        <Pressable
                            style={styles.actionCard}
                            onPress={() => {
                                triggerHaptic();
                                navigation.navigate('CreateEvent', { eventId, mode: 'edit' });
                            }}
                        >
                            <View style={[styles.actionIcon, { backgroundColor: 'rgba(14, 165, 233, 0.15)' }]}>
                                <Edit3 size={28} color="#0ea5e9" />
                            </View>
                            <View style={styles.actionInfo}>
                                <ThemedText style={styles.actionTitle}>Edit Event</ThemedText>
                                <ThemedText style={styles.actionDesc}>Update details & settings</ThemedText>
                            </View>
                        </Pressable>
                    )}

                    {/* VIEW ANALYTICS - Coordinator + Chairman */}
                    {permissions.can_view_analytics && (
                        <Pressable
                            style={styles.actionCard}
                            onPress={() => {
                                triggerHaptic();
                                navigation.navigate('EventAnalytics', { eventId });
                            }}
                        >
                            <View style={[styles.actionIcon, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                                <BarChart3 size={28} color="#f59e0b" />
                            </View>
                            <View style={styles.actionInfo}>
                                <ThemedText style={styles.actionTitle}>Analytics</ThemedText>
                                <ThemedText style={styles.actionDesc}>View event statistics</ThemedText>
                            </View>
                        </Pressable>
                    )}
                </Animated.View>

                {/* CANCEL EVENT - Chairman only */}
                {permissions.can_cancel_event && (
                    <Animated.View entering={FadeInDown.delay(300)} style={styles.dangerSection}>
                        <Pressable
                            style={styles.cancelButton}
                            onPress={handleCancelEvent}
                        >
                            <XCircle size={20} color="#ef4444" />
                            <ThemedText style={styles.cancelButtonText}>Cancel Event</ThemedText>
                        </Pressable>
                    </Animated.View>
                )}

                {/* Role Permission Info */}
                <Animated.View entering={FadeInDown.delay(350)} style={styles.permissionInfo}>
                    <ThemedText style={styles.permissionTitle}>Your Permissions</ThemedText>
                    <View style={styles.permissionList}>
                        <View style={styles.permissionItem}>
                            {permissions.can_scan_tickets ? (
                                <CheckCircle size={14} color="#22c55e" />
                            ) : (
                                <XCircle size={14} color="#6b7280" />
                            )}
                            <ThemedText style={[
                                styles.permissionText,
                                !permissions.can_scan_tickets && styles.permissionDisabled
                            ]}>
                                Scan Tickets
                            </ThemedText>
                        </View>
                        <View style={styles.permissionItem}>
                            {permissions.can_approve_requests ? (
                                <CheckCircle size={14} color="#22c55e" />
                            ) : (
                                <XCircle size={14} color="#6b7280" />
                            )}
                            <ThemedText style={[
                                styles.permissionText,
                                !permissions.can_approve_requests && styles.permissionDisabled
                            ]}>
                                Approve Registrations
                            </ThemedText>
                        </View>
                        <View style={styles.permissionItem}>
                            {permissions.can_edit_event ? (
                                <CheckCircle size={14} color="#22c55e" />
                            ) : (
                                <XCircle size={14} color="#6b7280" />
                            )}
                            <ThemedText style={[
                                styles.permissionText,
                                !permissions.can_edit_event && styles.permissionDisabled
                            ]}>
                                Edit Event
                            </ThemedText>
                        </View>
                        <View style={styles.permissionItem}>
                            {permissions.can_manage_staff ? (
                                <CheckCircle size={14} color="#22c55e" />
                            ) : (
                                <XCircle size={14} color="#6b7280" />
                            )}
                            <ThemedText style={[
                                styles.permissionText,
                                !permissions.can_manage_staff && styles.permissionDisabled
                            ]}>
                                Manage Staff
                            </ThemedText>
                        </View>
                    </View>
                </Animated.View>
            </ScrollView>
            {/* Event Selector Modal */}
            <Modal
                visible={showEventSelector}
                transparent
                animationType="fade"
                onRequestClose={() => setShowEventSelector(false)}
            >
                <Pressable style={styles.modalOverlay} onPress={() => setShowEventSelector(false)}>
                    <Animated.View entering={FadeInDown.springify()} style={styles.selectorModal}>
                        <View style={styles.selectorHeader}>
                            <ThemedText style={styles.selectorTitle}>Switch Event</ThemedText>
                            <Pressable onPress={() => setShowEventSelector(false)}>
                                <X size={24} color="#9ca3af" />
                            </Pressable>
                        </View>
                        <ScrollView style={styles.selectorList}>
                            {otherEvents.map((item) => (
                                <Pressable
                                    key={item.id}
                                    style={styles.selectorItem}
                                    onPress={() => {
                                        setShowEventSelector(false);
                                        navigation.setParams({ eventId: item.id });
                                    }}
                                >
                                    <Image
                                        source={{ uri: item.cover_image_url }}
                                        style={styles.selectorImage}
                                    />
                                    <View style={styles.selectorInfo}>
                                        <ThemedText style={styles.selectorEventTitle}>{item.title}</ThemedText>
                                        <ThemedText style={styles.selectorEventDate}>
                                            {new Date(item.start_date).toLocaleDateString()}
                                        </ThemedText>
                                    </View>
                                    <ChevronRight size={20} color="#6b7280" />
                                </Pressable>
                            ))}
                        </ScrollView>
                    </Animated.View>
                </Pressable>
            </Modal>
            {/* Scanning FAB */}
            {permissions?.can_scan_tickets && (
                <Animated.View entering={ZoomIn.delay(500)} style={styles.fabContainer}>
                    <Pressable
                        style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.95 }] }]}
                        onPress={() => {
                            triggerHaptic();
                            navigation.navigate('EventScanner', { eventId, mode: 'check-in' });
                        }}
                    >
                        <ScanLine size={24} color="#FFFFFF" strokeWidth={2.5} />
                        <ThemedText style={styles.fabText}>Scan</ThemedText>
                    </Pressable>
                </Animated.View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    headerButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        alignItems: "center",
        justifyContent: "center",
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
    },
    switchEventButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        gap: 8,
        maxWidth: '60%',
    },
    switchEventText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
    },
    selectorModal: {
        width: '90%',
        maxHeight: '70%',
        backgroundColor: '#1c1c1e',
        borderRadius: 24,
        padding: 24,
        alignSelf: 'center',
        marginTop: 100,
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
    },
    selectorHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    selectorTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#FFFFFF',
    },
    selectorList: {
        maxHeight: 400,
    },
    selectorItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255, 255, 255, 0.1)',
        gap: 12,
    },
    selectorImage: {
        width: 40,
        height: 40,
        borderRadius: 8,
        backgroundColor: '#333',
    },
    selectorInfo: {
        flex: 1,
    },
    selectorEventTitle: {
        fontSize: 16,
        color: '#FFFFFF',
        fontWeight: '600',
    },
    selectorEventDate: {
        fontSize: 12,
        color: '#9ca3af',
    },
    container: {
        flex: 1,
        backgroundColor: "#050505",
    },
    loadingContainer: {
        justifyContent: "center",
        alignItems: "center",
        gap: 16,
    },
    errorText: {
        color: "#ef4444",
        fontSize: 18,
        fontWeight: "600",
    },
    backLink: {
        padding: 8,
    },
    backLinkText: {
        color: "#6366f1",
        fontSize: 16,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 20,
        paddingBottom: 20,
        zIndex: 10,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    headerTitleContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
    },
    content: {
        flex: 1,
    },
    scrollContent: {
        padding: 20,
        paddingBottom: 40,
    },
    errorContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 32,
    },
    errorIconContainer: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 24,
    },
    errorTitle: {
        fontSize: 24,
        fontWeight: '700',
        color: '#FFFFFF',
        marginBottom: 8,
    },
    errorMessage: {
        fontSize: 16,
        color: '#9ca3af',
        textAlign: 'center',
        marginBottom: 32,
        lineHeight: 24,
    },
    retryButton: {
        backgroundColor: '#6366f1',
        paddingHorizontal: 32,
        paddingVertical: 14,
        borderRadius: 16,
        width: '100%',
        alignItems: 'center',
        marginBottom: 16,
    },
    retryButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
    },
    backButtonSecondary: {
        paddingVertical: 12,
    },
    backButtonSecondaryText: {
        color: '#9ca3af',
        fontSize: 16,
    },
    errorSubText: {
        fontSize: 14,
        color: '#6b7280',
        textAlign: 'center',
        marginTop: 8,
    },
    eventCard: {
        borderRadius: 24,
        overflow: 'hidden',
        minHeight: 200,
        marginBottom: 24,
        position: 'relative',
        backgroundColor: '#1e1b4b',
    },
    eventCardContent: {
        flex: 1,
        padding: 24,
        justifyContent: 'space-between',
        zIndex: 2,
    },
    eventCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    eventCardMain: {
        gap: 12,
    },
    eventTitleLarge: {
        fontSize: 28,
        fontWeight: '800',
        color: '#FFFFFF',
        textShadowColor: 'rgba(0,0,0,0.5)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 4,
    },
    eventMetaRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    eventMetaTag: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: 'rgba(255,255,255,0.15)',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    eventMetaText: {
        color: '#f3f4f6',
        fontSize: 13,
        fontWeight: '500',
    },
    roleBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        backgroundColor: 'rgba(0,0,0,0.4)',
    },
    roleBadgeText: {
        fontSize: 13,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    changeEventButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: 'rgba(255,255,255,0.15)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    changeEventText: {
        color: '#FFFFFF',
        fontSize: 12,
        fontWeight: '600',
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
        paddingVertical: 8,
        minWidth: 200,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 8,
    },
    menuItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    menuItemText: {
        fontSize: 15,
        color: "#FFFFFF",
    },
    menuDivider: {
        height: 1,
        backgroundColor: "#2a2a3e",
        marginVertical: 4,
    },
    statsRow: {
        flexDirection: "row",
        gap: 12,
        marginBottom: 24,
    },
    statCard: {
        flex: 1,
        backgroundColor: "#1a1a2e",
        borderRadius: 20,
        padding: 16,
    },
    statCardWide: {
        flex: 1.5,
    },
    statsColumn: {
        flex: 1,
        gap: 12,
    },
    statCardSmall: {
        flex: 1,
        backgroundColor: "#1a1a2e",
        borderRadius: 20,
        padding: 16,
        paddingVertical: 14,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    statHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 16,
    },
    iconCircle: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    capacityContainer: {
        gap: 8,
    },
    capacityBarBG: {
        height: 6,
        backgroundColor: 'rgba(255,255,255,0.1)',
        borderRadius: 3,
        overflow: 'hidden',
    },
    capacityBarFill: {
        height: '100%',
        backgroundColor: '#6366f1',
        borderRadius: 3,
    },
    capacityMeta: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    capacityText: {
        fontSize: 11,
        color: '#9ca3af',
        fontWeight: '500',
    },
    statNumberSmall: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    statLabelSmall: {
        fontSize: 11,
        color: "#6b7280",
    },
    statNumber: {
        fontSize: 24,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    statLabel: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 4,
    },
    actionsSection: {
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
        marginBottom: 12,
    },
    actionCard: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#1a1a2e",
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
    },
    actionGradient: {
        width: 56,
        height: 56,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
    },
    actionInfo: {
        flex: 1,
        marginLeft: 16,
    },
    actionTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    actionDesc: {
        fontSize: 13,
        color: "#6b7280",
        marginTop: 2,
    },
    badge: {
        backgroundColor: "#ef4444",
        borderRadius: 12,
        paddingHorizontal: 8,
        paddingVertical: 4,
        minWidth: 24,
        alignItems: "center",
    },
    badgeText: {
        fontSize: 12,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    actionIcon: {
        width: 56,
        height: 56,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
    },
    dangerSection: {
        marginBottom: 24,
    },
    cancelButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        backgroundColor: "rgba(239, 68, 68, 0.1)",
        paddingVertical: 14,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "rgba(239, 68, 68, 0.3)",
    },
    cancelButtonText: {
        fontSize: 15,
        fontWeight: "600",
        color: "#ef4444",
    },
    permissionInfo: {
        backgroundColor: "rgba(255, 255, 255, 0.03)",
        borderRadius: 16,
        padding: 16,
    },
    permissionTitle: {
        fontSize: 14,
        fontWeight: "600",
        color: "#6b7280",
        marginBottom: 12,
    },
    permissionList: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 12,
    },
    permissionItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    permissionText: {
        fontSize: 13,
        color: "#FFFFFF",
    },
    permissionDisabled: {
        color: "#6b7280",
    },
    staffPreviewRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 6,
    },
    staffAvatar: {
        width: 32,
        height: 32,
        borderRadius: 16,
        borderWidth: 2,
        borderColor: '#1a1a2e',
        backgroundColor: '#333',
    },
    staffMoreBadge: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#2a2a3e',
        borderWidth: 2,
        borderColor: '#1a1a2e',
        alignItems: 'center',
        justifyContent: 'center',
    },
    staffMoreText: {
        fontSize: 10,
        color: '#FFFFFF',
        fontWeight: '700',
    },
    fabContainer: {
        position: 'absolute',
        bottom: 32,
        right: 20,
        zIndex: 100,
    },
    fab: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: '#6366f1',
        paddingVertical: 14,
        paddingHorizontal: 20,
        borderRadius: 30,
        elevation: 8,
        shadowColor: '#6366f1',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 8,
    },
    fabText: {
        color: '#FFFFFF',
        fontWeight: '700',
        fontSize: 16,
    },
    cancelledStamp: {
        marginTop: 8,
        alignSelf: 'flex-start',
    },
    cancelledStampInner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: 'rgba(239, 68, 68, 0.2)',
        borderWidth: 2,
        borderColor: '#ef4444',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 6,
        transform: [{ rotate: '-3deg' }],
    },
    cancelledStampText: {
        color: '#ef4444',
        fontWeight: '800',
        fontSize: 14,
        letterSpacing: 2,
    },
});

