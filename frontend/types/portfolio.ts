// client/types/portfolio.ts

// The raw JSON structure stored in your database column "design_manifest"
export interface DesignManifest {
  headline: string;
  bio: string;
  theme: string; // e.g., "Sleek Tech: Deep Charcoal background..."
  layout: string;
  username?: string;
}

// The full database row from table "site_configs"
export interface SiteConfig {
  id: string;
  username: string;
  design_manifest: DesignManifest;
  created_at: string;
}

// The clean, usable theme object our app will actually use
export interface ParsedTheme {
  background: readonly [string, string, ...string[]]; // Tuple for LinearGradient colors
  text: string;
  accent: string;
  cardBg: string;
  isDark: boolean;
}
