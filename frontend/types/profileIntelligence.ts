/**
 * Types for the 9 Intelligence Domains Profile System
 */

// ─── SECTION 1: Core Identity Intelligence ───
export interface IdentityIntelligence {
    display_name?: string;
    username?: string;
    tagline?: string;
    professional_title?: string;
    role_category?: string;
    short_bio?: string;
    full_bio?: string;
    location_city?: string;
    location_country?: string;
    email?: string;
    phone?: string;
}

// ─── SECTION 2: Brand Personality Intelligence ───
export interface BrandIntelligence {
    personalities?: string[];    // e.g. ["Premium", "Minimal", "Futuristic"]
    tone?: string;               // e.g. "Professional"
    archetype?: string;          // e.g. "Innovator"
    has_brand_colors?: boolean;
    brand_colors?: string[];     // HEX codes
    has_logo?: boolean;
    logo_url?: string;
}

// ─── SECTION 3: Website Purpose Intelligence ───
export interface PurposeIntelligence {
    primary_purpose?: string;    // e.g. "Portfolio"
    secondary_goals?: string[];  // e.g. ["Get clients", "Showcase projects"]
    main_cta?: string;           // e.g. "Contact me"
}

// ─── SECTION 4: Content Intelligence ───
export interface PortfolioProject {
    id?: string;
    name: string;
    description?: string;
    image_url?: string;
    project_url?: string;
    technologies?: string[];
    category?: string;
}

export interface WorkExperience {
    id?: string;
    company_name: string;
    role: string;
    duration?: string;
    description?: string;
}

export interface Education {
    id?: string;
    degree: string;
    institution: string;
    year?: string;
}

export interface SkillEntry {
    name: string;
    proficiency?: "Beginner" | "Intermediate" | "Expert";
}

// ─── SECTION 5: Services / Business Intelligence ───
export interface ServiceItem {
    id?: string;
    name: string;
    description?: string;
    price?: string;
    image_url?: string;
}

// ─── SECTION 6: Social & Authority Intelligence ───
export interface Testimonial {
    id?: string;
    client_name: string;
    testimonial_text: string;
    client_image_url?: string;
}

export interface SocialIntelligence {
    linkedin_url?: string;
    github_url?: string;
    twitter_url?: string;
    instagram_url?: string;
    youtube_url?: string;
    portfolio_url?: string;
    medium_url?: string;
}

// ─── SECTION 7: Design Preference Intelligence ───
export interface DesignIntelligence {
    preferred_style?: string;       // "Minimal" | "Modern" | "Corporate" | "Creative" | "Luxury" | "Futuristic"
    animation_level?: string;       // "None" | "Subtle" | "Medium" | "Advanced"
    layout_density?: string;        // "Spacious" | "Balanced" | "Compact"
    dark_mode_preference?: string;  // "Dark default" | "Light default" | "Both"
    font_preference?: string;       // "Modern sans-serif" | "Serif" | "Futuristic" | "AI decide"
}

// ─── SECTION 8: Functional Intelligence ───
export interface FunctionalIntelligence {
    required_sections?: string[];  // ["Hero", "About", "Projects", "Skills", ...]
    contact_form?: boolean;
    blog_required?: boolean;
    analytics_required?: boolean;
    email_notifications?: boolean;
}

// ─── SECTION 9: Domain & Deployment Intelligence ───
export interface DomainIntelligence {
    domain_preference?: string;    // "username.nexai.com" | "custom domain"
    custom_domain?: string;
    seo_keywords?: string[];
    visibility?: string;           // "Public" | "Private" | "Password protected"
}

// ─── SECTION 10: Advanced AI Optimization Intelligence ───
export interface AdvancedIntelligence {
    target_audience?: string[];     // ["Recruiters", "Clients", ...]
    industry?: string;
    competitor_websites?: string[];
    liked_websites?: string[];
    disliked_websites?: string[];
}

// ─── SECTION 11: Automation & Future Intelligence ───
export interface AutomationIntelligence {
    auto_improve?: boolean;
    auto_optimize_seo?: boolean;
    auto_update_design?: boolean;
}

// ─── Tab Config ───
export interface TabConfig {
    id: string;
    label: string;
    icon: string;
    section: number;
}

export const PROFILE_TABS: TabConfig[] = [
    { id: "identity", label: "Identity", icon: "User", section: 1 },
    { id: "brand", label: "Brand", icon: "Palette", section: 2 },
    { id: "purpose", label: "Purpose", icon: "Target", section: 3 },
    { id: "content", label: "Content", icon: "Layers", section: 4 },
    { id: "services", label: "Services", icon: "Briefcase", section: 5 },
    { id: "social", label: "Social", icon: "Share2", section: 6 },
    { id: "design", label: "Design", icon: "Paintbrush", section: 7 },
    { id: "functional", label: "Features", icon: "Settings", section: 8 },
    { id: "domain", label: "Domain", icon: "Globe", section: 9 },
    { id: "advanced", label: "AI Tuning", icon: "Sparkles", section: 10 },
    { id: "automation", label: "Auto", icon: "Zap", section: 11 },
    { id: "uploads", label: "Uploads", icon: "Upload", section: 12 },
];
