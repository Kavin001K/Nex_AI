import React, { useState, useEffect } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    Dimensions,
    Platform,
    Switch,
    Alert,
    Image,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    User,
    Bell,
    Shield,
    Palette,
    HelpCircle,
    LogOut,
    ChevronRight,
    Moon,
    Globe,
    Smartphone,
    Volume2,
    Lock,
    Eye,
    Mail,
    MessageSquare,
    Calendar,
    Users,
    CreditCard,
    Star,
    Database,
    RotateCcw,
    Crown,
    Target,
    ClipboardList,
    Heart,
    MailOpen,
    XCircle,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { addSampleConnections } from "@/lib/sampleData";
import AsyncStorage from "@react-native-async-storage/async-storage";

const { width } = Dimensions.get("window");

interface SettingsScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface Settings {
    theme: string;
    push_notifications: boolean;
    email_notifications: boolean;
    message_notifications: boolean;
    event_notifications: boolean;
    connection_notifications: boolean;
    profile_visibility: string;
    show_online_status: boolean;
    show_last_active: boolean;
    haptic_feedback: boolean;
    sound_effects: boolean;
}

interface Profile {
    id: string;
    full_name: string;
    email: string;
    avatar_url: string | null;
    is_premium: boolean;
}

export default function SettingsScreen({ navigation }: SettingsScreenProps) {
    const insets = useSafeAreaInsets();
    const { user, signOut } = useAuth();
    const [profile, setProfile] = useState<Profile | null>(null);
    const [settings, setSettings] = useState<Settings>({
        theme: "dark",
        push_notifications: true,
        email_notifications: true,
        message_notifications: true,
        event_notifications: true,
        connection_notifications: true,
        profile_visibility: "public",
        show_online_status: true,
        show_last_active: true,
        haptic_feedback: true,
        sound_effects: true,
    });
    const [staffRoles, setStaffRoles] = useState<any[]>([]);
    const [pendingInvites, setPendingInvites] = useState(0);
    const [cancelledEvents, setCancelledEvents] = useState<any[]>([]);
    const [avatarError, setAvatarError] = useState(false);

    useEffect(() => {
        fetchProfile();
        fetchSettings();
        fetchStaffRoles();
        fetchPendingInvites();
        fetchCancelledEvents();
    }, [user]);

    const fetchProfile = async () => {
        if (!user) return;
        const { data } = await supabase
            .from("profiles")
            .select("id, full_name, email, avatar_url, is_premium")
            .eq("id", user.id)
            .single();
        if (data) {
            console.log("Settings - Profile loaded, avatar_url:", data.avatar_url);
            setProfile(data);
        }
    };

    const fetchSettings = async () => {
        if (!user) return;
        const { data } = await supabase
            .from("user_settings")
            .select("*")
            .eq("user_id", user.id)
            .single();
        if (data) {
            setSettings({
                theme: data.theme || "dark",
                push_notifications: data.push_notifications ?? true,
                email_notifications: data.email_notifications ?? true,
                message_notifications: data.message_notifications ?? true,
                event_notifications: data.event_notifications ?? true,
                connection_notifications: data.connection_notifications ?? true,
                profile_visibility: data.profile_visibility || "public",
                show_online_status: data.show_online_status ?? true,
                show_last_active: data.show_last_active ?? true,
                haptic_feedback: data.haptic_feedback ?? true,
                sound_effects: data.sound_effects ?? true,
            });
        }
    };

    const fetchStaffRoles = async () => {
        if (!user) return;
        try {
            const { data } = await supabase.rpc('get_my_staff_roles');
            if (data?.success && data.roles) {
                setStaffRoles(data.roles);
            }
        } catch (e) {
            console.log("Error fetching staff roles:", e);
        }
    };

    const fetchPendingInvites = async () => {
        if (!user) return;
        try {
            const { data } = await supabase.rpc('get_pending_staff_invites');
            if (data?.success && data.invites) {
                setPendingInvites(data.invites.length);
            }
        } catch (e) {
            console.log("Error fetching pending invites:", e);
        }
    };

    const fetchCancelledEvents = async () => {
        if (!user) return;
        try {
            // Get cancelled events where user was organizer
            const { data: hostedCancelled } = await supabase
                .from("events")
                .select("id, title, start_date, cover_image_url, cancelled_at")
                .eq("organizer_id", user.id)
                .eq("status", "cancelled")
                .order("cancelled_at", { ascending: false });

            // Get cancelled events where user had a chairman/coordinator role
            const { data: roleCancelled } = await supabase
                .from("event_roles")
                .select("event:events(id, title, start_date, cover_image_url, cancelled_at, status)")
                .eq("user_id", user.id)
                .in("role", ["chairman", "coordinator"]);

            const eventsMap = new Map();

            (hostedCancelled || []).forEach(e => {
                eventsMap.set(e.id, e);
            });

            (roleCancelled || []).forEach((item: any) => {
                const e = item.event;
                if (e && e.status === 'cancelled' && !eventsMap.has(e.id)) {
                    eventsMap.set(e.id, e);
                }
            });

            setCancelledEvents(Array.from(eventsMap.values()));
        } catch (e) {
            console.log("Error fetching cancelled events:", e);
        }
    };

    const triggerHaptic = async () => {
        if (Platform.OS === "web" || !settings.haptic_feedback) return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const updateSetting = async (key: keyof Settings, value: boolean | string) => {
        triggerHaptic();
        setSettings((prev) => ({ ...prev, [key]: value }));

        if (!user) return;
        await supabase
            .from("user_settings")
            .update({ [key]: value, updated_at: new Date().toISOString() })
            .eq("user_id", user.id);
    };

    const handleSignOut = () => {
        triggerHaptic();
        Alert.alert(
            "Sign Out",
            "Are you sure you want to sign out?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Sign Out",
                    style: "destructive",
                    onPress: async () => {
                        await signOut();
                    },
                },
            ]
        );
    };

    const renderSettingItem = (
        icon: React.ReactNode,
        title: string,
        subtitle?: string,
        rightElement?: React.ReactNode,
        onPress?: () => void
    ) => (
        <Pressable
            style={styles.settingItem}
            onPress={onPress}
            disabled={!onPress}
        >
            <View style={styles.settingIcon}>{icon}</View>
            <View style={styles.settingInfo}>
                <ThemedText style={styles.settingTitle}>{title}</ThemedText>
                {subtitle && (
                    <ThemedText style={styles.settingSubtitle}>{subtitle}</ThemedText>
                )}
            </View>
            {rightElement || (onPress && <ChevronRight size={20} color="#757575" />)}
        </Pressable>
    );

    const renderSwitch = (value: boolean, onValueChange: (val: boolean) => void) => (
        <Switch
            value={value}
            onValueChange={onValueChange}
            trackColor={{ false: "#252525", true: "rgba(99, 102, 241, 0.5)" }}
            thumbColor={value ? "#6366f1" : "#757575"}
            ios_backgroundColor="#252525"
        />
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
                <ThemedText style={styles.headerTitle}>Settings</ThemedText>
                <View style={styles.headerRight} />
            </Animated.View>

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Profile Section */}
                <Animated.View entering={FadeInDown.delay(100)}>
                    <Pressable
                        style={styles.profileCard}
                        onPress={() => navigation.navigate("EditProfile")}
                    >
                        <BlurView intensity={30} tint="dark" style={styles.profileCardContent}>
                            {profile?.avatar_url &&
                                profile.avatar_url.trim() !== "" &&
                                profile.avatar_url.startsWith("http") &&
                                !avatarError ? (
                                <Image
                                    key={profile.avatar_url}
                                    source={{ uri: profile.avatar_url }}
                                    style={styles.profileAvatar}
                                    resizeMode="cover"
                                    onError={() => {
                                        console.log("Settings avatar failed to load, showing placeholder");
                                        setAvatarError(true);
                                    }}
                                />
                            ) : (
                                <View style={styles.profileAvatarPlaceholder}>
                                    <ThemedText style={styles.profileAvatarText}>
                                        {profile?.full_name?.charAt(0) || "?"}
                                    </ThemedText>
                                </View>
                            )}
                            <View style={styles.profileInfo}>
                                <ThemedText style={styles.profileName}>
                                    {profile?.full_name || "Your Name"}
                                </ThemedText>
                                <ThemedText style={styles.profileEmail}>
                                    {profile?.email}
                                </ThemedText>
                                {profile?.is_premium && (
                                    <View style={styles.premiumBadge}>
                                        <Star size={12} color="#f59e0b" fill="#f59e0b" />
                                        <ThemedText style={styles.premiumText}>Premium</ThemedText>
                                    </View>
                                )}
                            </View>
                            <ChevronRight size={24} color="#757575" />
                        </BlurView>
                    </Pressable>
                </Animated.View>

                {/* My Staff Roles */}
                {(staffRoles.length > 0 || pendingInvites > 0) && (
                    <Animated.View entering={FadeInDown.delay(150)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>My Event Roles</ThemedText>
                        <View style={styles.sectionContent}>
                            {/* Pending Invites Banner */}
                            {pendingInvites > 0 && (
                                <Pressable
                                    style={styles.pendingInvitesBanner}
                                    onPress={() => {
                                        triggerHaptic();
                                        navigation.navigate("StaffInvitations");
                                    }}
                                >
                                    <View style={styles.pendingInviteIcon}>
                                        <MailOpen size={20} color="#fbbf24" />
                                    </View>
                                    <View style={styles.pendingInviteInfo}>
                                        <ThemedText style={styles.pendingInviteTitle}>
                                            Pending Invitations
                                        </ThemedText>
                                        <ThemedText style={styles.pendingInviteSubtitle}>
                                            {pendingInvites} {pendingInvites === 1 ? 'invite' : 'invites'} waiting
                                        </ThemedText>
                                    </View>
                                    <ChevronRight size={20} color="#fbbf24" />
                                </Pressable>
                            )}

                            {/* Active Roles */}
                            {staffRoles.map((role, index) => {
                                const getRoleIcon = () => {
                                    switch (role.role) {
                                        case 'chairman': return <Crown size={18} color="#fbbf24" />;
                                        case 'coordinator': return <Target size={18} color="#f59e0b" />;
                                        case 'organizer': return <ClipboardList size={18} color="#22c55e" />;
                                        case 'volunteer': return <Heart size={18} color="#ec4899" />;
                                        default: return <Users size={18} color="#6b7280" />;
                                    }
                                };

                                const getRoleColor = () => {
                                    switch (role.role) {
                                        case 'chairman': return "#fbbf24";
                                        case 'coordinator': return "#f59e0b";
                                        case 'organizer': return "#22c55e";
                                        case 'volunteer': return "#ec4899";
                                        default: return "#6b7280";
                                    }
                                };

                                return (
                                    <Pressable
                                        key={`${role.event_id}-${role.role}-${index}`}
                                        style={[
                                            styles.roleCard,
                                            index > 0 && { borderTopWidth: 1, borderTopColor: '#1E1E1E' }
                                        ]}
                                        onPress={() => {
                                            triggerHaptic();
                                            navigation.navigate("EventRoleDashboard", { eventId: role.event_id });
                                        }}
                                    >
                                        <View style={[styles.roleIconContainer, { backgroundColor: getRoleColor() + '20' }]}>
                                            {getRoleIcon()}
                                        </View>
                                        <View style={styles.roleInfo}>
                                            <ThemedText style={styles.roleEventTitle} numberOfLines={1}>
                                                {role.event_title}
                                            </ThemedText>
                                            <View style={styles.roleDetails}>
                                                <ThemedText style={[styles.roleName, { color: getRoleColor() }]}>
                                                    {role.role.charAt(0).toUpperCase() + role.role.slice(1)}
                                                </ThemedText>
                                                <View style={[
                                                    styles.statusBadge,
                                                    { backgroundColor: role.event_status === 'ongoing' ? '#22c55e20' : '#6366f120' }
                                                ]}>
                                                    <ThemedText style={[
                                                        styles.statusText,
                                                        { color: role.event_status === 'ongoing' ? '#22c55e' : '#6366f1' }
                                                    ]}>
                                                        {role.event_status === 'ongoing' ? '🔴 Live' : '📅 Upcoming'}
                                                    </ThemedText>
                                                </View>
                                            </View>
                                        </View>
                                        <ChevronRight size={20} color="#757575" />
                                    </Pressable>
                                );
                            })}
                        </View>
                    </Animated.View>
                )}

                {/* Cancelled Events (for event hosts) */}
                {cancelledEvents.length > 0 && (
                    <Animated.View entering={FadeInDown.delay(175)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Cancelled Events</ThemedText>
                        <View style={styles.sectionContent}>
                            {cancelledEvents.map((event, index) => (
                                <Pressable
                                    key={`cancelled-${event.id}-${index}`}
                                    style={[
                                        styles.roleCard,
                                        index > 0 && { borderTopWidth: 1, borderTopColor: '#1E1E1E' }
                                    ]}
                                    onPress={() => {
                                        triggerHaptic();
                                        navigation.navigate("EventRoleDashboard", { eventId: event.id });
                                    }}
                                >
                                    <View style={[styles.roleIconContainer, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
                                        <XCircle size={18} color="#ef4444" />
                                    </View>
                                    <View style={styles.roleInfo}>
                                        <ThemedText style={styles.roleEventTitle} numberOfLines={1}>
                                            {event.title}
                                        </ThemedText>
                                        <View style={styles.roleDetails}>
                                            <View style={styles.cancelledBadge}>
                                                <ThemedText style={styles.cancelledBadgeText}>
                                                    CANCELLED
                                                </ThemedText>
                                            </View>
                                            {event.cancelled_at && (
                                                <ThemedText style={styles.cancelledDate}>
                                                    {new Date(event.cancelled_at).toLocaleDateString()}
                                                </ThemedText>
                                            )}
                                        </View>
                                    </View>
                                    <ChevronRight size={20} color="#757575" />
                                </Pressable>
                            ))}
                        </View>
                    </Animated.View>
                )}

                {/* Notifications */}
                <Animated.View entering={FadeInDown.delay(200)} style={styles.section}>
                    <ThemedText style={styles.sectionTitle}>Notifications</ThemedText>
                    <View style={styles.sectionContent}>
                        {renderSettingItem(
                            <Bell size={20} color="#6366f1" />,
                            "Push Notifications",
                            "Receive push notifications",
                            renderSwitch(settings.push_notifications, (val) =>
                                updateSetting("push_notifications", val)
                            )
                        )}
                        {renderSettingItem(
                            <Mail size={20} color="#22c55e" />,
                            "Email Notifications",
                            "Receive email updates",
                            renderSwitch(settings.email_notifications, (val) =>
                                updateSetting("email_notifications", val)
                            )
                        )}
                        {renderSettingItem(
                            <MessageSquare size={20} color="#a855f7" />,
                            "Message Alerts",
                            "New message notifications",
                            renderSwitch(settings.message_notifications, (val) =>
                                updateSetting("message_notifications", val)
                            )
                        )}
                        {renderSettingItem(
                            <Users size={20} color="#f59e0b" />,
                            "Connection Requests",
                            "New connection alerts",
                            renderSwitch(settings.connection_notifications, (val) =>
                                updateSetting("connection_notifications", val)
                            )
                        )}
                        {renderSettingItem(
                            <Calendar size={20} color="#06b6d4" />,
                            "Event Reminders",
                            "Event notifications",
                            renderSwitch(settings.event_notifications, (val) =>
                                updateSetting("event_notifications", val)
                            )
                        )}
                    </View>
                </Animated.View>

                {/* Privacy */}
                <Animated.View entering={FadeInDown.delay(300)} style={styles.section}>
                    <ThemedText style={styles.sectionTitle}>Privacy</ThemedText>
                    <View style={styles.sectionContent}>
                        {renderSettingItem(
                            <Eye size={20} color="#6366f1" />,
                            "Profile Visibility",
                            settings.profile_visibility === "public" ? "Public" : "Connections Only",
                            undefined,
                            () => {
                                const newValue =
                                    settings.profile_visibility === "public" ? "connections" : "public";
                                updateSetting("profile_visibility", newValue);
                            }
                        )}
                        {renderSettingItem(
                            <Globe size={20} color="#22c55e" />,
                            "Online Status",
                            "Show when you're active",
                            renderSwitch(settings.show_online_status, (val) =>
                                updateSetting("show_online_status", val)
                            )
                        )}
                        {renderSettingItem(
                            <Smartphone size={20} color="#a855f7" />,
                            "Last Active",
                            "Show last seen time",
                            renderSwitch(settings.show_last_active, (val) =>
                                updateSetting("show_last_active", val)
                            )
                        )}
                    </View>
                </Animated.View>

                {/* Preferences */}
                <Animated.View entering={FadeInDown.delay(400)} style={styles.section}>
                    <ThemedText style={styles.sectionTitle}>Preferences</ThemedText>
                    <View style={styles.sectionContent}>
                        {renderSettingItem(
                            <Moon size={20} color="#6366f1" />,
                            "Dark Mode",
                            "Always on",
                            undefined,
                            undefined
                        )}
                        {renderSettingItem(
                            <Volume2 size={20} color="#22c55e" />,
                            "Sound Effects",
                            "Play sounds for actions",
                            renderSwitch(settings.sound_effects, (val) =>
                                updateSetting("sound_effects", val)
                            )
                        )}
                        {renderSettingItem(
                            <Smartphone size={20} color="#a855f7" />,
                            "Haptic Feedback",
                            "Vibration on touch",
                            renderSwitch(settings.haptic_feedback, (val) =>
                                updateSetting("haptic_feedback", val)
                            )
                        )}
                    </View>
                </Animated.View>

                {/* Support */}
                <Animated.View entering={FadeInDown.delay(500)} style={styles.section}>
                    <ThemedText style={styles.sectionTitle}>Support</ThemedText>
                    <View style={styles.sectionContent}>
                        {renderSettingItem(
                            <HelpCircle size={20} color="#6366f1" />,
                            "Help Center",
                            "Get help and FAQs",
                            undefined,
                            () => navigation.navigate("HelpCenter")
                        )}
                        {renderSettingItem(
                            <Shield size={20} color="#22c55e" />,
                            "Privacy Policy",
                            undefined,
                            undefined,
                            () => navigation.navigate("PrivacyPolicy")
                        )}
                    </View>
                </Animated.View>

                {/* Developer Tools */}
                <Animated.View entering={FadeInDown.delay(550)} style={styles.section}>
                    <ThemedText style={styles.sectionTitle}>Developer Tools</ThemedText>
                    <View style={styles.sectionContent}>
                        {renderSettingItem(
                            <Database size={20} color="#06b6d4" />,
                            "Add Sample Connections",
                            "Add demo users for testing",
                            undefined,
                            async () => {
                                if (!user) return;
                                triggerHaptic();
                                const result = await addSampleConnections(user.id);
                                if (result.success) {
                                    Alert.alert(
                                        "Success",
                                        `Added ${result.count} sample connections for testing!`
                                    );
                                } else {
                                    Alert.alert("Error", result.error || "Failed to add connections");
                                }
                            }
                        )}
                        {renderSettingItem(
                            <RotateCcw size={20} color="#f59e0b" />,
                            "Reset App State",
                            "Clear onboarding & tour flags (for testing)",
                            undefined,
                            async () => {
                                triggerHaptic();
                                Alert.alert(
                                    "Reset App State",
                                    "This will clear all onboarding flags. You'll need to sign out and sign back in to see the full flow again.",
                                    [
                                        { text: "Cancel", style: "cancel" },
                                        {
                                            text: "Reset",
                                            style: "destructive",
                                            onPress: async () => {
                                                await AsyncStorage.multiRemove([
                                                    "@nex_onboarding_complete",
                                                    "@nex_app_tour_complete",
                                                    "@nex_just_signed_up",
                                                ]);
                                                Alert.alert("Success", "App state has been reset. Sign out and sign back in to test the flow.");
                                            },
                                        },
                                    ]
                                );
                            }
                        )}
                    </View>
                </Animated.View>

                {/* Sign Out */}
                <Animated.View entering={FadeInDown.delay(600)} style={styles.section}>
                    <Pressable style={styles.signOutButton} onPress={handleSignOut}>
                        <LogOut size={20} color="#ef4444" />
                        <ThemedText style={styles.signOutText}>Sign Out</ThemedText>
                    </Pressable>
                </Animated.View>

                <View style={{ height: 100 }} />
            </ScrollView>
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
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 16,
    },
    profileCard: {
        marginBottom: 24,
        borderRadius: 20,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.2)",
    },
    profileCardContent: {
        flexDirection: "row",
        alignItems: "center",
        padding: 20,
        backgroundColor: "rgba(30, 30, 30, 0.8)",
    },
    profileAvatar: {
        width: 64,
        height: 64,
        borderRadius: 32,
        borderWidth: 2,
        borderColor: "#6366f1",
    },
    profileAvatarPlaceholder: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
    },
    profileAvatarText: {
        fontSize: 24,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    profileInfo: {
        flex: 1,
        marginLeft: 16,
    },
    profileName: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    profileEmail: {
        fontSize: 14,
        color: "#757575",
        marginTop: 2,
    },
    premiumBadge: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(245, 158, 11, 0.15)",
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        marginTop: 8,
        alignSelf: "flex-start",
        gap: 4,
    },
    premiumText: {
        fontSize: 12,
        fontWeight: "600",
        color: "#f59e0b",
    },
    section: {
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: "600",
        color: "#757575",
        marginBottom: 12,
        marginLeft: 4,
        textTransform: "uppercase",
        letterSpacing: 1,
    },
    sectionContent: {
        backgroundColor: "#121212",
        borderRadius: 16,
        overflow: "hidden",
    },
    settingItem: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: "#1E1E1E",
    },
    settingIcon: {
        width: 40,
        height: 40,
        borderRadius: 10,
        backgroundColor: "#1E1E1E",
        alignItems: "center",
        justifyContent: "center",
    },
    settingInfo: {
        flex: 1,
        marginLeft: 12,
    },
    settingTitle: {
        fontSize: 16,
        fontWeight: "500",
        color: "#FFFFFF",
    },
    settingSubtitle: {
        fontSize: 13,
        color: "#757575",
        marginTop: 2,
    },
    signOutButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(239, 68, 68, 0.1)",
        padding: 16,
        borderRadius: 16,
        gap: 8,
        borderWidth: 1,
        borderColor: "rgba(239, 68, 68, 0.2)",
    },
    signOutText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#ef4444",
    },
    // Staff Roles Section
    pendingInvitesBanner: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        backgroundColor: "rgba(251, 191, 36, 0.1)",
        borderBottomWidth: 1,
        borderBottomColor: "#1E1E1E",
    },
    pendingInviteIcon: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(251, 191, 36, 0.2)",
        alignItems: "center",
        justifyContent: "center",
    },
    pendingInviteInfo: {
        flex: 1,
        marginLeft: 12,
    },
    pendingInviteTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#fbbf24",
    },
    pendingInviteSubtitle: {
        fontSize: 13,
        color: "#9ca3af",
        marginTop: 2,
    },
    roleCard: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
    },
    roleIconContainer: {
        width: 40,
        height: 40,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
    },
    roleInfo: {
        flex: 1,
        marginLeft: 12,
    },
    roleEventTitle: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    roleDetails: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginTop: 4,
    },
    roleName: {
        fontSize: 13,
        fontWeight: "600",
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    },
    statusText: {
        fontSize: 11,
        fontWeight: "600",
    },
    cancelledBadge: {
        backgroundColor: 'rgba(239, 68, 68, 0.15)',
        borderWidth: 1,
        borderColor: '#ef4444',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 4,
    },
    cancelledBadgeText: {
        fontSize: 10,
        fontWeight: "700",
        color: "#ef4444",
        letterSpacing: 1,
    },
    cancelledDate: {
        fontSize: 12,
        color: "#757575",
    },
});
