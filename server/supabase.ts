/**
 * Server-side Supabase Client
 * 
 * This module provides a Supabase client configured with the service role key
 * for server-side operations that require admin privileges.
 * 
 * ⚠️ SECURITY WARNING: Never expose this client or its keys to the client-side!
 */

import { createClient, SupabaseClient } from "@supabase/supabase-js";

// Environment variable validation
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

// Validate required environment variables
function validateConfig() {
    const missing: string[] = [];

    if (!supabaseUrl) missing.push("SUPABASE_URL");
    if (!supabaseServiceRoleKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");

    if (missing.length > 0) {
        console.warn(
            `⚠️ Missing Supabase configuration: ${missing.join(", ")}. ` +
            `Some server features may not work correctly.`
        );
        return false;
    }
    return true;
}

// Create admin client with service role key (bypasses RLS)
let supabaseAdmin: SupabaseClient | null = null;

if (supabaseUrl && supabaseServiceRoleKey) {
    supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
        auth: {
            autoRefreshToken: false,
            persistSession: false,
        },
    });
}

// Create server-side client with anon key (respects RLS)
let supabaseServer: SupabaseClient | null = null;

if (supabaseUrl && supabaseAnonKey) {
    supabaseServer = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
            autoRefreshToken: false,
            persistSession: false,
        },
    });
}

/**
 * Get the admin Supabase client (service role - bypasses RLS)
 * Use this for admin operations like user management
 */
export function getSupabaseAdmin(): SupabaseClient {
    if (!supabaseAdmin) {
        throw new Error(
            "Supabase admin client not initialized. Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables."
        );
    }
    return supabaseAdmin;
}

/**
 * Get the server Supabase client (anon key - respects RLS)
 * Use this for operations that should respect Row Level Security
 */
export function getSupabaseServer(): SupabaseClient {
    if (!supabaseServer) {
        throw new Error(
            "Supabase server client not initialized. Check SUPABASE_URL and SUPABASE_ANON_KEY environment variables."
        );
    }
    return supabaseServer;
}

/**
 * Verify a JWT token from the client
 */
export async function verifyUserToken(token: string) {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin.auth.getUser(token);

    if (error) {
        throw new Error(`Token verification failed: ${error.message}`);
    }

    return data.user;
}

// Export configuration status
export const supabaseConfigStatus = {
    isConfigured: validateConfig(),
    hasAdminClient: !!supabaseAdmin,
    hasServerClient: !!supabaseServer,
    url: supabaseUrl || "NOT SET",
};

// Log configuration status on module load
console.log("🔧 Supabase Server Config:", {
    url: supabaseUrl ? "✓ Set" : "✗ Missing",
    serviceRoleKey: supabaseServiceRoleKey ? "✓ Set" : "✗ Missing",
    anonKey: supabaseAnonKey ? "✓ Set" : "✗ Missing",
});
