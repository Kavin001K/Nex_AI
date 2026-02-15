import React, { createContext, useContext, useEffect, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import AsyncStorage from "@react-native-async-storage/async-storage";

type AuthStatus = "IDLE" | "CHECKING" | "AUTHENTICATED" | "UNAUTHENTICATED";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  status: AuthStatus;
  userId: string | null;
  signOut: () => Promise<void>;
  updateProfileStatus: (isComplete: boolean) => Promise<void>;
  refreshProfileStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>("IDLE");

  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        setStatus("CHECKING");

        // 1. Fast Path: Check Local Storage first
        const { data: { session: localSession } } = await supabase.auth.getSession();

        if (mounted) {
          if (localSession) {
            setSession(localSession);
            setStatus("AUTHENTICATED");
          } else {
            setStatus("UNAUTHENTICATED");
          }
        }
      } catch (e) {
        console.error("Auth init failed", e);
        if (mounted) setStatus("UNAUTHENTICATED");
      }
    };

    initializeAuth();

    // 2. Listen for Realtime Changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (mounted) {
        setSession(newSession);
        setStatus(newSession ? "AUTHENTICATED" : "UNAUTHENTICATED");
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setStatus("UNAUTHENTICATED");
  };

  // Helper functions to maintain interface compatibility
  const updateProfileStatus = async (isComplete: boolean) => {
    // This is now handled by database triggers, but keeping for compatibility
    if (session?.user) {
      await supabase.auth.updateUser({
        data: { is_profile_complete: isComplete }
      });
    }
  };

  const refreshProfileStatus = async () => {
    await supabase.auth.refreshSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        status,
        userId: session?.user?.id ?? null,
        signOut,
        updateProfileStatus,
        refreshProfileStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  };
  return {
    ...context,
    // maintain backward compatibility with previous useAuth hook return values
    isLoading: context.status === "CHECKING" || context.status === "IDLE",
    isAuthenticated: context.status === "AUTHENTICATED",
    clearNewSignupFlag: async () => { }, // No-op for now unless needed
  }
};

// Export context hook for consumers that need the raw context
export const useAuthContext = () => useContext(AuthContext);
