export type ConnectionStatus =
  | "none"
  | "connected"
  | "request_sent"
  | "request_received"
  | "not_connected" // Alias for "none" used in UI
  | "pending_sent" // Alias for "request_sent" used in UI
  | "pending_received"; // Alias for "request_received" used in UI

export interface Profile {
  id: string;
  nex_id: string; // The new human-readable ID
  full_name: string;
  headline?: string;
  bio?: string;
  avatar_url: string | null;
  banner_url?: string | null;
  resume_url?: string | null;
  cover_photo_url: string | null; // Keep for legacy if needed
  job_title?: string;
  professional_category?: string;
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
  intelligence_identity?: any;
  intelligence_brand?: any;
  intelligence_purpose?: any;
  intelligence_design?: any;
  intelligence_functional?: any;
  intelligence_domain?: any;
  intelligence_advanced?: any;
  intelligence_automation?: any;
}

export interface ConnectionState {
  status: ConnectionStatus;
  connectionId?: string;
  requestId?: string;
}
