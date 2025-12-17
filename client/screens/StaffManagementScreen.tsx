import React, { useState, useEffect, useCallback } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    TextInput,
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown, FadeInRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import {
    ArrowLeft,
    Search,
    Crown,
    Target,
    ClipboardList,
    Heart,
    UserPlus,
    X,
    Check,
    Clock,
    User,
    ChevronRight,
    Users,
    Trash2,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RouteProp } from "@react-navigation/native";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

// Types
interface Connection {
    id: string;
    connected_user_id: string;
    profile: {
        id: string;
        full_name: string;
        avatar_url: string | null;
        job_title: string;
        company_name: string;
    };
}

interface StaffMember {
    id: string;
    user_id: string;
    role: string;
    status: string;
    invited_at: string;
    responded_at: string | null;
    is_owner?: boolean;
    user: {
        id: string;
        full_name: string;
        avatar_url: string | null;
        job_title: string;
    };
}

type StaffRole = 'coordinator' | 'organizer' | 'volunteer';

// Use proper navigation types - import from RootStackParamList
import type { RootStackParamList } from '@/navigation/RootStackNavigator';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

type StaffManagementScreenProps = NativeStackScreenProps<RootStackParamList, 'StaffManagement'>;

const ROLE_CONFIG: Record<StaffRole, { icon: any; color: string; label: string; description: string }> = {
    coordinator: {
        icon: Target,
        color: "#f59e0b",
        label: "Coordinator",
        description: "Can approve requests, scan tickets & edit event"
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

export default function StaffManagementScreen({ navigation, route }: StaffManagementScreenProps) {
    const { eventId, eventTitle } = route.params;
    const insets = useSafeAreaInsets();
    const { user } = useAuth();

    const [isLoading, setIsLoading] = useState(true);
    const [isSending, setIsSending] = useState(false);
    const [activeTab, setActiveTab] = useState<'staff' | 'invite'>('staff');

    // Staff list
    const [staff, setStaff] = useState<StaffMember[]>([]);

    // Invitation
    const [connections, setConnections] = useState<Connection[]>([]);
    const [filteredConnections, setFilteredConnections] = useState<Connection[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedConnection, setSelectedConnection] = useState<Connection | null>(null);
    const [selectedRole, setSelectedRole] = useState<StaffRole | null>(null);

    useFocusEffect(
        useCallback(() => {
            loadStaff();
            loadConnections();
        }, [eventId])
    );

    const loadStaff = async () => {
        try {
            const { data, error } = await supabase.rpc('get_event_staff', {
                p_event_id: eventId,
            });

            if (!error && data?.success) {
                setStaff(data.staff || []);
            }
        } catch (error) {
            console.error("Error loading staff:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const loadConnections = async () => {
        if (!user) return;

        try {
            // First, get all connection IDs
            const { data: connectionData, error: connError } = await supabase
                .from('connections')
                .select('id, user_id, connected_user_id')
                .or(`user_id.eq.${user.id},connected_user_id.eq.${user.id}`);

            if (connError) {
                console.error("Error fetching connections:", connError);
                return;
            }

            console.log(`[StaffManagement] Found ${connectionData?.length || 0} raw connections`);

            // Collect all unique user IDs to fetch their profiles
            const otherUserIds: string[] = [];
            const connectionMap = new Map<string, string>(); // userId -> connectionId

            connectionData?.forEach((c) => {
                const otherId = c.user_id === user.id ? c.connected_user_id : c.user_id;
                if (!connectionMap.has(otherId)) {
                    otherUserIds.push(otherId);
                    connectionMap.set(otherId, c.id);
                }
            });

            console.log(`[StaffManagement] Fetching ${otherUserIds.length} profiles`);

            // Fetch profiles for all connected users
            const { data: profiles, error: profileError } = await supabase
                .from('profiles')
                .select('id, full_name, avatar_url, job_title, company_name')
                .in('id', otherUserIds);

            if (profileError) {
                console.error("Error fetching profiles:", profileError);
                return;
            }

            // Build the connections list with profiles
            const allConnections: Connection[] = [];
            profiles?.forEach((profile) => {
                if (profile.full_name) {
                    const connId = connectionMap.get(profile.id);
                    allConnections.push({
                        id: connId || profile.id,
                        connected_user_id: profile.id,
                        profile: profile,
                    });
                }
            });

            console.log(`[StaffManagement] Loaded ${allConnections.length} connections:`,
                allConnections.map(c => c.profile?.full_name).join(', '));

            setConnections(allConnections);
            setFilteredConnections(allConnections);
        } catch (error) {
            console.error("Error loading connections:", error);
        }
    };

    useEffect(() => {
        // Get list of user IDs who are already staff
        const staffUserIds = new Set(staff.map(s => s.user_id));

        // Filter connections: exclude already-staff and apply search
        let filtered = connections.filter(c => !staffUserIds.has(c.connected_user_id));

        // Apply text search
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase().trim();
            filtered = filtered.filter(c => {
                const name = c.profile?.full_name?.toLowerCase() || '';
                const job = c.profile?.job_title?.toLowerCase() || '';
                const company = c.profile?.company_name?.toLowerCase() || '';
                return name.includes(query) || job.includes(query) || company.includes(query);
            });
        }

        setFilteredConnections(filtered);
    }, [searchQuery, connections, staff]);

    const triggerHaptic = async () => {
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const handleInvite = async () => {
        if (!selectedConnection || !selectedRole) {
            Alert.alert("Error", "Please select a connection and a role");
            return;
        }

        setIsSending(true);
        triggerHaptic();

        try {
            const { data, error } = await supabase.rpc('invite_event_staff', {
                p_event_id: eventId,
                p_user_id: selectedConnection.connected_user_id,
                p_role: selectedRole,
            });

            if (error) throw error;

            if (data?.success) {
                Alert.alert(
                    "Invitation Sent! ✉️",
                    `${selectedConnection.profile.full_name} has been invited as ${ROLE_CONFIG[selectedRole].label}. They will appear in your staff list once they accept.`,
                    [{ text: "OK" }]
                );

                // Reset selection
                setSelectedConnection(null);
                setSelectedRole(null);
                setSearchQuery("");

                // Reload staff to show pending invite
                await loadStaff();
                setActiveTab('staff');
            } else {
                Alert.alert("Error", data?.error || "Failed to send invitation");
            }
        } catch (error: any) {
            Alert.alert("Error", error.message);
        } finally {
            setIsSending(false);
        }
    };

    const handleRemoveStaff = async (staffMember: StaffMember) => {
        if (staffMember.is_owner) {
            Alert.alert("Cannot Remove", "The event owner cannot be removed.");
            return;
        }

        Alert.alert(
            "Remove Staff Member",
            `Are you sure you want to remove ${staffMember.user.full_name} from the team?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Remove",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            const { data, error } = await supabase.rpc('remove_event_staff', {
                                p_event_id: eventId,
                                p_user_id: staffMember.user_id,
                            });

                            if (data?.success) {
                                triggerHaptic();
                                loadStaff();
                            } else {
                                Alert.alert("Error", data?.error || "Failed to remove");
                            }
                        } catch (error: any) {
                            Alert.alert("Error", error.message);
                        }
                    }
                }
            ]
        );
    };

    const getRoleIcon = (role: string) => {
        switch (role) {
            case 'chairman': return <Crown size={16} color="#fbbf24" />;
            case 'coordinator': return <Target size={16} color="#f59e0b" />;
            case 'organizer': return <ClipboardList size={16} color="#22c55e" />;
            case 'volunteer': return <Heart size={16} color="#ec4899" />;
            default: return <User size={16} color="#6b7280" />;
        }
    };

    const getRoleColor = (role: string) => {
        switch (role) {
            case 'chairman': return "#fbbf24";
            case 'coordinator': return "#f59e0b";
            case 'organizer': return "#22c55e";
            case 'volunteer': return "#ec4899";
            default: return "#6b7280";
        }
    };

    const renderStaffMember = ({ item }: { item: StaffMember }) => (
        <Animated.View entering={FadeInRight} style={styles.staffCard}>
            <View style={styles.staffAvatar}>
                {item.user.avatar_url ? (
                    <Image source={{ uri: item.user.avatar_url }} style={styles.avatarImage} />
                ) : (
                    <View style={[styles.avatarPlaceholder, { backgroundColor: getRoleColor(item.role) + '30' }]}>
                        <ThemedText style={[styles.avatarInitial, { color: getRoleColor(item.role) }]}>
                            {item.user.full_name?.[0] || '?'}
                        </ThemedText>
                    </View>
                )}
                {item.is_owner && (
                    <View style={styles.ownerBadge}>
                        <Crown size={10} color="#fbbf24" />
                    </View>
                )}
            </View>

            <View style={styles.staffInfo}>
                <View style={styles.staffNameRow}>
                    <ThemedText style={styles.staffName}>{item.user.full_name}</ThemedText>
                    {item.status === 'pending' && (
                        <View style={styles.pendingBadge}>
                            <Clock size={10} color="#f59e0b" />
                            <ThemedText style={styles.pendingText}>Pending</ThemedText>
                        </View>
                    )}
                </View>
                <View style={styles.roleRow}>
                    {getRoleIcon(item.role)}
                    <ThemedText style={[styles.roleText, { color: getRoleColor(item.role) }]}>
                        {item.role.charAt(0).toUpperCase() + item.role.slice(1)}
                    </ThemedText>
                </View>
                {item.user.job_title && (
                    <ThemedText style={styles.jobTitle}>{item.user.job_title}</ThemedText>
                )}
            </View>

            {!item.is_owner && item.status === 'accepted' && (
                <Pressable
                    style={styles.removeButton}
                    onPress={() => handleRemoveStaff(item)}
                >
                    <Trash2 size={18} color="#ef4444" />
                </Pressable>
            )}
        </Animated.View>
    );

    const renderConnectionItem = ({ item }: { item: Connection }) => (
        <Pressable
            style={[
                styles.connectionItem,
                selectedConnection?.id === item.id && styles.connectionItemSelected
            ]}
            onPress={() => {
                triggerHaptic();
                setSelectedConnection(
                    selectedConnection?.id === item.id ? null : item
                );
            }}
        >
            <View style={styles.connectionAvatar}>
                {item.profile?.avatar_url ? (
                    <Image source={{ uri: item.profile.avatar_url }} style={styles.avatarImage} />
                ) : (
                    <View style={styles.avatarPlaceholder}>
                        <ThemedText style={styles.avatarInitial}>
                            {item.profile?.full_name?.[0] || '?'}
                        </ThemedText>
                    </View>
                )}
            </View>
            <View style={styles.connectionInfo}>
                <ThemedText style={styles.connectionName}>{item.profile?.full_name}</ThemedText>
                <ThemedText style={styles.connectionJob}>
                    {item.profile?.job_title || 'No title'}
                    {item.profile?.company_name ? ` at ${item.profile.company_name}` : ''}
                </ThemedText>
            </View>
            {selectedConnection?.id === item.id && (
                <View style={styles.selectedCheck}>
                    <Check size={16} color="#FFFFFF" />
                </View>
            )}
        </Pressable>
    );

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
                <View style={styles.headerTitleContainer}>
                    <ThemedText style={styles.headerTitle}>Manage Team</ThemedText>
                    <ThemedText style={styles.headerSubtitle} numberOfLines={1}>
                        {eventTitle}
                    </ThemedText>
                </View>
                <View style={{ width: 44 }} />
            </Animated.View>

            {/* Tabs */}
            <View style={styles.tabContainer}>
                <Pressable
                    style={[styles.tab, activeTab === 'staff' && styles.tabActive]}
                    onPress={() => { triggerHaptic(); setActiveTab('staff'); }}
                >
                    <Users size={18} color={activeTab === 'staff' ? "#FFFFFF" : "#6b7280"} />
                    <ThemedText style={[styles.tabText, activeTab === 'staff' && styles.tabTextActive]}>
                        Staff ({staff.filter(s => s.status === 'accepted').length})
                    </ThemedText>
                </Pressable>
                <Pressable
                    style={[styles.tab, activeTab === 'invite' && styles.tabActive]}
                    onPress={() => { triggerHaptic(); setActiveTab('invite'); }}
                >
                    <UserPlus size={18} color={activeTab === 'invite' ? "#FFFFFF" : "#6b7280"} />
                    <ThemedText style={[styles.tabText, activeTab === 'invite' && styles.tabTextActive]}>
                        Invite
                    </ThemedText>
                </Pressable>
            </View>

            {isLoading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#6366f1" />
                </View>
            ) : activeTab === 'staff' ? (
                /* Staff List Tab */
                <FlatList
                    data={staff}
                    keyExtractor={(item) => item.id || item.user_id}
                    renderItem={renderStaffMember}
                    contentContainerStyle={styles.staffList}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                        <View style={styles.emptyState}>
                            <Users size={48} color="#374151" />
                            <ThemedText style={styles.emptyTitle}>No Staff Yet</ThemedText>
                            <ThemedText style={styles.emptyText}>
                                Invite your connections to help manage this event
                            </ThemedText>
                        </View>
                    }
                />
            ) : (
                /* Invite Tab */
                <ScrollView
                    style={styles.content}
                    contentContainerStyle={styles.inviteContent}
                    showsVerticalScrollIndicator={false}
                >
                    {/* Search Connections */}
                    <Animated.View entering={FadeInDown.delay(100)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>
                            1. Select a Connection
                        </ThemedText>
                        <View style={styles.searchContainer}>
                            <Search size={20} color="#6b7280" />
                            <TextInput
                                style={styles.searchInput}
                                placeholder="Search your connections..."
                                placeholderTextColor="#6b7280"
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                            />
                            {searchQuery.length > 0 && (
                                <Pressable onPress={() => setSearchQuery("")}>
                                    <X size={18} color="#6b7280" />
                                </Pressable>
                            )}
                        </View>

                        {filteredConnections.length > 0 ? (
                            <View style={styles.connectionsList}>
                                {searchQuery.length === 0 && (
                                    <ThemedText style={styles.suggestionsLabel}>
                                        Your Connections ({filteredConnections.length})
                                    </ThemedText>
                                )}
                                {filteredConnections.slice(0, 6).map((item) => (
                                    <View key={item.id}>
                                        {renderConnectionItem({ item })}
                                    </View>
                                ))}
                                {filteredConnections.length > 6 && (
                                    <ThemedText style={styles.moreText}>
                                        +{filteredConnections.length - 6} more - search to find them
                                    </ThemedText>
                                )}
                            </View>
                        ) : (
                            <View style={styles.noConnections}>
                                <ThemedText style={styles.noConnectionsText}>
                                    {searchQuery.trim()
                                        ? `No connections found for "${searchQuery}"`
                                        : connections.length === 0
                                            ? "No connections available - grow your network first!"
                                            : "All your connections are already on the team 🎉"
                                    }
                                </ThemedText>
                            </View>
                        )}
                    </Animated.View>

                    {/* Select Role */}
                    <Animated.View entering={FadeInDown.delay(200)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>
                            2. Select a Role
                        </ThemedText>
                        <View style={styles.rolesGrid}>
                            {(Object.keys(ROLE_CONFIG) as StaffRole[]).map((role) => {
                                const config = ROLE_CONFIG[role];
                                const Icon = config.icon;
                                const isSelected = selectedRole === role;

                                return (
                                    <Pressable
                                        key={role}
                                        style={[
                                            styles.roleCard,
                                            isSelected && { borderColor: config.color, backgroundColor: config.color + '15' }
                                        ]}
                                        onPress={() => {
                                            triggerHaptic();
                                            setSelectedRole(isSelected ? null : role);
                                        }}
                                    >
                                        <View style={[styles.roleIconContainer, { backgroundColor: config.color + '20' }]}>
                                            <Icon size={24} color={config.color} />
                                        </View>
                                        <ThemedText style={styles.roleCardTitle}>{config.label}</ThemedText>
                                        <ThemedText style={styles.roleCardDesc}>{config.description}</ThemedText>
                                        {isSelected && (
                                            <View style={[styles.roleCheckmark, { backgroundColor: config.color }]}>
                                                <Check size={12} color="#FFFFFF" />
                                            </View>
                                        )}
                                    </Pressable>
                                );
                            })}
                        </View>
                    </Animated.View>

                    {/* Send Invitation Button */}
                    <Animated.View entering={FadeInDown.delay(300)} style={styles.inviteButtonContainer}>
                        <Pressable
                            style={[
                                styles.inviteButton,
                                (!selectedConnection || !selectedRole) && styles.inviteButtonDisabled
                            ]}
                            onPress={handleInvite}
                            disabled={!selectedConnection || !selectedRole || isSending}
                        >
                            {isSending ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                                <>
                                    <UserPlus size={20} color="#FFFFFF" />
                                    <ThemedText style={styles.inviteButtonText}>
                                        Send Invitation
                                    </ThemedText>
                                </>
                            )}
                        </Pressable>

                        {selectedConnection && selectedRole && (
                            <ThemedText style={styles.inviteSummary}>
                                Invite {selectedConnection.profile.full_name} as {ROLE_CONFIG[selectedRole].label}
                            </ThemedText>
                        )}
                    </Animated.View>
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
    headerTitleContainer: {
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
        color: "#9ca3af",
        marginTop: 2,
    },
    loadingContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },

    // Tabs
    tabContainer: {
        flexDirection: "row",
        paddingHorizontal: 16,
        gap: 12,
        marginBottom: 16,
    },
    tab: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 12,
        borderRadius: 12,
        backgroundColor: "rgba(255, 255, 255, 0.05)",
    },
    tabActive: {
        backgroundColor: "#6366f1",
    },
    tabText: {
        fontSize: 14,
        fontWeight: "600",
        color: "#6b7280",
    },
    tabTextActive: {
        color: "#FFFFFF",
    },

    // Staff List
    staffList: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },
    staffCard: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#1a1a2e",
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
    },
    staffAvatar: {
        position: "relative",
    },
    avatarImage: {
        width: 50,
        height: 50,
        borderRadius: 25,
    },
    avatarPlaceholder: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: "rgba(99, 102, 241, 0.2)",
        alignItems: "center",
        justifyContent: "center",
    },
    avatarInitial: {
        fontSize: 20,
        fontWeight: "700",
        color: "#6366f1",
    },
    ownerBadge: {
        position: "absolute",
        bottom: -2,
        right: -2,
        width: 20,
        height: 20,
        borderRadius: 10,
        backgroundColor: "#1a1a2e",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: "#fbbf24",
    },
    staffInfo: {
        flex: 1,
        marginLeft: 12,
    },
    staffNameRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    staffName: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    pendingBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: "rgba(245, 158, 11, 0.15)",
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
    },
    pendingText: {
        fontSize: 10,
        color: "#f59e0b",
        fontWeight: "600",
    },
    roleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginTop: 4,
    },
    roleText: {
        fontSize: 13,
        fontWeight: "600",
    },
    jobTitle: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 2,
    },
    removeButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(239, 68, 68, 0.1)",
        alignItems: "center",
        justifyContent: "center",
    },

    // Content
    content: {
        flex: 1,
    },
    inviteContent: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },

    // Section
    section: {
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
        marginBottom: 12,
    },

    // Search
    searchContainer: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#1a1a2e",
        borderRadius: 12,
        paddingHorizontal: 16,
        gap: 12,
        marginBottom: 12,
    },
    searchInput: {
        flex: 1,
        height: 48,
        color: "#FFFFFF",
        fontSize: 15,
    },

    // Connections
    connectionsList: {
        gap: 8,
    },
    suggestionsLabel: {
        fontSize: 12,
        fontWeight: "600",
        color: "#9ca3af",
        marginBottom: 8,
        textTransform: "uppercase",
        letterSpacing: 0.5,
    },
    connectionItem: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(255, 255, 255, 0.05)",
        borderRadius: 12,
        padding: 12,
        borderWidth: 1,
        borderColor: "transparent",
    },
    connectionItemSelected: {
        borderColor: "#6366f1",
        backgroundColor: "rgba(99, 102, 241, 0.1)",
    },
    connectionAvatar: {
        marginRight: 12,
    },
    connectionInfo: {
        flex: 1,
    },
    connectionName: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    connectionJob: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 2,
    },
    selectedCheck: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
    },
    moreText: {
        fontSize: 12,
        color: "#6b7280",
        textAlign: "center",
        marginTop: 8,
    },
    noConnections: {
        padding: 24,
        alignItems: "center",
    },
    noConnectionsText: {
        fontSize: 14,
        color: "#6b7280",
    },

    // Roles
    rolesGrid: {
        gap: 12,
    },
    roleCard: {
        backgroundColor: "#1a1a2e",
        borderRadius: 16,
        padding: 16,
        borderWidth: 2,
        borderColor: "transparent",
        position: "relative",
    },
    roleIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 12,
    },
    roleCardTitle: {
        fontSize: 16,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 4,
    },
    roleCardDesc: {
        fontSize: 13,
        color: "#9ca3af",
        lineHeight: 18,
    },
    roleCheckmark: {
        position: "absolute",
        top: 12,
        right: 12,
        width: 24,
        height: 24,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },

    // Invite Button
    inviteButtonContainer: {
        marginTop: 8,
    },
    inviteButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        backgroundColor: "#6366f1",
        paddingVertical: 16,
        borderRadius: 12,
    },
    inviteButtonDisabled: {
        backgroundColor: "#374151",
        opacity: 0.7,
    },
    inviteButtonText: {
        fontSize: 16,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    inviteSummary: {
        fontSize: 13,
        color: "#6b7280",
        textAlign: "center",
        marginTop: 12,
    },

    // Empty State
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
        textAlign: "center",
    },
});
