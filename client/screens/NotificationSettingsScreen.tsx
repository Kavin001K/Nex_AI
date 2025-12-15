import React, { useState, useEffect, useCallback } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    Switch,
    Platform,
    Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import {
    ArrowLeft,
    Bell,
    Calendar,
    MessageSquare,
    Users,
    Clock,
    Moon,
    Volume2,
    VolumeX,
    CheckCircle,
    AlertCircle,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { pushNotificationService, NotificationPreferences } from "@/lib/pushNotifications";

interface NotificationSettingsScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

export default function NotificationSettingsScreen({ navigation }: NotificationSettingsScreenProps) {
    const insets = useSafeAreaInsets();
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [pushEnabled, setPushEnabled] = useState(false);
    const [preferences, setPreferences] = useState<NotificationPreferences>({
        event_updates: true,
        event_reminders: true,
        event_cancellations: true,
        registration_updates: true,
        connection_requests: true,
        connection_accepted: true,
        chat_messages: true,
        reminder_hours_before: 24,
        quiet_hours_enabled: false,
        quiet_hours_start: "22:00",
        quiet_hours_end: "08:00",
    });

    useFocusEffect(
        useCallback(() => {
            loadPreferences();
        }, [])
    );

    const loadPreferences = async () => {
        setIsLoading(true);
        try {
            const token = pushNotificationService.getToken();
            setPushEnabled(!!token);

            const prefs = await pushNotificationService.getPreferences();
            if (prefs) {
                setPreferences(prefs);
            }
        } catch (error) {
            console.error("Error loading preferences:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const handleToggle = async (key: keyof NotificationPreferences, value: boolean) => {
        triggerHaptic();

        // Optimistic update
        setPreferences(prev => ({ ...prev, [key]: value }));

        // Save to server
        const success = await pushNotificationService.updatePreferences({ [key]: value });

        if (!success) {
            // Revert on failure
            setPreferences(prev => ({ ...prev, [key]: !value }));
            Alert.alert("Error", "Failed to update preference. Please try again.");
        }
    };

    const handleEnablePush = async () => {
        triggerHaptic();

        if (!pushEnabled) {
            // Try to enable
            await pushNotificationService.initialize();
            const token = pushNotificationService.getToken();
            if (token) {
                setPushEnabled(true);
                Alert.alert("Success!", "Push notifications enabled");
            } else {
                Alert.alert(
                    "Permission Required",
                    "Please enable notifications in your device settings to receive updates.",
                    [
                        { text: "OK" }
                    ]
                );
            }
        } else {
            // Disable
            await pushNotificationService.unregister();
            setPushEnabled(false);
        }
    };

    const renderSection = (
        title: string,
        icon: React.ReactNode,
        items: Array<{ key: keyof NotificationPreferences; label: string; description?: string }>
    ) => (
        <View style={styles.section}>
            <View style={styles.sectionHeader}>
                {icon}
                <ThemedText style={styles.sectionTitle}>{title}</ThemedText>
            </View>
            {items.map((item, index) => (
                <View
                    key={item.key}
                    style={[styles.settingRow, index === items.length - 1 && styles.settingRowLast]}
                >
                    <View style={styles.settingInfo}>
                        <ThemedText style={styles.settingLabel}>{item.label}</ThemedText>
                        {item.description && (
                            <ThemedText style={styles.settingDescription}>{item.description}</ThemedText>
                        )}
                    </View>
                    <Switch
                        value={preferences[item.key] as boolean}
                        onValueChange={(value) => handleToggle(item.key, value)}
                        trackColor={{ false: "#374151", true: "#6366f1" }}
                        thumbColor={preferences[item.key] ? "#FFFFFF" : "#9ca3af"}
                        disabled={!pushEnabled}
                    />
                </View>
            ))}
        </View>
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
                <ThemedText style={styles.headerTitle}>Notifications</ThemedText>
                <View style={{ width: 44 }} />
            </Animated.View>

            <ScrollView
                style={styles.content}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Master Toggle */}
                <Animated.View entering={FadeInDown.delay(100)} style={styles.masterToggle}>
                    <LinearGradient
                        colors={pushEnabled ? ["#6366f1", "#8b5cf6"] : ["#374151", "#4b5563"]}
                        style={styles.masterToggleGradient}
                    >
                        <View style={styles.masterToggleContent}>
                            <View style={styles.masterToggleIcon}>
                                {pushEnabled ? (
                                    <Bell size={28} color="#FFFFFF" />
                                ) : (
                                    <VolumeX size={28} color="#9ca3af" />
                                )}
                            </View>
                            <View style={styles.masterToggleInfo}>
                                <ThemedText style={styles.masterToggleTitle}>
                                    Push Notifications
                                </ThemedText>
                                <ThemedText style={styles.masterToggleSubtitle}>
                                    {pushEnabled ? "Enabled - You'll receive updates" : "Disabled - You won't receive any notifications"}
                                </ThemedText>
                            </View>
                        </View>
                        <Switch
                            value={pushEnabled}
                            onValueChange={handleEnablePush}
                            trackColor={{ false: "#1f2937", true: "rgba(255,255,255,0.3)" }}
                            thumbColor="#FFFFFF"
                        />
                    </LinearGradient>
                </Animated.View>

                {/* Status Banner */}
                {!pushEnabled && (
                    <Animated.View entering={FadeInDown.delay(150)} style={styles.warningBanner}>
                        <AlertCircle size={20} color="#f59e0b" />
                        <ThemedText style={styles.warningText}>
                            Enable notifications to stay updated on events, messages, and connections.
                        </ThemedText>
                    </Animated.View>
                )}

                {/* Event Notifications */}
                <Animated.View entering={FadeInDown.delay(200)}>
                    {renderSection(
                        "Events",
                        <Calendar size={20} color="#6366f1" />,
                        [
                            { key: "event_updates", label: "Event Updates", description: "Changes to event time or location" },
                            { key: "event_reminders", label: "Event Reminders", description: "Reminders before events start" },
                            { key: "event_cancellations", label: "Cancellations", description: "When events are cancelled" },
                            { key: "registration_updates", label: "Registration Updates", description: "Status of your registrations" },
                        ]
                    )}
                </Animated.View>

                {/* Social Notifications */}
                <Animated.View entering={FadeInDown.delay(300)}>
                    {renderSection(
                        "Connections",
                        <Users size={20} color="#22c55e" />,
                        [
                            { key: "connection_requests", label: "Connection Requests", description: "When someone wants to connect" },
                            { key: "connection_accepted", label: "Accepted Connections", description: "When your request is accepted" },
                        ]
                    )}
                </Animated.View>

                {/* Chat Notifications */}
                <Animated.View entering={FadeInDown.delay(400)}>
                    {renderSection(
                        "Messages",
                        <MessageSquare size={20} color="#0ea5e9" />,
                        [
                            { key: "chat_messages", label: "New Messages", description: "Direct messages from connections" },
                        ]
                    )}
                </Animated.View>

                {/* Quiet Hours */}
                <Animated.View entering={FadeInDown.delay(500)} style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Moon size={20} color="#a855f7" />
                        <ThemedText style={styles.sectionTitle}>Quiet Hours</ThemedText>
                    </View>
                    <View style={styles.settingRow}>
                        <View style={styles.settingInfo}>
                            <ThemedText style={styles.settingLabel}>Enable Quiet Hours</ThemedText>
                            <ThemedText style={styles.settingDescription}>
                                Silence notifications during set hours
                            </ThemedText>
                        </View>
                        <Switch
                            value={preferences.quiet_hours_enabled}
                            onValueChange={(value) => handleToggle("quiet_hours_enabled", value)}
                            trackColor={{ false: "#374151", true: "#a855f7" }}
                            thumbColor={preferences.quiet_hours_enabled ? "#FFFFFF" : "#9ca3af"}
                            disabled={!pushEnabled}
                        />
                    </View>
                    {preferences.quiet_hours_enabled && (
                        <View style={styles.quietHoursInfo}>
                            <Clock size={16} color="#9ca3af" />
                            <ThemedText style={styles.quietHoursText}>
                                {preferences.quiet_hours_start} - {preferences.quiet_hours_end}
                            </ThemedText>
                        </View>
                    )}
                </Animated.View>

                {/* Test Notification Button */}
                <Animated.View entering={FadeInDown.delay(600)} style={styles.testSection}>
                    <Pressable
                        style={styles.testButton}
                        onPress={async () => {
                            triggerHaptic();
                            await pushNotificationService.scheduleLocalNotification(
                                "Test Notification 🔔",
                                "This is a test notification from Nex AI",
                                { type: "test" },
                                2
                            );
                            Alert.alert("Sent!", "You'll receive a test notification in 2 seconds");
                        }}
                        disabled={!pushEnabled}
                    >
                        <Bell size={18} color={pushEnabled ? "#6366f1" : "#6b7280"} />
                        <ThemedText style={[styles.testButtonText, !pushEnabled && styles.testButtonTextDisabled]}>
                            Send Test Notification
                        </ThemedText>
                    </Pressable>
                </Animated.View>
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
    content: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },

    // Master Toggle
    masterToggle: {
        marginBottom: 16,
        borderRadius: 16,
        overflow: "hidden",
    },
    masterToggleGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: 20,
    },
    masterToggleContent: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
    },
    masterToggleIcon: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: "rgba(255, 255, 255, 0.15)",
        alignItems: "center",
        justifyContent: "center",
        marginRight: 16,
    },
    masterToggleInfo: {
        flex: 1,
    },
    masterToggleTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 4,
    },
    masterToggleSubtitle: {
        fontSize: 13,
        color: "rgba(255, 255, 255, 0.7)",
    },

    // Warning Banner
    warningBanner: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        backgroundColor: "rgba(245, 158, 11, 0.15)",
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: "rgba(245, 158, 11, 0.3)",
    },
    warningText: {
        flex: 1,
        fontSize: 13,
        color: "#f59e0b",
        lineHeight: 18,
    },

    // Sections
    section: {
        backgroundColor: "#1a1a2e",
        borderRadius: 16,
        padding: 16,
        marginBottom: 16,
    },
    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    settingRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255, 255, 255, 0.05)",
    },
    settingRowLast: {
        borderBottomWidth: 0,
    },
    settingInfo: {
        flex: 1,
        paddingRight: 16,
    },
    settingLabel: {
        fontSize: 15,
        fontWeight: "500",
        color: "#FFFFFF",
        marginBottom: 2,
    },
    settingDescription: {
        fontSize: 12,
        color: "#9ca3af",
    },

    // Quiet Hours
    quietHoursInfo: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: "rgba(255, 255, 255, 0.05)",
    },
    quietHoursText: {
        fontSize: 14,
        color: "#9ca3af",
    },

    // Test Section
    testSection: {
        marginTop: 8,
    },
    testButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        backgroundColor: "rgba(99, 102, 241, 0.1)",
        paddingVertical: 14,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.3)",
    },
    testButtonText: {
        fontSize: 15,
        fontWeight: "600",
        color: "#6366f1",
    },
    testButtonTextDisabled: {
        color: "#6b7280",
    },
});
