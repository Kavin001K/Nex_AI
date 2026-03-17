import React, { createContext, useContext, useEffect, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import AsyncStorage from "@react-native-async-storage/async-storage";

type AuthStatus = "IDLE" | "CHECKING" | "AUTHENTICATED" | "UNAUTHENTICATED" | "PROFILE_INCOMPLETE";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  status: AuthStatus;
  userId: string | null;
  signOut: () => Promise<void>;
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
        // 1. Check Local Storage FIRST (Instant)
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
        if (mounted) setStatus("UNAUTHENTICATED");
      }
    };

    initializeAuth();

    // 2. Listen for background updates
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

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        status,
        userId: session?.user?.id ?? null,
        signOut,
        refreshProfileStatus: async () => {
          await supabase.auth.refreshSession();
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

// Export context hook for consumers that need the raw context (backward compatibility if needed)
export const useAuthContext = () => useContext(AuthContext);
