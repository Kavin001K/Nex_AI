import React, { createContext, useContext, useEffect, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type AuthStatus = "IDLE" | "CHECKING" | "AUTHENTICATED" | "UNAUTHENTICATED";

interface AuthContextType {
    user: User | null;
    session: Session | null;
    status: AuthStatus;
    userId: string | null; // Easy access to current user ID
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
    const [user, setUser] = useState<User | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [status, setStatus] = useState<AuthStatus>("IDLE");

    useEffect(() => {
        setStatus("CHECKING");
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session);
            setUser(session?.user ?? null);
            setStatus(session ? "AUTHENTICATED" : "UNAUTHENTICATED");
        });

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setSession(session);
            setUser(session?.user ?? null);
            setStatus(session ? "AUTHENTICATED" : "UNAUTHENTICATED");
        });

        return () => subscription.unsubscribe();
    }, []);

    return (
        <AuthContext.Provider value={{ user, session, status, userId: user?.id ?? null }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuthContext = () => useContext(AuthContext);
