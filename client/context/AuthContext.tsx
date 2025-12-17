import React, { createContext, useContext, useEffect, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type AuthStatus = "IDLE" | "CHECKING" | "AUTHENTICATED" | "UNAUTHENTICATED" | "PROFILE_INCOMPLETE";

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

    // Function to refresh profile status (called after profile setup)
    const refreshProfileStatus = async () => {
        if (user?.id) {
            const isComplete = await checkProfileComplete(user.id);
            setStatus(isComplete ? "AUTHENTICATED" : "PROFILE_INCOMPLETE");
        }
    };

    // Handle auth state changes
    const handleAuthChange = async (session: Session | null) => {
        setSession(session);
        setUser(session?.user ?? null);

        if (!session) {
            setStatus("UNAUTHENTICATED");
            return;
        }

        // Check if profile is complete
        const isComplete = await checkProfileComplete(session.user.id);
        setStatus(isComplete ? "AUTHENTICATED" : "PROFILE_INCOMPLETE");
    };

    useEffect(() => {
        setStatus("CHECKING");

        // Initial session check
        supabase.auth.getSession().then(({ data: { session } }) => {
            handleAuthChange(session);
        });

        // Listen for auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
            await handleAuthChange(session);
        });

        return () => subscription.unsubscribe();
    }, []);

    return (
        <AuthContext.Provider value={{
            user,
            session,
            status,
            userId: user?.id ?? null,
            refreshProfileStatus
        }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuthContext = () => useContext(AuthContext);
