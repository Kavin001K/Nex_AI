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

// Helper to check metadata validity
const isMetadataComplete = (user: User | null): boolean => {
  return user?.user_metadata?.is_profile_complete === true;
}

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>("IDLE");

  // Function to refresh profile status (called after profile setup)
  const refreshProfileStatus = async () => {
    // Force a session refresh to get updated metadata
    const { data } = await supabase.auth.refreshSession();
    if (data.session) {
      handleAuthChange(data.session);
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

    // ⚡ Optimistic Auth: Check User Metadata immediately
    // No database query required - the trigger syncs this to the JWT
    const isComplete = isMetadataComplete(session.user);

    console.log("✅ Profile Status (from Metadata):", isComplete);

    if (isComplete) {
      await AsyncStorage.setItem(PROFILE_COMPLETE_KEY, "true");
      setStatus("AUTHENTICATED");
    } else {
      await AsyncStorage.removeItem(PROFILE_COMPLETE_KEY);
      setStatus("PROFILE_INCOMPLETE");
    }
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
      // If we receive a token refresh, it might contain updated metadata
      if (_event === 'TOKEN_REFRESHED' || _event === 'SIGNED_IN') {
        handleAuthChange(session);
      } else if (_event === 'SIGNED_OUT') {
        handleAuthChange(null);
      }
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
