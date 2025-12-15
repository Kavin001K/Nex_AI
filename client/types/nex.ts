export type ConnectionStatus =
    | "none"
    | "connected"
    | "request_sent"
    | "request_received";

export interface Profile {
    id: string;
    nex_id: string; // The new human-readable ID
    full_name: string;
    headline?: string;
    bio?: string;
    avatar_url: string | null;
    cover_photo_url: string | null;
    job_title?: string;
    company_name?: string;
    city?: string;
    country?: string;
    email?: string;
    phone?: string;
    linkedin_url?: string;
    website_url?: string;
    github_url?: string;
    twitter_url?: string;
    instagram_url?: string;
    skills?: string[];
    interests?: string[];
    connection_count?: number;
    // ... any other legacy fields
}

export interface ConnectionState {
    status: ConnectionStatus;
    connectionId?: string;
    requestId?: string;
}
