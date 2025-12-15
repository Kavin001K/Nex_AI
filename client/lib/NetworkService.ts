/**
 * NetworkService.ts
 *
 * DUAL-MODE CONNECTION SYSTEM & SERVICE LAYER REFACTOR
 *
 * Architecture:
 * - Strict Bidirectional Status Checks
 * - NEX-ID Integration
 * - Fail-Safe State Management
 */

import { supabase } from "@/lib/supabase";
import { ConnectionStatus, Profile, ConnectionState } from "@/types/nex";

// ============================================
// SERVICE INTERFACE
// ============================================

export interface SearchResult {
    id: string;
    nex_id: string;
    full_name: string;
    headline?: string;
    avatar_url: string | null;
    match_type: "exact_id" | "name_match" | "fuzzy";
}

export interface ConnectionResult {
    success: boolean;
    message: string;
    data?: any;
    error?: string;
    autoAccepted?: boolean;
}

// ============================================
// 1. BIDIRECTIONAL STATUS CHECK
// ============================================

/**
 * STRICTLY determines the relationship between two users.
 * Uses a purpose-built RPC for atomic verification.
 */
export async function checkConnectionStatus(
    myId: string,
    theirId: string
): Promise<ConnectionState> {
    try {
        if (!myId || !theirId) return { status: "none" };
        if (myId === theirId) return { status: "none" }; // Self-check safety

        // Use the new bidirectional RPC
        // Note: The RPC returns a table, so we destructure the data array
        const { data, error } = await supabase.rpc(
            "get_connection_status_bidirectional",
            { val_my_id: myId, val_their_id: theirId }
        );

        if (error) {
            console.error("[NetworkService:CheckStatus] RPC Error:", error);
            // Fallback to "none" allows for retry rather than blocking
            return { status: "none" };
        }

        // The RPC returns { status, direction, connection_id, request_id }
        // Since it returns a table, 'data' is an array of rows.
        const result = data && data.length > 0 ? data[0] : null;

        if (!result || result.status === 'none') {
            return { status: "none" };
        }

        if (result.status === 'connected') {
            return {
                status: "connected",
                connectionId: result.connection_id
            };
        }

        if (result.status === 'pending') {
            if (result.direction === 'sent') {
                return { status: "request_sent", requestId: result.request_id };
            }
            if (result.direction === 'received') {
                return { status: "request_received", requestId: result.request_id };
            }
        }

        return { status: "none" };

    } catch (e) {
        console.error("[NetworkService:CheckStatus] Exception:", e);
        return { status: "none" };
    }
}

// ============================================
// 2. NEX-ID SMART SEARCH
// ============================================

/**
 * Searches users by NEX-ID (Primary) or Name (Secondary).
 */
export async function searchUsers(query: string): Promise<SearchResult[]> {
    const cleanQuery = query.trim();
    if (!cleanQuery) return [];

    try {
        // STRATEGY 1: Exact NEX-ID Match (Case Insensitive)
        // STRATEGY 1: Exact NEX-ID Match (Case Insensitive)
        // If it looks like a NEX-ID (starts with NEX- or NEXIN), prioritize this.
        const upperQuery = cleanQuery.toUpperCase();
        if (upperQuery.startsWith("NEX-") || upperQuery.startsWith("NEXIN")) {
            const { data: exactMatch } = await supabase
                .from("profiles")
                .select("id, nex_id, full_name, headline, avatar_url")
                .ilike("nex_id", cleanQuery)
                .limit(1);

            if (exactMatch && exactMatch.length > 0) {
                return exactMatch.map(p => ({
                    ...p,
                    match_type: "exact_id"
                }));
            }
        }

        // STRATEGY 2: Fuzzy Name/Headline Search
        // Search full_name, company_name, or job_title
        const { data: fuzzyMatches } = await supabase
            .from("profiles")
            .select("id, nex_id, full_name, headline, avatar_url")
            .or(`full_name.ilike.%${cleanQuery}%,company_name.ilike.%${cleanQuery}%,job_title.ilike.%${cleanQuery}%`)
            .limit(20);

        return (fuzzyMatches || []).map(p => ({
            ...p,
            match_type: "fuzzy"
        })) as SearchResult[];

    } catch (e) {
        console.error("[NetworkService:Search] Error:", e);
        return [];
    }
}

// ============================================
// 3. FAIL-SAFE CONNECTION REQUEST
// ============================================

export async function sendConnectionRequest(
    targetUserId: string,
    source: string = "search"
): Promise<ConnectionResult> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Not authenticated");

        if (user.id.toLowerCase() === targetUserId.toLowerCase()) {
            return { success: false, message: "You cannot connect with yourself." };
        }

        // 1. DEFENSIVE CHECK: Verify current status again
        const currentState = await checkConnectionStatus(user.id, targetUserId);

        if (currentState.status === "connected") {
            return { success: false, message: "You are already connected!" };
        }
        if (currentState.status === "request_sent") {
            return { success: false, message: "Request already sent." };
        }
        if (currentState.status === "request_received") {
            // Auto-accept race condition logic could go here, 
            // but for now, guide the user to accept.
            return { success: false, message: "They already invited you! Check your inbox." };
        }

        // 2. Use the RPC function for atomic, constraint-safe operation
        // Map source to valid request_method values
        const validMethod = mapSourceToRequestMethod(source);

        const { data, error } = await supabase.rpc("send_connection_request", {
            target_user_id: targetUserId,
            request_method: validMethod,
            request_message: null
        });

        if (error) {
            if (error.code === '23505') { // Unique violation
                return { success: false, message: "Request already exists." };
            }
            throw error;
        }

        // The RPC returns { success, message, auto_accepted?, error? }
        if (data && data.success) {
            if (data.auto_accepted) {
                return {
                    success: true,
                    message: "You're now connected!",
                    autoAccepted: true
                };
            }
            return { success: true, message: "Invitation sent!" };
        }

        return {
            success: false,
            message: data?.error || "Failed to send request"
        };

    } catch (e: any) {
        console.error("[NetworkService:SendRequest] Error:", e);
        return { success: false, message: e.message || "Failed to send request" };
    }
}

/**
 * Maps UI source names to valid database request_method values
 * The database constraint only allows specific values
 */
function mapSourceToRequestMethod(source: string): string {
    const sourceMap: Record<string, string> = {
        'profile': 'search',
        'search': 'search',
        'qr': 'qr',
        'nfc': 'nfc',
        'event': 'search',
        'suggestions': 'search',
    };
    return sourceMap[source.toLowerCase()] || 'search';
}

// ============================================
// 4. ACCEPT / DECLINE / DISCONNECT
// ============================================

export async function acceptRequest(targetUserId: string): Promise<ConnectionResult> {
    // This ideally calls the RPC `accept_connection_request` which does the Transaction
    // Assuming the previous RPC exists or we use the logic from before.
    // I will use the robust logic from the previous file but adapted.
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Auth required");

        // Use the existing RPC if available, it's safer
        const { data, error } = await supabase.rpc("accept_connection_request", {
            requester_id: targetUserId
        });

        if (error) throw error;
        return { success: true, message: "Connected!" };

    } catch (e: any) {
        return { success: false, message: "Could not accept request." };
    }
}

export async function disconnectUser(targetUserId: string): Promise<ConnectionResult> {
    try {
        const { error } = await supabase.rpc("disconnect_user", {
            target_user_id: targetUserId
        });
        if (error) throw error;
        return { success: true, message: "Disconnected." };
    } catch (e) {
        return { success: false, message: "Failed to disconnect." };
    }
}

export async function cancelRequest(targetUserId: string): Promise<ConnectionResult> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Auth required");

        const { error } = await supabase
            .from("connection_requests")
            .delete()
            .eq("sender_id", user.id)
            .eq("receiver_id", targetUserId)
            .eq("status", "pending");

        if (error) throw error;
        return { success: true, message: "Request cancelled." };
    } catch (e) {
        return { success: false, message: "Action failed." };
    }
}

export async function getUserProfile(userId: string): Promise<Profile | null> {
    const { data } = await supabase
        .from("profiles")
        .select("*") // Select all to get nex_id
        .eq("id", userId)
        .single();
    return data;
}

// ============================================
// 5. INSTANT CONNECT (QR/NFC)
// ============================================

/**
 * Instantly connects two users (for QR scan or NFC tap).
 * Uses the RPC function for atomic operation.
 */
export async function instantConnect(
    targetUserId: string,
    method: string = "qr"
): Promise<ConnectionResult> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Not authenticated");

        // Use the instant_connect RPC
        const { data, error } = await supabase.rpc("instant_connect", {
            target_user_id: targetUserId,
            connection_method: method
        });

        if (error) throw error;

        if (data && data.success) {
            return {
                success: true,
                message: data.message,
                data: { alreadyConnected: data.already_connected }
            };
        }

        return {
            success: false,
            message: data?.error || "Connection failed"
        };

    } catch (e: any) {
        console.error("[NetworkService:InstantConnect] Error:", e);
        return { success: false, message: e.message || "Failed to connect" };
    }
}

// Re-export types for backward compatibility
export type { ConnectionStatus, ConnectionState, Profile } from "@/types/nex";

export default {
    checkConnectionStatus,
    searchUsers,
    sendConnectionRequest,
    acceptRequest,
    disconnectUser,
    cancelRequest,
    getUserProfile,
    instantConnect
};
