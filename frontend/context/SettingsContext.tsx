import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { supabase } from "@/lib/supabase";
import { useAuthContext } from "./AuthContext";
import AsyncStorage from "@react-native-async-storage/async-storage";

// ============================================
// TYPES
// ============================================

interface NotificationSettings {
  push: boolean;
  email: boolean;
  messages: boolean;
  events: boolean;
  connections: boolean;
}

interface PrivacySettings {
  profileVisibility: "public" | "connections" | "private";
}

interface PreferenceSettings {
  hapticFeedback: boolean;
  soundEffects: boolean;
  darkMode: boolean;
}

interface ThemePreferences {
  cardStyle: "modern" | "classic" | "minimal";
  cardTheme: string;
  fontStyle: "modern" | "bold" | "compact" | "elegant";
  accentColor: string;
}

interface AppSettings {
  notifications: NotificationSettings;
  privacy: PrivacySettings;
  preferences: PreferenceSettings;
}

interface SettingsContextType {
  settings: AppSettings;
  theme: ThemePreferences;
  isLoading: boolean;
  isSyncing: boolean;
  lastSyncedAt: Date | null;

  // Settings update functions
  updateNotificationSetting: (
    key: keyof NotificationSettings,
    value: boolean,
  ) => void;
  updatePrivacySetting: (key: keyof PrivacySettings, value: any) => void;
  updatePreferenceSetting: (
    key: keyof PreferenceSettings,
    value: boolean,
  ) => void;

  // Theme update functions
  updateTheme: (theme: Partial<ThemePreferences>) => void;
  setCardStyle: (style: ThemePreferences["cardStyle"]) => void;
  setCardTheme: (themeId: string) => void;
  setFontStyle: (style: ThemePreferences["fontStyle"]) => void;
  setAccentColor: (color: string) => void;

  // Sync functions
  syncSettings: () => Promise<void>;
  resetToDefaults: () => Promise<void>;
}

// ============================================
// DEFAULTS
// ============================================

const DEFAULT_SETTINGS: AppSettings = {
  notifications: {
    push: true,
    email: true,
    messages: true,
    events: true,
    connections: true,
  },
  privacy: {
    profileVisibility: "public",
  },
  preferences: {
    hapticFeedback: true,
    soundEffects: true,
    darkMode: true,
  },
};

const DEFAULT_THEME: ThemePreferences = {
  cardStyle: "modern",
  cardTheme: "midnight",
  fontStyle: "modern",
  accentColor: "#6366f1",
};

const SETTINGS_CACHE_KEY = "nex_settings_cache";
const THEME_CACHE_KEY = "nex_theme_cache";
const DEBOUNCE_DELAY = 1000; // 1 second debounce for cloud sync

// ============================================
// CONTEXT
// ============================================

const SettingsContext = createContext<SettingsContextType | undefined>(
  undefined,
);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuthContext();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [theme, setTheme] = useState<ThemePreferences>(DEFAULT_THEME);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  // Refs for debouncing & Queueing (Reliability Algorithm)
  const settingsSyncTimeout = useRef<NodeJS.Timeout | null>(null);
  const themeSyncTimeout = useRef<NodeJS.Timeout | null>(null);
  const pendingSettingsUpdate = useRef<Partial<AppSettings> | null>(null);
  const pendingThemeUpdate = useRef<Partial<ThemePreferences> | null>(null);
  const syncQueue = useRef<Array<{ type: 'settings' | 'theme', data: any, timestamp: number }>>([]);

  // ============================================
  // LOAD SETTINGS ON MOUNT / LOGIN
  // ============================================

  useEffect(() => {
    if (user) {
      loadSettings();
    } else {
      // Load from cache for logged out state
      loadFromCache();
    }

    return () => {
      // Clear any pending syncs on unmount
      if (settingsSyncTimeout.current)
        clearTimeout(settingsSyncTimeout.current);
      if (themeSyncTimeout.current) clearTimeout(themeSyncTimeout.current);
    };
  }, [user]);

  // ============================================
  // CACHE MANAGEMENT
  // ============================================

  const saveToCache = async (
    newSettings: AppSettings,
    newTheme: ThemePreferences,
  ) => {
    try {
      await AsyncStorage.setItem(
        SETTINGS_CACHE_KEY,
        JSON.stringify(newSettings),
      );
      await AsyncStorage.setItem(THEME_CACHE_KEY, JSON.stringify(newTheme));
    } catch (e) {
      console.log("Error saving settings to cache:", e);
    }
  };

  const loadFromCache = async () => {
    try {
      const cachedSettings = await AsyncStorage.getItem(SETTINGS_CACHE_KEY);
      const cachedTheme = await AsyncStorage.getItem(THEME_CACHE_KEY);

      if (cachedSettings) {
        setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(cachedSettings) });
      }
      if (cachedTheme) {
        setTheme({ ...DEFAULT_THEME, ...JSON.parse(cachedTheme) });
      }
    } catch (e) {
      console.log("Error loading settings from cache:", e);
    } finally {
      setIsLoading(false);
    }
  };

  // ============================================
  // CLOUD SYNC
  // ============================================

  const loadSettings = async () => {
    setIsLoading(true);

    try {
      // First load from cache for instant UI
      await loadFromCache();

      // Then fetch from cloud
      const { data, error } = await supabase.rpc("get_user_preferences");

      if (!error && data?.success) {
        const cloudSettings = data.settings || {};
        const cloudTheme = data.theme || {};

        // Merge with defaults to ensure all keys exist
        const mergedSettings: AppSettings = {
          notifications: {
            ...DEFAULT_SETTINGS.notifications,
            ...cloudSettings.notifications,
          },
          privacy: { ...DEFAULT_SETTINGS.privacy, ...cloudSettings.privacy },
          preferences: {
            ...DEFAULT_SETTINGS.preferences,
            ...cloudSettings.preferences,
          },
        };

        const mergedTheme: ThemePreferences = {
          ...DEFAULT_THEME,
          ...cloudTheme,
        };

        setSettings(mergedSettings);
        setTheme(mergedTheme);
        setLastSyncedAt(
          data.updated_at ? new Date(data.updated_at) : new Date(),
        );

        // Update cache
        await saveToCache(mergedSettings, mergedTheme);
      }
    } catch (e) {
      console.log("Error loading settings from cloud:", e);
    } finally {
      setIsLoading(false);
    }
  };

  const syncSettingsToCloud = useCallback(
    async (newSettings: AppSettings) => {
      if (!user) return;

      setIsSyncing(true);
      try {
        const { error } = await supabase.rpc("update_user_settings", {
          p_user_id: user.id,
          p_settings: newSettings,
        });

        if (!error) {
          setLastSyncedAt(new Date());
          await saveToCache(newSettings, theme);
        }
      } catch (e) {
        console.log("Error syncing settings to cloud:", e);
        // Add to queue on failure
        syncQueue.current.push({ type: 'settings', data: newSettings, timestamp: Date.now() });
      } finally {
        setIsSyncing(false);
      }
    },
    [user, theme],
  );

  const syncThemeToCloud = useCallback(
    async (newTheme: ThemePreferences) => {
      if (!user) return;

      setIsSyncing(true);
      try {
        // Also update card_theme in profiles for backwards compatibility
        const { error: profileError } = await supabase
          .from("profiles")
          .update({ card_theme: newTheme.cardTheme })
          .eq("id", user.id);

        const { error } = await supabase.rpc("update_theme_preferences", {
          p_user_id: user.id,
          p_theme: newTheme,
        });

        if (!error) {
          setLastSyncedAt(new Date());
          await saveToCache(settings, newTheme);
        }
      } catch (e) {
        console.log("Error syncing theme to cloud:", e);
      } finally {
        setIsSyncing(false);
      }
    },
    [user, settings],
  );

  // ============================================
  // DEBOUNCED UPDATE HELPERS
  // ============================================

  const debouncedSettingsSync = useCallback(
    (newSettings: AppSettings) => {
      // Clear existing timeout
      if (settingsSyncTimeout.current) {
        clearTimeout(settingsSyncTimeout.current);
      }

      // Store pending update
      pendingSettingsUpdate.current = newSettings;

      // Set new timeout
      settingsSyncTimeout.current = setTimeout(() => {
        if (pendingSettingsUpdate.current) {
          syncSettingsToCloud(pendingSettingsUpdate.current as AppSettings);
          pendingSettingsUpdate.current = null;
        }
      }, DEBOUNCE_DELAY);
    },
    [syncSettingsToCloud],
  );

  // ============================================
  // RELIABILITY: SYNC QUEUE PROCESSING
  // ============================================

  const processSyncQueue = useCallback(async () => {
    if (syncQueue.current.length === 0 || !user) return;

    const queueErrors: typeof syncQueue.current = [];

    // Process all queued items
    for (const item of syncQueue.current) {
      try {
        if (item.type === 'settings') {
          const { error } = await supabase.rpc("update_user_settings", {
            p_user_id: user.id,
            p_settings: item.data,
          });
          if (error) throw error;
        } else if (item.type === 'theme') {
          const { error } = await supabase.rpc("update_theme_preferences", {
            p_user_id: user.id,
            p_theme: item.data,
          });
          if (error) throw error;
        }
      } catch (e) {
        // If it fails again, keep it in queue (unless it's too old > 24h)
        if (Date.now() - item.timestamp < 24 * 60 * 60 * 1000) {
          queueErrors.push(item);
        }
      }
    }

    syncQueue.current = queueErrors;
  }, [user]);

  // Attempt to process queue when user comes online or app focuses (simulated with effect)
  useEffect(() => {
    if (user) {
      const interval = setInterval(processSyncQueue, 30000); // Check queue every 30s
      return () => clearInterval(interval);
    }
  }, [user, processSyncQueue]);


  const debouncedThemeSync = useCallback(
    (newTheme: ThemePreferences) => {
      if (themeSyncTimeout.current) {
        clearTimeout(themeSyncTimeout.current);
      }

      pendingThemeUpdate.current = newTheme;

      themeSyncTimeout.current = setTimeout(() => {
        if (pendingThemeUpdate.current) {
          syncThemeToCloud(pendingThemeUpdate.current as ThemePreferences);
          pendingThemeUpdate.current = null;
        }
      }, DEBOUNCE_DELAY);
    },
    [syncThemeToCloud],
  );

  // ============================================
  // SETTINGS UPDATE FUNCTIONS
  // ============================================

  const updateNotificationSetting = useCallback(
    (key: keyof NotificationSettings, value: boolean) => {
      setSettings((prev) => {
        const newSettings = {
          ...prev,
          notifications: { ...prev.notifications, [key]: value },
        };
        debouncedSettingsSync(newSettings);
        return newSettings;
      });
    },
    [debouncedSettingsSync],
  );

  const updatePrivacySetting = useCallback(
    (key: keyof PrivacySettings, value: any) => {
      setSettings((prev) => {
        const newSettings = {
          ...prev,
          privacy: { ...prev.privacy, [key]: value },
        };
        debouncedSettingsSync(newSettings);
        return newSettings;
      });
    },
    [debouncedSettingsSync],
  );

  const updatePreferenceSetting = useCallback(
    (key: keyof PreferenceSettings, value: boolean) => {
      setSettings((prev) => {
        const newSettings = {
          ...prev,
          preferences: { ...prev.preferences, [key]: value },
        };
        debouncedSettingsSync(newSettings);
        return newSettings;
      });
    },
    [debouncedSettingsSync],
  );

  // ============================================
  // THEME UPDATE FUNCTIONS
  // ============================================

  const updateTheme = useCallback(
    (updates: Partial<ThemePreferences>) => {
      setTheme((prev) => {
        const newTheme = { ...prev, ...updates };
        debouncedThemeSync(newTheme);
        return newTheme;
      });
    },
    [debouncedThemeSync],
  );

  const setCardStyle = useCallback(
    (style: ThemePreferences["cardStyle"]) => {
      updateTheme({ cardStyle: style });
    },
    [updateTheme],
  );

  const setCardTheme = useCallback(
    (themeId: string) => {
      updateTheme({ cardTheme: themeId });
    },
    [updateTheme],
  );

  const setFontStyle = useCallback(
    (style: ThemePreferences["fontStyle"]) => {
      updateTheme({ fontStyle: style });
    },
    [updateTheme],
  );

  const setAccentColor = useCallback(
    (color: string) => {
      updateTheme({ accentColor: color });
    },
    [updateTheme],
  );

  // ============================================
  // UTILITY FUNCTIONS
  // ============================================

  const syncSettings = useCallback(async () => {
    await loadSettings();
  }, []);

  const resetToDefaults = useCallback(async () => {
    setSettings(DEFAULT_SETTINGS);
    setTheme(DEFAULT_THEME);

    if (user) {
      await syncSettingsToCloud(DEFAULT_SETTINGS);
      await syncThemeToCloud(DEFAULT_THEME);
    }

    await saveToCache(DEFAULT_SETTINGS, DEFAULT_THEME);
  }, [user, syncSettingsToCloud, syncThemeToCloud]);

  // ============================================
  // CONTEXT VALUE
  // ============================================

  const value: SettingsContextType = {
    settings,
    theme,
    isLoading,
    isSyncing,
    lastSyncedAt,
    updateNotificationSetting,
    updatePrivacySetting,
    updatePreferenceSetting,
    updateTheme,
    setCardStyle,
    setCardTheme,
    setFontStyle,
    setAccentColor,
    syncSettings,
    resetToDefaults,
  };

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

// ============================================
// HOOK
// ============================================

export function useSettings() {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
}

// Export types
export type {
  AppSettings,
  ThemePreferences,
  NotificationSettings,
  PrivacySettings,
  PreferenceSettings,
};
