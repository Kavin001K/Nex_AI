import { useState, useEffect, useCallback } from "react";
import { Session, User, AuthError } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { makeRedirectUri } from "expo-auth-session";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Warm up the browser for faster OAuth redirects
WebBrowser.maybeCompleteAuthSession();

const JUST_SIGNED_UP_KEY = "@nex_just_signed_up";

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAuthenticated: boolean;
  isNewSignup: boolean;
}

interface AuthActions {
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signUp: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: AuthError | null }>;
  clearNewSignupFlag: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export function useAuth(): AuthState & AuthActions {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isNewSignup, setIsNewSignup] = useState(false);

  useEffect(() => {
    // 1. Check active session
    const init = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        setSession(session);
        setUser(session?.user ?? null);

        const justSignedUp = await AsyncStorage.getItem(JUST_SIGNED_UP_KEY);
        if (justSignedUp === "true") setIsNewSignup(true);
      } catch (e) {
        console.log("Auth init error:", e);
      } finally {
        setLoading(false);
      }
    };
    init();

    // 2. Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      setSession(session);
      setUser(session?.user ?? null);

      if (event === "SIGNED_OUT") {
        await AsyncStorage.removeItem(JUST_SIGNED_UP_KEY);
        setIsNewSignup(false);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // 3. Google Sign In Flow (Refactored)
  const signInWithGoogle = useCallback(async () => {
    try {
      setLoading(true);

      const redirectUrl = makeRedirectUri({
        scheme: 'nexai',
        path: 'auth/callback',
      });
      console.log("🔐 Generated Redirect URL:", redirectUrl); // Debug Log

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: true,
        },
      });

      if (error) throw error;

      if (data?.url) {
        const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);

        if (result.type === 'success' && result.url) {
          // Handle PKCE Flow (Preferred)
          const params = Linking.parse(result.url).queryParams;
          const code = params?.code?.toString();

          if (code) {
            const { error } = await supabase.auth.exchangeCodeForSession(code);
            if (error) throw error;
          } else {
            // Fallback to Implicit Flow (Url Fragment)
            const fragment = result.url.split('#')[1];
            if (fragment) {
              const urlParams = new URLSearchParams(fragment);
              const accessToken = urlParams.get('access_token');
              const refreshToken = urlParams.get('refresh_token');

              if (accessToken && refreshToken) {
                const { error: sessionError } = await supabase.auth.setSession({
                  access_token: accessToken,
                  refresh_token: refreshToken,
                });
                if (sessionError) throw sessionError;
              }
            }
          }
        }
      }
    } catch (error: any) {
      console.error("Google Sign-In Error:", error.message);
      throw error;
    } finally {
      // Don't set loading false here immediately if successful to avoid flash, 
      // but onAuthStateChange should handle it. Safe to leave or set false.
      // User code sets it false.
      setLoading(false);
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    await AsyncStorage.removeItem(JUST_SIGNED_UP_KEY);
    setIsNewSignup(false);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: Linking.createURL("/") },
    });
    if (!error) {
      await AsyncStorage.setItem(JUST_SIGNED_UP_KEY, "true");
      setIsNewSignup(true);
    }
    return { error };
  }, []);

  const signOut = useCallback(async () => {
    setLoading(true);
    await AsyncStorage.removeItem(JUST_SIGNED_UP_KEY);
    setIsNewSignup(false);
    await supabase.auth.signOut();
    setLoading(false);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: Linking.createURL("/reset-password"),
    });
    return { error };
  }, []);

  const clearNewSignupFlag = useCallback(async () => {
    await AsyncStorage.removeItem(JUST_SIGNED_UP_KEY);
    setIsNewSignup(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      setSession(data.session);
      setUser(data.session.user);
    }
  }, []);

  return {
    user,
    session,
    loading,
    isAuthenticated: !!session,
    isNewSignup,
    signIn,
    signUp,
    signInWithGoogle,
    signOut,
    resetPassword,
    clearNewSignupFlag,
    refreshProfile,
  };
}
