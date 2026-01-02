import { useState, useEffect, useCallback } from "react";
import { Session, User, AuthError, Provider } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Warm up the browser for faster OAuth redirects on Android
WebBrowser.maybeCompleteAuthSession();

// Key to store if user just signed up
const JUST_SIGNED_UP_KEY = "@nex_just_signed_up";

interface AuthState {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isNewSignup: boolean;
}

interface AuthActions {
  signIn: (
    email: string,
    password: string,
  ) => Promise<{ error: AuthError | null }>;
  signUp: (
    email: string,
    password: string,
  ) => Promise<{ error: AuthError | null }>;
  signInWithOAuth: (provider: Provider) => Promise<{ error: AuthError | null }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: AuthError | null }>;
  clearNewSignupFlag: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

export function useAuth(): AuthState & AuthActions {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isNewSignup, setIsNewSignup] = useState(false);

  useEffect(() => {
    // Get initial session and check if new signup
    const init = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        setSession(session);
        setUser(session?.user ?? null);

        // Check if this is a new signup session
        const justSignedUp = await AsyncStorage.getItem(JUST_SIGNED_UP_KEY);
        if (justSignedUp === "true") {
          setIsNewSignup(true);
        }
      } catch (e) {
        console.log("Auth init error:", e);
      } finally {
        setIsLoading(false);
      }
    };

    init();

    // Listen for auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      setSession(session);
      setUser(session?.user ?? null);

      // If user signs out, clear the flag
      if (event === "SIGNED_OUT") {
        await AsyncStorage.removeItem(JUST_SIGNED_UP_KEY);
        setIsNewSignup(false);
      }

      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Handle deep link for OAuth callback
  useEffect(() => {
    const handleDeepLink = async (event: { url: string }) => {
      const url = event.url;
      if (url.includes("access_token") || url.includes("code")) {
        // The auth state change listener will handle the session update
        console.log("OAuth callback received");
      }
    };

    const subscription = Linking.addEventListener("url", handleDeepLink);
    return () => subscription.remove();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    // Login - NOT a new signup, clear any existing flag
    await AsyncStorage.removeItem(JUST_SIGNED_UP_KEY);
    setIsNewSignup(false);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: Linking.createURL("/"),
      },
    });

    // If signup was successful, mark as new signup
    if (!error) {
      await AsyncStorage.setItem(JUST_SIGNED_UP_KEY, "true");
      setIsNewSignup(true);
    }

    return { error };
  }, []);

  const signInWithOAuth = useCallback(async (provider: Provider) => {
    try {
      // Create the redirect URL based on platform
      let redirectUrl: string;

      if (Platform.OS === "web") {
        // For web, use the current origin
        redirectUrl =
          typeof window !== "undefined" ? window.location.origin : "";
      } else {
        // For native platforms, use the app's URL scheme
        redirectUrl = Linking.createURL("/");
      }

      if (!redirectUrl) {
        return {
          error: {
            message: "Could not determine redirect URL",
            status: 400,
          } as AuthError,
        };
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: Platform.OS !== "web",
        },
      });

      if (error) {
        return { error };
      }

      // For native platforms, open the auth URL in a browser
      if (Platform.OS !== "web" && data?.url) {
        try {
          const result = await WebBrowser.openAuthSessionAsync(
            data.url,
            redirectUrl,
            {
              showInRecents: true,
              preferEphemeralSession: false,
            },
          );

          if (result.type === "success" && result.url) {
            // Try to extract tokens from URL hash or query params
            try {
              const resultUrl = new URL(result.url);

              // Check query params first
              let accessToken = resultUrl.searchParams.get("access_token");
              let refreshToken = resultUrl.searchParams.get("refresh_token");

              // If not in query params, check hash fragment
              if (!accessToken && resultUrl.hash) {
                const hashParams = new URLSearchParams(
                  resultUrl.hash.substring(1),
                );
                accessToken = hashParams.get("access_token");
                refreshToken = hashParams.get("refresh_token");
              }

              if (accessToken && refreshToken) {
                await supabase.auth.setSession({
                  access_token: accessToken,
                  refresh_token: refreshToken,
                });

                // OAuth could be new user - check if profile exists
                const { data: session } = await supabase.auth.getSession();
                if (session?.session?.user) {
                  const { data: profile } = await supabase
                    .from("profiles")
                    .select("is_profile_complete")
                    .eq("id", session.session.user.id)
                    .single();

                  // If profile doesn't exist or is incomplete, treat as new signup
                  if (!profile || !profile.is_profile_complete) {
                    await AsyncStorage.setItem(JUST_SIGNED_UP_KEY, "true");
                    setIsNewSignup(true);
                  }
                }
              }
            } catch (urlError) {
              console.error("Error parsing OAuth callback URL:", urlError);
            }
          } else if (result.type === "cancel") {
            return {
              error: {
                message: "Sign in was cancelled",
                status: 400,
              } as AuthError,
            };
          }
        } catch (browserError) {
          console.error("Browser session error:", browserError);
          return {
            error: {
              message: "Failed to open authentication browser",
              status: 500,
            } as AuthError,
          };
        }
      }

      return { error: null };
    } catch (e: any) {
      console.error("OAuth error:", e);
      return {
        error: {
          message: e?.message || "Failed to sign in with provider",
          status: 500,
        } as AuthError,
      };
    }
  }, []);

  const signOut = useCallback(async () => {
    await AsyncStorage.removeItem(JUST_SIGNED_UP_KEY);
    setIsNewSignup(false);
    await supabase.auth.signOut();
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

  // Force refresh of profile data across the app
  // This is critical for immediate UI updates when avatar or profile changes
  const refreshProfile = useCallback(async () => {
    try {
      // Re-fetch session to ensure we have latest user data
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        setSession(data.session);
        setUser(data.session.user);
      }
    } catch (e) {
      console.log("Error refreshing profile:", e);
    }
  }, []);

  return {
    user,
    session,
    isLoading,
    isAuthenticated: !!session,
    isNewSignup,
    signIn,
    signUp,
    signInWithOAuth,
    signOut,
    resetPassword,
    clearNewSignupFlag,
    refreshProfile,
  };
}
