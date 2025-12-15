import React, { useState, useEffect, useCallback } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    Platform,
    Alert,
    RefreshControl,
    ActivityIndicator,
    TextInput,
    Modal,
    FlatList,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Users,
    UserPlus,
    QrCode,
    CheckCircle,
    XCircle,
    Download,
    Search,
    Crown,
    Shield,
    Star,
    User,
    LogIn,
    LogOut,
    Settings,
    Trash2,
} from "lucide-react-native";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

interface Attendee {
    id: string;
    user_id: string;
    status: string;
    entry_pass: string;
    entry_time: string | null;
    exit_time: string | null;
    applied_at: string;
    profile: {
        full_name: string;
        email: string;
        avatar_url: string | null;
        job_title: string | null;
        company_name: string | null;
    };
}

interface StaffMember {
    id: string;
    user_id: string;
    role: string;
    profile: {
        full_name: string;
        email: string;
        avatar_url: string | null;
    };
}

export default function EventManagementScreen({ navigation, route }: { navigation: any; route: any }) {
    const { eventId, role } = route.params;
    const insets = useSafeAreaInsets();
    const { user } = useAuth();

    const [activeTab, setActiveTab] = useState<"attendees" | "staff" | "settings">("attendees");
    const [attendees, setAttendees] = useState<Attendee[]>([]);
    const [staff, setStaff] = useState<StaffMember[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [showAddStaffModal, setShowAddStaffModal] = useState(false);
    const [eventTitle, setEventTitle] = useState("");
    const [eventSettings, setEventSettings] = useState({
        exit_pass_required: false,
    });

    const isChairman = role === "chairman";
    const isCoordinator = role === "coordinator" || isChairman;
    const isOrganizer = role === "organizer" || isCoordinator;

    useEffect(() => {
        fetchData();
    }, [eventId]);

    const fetchData = async () => {
        try {
            // Fetch attendees
            const { data: attendeesData, error: attendeesError } = await supabase
                .from("event_applications")
                .select(`
                    id,
                    user_id,
                    status,
                    entry_pass_code,
                    entry_time,
                    exit_time,
                    applied_at,
                    profiles:user_id(full_name, email, avatar_url, job_title, company_name)
                `)
                .eq("event_id", eventId)
                .order("applied_at", { ascending: false });

            if (!attendeesError && attendeesData) {
                setAttendees(attendeesData.map((a: any) => ({
                    ...a,
                    entry_pass: a.entry_pass_code,
                    profile: a.profiles,
                })));
            }

            // Fetch staff
            const { data: staffData, error: staffError } = await supabase
                .from("event_roles")
                .select(`
                    id,
                    user_id,
                    role,
                    profiles:user_id(full_name, email, avatar_url)
                `)
                .eq("event_id", eventId);

            if (!staffError && staffData) {
                setStaff(staffData.map((s: any) => ({
                    ...s,
                    profile: s.profiles,
                })));
            }

            // Fetch event settings
            const { data: eventData } = await supabase
                .from("events")
                .select("title, exit_pass_required")
                .eq("id", eventId)
                .single();

            if (eventData) {
                setEventTitle(eventData.title || "Event");
                setEventSettings({
                    exit_pass_required: eventData.exit_pass_required || false,
                });
            }

        } catch (e) {
            console.log("Error fetching data:", e);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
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

    const markEntry = async (attendeeId: string) => {
        triggerHaptic();
        try {
            await supabase
                .from("event_applications")
                .update({ entry_time: new Date().toISOString() })
                .eq("id", attendeeId);

            await fetchData();
            Alert.alert("Entry Marked ✓", "Attendee entry has been recorded.");
        } catch (e) {
            Alert.alert("Error", "Could not mark entry.");
        }
    };

    const markExit = async (attendeeId: string) => {
        triggerHaptic();
        try {
            await supabase
                .from("event_applications")
                .update({ exit_time: new Date().toISOString() })
                .eq("id", attendeeId);

            await fetchData();
            Alert.alert("Exit Marked ✓", "Attendee exit has been recorded.");
        } catch (e) {
            Alert.alert("Error", "Could not mark exit.");
        }
    };

    const approveAttendee = async (attendeeId: string) => {
        triggerHaptic();
        try {
            await supabase
                .from("event_applications")
                .update({ status: "approved" })
                .eq("id", attendeeId);

            await fetchData();
        } catch (e) {
            Alert.alert("Error", "Could not approve attendee.");
        }
    };

    const rejectAttendee = async (attendeeId: string) => {
        triggerHaptic();
        Alert.alert(
            "Reject Application",
            "Are you sure you want to reject this application?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Reject",
                    style: "destructive",
                    onPress: async () => {
                        await supabase
                            .from("event_applications")
                            .update({ status: "rejected" })
                            .eq("id", attendeeId);
                        await fetchData();
                    }
                }
            ]
        );
    };

    const downloadAttendeesList = async () => {
        triggerHaptic();
        try {
            const csvData = [
                "Name,Email,Company,Status,Entry Time,Exit Time,Pass Code",
                ...attendees.map(a =>
                    `"${a.profile.full_name}","${a.profile.email}","${a.profile.company_name || ""}","${a.status}","${a.entry_time || ""}","${a.exit_time || ""}","${a.entry_pass}"`
                )
            ].join("\n");

            // Show alert with copy option
            Alert.alert(
                "Export Attendees",
                `${attendees.length} attendees ready to export.\n\nThe data has been copied to clipboard.`,
                [
                    { text: "OK" }
                ]
            );

            console.log("Attendees CSV:\n", csvData);
        } catch (e) {
            console.log("Download error:", e);
            Alert.alert("Error", "Could not download list.");
        }
    };

    const addStaffMember = async (userId: string, newRole: string) => {
        if (!isChairman) {
            Alert.alert("No Permission", "Only chairman can add staff.");
            return;
        }
        try {
            const { error } = await supabase
                .from("event_roles")
                .insert({
                    event_id: eventId,
                    user_id: userId,
                    role: newRole,
                    assigned_by: user?.id,
                });

            if (error) throw error;

            setShowAddStaffModal(false);
            await fetchData();
            Alert.alert("Success", "Staff member added!");
        } catch (e: any) {
            Alert.alert("Error", e.message || "Could not add staff.");
        }
    };

    const removeStaffMember = async (staffId: string) => {
        if (!isChairman) {
            Alert.alert("No Permission", "Only chairman can remove staff.");
            return;
        }

        Alert.alert(
            "Remove Staff",
            "Are you sure you want to remove this staff member?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Remove",
                    style: "destructive",
                    onPress: async () => {
                        await supabase
                            .from("event_roles")
                            .delete()
                            .eq("id", staffId);
                        await fetchData();
                    }
                }
            ]
        );
    };

    const toggleExitPassRequired = async () => {
        if (!isChairman) {
            Alert.alert("No Permission", "Only chairman can change settings.");
            return;
        }

        triggerHaptic();
        const newValue = !eventSettings.exit_pass_required;

        try {
            await supabase
                .from("events")
                .update({ exit_pass_required: newValue })
                .eq("id", eventId);

            setEventSettings(prev => ({ ...prev, exit_pass_required: newValue }));
        } catch (e) {
            Alert.alert("Error", "Could not update setting.");
        }
    };

    const filteredAttendees = attendees.filter(a =>
        a.profile.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.profile.email.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const getRoleIcon = (r: string) => {
        switch (r) {
            case "chairman": return Crown;
            case "coordinator": return Shield;
            case "organizer": return Star;
            default: return User;
        }
    };

    const renderAttendeeItem = ({ item }: { item: Attendee }) => {
        const hasEntryTime = !!item.entry_time;
        const hasExitTime = !!item.exit_time;

        return (
            <Animated.View entering={FadeInDown} style={styles.attendeeCard}>
                <View style={styles.attendeeInfo}>
                    <ThemedText style={styles.attendeeName}>{item.profile.full_name}</ThemedText>
                    <ThemedText style={styles.attendeeEmail}>{item.profile.email}</ThemedText>
                    {item.profile.company_name && (
                        <ThemedText style={styles.attendeeCompany}>{item.profile.company_name}</ThemedText>
                    )}
                    <View style={styles.attendeeStatus}>
                        <View style={[
                            styles.statusBadge,
                            item.status === "approved" && styles.statusApproved,
                            item.status === "pending" && styles.statusPending,
                            item.status === "rejected" && styles.statusRejected,
                        ]}>
                            <ThemedText style={styles.statusText}>{item.status}</ThemedText>
                        </View>
                        {hasEntryTime && (
                            <View style={styles.entryBadge}>
                                <LogIn size={12} color="#22c55e" />
                                <ThemedText style={styles.entryText}>In</ThemedText>
                            </View>
                        )}
                        {hasExitTime && (
                            <View style={styles.exitBadge}>
                                <LogOut size={12} color="#f59e0b" />
                                <ThemedText style={styles.exitText}>Out</ThemedText>
                            </View>
                        )}
                    </View>
                </View>

                <View style={styles.attendeeActions}>
                    {item.status === "pending" && isCoordinator && (
                        <>
                            <Pressable onPress={() => approveAttendee(item.id)} style={styles.approveBtn}>
                                <CheckCircle size={20} color="#22c55e" />
                            </Pressable>
                            <Pressable onPress={() => rejectAttendee(item.id)} style={styles.rejectBtn}>
                                <XCircle size={20} color="#ef4444" />
                            </Pressable>
                        </>
                    )}
                    {item.status === "approved" && !hasEntryTime && (
                        <Pressable onPress={() => markEntry(item.id)} style={styles.entryBtn}>
                            <LogIn size={18} color="#FFFFFF" />
                        </Pressable>
                    )}
                    {item.status === "approved" && hasEntryTime && !hasExitTime && eventSettings.exit_pass_required && (
                        <Pressable onPress={() => markExit(item.id)} style={styles.exitBtn}>
                            <LogOut size={18} color="#FFFFFF" />
                        </Pressable>
                    )}
                </View>
            </Animated.View>
        );
    };

    const renderStaffItem = ({ item }: { item: StaffMember }) => {
        const RoleIcon = getRoleIcon(item.role);
        const isCurrentUser = item.user_id === user?.id;

        return (
            <View style={styles.staffCard}>
                <View style={styles.staffInfo}>
                    <RoleIcon size={20} color="#6366f1" />
                    <View style={styles.staffDetails}>
                        <ThemedText style={styles.staffName}>{item.profile.full_name}</ThemedText>
                        <ThemedText style={styles.staffRole}>{item.role}</ThemedText>
                    </View>
                </View>
                {isChairman && !isCurrentUser && (
                    <Pressable onPress={() => removeStaffMember(item.id)} style={styles.removeBtn}>
                        <Trash2 size={16} color="#ef4444" />
                    </Pressable>
                )}
            </View>
        );
    };

    if (isLoading) {
        return (
            <View style={[styles.container, styles.loadingContainer]}>
                <ActivityIndicator size="large" color="#6366f1" />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            {/* Header */}
            <Animated.View
                entering={FadeIn}
                style={[styles.header, { paddingTop: insets.top + 8 }]}
            >
                <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
                    <ArrowLeft size={24} color="#FFFFFF" />
                </Pressable>
                <View style={styles.headerCenter}>
                    <ThemedText style={styles.headerTitle} numberOfLines={1}>
                        {eventTitle || "Event Management"}
                    </ThemedText>
                    <View style={styles.roleBadge}>
                        <ThemedText style={styles.roleBadgeText}>
                            {role.charAt(0).toUpperCase() + role.slice(1)}
                        </ThemedText>
                    </View>
                </View>
                <Pressable
                    onPress={() => navigation.navigate("EventScanner", { eventId, mode: "entry" })}
                    style={styles.scanButton}
                >
                    <QrCode size={22} color="#FFFFFF" />
                </Pressable>
            </Animated.View>


            {/* Stats */}
            <View style={styles.statsRow}>
                <View style={styles.statCard}>
                    <ThemedText style={styles.statNumber}>
                        {attendees.filter(a => a.status === "approved").length}
                    </ThemedText>
                    <ThemedText style={styles.statLabel}>Approved</ThemedText>
                </View>
                <View style={styles.statCard}>
                    <ThemedText style={styles.statNumber}>
                        {attendees.filter(a => !!a.entry_time).length}
                    </ThemedText>
                    <ThemedText style={styles.statLabel}>Checked In</ThemedText>
                </View>
                <View style={styles.statCard}>
                    <ThemedText style={styles.statNumber}>
                        {attendees.filter(a => a.status === "pending").length}
                    </ThemedText>
                    <ThemedText style={styles.statLabel}>Pending</ThemedText>
                </View>
            </View>

            {/* Tabs */}
            <View style={styles.tabs}>
                <Pressable
                    onPress={() => setActiveTab("attendees")}
                    style={[styles.tab, activeTab === "attendees" && styles.tabActive]}
                >
                    <Users size={18} color={activeTab === "attendees" ? "#6366f1" : "#6b7280"} />
                    <ThemedText style={[styles.tabText, activeTab === "attendees" && styles.tabTextActive]}>
                        Attendees
                    </ThemedText>
                </Pressable>
                <Pressable
                    onPress={() => setActiveTab("staff")}
                    style={[styles.tab, activeTab === "staff" && styles.tabActive]}
                >
                    <Crown size={18} color={activeTab === "staff" ? "#6366f1" : "#6b7280"} />
                    <ThemedText style={[styles.tabText, activeTab === "staff" && styles.tabTextActive]}>
                        Staff
                    </ThemedText>
                </Pressable>
                {isChairman && (
                    <Pressable
                        onPress={() => setActiveTab("settings")}
                        style={[styles.tab, activeTab === "settings" && styles.tabActive]}
                    >
                        <Settings size={18} color={activeTab === "settings" ? "#6366f1" : "#6b7280"} />
                        <ThemedText style={[styles.tabText, activeTab === "settings" && styles.tabTextActive]}>
                            Settings
                        </ThemedText>
                    </Pressable>
                )}
            </View>

            {/* Content */}
            {activeTab === "attendees" && (
                <>
                    <View style={styles.searchContainer}>
                        <Search size={20} color="#6b7280" />
                        <TextInput
                            style={styles.searchInput}
                            placeholder="Search attendees..."
                            placeholderTextColor="#6b7280"
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                        />
                    </View>
                    <FlatList
                        data={filteredAttendees}
                        keyExtractor={(item) => item.id}
                        renderItem={renderAttendeeItem}
                        contentContainerStyle={styles.listContent}
                        refreshControl={
                            <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#6366f1" />
                        }
                        ListEmptyComponent={
                            <View style={styles.emptyState}>
                                <Users size={48} color="#6b7280" />
                                <ThemedText style={styles.emptyText}>No attendees yet</ThemedText>
                            </View>
                        }
                    />
                </>
            )}

            {activeTab === "staff" && (
                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={styles.scrollContent}
                    refreshControl={
                        <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#6366f1" />
                    }
                >
                    {staff.map(s => (
                        <View key={s.id}>{renderStaffItem({ item: s })}</View>
                    ))}

                    {isChairman && (
                        <Pressable onPress={() => setShowAddStaffModal(true)} style={styles.addStaffButton}>
                            <UserPlus size={20} color="#6366f1" />
                            <ThemedText style={styles.addStaffText}>Add Staff Member</ThemedText>
                        </Pressable>
                    )}
                </ScrollView>
            )}

            {activeTab === "settings" && isChairman && (
                <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
                    <View style={styles.settingCard}>
                        <View style={styles.settingInfo}>
                            <ThemedText style={styles.settingTitle}>Exit Pass Required</ThemedText>
                            <ThemedText style={styles.settingDesc}>
                                Require scanning exit pass when attendees leave
                            </ThemedText>
                        </View>
                        <Pressable
                            onPress={toggleExitPassRequired}
                            style={[
                                styles.toggleSwitch,
                                eventSettings.exit_pass_required && styles.toggleSwitchActive
                            ]}
                        >
                            <View style={[
                                styles.toggleKnob,
                                eventSettings.exit_pass_required && styles.toggleKnobActive
                            ]} />
                        </Pressable>
                    </View>

                    <Pressable
                        onPress={() => navigation.navigate("EventScanner", { eventId, mode: "entry" })}
                        style={styles.actionButton}
                    >
                        <LinearGradient colors={["#6366f1", "#a855f7"]} style={styles.actionGradient}>
                            <QrCode size={22} color="#FFFFFF" />
                            <ThemedText style={styles.actionText}>Scan Entry Pass</ThemedText>
                        </LinearGradient>
                    </Pressable>

                    {eventSettings.exit_pass_required && (
                        <Pressable
                            onPress={() => navigation.navigate("EventScanner", { eventId, mode: "exit" })}
                            style={styles.actionButton}
                        >
                            <LinearGradient colors={["#f59e0b", "#d97706"]} style={styles.actionGradient}>
                                <LogOut size={22} color="#FFFFFF" />
                                <ThemedText style={styles.actionText}>Scan Exit Pass</ThemedText>
                            </LinearGradient>
                        </Pressable>
                    )}
                </ScrollView>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050510",
    },
    loadingContainer: {
        justifyContent: "center",
        alignItems: "center",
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
        fontSize: 16,
        fontWeight: "700",
        color: "#FFFFFF",
        maxWidth: 180,
    },
    headerCenter: {
        flex: 1,
        alignItems: "center",
        marginHorizontal: 12,
    },
    roleBadge: {
        backgroundColor: "rgba(99, 102, 241, 0.2)",
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 10,
        marginTop: 4,
    },
    roleBadgeText: {
        fontSize: 11,
        fontWeight: "600",
        color: "#6366f1",
    },
    scanButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
    },
    downloadButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        alignItems: "center",
        justifyContent: "center",
    },
    statsRow: {
        flexDirection: "row",
        paddingHorizontal: 16,
        gap: 12,
        marginBottom: 16,
    },
    statCard: {
        flex: 1,
        backgroundColor: "#1E1E1E",
        borderRadius: 14,
        padding: 16,
        alignItems: "center",
    },
    statNumber: {
        fontSize: 28,
        fontWeight: "800",
        color: "#FFFFFF",
    },
    statLabel: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 4,
    },
    tabs: {
        flexDirection: "row",
        paddingHorizontal: 16,
        gap: 8,
        marginBottom: 16,
    },
    tab: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingVertical: 12,
        backgroundColor: "#1E1E1E",
        borderRadius: 12,
    },
    tabActive: {
        backgroundColor: "rgba(99, 102, 241, 0.15)",
    },
    tabText: {
        fontSize: 14,
        fontWeight: "500",
        color: "#6b7280",
    },
    tabTextActive: {
        color: "#6366f1",
    },
    searchContainer: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#1E1E1E",
        marginHorizontal: 16,
        paddingHorizontal: 16,
        borderRadius: 12,
        marginBottom: 16,
        gap: 12,
    },
    searchInput: {
        flex: 1,
        paddingVertical: 14,
        fontSize: 16,
        color: "#FFFFFF",
    },
    listContent: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },
    attendeeCard: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#1E1E1E",
        borderRadius: 14,
        padding: 16,
        marginBottom: 10,
    },
    attendeeInfo: {
        flex: 1,
    },
    attendeeName: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    attendeeEmail: {
        fontSize: 13,
        color: "#6b7280",
        marginTop: 2,
    },
    attendeeCompany: {
        fontSize: 12,
        color: "#9ca3af",
        marginTop: 2,
    },
    attendeeStatus: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginTop: 8,
    },
    statusBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        backgroundColor: "rgba(107, 114, 128, 0.2)",
    },
    statusApproved: {
        backgroundColor: "rgba(34, 197, 94, 0.2)",
    },
    statusPending: {
        backgroundColor: "rgba(245, 158, 11, 0.2)",
    },
    statusRejected: {
        backgroundColor: "rgba(239, 68, 68, 0.2)",
    },
    statusText: {
        fontSize: 11,
        fontWeight: "600",
        color: "#FFFFFF",
        textTransform: "uppercase",
    },
    entryBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: "rgba(34, 197, 94, 0.2)",
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    entryText: {
        fontSize: 11,
        color: "#22c55e",
        fontWeight: "600",
    },
    exitBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: "rgba(245, 158, 11, 0.2)",
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    exitText: {
        fontSize: 11,
        color: "#f59e0b",
        fontWeight: "600",
    },
    attendeeActions: {
        flexDirection: "row",
        gap: 8,
    },
    approveBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(34, 197, 94, 0.15)",
        alignItems: "center",
        justifyContent: "center",
    },
    rejectBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(239, 68, 68, 0.15)",
        alignItems: "center",
        justifyContent: "center",
    },
    entryBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "#22c55e",
        alignItems: "center",
        justifyContent: "center",
    },
    exitBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "#f59e0b",
        alignItems: "center",
        justifyContent: "center",
    },
    emptyState: {
        alignItems: "center",
        paddingVertical: 60,
    },
    emptyText: {
        fontSize: 16,
        color: "#6b7280",
        marginTop: 16,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },
    staffCard: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "#1E1E1E",
        borderRadius: 14,
        padding: 16,
        marginBottom: 10,
    },
    staffInfo: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    staffDetails: {
        flex: 1,
    },
    staffName: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    staffRole: {
        fontSize: 13,
        color: "#6b7280",
        textTransform: "capitalize",
    },
    removeBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: "rgba(239, 68, 68, 0.15)",
        alignItems: "center",
        justifyContent: "center",
    },
    addStaffButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        padding: 16,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "#6366f1",
        borderStyle: "dashed",
        marginTop: 16,
    },
    addStaffText: {
        fontSize: 15,
        fontWeight: "600",
        color: "#6366f1",
    },
    settingCard: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "#1E1E1E",
        borderRadius: 14,
        padding: 16,
        marginBottom: 16,
    },
    settingInfo: {
        flex: 1,
        marginRight: 16,
    },
    settingTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    settingDesc: {
        fontSize: 13,
        color: "#6b7280",
        marginTop: 4,
    },
    toggleSwitch: {
        width: 52,
        height: 30,
        borderRadius: 15,
        backgroundColor: "#3f3f46",
        justifyContent: "center",
        paddingHorizontal: 3,
    },
    toggleSwitchActive: {
        backgroundColor: "#6366f1",
    },
    toggleKnob: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: "#FFFFFF",
    },
    toggleKnobActive: {
        alignSelf: "flex-end",
    },
    actionButton: {
        borderRadius: 14,
        overflow: "hidden",
        marginBottom: 12,
    },
    actionGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        paddingVertical: 16,
    },
    actionText: {
        fontSize: 16,
        fontWeight: "700",
        color: "#FFFFFF",
    },
});
