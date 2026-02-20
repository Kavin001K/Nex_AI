import { createClient } from "@supabase/supabase-js";
import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { Database } from "@/types/supabase";

// Get credentials from Expo config (app.json extra) or environment variables
let supabaseUrl =
  Constants.expoConfig?.extra?.supabaseUrl ||
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  "";

// Fix for Android Emulator accessing localhost
if (
  Platform.OS === "android" &&
  (supabaseUrl.includes("localhost") || supabaseUrl.includes("127.0.0.1"))
) {
  console.log("🔧 Remapped Supabase URL for Android Emulator");
  supabaseUrl = supabaseUrl
    .replace("localhost", "10.0.2.2")
    .replace("127.0.0.1", "10.0.2.2");
}

const supabaseAnonKey =
  Constants.expoConfig?.extra?.supabaseAnonKey ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  "";

// Validate configuration
if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    "⚠️ Supabase credentials not configured. Please check your app.json or environment variables.",
  );
}

// Custom storage adapter for React Native using AsyncStorage
const ExpoSecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    try {
      return await AsyncStorage.getItem(key);
    } catch (error) {
      console.error("Error getting item from AsyncStorage:", error);
      return null;
    }
  },
  setItem: async (key: string, value: string): Promise<void> => {
    try {
      await AsyncStorage.setItem(key, value);
    } catch (error) {
      console.error("Error setting item in AsyncStorage:", error);
    }
  },
  removeItem: async (key: string): Promise<void> => {
    try {
      await AsyncStorage.removeItem(key);
    } catch (error) {
      console.error("Error removing item from AsyncStorage:", error);
    }
  },
};

// Create the Supabase client for client-side usage (uses anon key)
export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    // Use AsyncStorage for native, localStorage for web
    storage: Platform.OS === "web" ? undefined : ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === "web",
    // Flow type for OAuth
    flowType: "pkce",
  },
});

// Export configuration for debugging
export const supabaseConfig = {
  url: supabaseUrl,
  hasAnonKey: !!supabaseAnonKey,
  isConfigured: !!(supabaseUrl && supabaseAnonKey),
};

// Log configuration status
if (__DEV__) {
  console.log("🔧 Supabase Client Config:", {
    url: supabaseUrl ? "✓ Set" : "✗ Missing",
    anonKey: supabaseAnonKey ? "✓ Set" : "✗ Missing",
    platform: Platform.OS,
  });
}

export type Profile = Database["public"]["Tables"]["profiles"]["Row"] & {
  vibe?: string | null;
  website_html?: string | null;
  username?: string | null;
  website_url?: string | null;
};
