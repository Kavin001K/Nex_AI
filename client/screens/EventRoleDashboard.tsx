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
} from "lucide-react-native";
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

interface EventRoleDashboardProps {
    navigation: NativeStackNavigationProp<any>;
    route: RouteProp<{ params: { eventId: string } }, 'params'>;
}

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

    useFocusEffect(
        useCallback(() => {
            loadData();
        }, [eventId])
    );

    const loadData = async () => {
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
            }

            // Fetch other managed events for switching
            const { data: myEvents } = await supabase
                .from('event_roles')
                .select('event:events(id, title, start_date, cover_image_url)')
                .eq('user_id', user?.id);

            const { data: hostedEvents } = await supabase
                .from('events')
                .select('id, title, start_date, cover_image_url')
                .eq('organizer_id', user?.id)
                .neq('status', 'cancelled');

            const allEventsMap = new Map();

            // Add hosted events
            hostedEvents?.forEach(e => {
                if (e.id !== eventId) allEventsMap.set(e.id, e);
            });

            // Add role-based events
            myEvents?.forEach((item: any) => {
                const e = item.event;
                if (e && e.id !== eventId) allEventsMap.set(e.id, e);
            });

            setOtherEvents(Array.from(allEventsMap.values()));
        } catch (error) {
            console.error("Error loading data:", error);
        } finally {
            setIsLoading(false);
            setRefreshing(false);
        }
    };

    const triggerHaptic = async () => {
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const handleCancelEvent = () => {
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
    };

    const handleShare = async () => {
        setShowMenu(false);
        try {
            await Share.share({
                title: event?.title || 'Check out this event!',
                message: `Check out "${event?.title}" on Nex AI! 🎉`,
            });
        } catch (error) {
            console.log('Share error:', error);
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

                <ThemedText style={styles.headerTitle}>Dashboard</ThemedText>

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
                        <View style={styles.statCard}>
                            <ThemedText style={styles.statNumber}>{event?.current_attendees || 0}</ThemedText>
                            <ThemedText style={styles.statLabel}>Registered</ThemedText>
                        </View>
                        <View style={styles.statCard}>
                            <ThemedText style={[styles.statNumber, { color: "#22c55e" }]}>{stats.checked_in}</ThemedText>
                            <ThemedText style={styles.statLabel}>Checked In</ThemedText>
                        </View>
                        <View style={styles.statCard}>
                            <ThemedText style={[styles.statNumber, { color: "#f59e0b" }]}>{stats.pending_requests}</ThemedText>
                            <ThemedText style={styles.statLabel}>Pending</ThemedText>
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
                                <ThemedText style={styles.actionDesc}>
                                    {stats.total_staff} staff members
                                </ThemedText>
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
        borderRadius: 16,
        padding: 16,
        alignItems: "center",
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

});

