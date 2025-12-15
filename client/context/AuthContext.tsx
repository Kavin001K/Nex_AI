import React, { createContext, useContext, useEffect, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Define strict states to prevent "flickering"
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
    isLoading: boolean;
    signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [status, setStatus] = useState<AuthStatus>("IDLE");

    useEffect(() => {
        // Bootstrap Sequence
        const bootstrap = async () => {
            setStatus("CHECKING");

            try {
                // 1. Check Session
                const { data: { session: currentSession } } = await supabase.auth.getSession();

                if (!currentSession) {
                    setStatus("UNAUTHENTICATED");
                    return;
                }

                setSession(currentSession);
                setUser(currentSession.user);

                // 2. Check Profile Completeness (Critical Step)
                const { data: profile } = await supabase
                    .from("profiles")
                    .select("full_name, job_title")
                    .eq("id", currentSession.user.id)
                    .single();

                // If profile missing or empty name/job, force setup
                if (!profile || !profile.full_name || !profile.job_title) {
                    setStatus("PROFILE_INCOMPLETE");
                } else {
                    setStatus("AUTHENTICATED");
                }

            } catch (e) {
                console.error("Auth Bootstrap Error:", e);
                setStatus("UNAUTHENTICATED");
            }
        };

        bootstrap();

        // Realtime Listener
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setSession(session);
            setUser(session?.user ?? null);
            if (!session) setStatus("UNAUTHENTICATED");
            // Note: We don't auto-set AUTHENTICATED here to avoid bypassing profile check on login
            // The login screen should handle the navigation after sign-in
        });

        return () => subscription.unsubscribe();
    }, []);

    const signOut = async () => {
        await supabase.auth.signOut();
        setStatus("UNAUTHENTICATED");
        setUser(null);
        setSession(null);
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                session,
                status,
                isLoading: status === "IDLE" || status === "CHECKING",
                signOut
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuthContext = () => useContext(AuthContext);
