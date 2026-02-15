import React, { createContext, useContext, useEffect, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import AsyncStorage from "@react-native-async-storage/async-storage";

const PROFILE_COMPLETE_KEY = "@nex_profile_complete";

type AuthStatus =
  | "IDLE"
  | "CHECKING"
  | "AUTHENTICATED"
  | "UNAUTHENTICATED"
  | "PROFILE_INCOMPLETE";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  status: AuthStatus;
  userId: string | null;
  refreshProfileStatus: () => Promise<void>; // To re-check profile after setup
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>("IDLE");

  // Check if profile is complete
  const checkProfileComplete = async (userId: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", userId)
        .maybeSingle();

      // Profile is complete if full_name exists and is not empty
      return !!(data?.full_name && data.full_name.trim().length > 0);
    } catch (e) {
      console.log("Error checking profile:", e);
      return false;
    }
  };

  // Wrapper for checkProfileComplete with timeout
  const checkProfileCompleteSafe = async (userId: string): Promise<boolean> => {
    // 5 second timeout race
    const timeoutPromise = new Promise<boolean>((resolve) => {
      setTimeout(() => {
        console.log("⚠️ Profile check timed out, defaulting to incomplete");
        resolve(false);
      }, 5000);
    });

    return Promise.race([checkProfileComplete(userId), timeoutPromise]);
  };

  // Function to refresh profile status (called after profile setup)
  const refreshProfileStatus = async () => {
    if (user?.id) {
      const isComplete = await checkProfileCompleteSafe(user.id);
      if (isComplete) {
        await AsyncStorage.setItem(PROFILE_COMPLETE_KEY, "true");
      }
      setStatus(isComplete ? "AUTHENTICATED" : "PROFILE_INCOMPLETE");
    }
  };

  // Handle auth state changes
  const handleAuthChange = async (session: Session | null) => {
    console.log("🔐 Auth Change Detected. Session:", session ? "Active" : "None");
    setSession(session);
    setUser(session?.user ?? null);

    if (!session) {
      console.log("🚫 No session, setting UNAUTHENTICATED");
      setStatus("UNAUTHENTICATED");
      await AsyncStorage.removeItem(PROFILE_COMPLETE_KEY);
      return;
    }

    // Optimistic Check - Check cache first for instant load
    const cached = await AsyncStorage.getItem(PROFILE_COMPLETE_KEY);
    if (cached === "true") {
      console.log("⚡ Optimistic Auth: Cached profile complete");
      setStatus("AUTHENTICATED");
    }

    // Check if profile is complete (Real check)
    console.log("🔍 Checking profile for user:", session.user.id);
    const isComplete = await checkProfileCompleteSafe(session.user.id);
    console.log("✅ Profile Complete Status:", isComplete);

    // Update cache
    if (isComplete) {
      await AsyncStorage.setItem(PROFILE_COMPLETE_KEY, "true");
    } else {
      await AsyncStorage.removeItem(PROFILE_COMPLETE_KEY);
    }

    setStatus(isComplete ? "AUTHENTICATED" : "PROFILE_INCOMPLETE");
  };

  useEffect(() => {
    setStatus("CHECKING");

    // Initial session check
    supabase.auth.getSession().then(({ data: { session } }) => {
      handleAuthChange(session);
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      await handleAuthChange(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        status,
        userId: user?.id ?? null,
        refreshProfileStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuthContext = () => useContext(AuthContext);
