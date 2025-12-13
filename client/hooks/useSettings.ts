import { useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "@/lib/supabase";
import { useAuth } from "./useAuth";

// Settings interface
export interface UserSettings {
    // Notifications
    pushNotifications: boolean;
    connectionRequests: boolean;
    messages: boolean;
    eventReminders: boolean;
    weeklyDigest: boolean;

    // Privacy
    profileVisibility: "public" | "connections" | "private";
    showEmail: boolean;
    showPhone: boolean;
    requireApproval: boolean;
    showOnlineStatus: boolean;

    // Preferences
    hapticFeedback: boolean;
    soundEffects: boolean;
    darkMode: boolean;
    language: string;

    // Card Settings
    cardTheme: string;
    cardFont: string;
    showQROnCard: boolean;
    showSocialOnCard: boolean;
}

const DEFAULT_SETTINGS: UserSettings = {
    pushNotifications: true,
    connectionRequests: true,
    messages: true,
    eventReminders: true,
    weeklyDigest: false,
    profileVisibility: "connections",
    showEmail: true,
    showPhone: false,
    requireApproval: false,
    showOnlineStatus: true,
    hapticFeedback: true,
    soundEffects: true,
    darkMode: true,
    language: "en",
    cardTheme: "gradient_purple",
    cardFont: "modern",
    showQROnCard: true,
    showSocialOnCard: true,
};

const SETTINGS_KEY = "@nex_user_settings";

interface UseSettingsReturn {
    settings: UserSettings;
    isLoading: boolean;
    updateSetting: <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => Promise<void>;
    updateSettings: (updates: Partial<UserSettings>) => Promise<void>;
    resetSettings: () => Promise<void>;
    syncWithServer: () => Promise<void>;
}

export function useSettings(): UseSettingsReturn {
    const { user } = useAuth();
    const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
    const [isLoading, setIsLoading] = useState(true);

    // Load settings on mount
    useEffect(() => {
        loadSettings();
    }, [user]);

    // Load settings from AsyncStorage and sync with server
    const loadSettings = async () => {
        setIsLoading(true);
        try {
            // First load from local storage for instant access
            const localData = await AsyncStorage.getItem(SETTINGS_KEY);
            if (localData) {
                const parsed = JSON.parse(localData);
                setSettings({ ...DEFAULT_SETTINGS, ...parsed });
            }

            // Then sync with server if user is logged in
            if (user) {
                const { data, error } = await supabase
                    .from("user_settings")
                    .select("*")
                    .eq("user_id", user.id)
                    .single();

                if (data && !error) {
                    const serverSettings: Partial<UserSettings> = {
                        pushNotifications: data.push_notifications ?? DEFAULT_SETTINGS.pushNotifications,
                        connectionRequests: data.connection_requests ?? DEFAULT_SETTINGS.connectionRequests,
                        messages: data.messages ?? DEFAULT_SETTINGS.messages,
                        eventReminders: data.event_reminders ?? DEFAULT_SETTINGS.eventReminders,
                        weeklyDigest: data.weekly_digest ?? DEFAULT_SETTINGS.weeklyDigest,
                        profileVisibility: data.profile_visibility ?? DEFAULT_SETTINGS.profileVisibility,
                        showEmail: data.show_email ?? DEFAULT_SETTINGS.showEmail,
                        showPhone: data.show_phone ?? DEFAULT_SETTINGS.showPhone,
                        requireApproval: data.require_approval ?? DEFAULT_SETTINGS.requireApproval,
                        showOnlineStatus: data.show_online_status ?? DEFAULT_SETTINGS.showOnlineStatus,
                        hapticFeedback: data.haptic_feedback ?? DEFAULT_SETTINGS.hapticFeedback,
                        soundEffects: data.sound_effects ?? DEFAULT_SETTINGS.soundEffects,
                        darkMode: data.dark_mode ?? DEFAULT_SETTINGS.darkMode,
                        language: data.language ?? DEFAULT_SETTINGS.language,
                    };

                    const merged = { ...DEFAULT_SETTINGS, ...serverSettings };
                    setSettings(merged);

                    // Update local storage with server data
                    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
                }
            }
        } catch (e) {
            console.log("Error loading settings:", e);
        } finally {
            setIsLoading(false);
        }
    };

    // Update a single setting
    const updateSetting = useCallback(async <K extends keyof UserSettings>(
        key: K,
        value: UserSettings[K]
    ) => {
        try {
            const newSettings = { ...settings, [key]: value };
            setSettings(newSettings);

            // Save locally immediately for instant feedback
            await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(newSettings));

            // Sync to server in background
            if (user) {
                const dbKey = key
                    .replace(/([A-Z])/g, "_$1")
                    .toLowerCase()
                    .replace(/^_/, "");

                await supabase
                    .from("user_settings")
                    .upsert({
                        user_id: user.id,
                        [dbKey]: value,
                        updated_at: new Date().toISOString(),
                    });
            }
        } catch (e) {
            console.log("Error updating setting:", e);
        }
    }, [settings, user]);

    // Update multiple settings at once
    const updateSettings = useCallback(async (updates: Partial<UserSettings>) => {
        try {
            const newSettings = { ...settings, ...updates };
            setSettings(newSettings);

            // Save locally
            await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(newSettings));

            // Sync to server
            if (user) {
                const dbUpdates: Record<string, any> = { user_id: user.id };

                Object.entries(updates).forEach(([key, value]) => {
                    const dbKey = key
                        .replace(/([A-Z])/g, "_$1")
                        .toLowerCase()
                        .replace(/^_/, "");
                    dbUpdates[dbKey] = value;
                });

                dbUpdates.updated_at = new Date().toISOString();

                await supabase
                    .from("user_settings")
                    .upsert(dbUpdates);
            }
        } catch (e) {
            console.log("Error updating settings:", e);
        }
    }, [settings, user]);

    // Reset to defaults
    const resetSettings = useCallback(async () => {
        try {
            setSettings(DEFAULT_SETTINGS);
            await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(DEFAULT_SETTINGS));

            if (user) {
                await supabase
                    .from("user_settings")
                    .delete()
                    .eq("user_id", user.id);
            }
        } catch (e) {
            console.log("Error resetting settings:", e);
        }
    }, [user]);

    // Force sync with server
    const syncWithServer = useCallback(async () => {
        if (!user) return;

        try {
            const dbSettings: Record<string, any> = { user_id: user.id };

            Object.entries(settings).forEach(([key, value]) => {
                const dbKey = key
                    .replace(/([A-Z])/g, "_$1")
                    .toLowerCase()
                    .replace(/^_/, "");
                dbSettings[dbKey] = value;
            });

            dbSettings.updated_at = new Date().toISOString();

            await supabase
                .from("user_settings")
                .upsert(dbSettings);
        } catch (e) {
            console.log("Error syncing settings:", e);
        }
    }, [settings, user]);

    return {
        settings,
        isLoading,
        updateSetting,
        updateSettings,
        resetSettings,
        syncWithServer,
    };
}

export default useSettings;
