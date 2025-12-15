import React, { useState, useEffect, useCallback } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    FlatList,
    TextInput,
    Platform,
    Image,
    RefreshControl,
    Alert,
    ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
    FadeInRight,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Search,
    Users,
    CheckCircle,
    Clock,
    Crown,
    Shield,
    Star,
    Sparkles,
    User,
    Filter,
    UserPlus,
    LogIn,
    ClipboardCheck,
    MoreVertical,
    ChevronRight,
} from "lucide-react-native";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

interface Attendee {
    application_id: string;
    user_id: string;
    name: string;
    avatar: string | null;
    title: string;
    company: string;
    status: string;
    entry_pass: string;
    entry_time: string | null;
    exit_time: string | null;
    attendance_marked: boolean;
    applied_at: string;
    role: string;
}

interface Stats {
    total_registered: number;
    approved: number;
    checked_in: number;
    attendance_marked: number;
    currently_inside: number;
}

type FilterType = "all" | "checked_in" | "not_checked_in" | "staff";

export default function EventAttendeesScreen({ navigation, route }: { navigation: any; route: any }) {
    const { eventId } = route.params;
    const insets = useSafeAreaInsets();
    const { user } = useAuth();

    const [attendees, setAttendees] = useState<Attendee[]>([]);
    const [filteredAttendees, setFilteredAttendees] = useState<Attendee[]>([]);
    const [stats, setStats] = useState<Stats | null>(null);
    const [myRole, setMyRole] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [activeFilter, setActiveFilter] = useState<FilterType>("all");
    const [eventTitle, setEventTitle] = useState("");

    useEffect(() => {
        fetchData();
    }, [eventId]);

    useEffect(() => {
        filterAttendees();
    }, [attendees, searchQuery, activeFilter]);

    const fetchData = async () => {
        try {
            // Fetch event title
            const { data: eventData } = await supabase
                .from("events")
                .select("title")
                .eq("id", eventId)
                .single();
            if (eventData) setEventTitle(eventData.title);

            // Fetch attendees
            const { data, error } = await supabase.rpc("get_event_attendees", {
                p_event_id: eventId
            });

            if (error) throw error;

            if (data?.success) {
                setAttendees(data.attendees || []);
                setStats(data.stats);
                setMyRole(data.role);
            } else {
                throw new Error(data?.error || "Failed to load attendees");
            }
        } catch (e: any) {
            Alert.alert("Error", e.message || "Could not load attendees");
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    };

    const filterAttendees = () => {
        let result = [...attendees];

        // Apply search
        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            result = result.filter(a =>
                a.name.toLowerCase().includes(query) ||
                a.title?.toLowerCase().includes(query) ||
                a.company?.toLowerCase().includes(query) ||
                a.entry_pass?.toLowerCase().includes(query)
            );
        }

        // Apply filter
        switch (activeFilter) {
            case "checked_in":
                result = result.filter(a => a.entry_time);
                break;
            case "not_checked_in":
                result = result.filter(a => !a.entry_time && a.status === "approved");
                break;
            case "staff":
                result = result.filter(a => a.role && a.role !== "participant");
                break;
        }

        setFilteredAttendees(result);
    };

    const onRefresh = useCallback(() => {
        setIsRefreshing(true);
        fetchData();
    }, [eventId]);

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const assignRole = (attendee: Attendee) => {
        if (myRole !== "chairman" && myRole !== "coordinator") {
            Alert.alert("Permission Denied", "Only chairmen and coordinators can assign roles");
            return;
        }

        triggerHaptic();

        const roles = ["volunteer", "organizer", "coordinator"];
        if (myRole === "chairman") roles.push("volunteer", "organizer", "coordinator");

        Alert.alert(
            "Assign Role",
            `Select a role for ${attendee.name}`,
            [
                ...roles.map(role => ({
                    text: role.charAt(0).toUpperCase() + role.slice(1),
                    onPress: async () => {
                        try {
                            const { data, error } = await supabase.rpc("assign_event_role", {
                                p_event_id: eventId,
                                p_target_user_id: attendee.user_id,
                                p_role: role
                            });

                            if (error) throw error;

                            if (data?.success) {
                                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                                Alert.alert("Success", `${attendee.name} is now a ${role}`);
                                fetchData();
                            } else {
                                throw new Error(data?.error);
                            }
                        } catch (e: any) {
                            Alert.alert("Error", e.message);
                        }
                    }
                })),
                { text: "Cancel", style: "cancel" }
            ]
        );
    };

    const getRoleIcon = (role: string) => {
        switch (role) {
            case "chairman": return Crown;
            case "coordinator": return Shield;
            case "organizer": return Star;
            case "volunteer": return Sparkles;
            default: return User;
        }
    };

    const getRoleColor = (role: string) => {
        switch (role) {
            case "chairman": return "#f59e0b";
            case "coordinator": return "#22c55e";
            case "organizer": return "#6366f1";
            case "volunteer": return "#a855f7";
            default: return "#6b7280";
        }
    };

    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
    };

    const renderAttendee = ({ item, index }: { item: Attendee; index: number }) => {
        const role = item.role || "participant";
        const RoleIcon = getRoleIcon(role);
        const roleColor = getRoleColor(role);
        const isStaff = role !== "participant";
        const isCheckedIn = !!item.entry_time;

        return (
            <Animated.View entering={FadeInRight.delay(index * 50)}>
                <Pressable
                    style={styles.attendeeCard}
                    onPress={() => navigation.navigate("ConnectionDetail", { id: item.user_id })}
                    onLongPress={() => assignRole(item)}
                >
                    {/* Avatar */}
                    <View style={styles.avatarContainer}>
                        {item.avatar ? (
                            <Image source={{ uri: item.avatar }} style={styles.avatar} />
                        ) : (
                            <View style={styles.avatarPlaceholder}>
                                <ThemedText style={styles.avatarInitial}>
                                    {item.name.charAt(0)}
                                </ThemedText>
                            </View>
                        )}

                        {/* Status indicator */}
                        <View style={[
                            styles.statusDot,
                            { backgroundColor: isCheckedIn ? "#22c55e" : "#6b7280" }
                        ]} />
                    </View>

                    {/* Info */}
                    <View style={styles.attendeeInfo}>
                        <View style={styles.nameRow}>
                            <ThemedText style={styles.attendeeName} numberOfLines={1}>
                                {item.name}
                            </ThemedText>
                            {isStaff && (
                                <View style={[styles.roleBadge, { backgroundColor: roleColor + "20" }]}>
                                    <RoleIcon size={10} color={roleColor} />
                                    <ThemedText style={[styles.roleText, { color: roleColor }]}>
                                        {role.charAt(0).toUpperCase() + role.slice(1)}
                                    </ThemedText>
                                </View>
                            )}
                        </View>

                        <ThemedText style={styles.attendeeTitle} numberOfLines={1}>
                            {item.title || item.company || "Attendee"}
                        </ThemedText>

                        {/* Status Row */}
                        <View style={styles.statusRow}>
                            {isCheckedIn ? (
                                <View style={styles.statusBadge}>
                                    <LogIn size={12} color="#22c55e" />
                                    <ThemedText style={styles.statusText}>
                                        In at {formatTime(item.entry_time!)}
                                    </ThemedText>
                                </View>
                            ) : (
                                <View style={styles.statusBadge}>
                                    <Clock size={12} color="#6b7280" />
                                    <ThemedText style={[styles.statusText, { color: "#6b7280" }]}>
                                        Not checked in
                                    </ThemedText>
                                </View>
                            )}

                            {item.attendance_marked && (
                                <View style={[styles.statusBadge, { backgroundColor: "rgba(99, 102, 241, 0.1)" }]}>
                                    <ClipboardCheck size={12} color="#6366f1" />
                                    <ThemedText style={[styles.statusText, { color: "#6366f1" }]}>
                                        Attended
                                    </ThemedText>
                                </View>
                            )}
                        </View>
                    </View>

                    <ChevronRight size={18} color="#6b7280" />
                </Pressable>
            </Animated.View>
        );
    };

    if (isLoading) {
        return (
            <View style={[styles.container, styles.centered]}>
                <LinearGradient
                    colors={["#0f172a", "#050505"]}
                    style={StyleSheet.absoluteFill}
                />
                <ActivityIndicator size="large" color="#6366f1" />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#0f172a", "#050510", "#050505"]}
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
                <View style={styles.headerCenter}>
                    <ThemedText style={styles.headerTitle}>Attendees</ThemedText>
                    <ThemedText style={styles.headerSubtitle} numberOfLines={1}>
                        {eventTitle}
                    </ThemedText>
                </View>
                <View style={{ width: 44 }} />
            </Animated.View>

            {/* Stats Cards */}
            {stats && (
                <Animated.View entering={FadeInDown.delay(100)} style={styles.statsContainer}>
                    <View style={styles.statCard}>
                        <Users size={18} color="#6366f1" />
                        <ThemedText style={styles.statValue}>{stats.total_registered}</ThemedText>
                        <ThemedText style={styles.statLabel}>Total</ThemedText>
                    </View>
                    <View style={styles.statCard}>
                        <LogIn size={18} color="#22c55e" />
                        <ThemedText style={styles.statValue}>{stats.currently_inside}</ThemedText>
                        <ThemedText style={styles.statLabel}>Inside</ThemedText>
                    </View>
                    <View style={styles.statCard}>
                        <ClipboardCheck size={18} color="#a855f7" />
                        <ThemedText style={styles.statValue}>{stats.attendance_marked}</ThemedText>
                        <ThemedText style={styles.statLabel}>Attended</ThemedText>
                    </View>
                </Animated.View>
            )}

            {/* Search */}
            <Animated.View entering={FadeInDown.delay(150)} style={styles.searchContainer}>
                <View style={styles.searchBox}>
                    <Search size={20} color="#6b7280" />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search attendees..."
                        placeholderTextColor="#6b7280"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                </View>
            </Animated.View>

            {/* Filters */}
            <Animated.View entering={FadeInDown.delay(200)} style={styles.filtersContainer}>
                {[
                    { key: "all", label: "All" },
                    { key: "checked_in", label: "Inside" },
                    { key: "not_checked_in", label: "Waiting" },
                    { key: "staff", label: "Staff" },
                ].map((filter) => (
                    <Pressable
                        key={filter.key}
                        onPress={() => { triggerHaptic(); setActiveFilter(filter.key as FilterType); }}
                        style={[
                            styles.filterChip,
                            activeFilter === filter.key && styles.filterChipActive
                        ]}
                    >
                        <ThemedText style={[
                            styles.filterText,
                            activeFilter === filter.key && styles.filterTextActive
                        ]}>
                            {filter.label}
                        </ThemedText>
                    </Pressable>
                ))}
            </Animated.View>

            {/* Attendee List */}
            <FlatList
                data={filteredAttendees}
                keyExtractor={(item, index) => item.application_id || item.user_id || `attendee-${index}`}
                renderItem={renderAttendee}
                contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 20 }]}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={onRefresh}
                        tintColor="#6366f1"
                    />
                }
                ListEmptyComponent={
                    <View style={styles.emptyState}>
                        <Users size={48} color="#6b7280" />
                        <ThemedText style={styles.emptyTitle}>No Attendees Found</ThemedText>
                        <ThemedText style={styles.emptyText}>
                            {searchQuery ? "Try a different search" : "No one has registered yet"}
                        </ThemedText>
                    </View>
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
    centered: {
        justifyContent: "center",
        alignItems: "center",
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingBottom: 12,
    },
    backButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerCenter: {
        flex: 1,
        alignItems: "center",
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    headerSubtitle: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 2,
    },
    statsContainer: {
        flexDirection: "row",
        paddingHorizontal: 16,
        gap: 10,
        marginBottom: 16,
    },
    statCard: {
        flex: 1,
        backgroundColor: "rgba(255, 255, 255, 0.04)",
        borderRadius: 14,
        padding: 14,
        alignItems: "center",
        gap: 4,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.06)",
    },
    statValue: {
        fontSize: 22,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    statLabel: {
        fontSize: 11,
        color: "#6b7280",
    },
    searchContainer: {
        paddingHorizontal: 16,
        marginBottom: 12,
    },
    searchBox: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(255, 255, 255, 0.06)",
        borderRadius: 12,
        paddingHorizontal: 14,
        gap: 10,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    searchInput: {
        flex: 1,
        paddingVertical: 14,
        fontSize: 15,
        color: "#FFFFFF",
    },
    filtersContainer: {
        flexDirection: "row",
        paddingHorizontal: 16,
        gap: 8,
        marginBottom: 16,
    },
    filterChip: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: "rgba(255, 255, 255, 0.06)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    filterChipActive: {
        backgroundColor: "#6366f1",
        borderColor: "#6366f1",
    },
    filterText: {
        fontSize: 13,
        color: "#9ca3af",
    },
    filterTextActive: {
        color: "#FFFFFF",
        fontWeight: "600",
    },
    listContent: {
        paddingHorizontal: 16,
    },
    attendeeCard: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(255, 255, 255, 0.04)",
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.06)",
    },
    avatarContainer: {
        position: "relative",
    },
    avatar: {
        width: 50,
        height: 50,
        borderRadius: 25,
    },
    avatarPlaceholder: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: "#1E1E1E",
        alignItems: "center",
        justifyContent: "center",
    },
    avatarInitial: {
        fontSize: 20,
        fontWeight: "700",
        color: "#6366f1",
    },
    statusDot: {
        position: "absolute",
        bottom: 0,
        right: 0,
        width: 14,
        height: 14,
        borderRadius: 7,
        borderWidth: 2,
        borderColor: "#050505",
    },
    attendeeInfo: {
        flex: 1,
        marginLeft: 12,
    },
    nameRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    attendeeName: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    roleBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
    },
    roleText: {
        fontSize: 10,
        fontWeight: "600",
    },
    attendeeTitle: {
        fontSize: 13,
        color: "#6b7280",
        marginTop: 2,
    },
    statusRow: {
        flexDirection: "row",
        gap: 8,
        marginTop: 6,
    },
    statusBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: "rgba(34, 197, 94, 0.1)",
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 10,
    },
    statusText: {
        fontSize: 11,
        color: "#22c55e",
    },
    emptyState: {
        alignItems: "center",
        paddingVertical: 60,
    },
    emptyTitle: {
        fontSize: 18,
        fontWeight: "600",
        color: "#FFFFFF",
        marginTop: 16,
    },
    emptyText: {
        fontSize: 14,
        color: "#6b7280",
        marginTop: 4,
    },
});
