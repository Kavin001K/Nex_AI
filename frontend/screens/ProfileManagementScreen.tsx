import { generateBio } from "@/lib/aiUtils"; // Import utility
import React, { useState, useEffect, useCallback } from "react";
import {
    StyleSheet, View, Pressable, ScrollView, Dimensions, TextInput,
    Alert, ActivityIndicator, Switch, Platform, KeyboardAvoidingView,
} from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn, FadeInDown, FadeInRight, SlideInRight,
    useAnimatedStyle, useSharedValue, withSpring, withTiming,
    interpolateColor, Easing,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft, ArrowRight, Check, User, Briefcase, MapPin, Linkedin, Globe, Target,
    Layers, Share2, Paintbrush, Settings, Sparkles, Zap, Upload, Shield,
    Heart, Smile, Coffee, Wand2, Edit3, FolderOpen, Download, File, Image as ImageIcon,
    Fingerprint, Palette, Crosshair, Grid3X3, Cpu, RefreshCw, HelpCircle, Trash2, Plus,
    Camera, FileText, BookOpen, Mail, Phone, Eye, GraduationCap, Github, Twitter,
    Instagram, Youtube, BarChart3, Bell, Search, Building2, ExternalLink, X,
} from "lucide-react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");

// ═══════════════════════════════════════════════
// DESIGN SYSTEM — 60/30/10 Color Rule
// ═══════════════════════════════════════════════
const C = {
    // 60% — Deep Tech Navy (backgrounds, large surfaces)
    bg: "#0B1F3B",
    bgDeep: "#071629",
    bgSoft: "#0E2445",
    // 30% — Slate Blue / Steel (cards, sections, secondary)
    card: "#2E4A7D",
    cardLight: "#3A5A8F",
    cardDark: "#1E3560",
    border: "rgba(46, 74, 125, 0.4)",
    borderLight: "rgba(0, 194, 255, 0.12)",
    // 10% — Electric Blue Accent (CTA, highlights, active)
    accent: "#00C2FF",
    accentSoft: "rgba(0, 194, 255, 0.15)",
    accentGlow: "rgba(0, 194, 255, 0.25)",
    // Text hierarchy
    text: "#E8EDF5",
    textSec: "#8DA4C4",
    textMuted: "#5A7499",
    // Semantic
    success: "#34D399",
    error: "#F87171",
    warning: "#FBBF24",
    white: "#FFFFFF",
};

// ═══════════════════════════════════════════════
// TAB CONFIG — Icons only, no emojis
// ═══════════════════════════════════════════════
const TABS = [
    { id: "identity", label: "Identity", Icon: Fingerprint },
    { id: "brand", label: "Brand", Icon: Palette },
    { id: "purpose", label: "Purpose", Icon: Crosshair },
    { id: "my-works", label: "My Works", Icon: FolderOpen },
    { id: "services", label: "Services", Icon: Briefcase },
    { id: "social", label: "Social", Icon: Share2 },
    { id: "design", label: "Design", Icon: Paintbrush },
    { id: "functional", label: "Features", Icon: Grid3X3 },
    { id: "domain", label: "Domain", Icon: Globe },
    { id: "advanced", label: "AI Tuning", Icon: Cpu },
    { id: "automation", label: "Auto", Icon: RefreshCw },
    { id: "uploads", label: "Uploads", Icon: Upload },
];

// ── Predefined Options ──
const ROLE_CATEGORIES = ["Founder", "Developer", "Designer", "Student", "Freelancer", "Agency", "Business", "Other"];
const BRAND_PERSONALITIES = ["Premium", "Minimal", "Corporate", "Friendly", "Futuristic", "Bold", "Creative", "Elegant", "Technical", "Playful"];
const BRAND_TONES = ["Professional", "Casual", "Dominant", "Inspirational", "Friendly", "Luxury"];
const ARCHETYPES = ["Authority", "Creator", "Innovator", "Leader", "Visionary", "Builder", "Consultant"];
const PRIMARY_PURPOSES = ["Portfolio", "Personal Brand", "Agency Website", "Business Website", "SaaS Landing Page", "Resume Website", "Lead Generation", "Product Showcase"];
const SECONDARY_GOALS = ["Get Clients", "Get Job Offers", "Showcase Projects", "Sell Services", "Sell Products", "Build Audience", "Authority Building"];
const CTA_OPTIONS = ["Contact Me", "Book Call", "Hire Me", "View Projects", "Download Resume", "Buy Product"];
const DESIGN_STYLES = ["Minimal", "Modern", "Corporate", "Creative", "Luxury", "Futuristic"];
const ANIMATION_LEVELS = ["None", "Subtle", "Medium", "Advanced"];
const LAYOUT_DENSITIES = ["Spacious", "Balanced", "Compact"];
const DARK_MODE_OPTIONS = ["Dark Default", "Light Default", "Both"];
const FONT_OPTIONS = ["Modern Sans-Serif", "Serif", "Futuristic", "AI Decide"];
const SECTION_OPTIONS = ["Hero", "About", "Projects", "Skills", "Experience", "Services", "Testimonials", "Contact", "Blog", "Resume Download"];
const TARGET_AUDIENCES = ["Recruiters", "Clients", "Investors", "General Audience"];
const VISIBILITY_OPTIONS = ["Public", "Private", "Password Protected"];
const DOMAIN_PREFS = ["username.nexai.com", "Custom Domain"];

// ═══════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════

interface IntelligenceIdentity {
    short_bio?: string;
}

interface IntelligenceBrand {
    personalities?: string[];
    tone?: string;
    archetype?: string;
    has_brand_colors?: boolean;
    brand_colors?: string[];
    has_logo?: boolean;
}

interface IntelligencePurpose {
    primary_purpose?: string;
    secondary_goals?: string[];
    main_cta?: string;
}

interface IntelligenceDesign {
    preferred_style?: string;
    animation_level?: string;
    layout_density?: string;
    dark_mode_pref?: string;
    font_pref?: string;
}

interface IntelligenceFunctional {
    required_sections?: string[];
    contact_form?: boolean;
    blog?: boolean;
    analytics?: boolean;
    email_notifications?: boolean;
}

interface IntelligenceDomain {
    domain_pref?: string;
    custom_domain?: string;
    seo_keywords?: string[];
    visibility?: string;
}

interface IntelligenceAdvanced {
    target_audience?: string[];
    industry?: string;
    competitors?: string[];
    liked_sites?: string[];
    disliked_sites?: string[];
}

interface IntelligenceAutomation {
    auto_improve?: boolean;
    auto_seo?: boolean;
    auto_design?: boolean;
}

// ═══════════════════════════════════════════════
// REUSABLE COMPONENTS — Human-touch design
// ═══════════════════════════════════════════════

/** Selection chip with spring animation */
function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
    return (
        <Pressable onPress={onPress} style={[st.chip, selected && st.chipActive]}>
            {selected && <Check size={13} color={C.accent} style={{ marginRight: 4 }} />}
            <ThemedText style={[st.chipText, selected && st.chipTextActive]}>{label}</ThemedText>
        </Pressable>
    );
}

/** Input field with icon + optional tooltip */
function Field({ label, value, onChange, placeholder, multiline, icon, tooltip }: any) {
    const [showTip, setShowTip] = useState(false);
    const [focused, setFocused] = useState(false);
    return (
        <View style={st.fieldWrap}>
            <View style={st.fieldHeader}>
                <View style={st.fieldLabelRow}>
                    {icon}
                    <ThemedText style={st.fieldLabel}>{label}</ThemedText>
                </View>
                {tooltip && (
                    <Pressable onPress={() => setShowTip(!showTip)} hitSlop={8}>
                        <HelpCircle size={14} color={C.textMuted} />
                    </Pressable>
                )}
            </View>
            {showTip && (
                <Animated.View entering={FadeInDown.duration(200)}>
                    <ThemedText style={st.tipText}>{tooltip}</ThemedText>
                </Animated.View>
            )}
            <TextInput
                style={[st.input, multiline && st.inputMulti, focused && st.inputFocused]}
                value={value} onChangeText={onChange} placeholder={placeholder}
                placeholderTextColor={C.textMuted} multiline={multiline}
                numberOfLines={multiline ? 4 : 1}
                onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            />
        </View>
    );
}

/** Section header with icon */
function SectionHeader({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle: string }) {
    return (
        <Animated.View entering={FadeInDown.duration(400).springify()} style={st.sectionHeader}>
            <View style={st.sectionIconWrap}>{icon}</View>
            <View>
                <ThemedText style={st.sectionTitle}>{title}</ThemedText>
                <ThemedText style={st.sectionSubtitle}>{subtitle}</ThemedText>
            </View>
        </Animated.View>
    );
}

/** Toggle row with subtle animation */
function ToggleRow({ label, value, onToggle, icon }: { label: string; value: boolean; onToggle: (v: boolean) => void; icon?: React.ReactNode }) {
    return (
        <View style={st.toggleRow}>
            <View style={st.toggleLeft}>
                {icon}
                <ThemedText style={st.toggleLabel}>{label}</ThemedText>
            </View>
            <Switch
                value={value} onValueChange={onToggle}
                trackColor={{ false: C.cardDark, true: C.accentSoft }}
                thumbColor={value ? C.accent : C.textMuted}
                ios_backgroundColor={C.cardDark}
            />
        </View>
    );
}

/** List card for CRUD items */
function ListCard({ index, onRemove, children }: { index: number; onRemove: () => void; children: React.ReactNode }) {
    return (
        <Animated.View entering={FadeInDown.delay(index * 60).duration(300)} style={st.listCard}>
            <View style={st.listCardHeader}>
                <View style={st.listCardBadge}>
                    <ThemedText style={st.listCardIdx}>{index + 1}</ThemedText>
                </View>
                <Pressable onPress={onRemove} style={st.removeBtn} hitSlop={8}>
                    <Trash2 size={14} color={C.error} />
                </Pressable>
            </View>
            {children}
        </Animated.View>
    );
}

function ListInput({ value, onChange, placeholder, multiline }: any) {
    return (
        <TextInput
            style={[st.listInput, multiline && st.inputMulti]}
            value={value} onChangeText={onChange} placeholder={placeholder}
            placeholderTextColor={C.textMuted} multiline={multiline}
        />
    );
}

function AddButton({ onPress, label }: { onPress: () => void; label: string }) {
    return (
        <Pressable onPress={onPress} style={st.addBtn}>
            <Plus size={15} color={C.white} />
            <ThemedText style={st.addBtnText}>{label}</ThemedText>
        </Pressable>
    );
}

// ═══════════════════════════════════════════════
// MAIN SCREEN
// ═══════════════════════════════════════════════
export default function ProfileManagementScreen({ navigation }: { navigation: NativeStackNavigationProp<any> }) {
    const insets = useSafeAreaInsets();
    const { user, refreshProfile } = useAuth();
    const queryClient = useQueryClient();
    const [activeTab, setActiveTab] = useState("identity");
    const [saving, setSaving] = useState(false);
    const [loading, setLoading] = useState(true);
    const progress = useSharedValue(((TABS.findIndex(t => t.id === activeTab) + 1) / TABS.length));

    useEffect(() => {
        const idx = TABS.findIndex(t => t.id === activeTab);
        progress.value = withTiming((idx + 1) / TABS.length, { duration: 300 });
    }, [activeTab]);

    const progressStyle = useAnimatedStyle(() => ({
        width: `${progress.value * 100}%`
    }));

    // ── Form State ──
    const [identity, setIdentity] = useState({ display_name: "", username: "", tagline: "", professional_title: "", role_category: "", short_bio: "", full_bio: "", city: "", country: "", email: "", phone: "" });
    const [brand, setBrand] = useState({ personalities: [] as string[], tone: "", archetype: "", has_brand_colors: false, brand_colors: [""] as string[], has_logo: false });
    const [purpose, setPurpose] = useState({ primary_purpose: "", secondary_goals: [] as string[], main_cta: "" });
    const [design, setDesign] = useState({ preferred_style: "", animation_level: "", layout_density: "", dark_mode_pref: "", font_pref: "" });
    const [functional, setFunctional] = useState({ required_sections: [] as string[], contact_form: true, blog: false, analytics: true, email_notifications: true });
    const [domain, setDomain] = useState({ domain_pref: "", custom_domain: "", seo_keywords: "" as string, visibility: "Public" });
    const [advanced, setAdvanced] = useState({ target_audience: [] as string[], industry: "", competitors: "", liked_sites: "", disliked_sites: "" });
    const [automation, setAutomation] = useState({ auto_improve: true, auto_seo: true, auto_design: false });
    const [social, setSocial] = useState({ linkedin: "", github: "", twitter: "", instagram: "", youtube: "", portfolio: "", medium: "" });
    const [projects, setProjects] = useState<any[]>([]);
    const [experiences, setExperiences] = useState<any[]>([]);
    const [educations, setEducations] = useState<any[]>([]);
    const [skills, setSkills] = useState("");
    const [services, setServices] = useState<any[]>([]);
    const [testimonials, setTestimonials] = useState<any[]>([]);

    // ── Media State ──
    const [isUploading, setIsUploading] = useState(false);
    const [uploadType, setUploadType] = useState<"avatar" | "banner" | "resume" | null>(null);
    const [resumeUrl, setResumeUrl] = useState<string | null>(null);
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
    const [bannerUrl, setBannerUrl] = useState<string | null>(null);

    useEffect(() => { if (user) loadData(); }, [user]);

    const loadData = async () => {
        if (!user) return;
        try {
            const { data: p } = await supabase.from("profiles").select("*").eq("id", user.id).single();
            if (p) {
                const iid = (p.intelligence_identity as unknown as IntelligenceIdentity) || {};
                setIdentity({
                    display_name: p.full_name || "",
                    username: p.username || "",
                    tagline: p.headline || "",
                    professional_title: p.job_title || "",
                    role_category: p.professional_category || "",
                    short_bio: iid.short_bio || p.bio?.substring(0, 150) || "",
                    full_bio: p.bio || "",
                    city: p.city || "",
                    country: p.country || "",
                    email: p.email || "",
                    phone: p.phone || ""
                });
                setAvatarUrl(p.avatar_url);
                setBannerUrl(p.banner_url);
                setResumeUrl(p.resume_url);
                setSocial({ linkedin: p.linkedin_url || "", github: p.github_url || "", twitter: p.twitter_url || "", instagram: p.instagram_url || "", youtube: "", portfolio: p.website_url || "", medium: "" });
                setSkills((p.skills || []).join(", "));

                const ib = (p.intelligence_brand as unknown as IntelligenceBrand) || {};
                setBrand({ personalities: ib.personalities || [], tone: ib.tone || "", archetype: ib.archetype || "", has_brand_colors: ib.has_brand_colors || false, brand_colors: ib.brand_colors || [""], has_logo: ib.has_logo || false });

                const ip = (p.intelligence_purpose as unknown as IntelligencePurpose) || {};
                setPurpose({ primary_purpose: ip.primary_purpose || "", secondary_goals: ip.secondary_goals || [], main_cta: ip.main_cta || "" });

                const id2 = (p.intelligence_design as unknown as IntelligenceDesign) || {};
                setDesign({ preferred_style: id2.preferred_style || "", animation_level: id2.animation_level || "", layout_density: id2.layout_density || "", dark_mode_pref: id2.dark_mode_pref || "", font_pref: id2.font_pref || "" });

                const ifn = (p.intelligence_functional as unknown as IntelligenceFunctional) || {};
                setFunctional({ required_sections: ifn.required_sections || [], contact_form: ifn.contact_form ?? true, blog: ifn.blog ?? false, analytics: ifn.analytics ?? true, email_notifications: ifn.email_notifications ?? true });

                const idom = (p.intelligence_domain as unknown as IntelligenceDomain) || {};
                setDomain({ domain_pref: idom.domain_pref || "", custom_domain: idom.custom_domain || "", seo_keywords: (idom.seo_keywords || []).join(", "), visibility: idom.visibility || "Public" });

                const iadv = (p.intelligence_advanced as unknown as IntelligenceAdvanced) || {};
                setAdvanced({ target_audience: iadv.target_audience || [], industry: iadv.industry || "", competitors: (iadv.competitors || []).join(", "), liked_sites: (iadv.liked_sites || []).join(", "), disliked_sites: (iadv.disliked_sites || []).join(", ") });

                const iaut = (p.intelligence_automation as unknown as IntelligenceAutomation) || {};
                setAutomation({ auto_improve: iaut.auto_improve ?? true, auto_seo: iaut.auto_seo ?? true, auto_design: iaut.auto_design ?? false });
            }
            const { data: proj } = await supabase.from("portfolio_projects").select("*").eq("user_id", user.id).order("created_at");
            if (proj) setProjects(proj);
            const { data: exp } = await supabase.from("work_experiences").select("*").eq("user_id", user.id).order("created_at");
            if (exp) setExperiences(exp);
            const { data: edu } = await supabase.from("educations").select("*").eq("user_id", user.id).order("created_at");
            if (edu) setEducations(edu);
            const { data: srv } = await supabase.from("services").select("*").eq("user_id", user.id).order("created_at");
            if (srv) setServices(srv);
            const { data: test } = await supabase.from("testimonials").select("*").eq("user_id", user.id).order("created_at");
            if (test) setTestimonials(test);
        } catch (e) { console.log("Load error:", e); }
        finally { setLoading(false); }
    };

    // ── Media Functions ──
    const uploadMedia = async (uri: string, type: "avatar" | "banner" | "resume") => {
        if (!user) return;
        setIsUploading(true);
        setUploadType(type);
        try {
            const fileExt = uri.split('.').pop()?.toLowerCase() || (type === "resume" ? "pdf" : "jpg");
            const fileName = `${user.id}/${type}_${Date.now()}.${fileExt}`;
            const bucket = type === "avatar" || type === "banner" ? "avatars" : "resumes";

            // Read file and parse as arraybuffer
            const base64Str = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
            const arrayBuffer = decode(base64Str);

            const { error: uploadError } = await supabase.storage.from(bucket).upload(fileName, arrayBuffer, { upsert: true, contentType: type === "resume" ? "application/pdf" : `image/${fileExt}` });
            if (uploadError) throw uploadError;

            const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(fileName);
            const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

            // Update DB
            const field = type === "avatar" ? "avatar_url" : type === "banner" ? "banner_url" : "resume_url";
            await supabase.from("profiles").update({ [field]: publicUrl }).eq("id", user.id);

            // If it's an avatar, update Supabase user metadata too so the Navbar sees it immediately from the session
            if (type === "avatar") {
                await supabase.auth.updateUser({
                    data: { avatar_url: publicUrl },
                });
            }

            // Update State
            if (type === "avatar") setAvatarUrl(publicUrl);
            if (type === "banner") setBannerUrl(publicUrl);
            if (type === "resume") setResumeUrl(publicUrl);

            // Force global refresh for other screens reading the react-query data
            queryClient.invalidateQueries({ queryKey: ["profile", user.id] });

            if (refreshProfile) await refreshProfile();

            Alert.alert("Success", `${type.charAt(0).toUpperCase() + type.slice(1)} updated!`);
        } catch (e: any) {
            Alert.alert("Error", e.message);
        } finally {
            setIsUploading(false);
            setUploadType(null);
        }
    };

    const pickImage = async (type: "avatar" | "banner") => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            aspect: type === "avatar" ? [1, 1] : [3, 1],
            quality: 0.8,
        });
        if (!result.canceled) {
            uploadMedia(result.assets[0].uri, type);
        }
    };

    const pickDocument = async () => {
        const result = await DocumentPicker.getDocumentAsync({ type: "application/pdf", copyToCacheDirectory: true });
        if (!result.canceled) {
            uploadMedia(result.assets[0].uri, "resume");
        }
    };

    // ── AI Bio Generator ──
    const [generatingBio, setGeneratingBio] = useState(false);
    const generateAIBio = useCallback(async () => {
        setGeneratingBio(true);
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => { });

        // Use shared utility
        const result = await generateBio({
            display_name: identity.display_name,
            professional_title: identity.professional_title,
            role_category: identity.role_category,
            skills: skills.split(","),
            tagline: identity.tagline,
            city: identity.city,
            country: identity.country,
            personalities: brand.personalities,
            goals: [purpose.primary_purpose, ...purpose.secondary_goals]
        });

        setIdentity(prev => ({ ...prev, full_bio: result.full_bio, short_bio: result.short_bio }));
        setGeneratingBio(false);
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
    }, [identity, skills]);

    // ── Save with Optimistic Updates ──
    const updateProfileMutation = useMutation({
        mutationFn: async (profileUpdate: any) => {
            const { error } = await supabase.from("profiles").update(profileUpdate).eq("id", user!.id);
            if (error) throw error;
            return profileUpdate;
        },
        onMutate: async (newProfile) => {
            // 1. Cancel outgoing refetches
            await queryClient.cancelQueries({ queryKey: ["profile", user?.id] });

            // 2. Snapshot previous value
            const previousProfile = queryClient.getQueryData(["profile", user?.id]);

            // 3. Optimistically update to new value
            queryClient.setQueryData(["profile", user?.id], (old: any) => ({ ...old, ...newProfile }));

            return { previousProfile };
        },
        onError: (err, newProfile, context) => {
            // 4. Rollback on error
            if (context?.previousProfile) {
                queryClient.setQueryData(["profile", user?.id], context.previousProfile);
            }
            Alert.alert("Error", "Failed to save profile.");
        },
        onSettled: () => {
            // 5. Always refetch after error or success
            queryClient.invalidateQueries({ queryKey: ["profile", user?.id] });
        },
    });

    const handleSave = async () => {
        if (!user) return;
        setSaving(true);
        try {
            const profileUpdate = {
                full_name: identity.display_name.trim() || undefined,
                headline: identity.tagline.trim() || null,
                bio: identity.full_bio.trim() || null,
                intelligence_identity: {
                    short_bio: identity.short_bio.trim() || null,
                },
                job_title: identity.professional_title.trim() || null,
                professional_category: identity.role_category || null,
                city: identity.city.trim() || null,
                country: identity.country.trim() || null,
                email: identity.email.trim() || null,
                phone: identity.phone.trim() || null,
                linkedin_url: social.linkedin.trim() || null,
                github_url: social.github.trim() || null,
                twitter_url: social.twitter.trim() || null,
                instagram_url: social.instagram.trim() || null,
                website_url: social.portfolio.trim() || null,
                skills: skills.split(",").map(s => s.trim()).filter(Boolean),
                intelligence_brand: brand,
                intelligence_purpose: purpose,
                intelligence_design: design,
                intelligence_functional: functional,
                intelligence_domain: { ...domain, seo_keywords: domain.seo_keywords.split(",").map(s => s.trim()).filter(Boolean) },
                intelligence_advanced: { ...advanced, competitors: advanced.competitors.split(",").map(s => s.trim()).filter(Boolean), liked_sites: advanced.liked_sites.split(",").map(s => s.trim()).filter(Boolean), disliked_sites: advanced.disliked_sites.split(",").map(s => s.trim()).filter(Boolean) },
                intelligence_automation: automation,
                updated_at: new Date().toISOString(),
            };

            await updateProfileMutation.mutateAsync(profileUpdate);

            if (refreshProfile) await refreshProfile();
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Alert.alert(
                "Saved Successfully", 
                "Your profile intelligence has been updated.",
                [{ text: "OK", onPress: () => navigation.goBack() }]
            );
        } catch (e: any) {
            Alert.alert("Error", e.message || "Failed to save.");
        } finally { setSaving(false); }
    };

    const handleNext = async () => {
        const currentIndex = TABS.findIndex(t => t.id === activeTab);
        if (currentIndex < TABS.length - 1) {
            setActiveTab(TABS[currentIndex + 1].id);
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
        } else {
            handleSave();
        }
    };

    // ── CRUD Helpers with Debounce ──
    const debounceMap = React.useRef<{ [key: string]: NodeJS.Timeout }>({});

    const debouncedSave = useCallback((table: string, id: string, field: string, value: any) => {
        const key = `${table}-${id}-${field}`;
        if (debounceMap.current[key]) clearTimeout(debounceMap.current[key]);

        debounceMap.current[key] = setTimeout(async () => {
            try {
                const { error } = await supabase.from(table as any).update({ [field]: value }).eq("id", id);
                if (error) console.error(`Error saving ${field}:`, error);
                delete debounceMap.current[key];
            } catch (e) { console.error("Save error:", e); }
        }, 1000);
    }, []);

    const addProject = async () => { if (!user) return; const { data } = await supabase.from("portfolio_projects").insert({ user_id: user.id, name: "New Project", description: "", technologies: [] }).select().single(); if (data) setProjects(prev => [...prev, data]); await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { }); };
    const removeProject = async (id: string) => { Alert.alert("Remove Project", "This will permanently delete this project.", [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: async () => { await supabase.from("portfolio_projects").delete().eq("id", id); setProjects(prev => prev.filter(p => p.id !== id)); } }]); };
    const updateProject = (id: string, field: string, value: any) => {
        setProjects(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p));
        debouncedSave("portfolio_projects", id, field, value);
    };

    const addExperience = async () => { if (!user) return; const { data } = await supabase.from("work_experiences").insert({ user_id: user.id, company_name: "", role: "" }).select().single(); if (data) setExperiences(prev => [...prev, data]); await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { }); };
    const removeExperience = async (id: string) => { Alert.alert("Remove Experience", "This will permanently delete this entry.", [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: async () => { await supabase.from("work_experiences").delete().eq("id", id); setExperiences(prev => prev.filter(e => e.id !== id)); } }]); };
    const updateExperience = (id: string, field: string, value: any) => {
        setExperiences(prev => prev.map(e => e.id === id ? { ...e, [field]: value } : e));
        debouncedSave("work_experiences", id, field, value);
    };

    const addEducation = async () => { if (!user) return; const { data } = await supabase.from("educations").insert({ user_id: user.id, degree: "", institution: "" }).select().single(); if (data) setEducations(prev => [...prev, data]); await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { }); };
    const removeEducation = async (id: string) => { Alert.alert("Remove Education", "This will permanently delete this entry.", [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: async () => { await supabase.from("educations").delete().eq("id", id); setEducations(prev => prev.filter(e => e.id !== id)); } }]); };
    const updateEducation = (id: string, field: string, value: any) => {
        setEducations(prev => prev.map(e => e.id === id ? { ...e, [field]: value } : e));
        debouncedSave("educations", id, field, value);
    };

    const addService = async () => { if (!user) return; const { data } = await supabase.from("services").insert({ user_id: user.id, name: "" }).select().single(); if (data) setServices(prev => [...prev, data]); };
    const removeService = async (id: string) => { await supabase.from("services").delete().eq("id", id); setServices(prev => prev.filter(s => s.id !== id)); };
    const updateService = (id: string, field: string, value: any) => {
        setServices(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
        debouncedSave("services", id, field, value);
    };

    const addTestimonial = async () => { if (!user) return; const { data } = await supabase.from("testimonials").insert({ user_id: user.id, client_name: "", testimonial_text: "" }).select().single(); if (data) setTestimonials(prev => [...prev, data]); };
    const removeTestimonial = async (id: string) => { await supabase.from("testimonials").delete().eq("id", id); setTestimonials(prev => prev.filter(t => t.id !== id)); };
    // Assuming updateTestimonial logic if needed, adding placeholder or just use same pattern
    const toggleMulti = (arr: string[], val: string, setter: (v: string[]) => void) => { setter(arr.includes(val) ? arr.filter(v => v !== val) : [...arr, val]); };

    if (loading) return (
        <View style={[st.container, { justifyContent: "center", alignItems: "center" }]}>
            <LinearGradient colors={[C.bgDeep, C.bg, C.bgSoft]} style={StyleSheet.absoluteFill} />
            <View style={{ alignItems: "center", gap: 16 }}>
                <Animated.View entering={FadeIn.duration(600)} style={st.loadingPulse}>
                    <Cpu size={32} color={C.accent} />
                </Animated.View>
                <ThemedText style={{ color: C.textSec, fontSize: 14 }}>Loading your intelligence...</ThemedText>
            </View>
        </View>
    );

    // ═══════════════════════════════════════════
    // SECTION RENDERERS — Icon-based headers
    // ═══════════════════════════════════════════
    const renderIdentity = () => (
        <Animated.View entering={FadeInDown.duration(400).springify()}>
            <SectionHeader icon={<Fingerprint size={22} color={C.accent} />} title="Core Identity" subtitle="Define who you are" />

            {/* Avatar & Banner Edit */}
            <View style={{ alignItems: "center", marginBottom: 24 }}>
                <View style={{ width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: C.accent, overflow: "hidden", backgroundColor: C.cardDark }}>
                    {avatarUrl ? <Image source={{ uri: avatarUrl?.startsWith("http") ? `${avatarUrl}${avatarUrl.includes("?") ? "&" : "?"}width=200&height=200&resize=cover` : avatarUrl }} style={{ width: "100%", height: "100%" }} contentFit="cover" /> : <User size={50} color={C.textMuted} style={{ margin: 25 }} />}
                </View>
                <Pressable onPress={() => pickImage("avatar")} style={{ marginTop: -20, backgroundColor: C.accent, padding: 6, borderRadius: 20, borderWidth: 2, borderColor: C.bg }}>
                    {isUploading && uploadType === "avatar" ? <ActivityIndicator size="small" color={C.white} /> : <Camera size={14} color={C.white} />}
                </Pressable>
            </View>

            <Field label="Display Name" value={identity.display_name} onChange={(v: string) => setIdentity({ ...identity, display_name: v })} placeholder="John Doe" icon={<User size={15} color={C.accent} />} tooltip="This is your public display name" />
            <Field label="Username" value={identity.username} onChange={(v: string) => setIdentity({ ...identity, username: v })} placeholder="johndoe" icon={<Shield size={15} color={C.accent} />} tooltip="Used for your subdomain: username.nexai.com" />
            <Field label="Tagline" value={identity.tagline} onChange={(v: string) => setIdentity({ ...identity, tagline: v })} placeholder="Building the future with AI" icon={<Sparkles size={15} color={C.accent} />} />
            <Field label="Professional Title" value={identity.professional_title} onChange={(v: string) => setIdentity({ ...identity, professional_title: v })} placeholder="Software Engineer" icon={<Briefcase size={15} color={C.accent} />} />
            <ThemedText style={st.chipLabel}>Role Category</ThemedText>
            <View style={st.chipRow}>{ROLE_CATEGORIES.map(r => <Chip key={r} label={r} selected={identity.role_category === r} onPress={() => setIdentity({ ...identity, role_category: r })} />)}</View>

            {/* ── AI-Enhanced About / Bio Section ── */}
            <Animated.View entering={FadeInDown.delay(200).duration(400)} style={st.aiBioCard}>
                <LinearGradient colors={[C.accentSoft, "rgba(0, 194, 255, 0.05)"]} style={st.aiBioGradient}>
                    <View style={st.aiBioHeader}>
                        <View style={st.aiBioIconWrap}>
                            <Wand2 size={18} color={C.accent} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <ThemedText style={st.aiBioTitle}>About You</ThemedText>
                            <ThemedText style={st.aiBioSubtitle}>Your bio tells your story — let AI craft it</ThemedText>
                        </View>
                        <Pressable onPress={generateAIBio} disabled={generatingBio} style={st.aiBioBtn}>
                            {generatingBio ? <ActivityIndicator size="small" color={C.white} /> : (
                                <>
                                    <Sparkles size={13} color={C.white} />
                                    <ThemedText style={st.aibioBtnText}>Auto-Enhance</ThemedText>
                                </>
                            )}
                        </Pressable>
                    </View>
                    <Field label="Short Bio" value={identity.short_bio} onChange={(v: string) => setIdentity({ ...identity, short_bio: v })} placeholder="1-2 line bio" icon={<FileText size={15} color={C.accent} />} />
                    <Field label="Full Bio" value={identity.full_bio} onChange={(v: string) => setIdentity({ ...identity, full_bio: v })} placeholder="Tell your full story..." multiline icon={<BookOpen size={15} color={C.accent} />} />
                </LinearGradient>
            </Animated.View>

            <Field label="City" value={identity.city} onChange={(v: string) => setIdentity({ ...identity, city: v })} placeholder="San Francisco" icon={<MapPin size={15} color={C.accent} />} />
            <Field label="Country" value={identity.country} onChange={(v: string) => setIdentity({ ...identity, country: v })} placeholder="USA" icon={<Globe size={15} color={C.accent} />} />
            <Field label="Email" value={identity.email} onChange={(v: string) => setIdentity({ ...identity, email: v })} placeholder="you@email.com" icon={<Mail size={15} color={C.accent} />} />
            <Field label="Phone" value={identity.phone} onChange={(v: string) => setIdentity({ ...identity, phone: v })} placeholder="+1 234 567 890" icon={<Phone size={15} color={C.accent} />} />
        </Animated.View>
    );

    const renderBrand = () => (
        <Animated.View entering={FadeInDown.duration(400).springify()}>
            <SectionHeader icon={<Palette size={22} color={C.accent} />} title="Brand Personality" subtitle="Shape your emotional positioning" />
            <ThemedText style={st.chipLabel}>Personality Traits (multi-select)</ThemedText>
            <View style={st.chipRow}>{BRAND_PERSONALITIES.map(p => <Chip key={p} label={p} selected={brand.personalities.includes(p)} onPress={() => { const np = brand.personalities.includes(p) ? brand.personalities.filter(x => x !== p) : [...brand.personalities, p]; setBrand({ ...brand, personalities: np }); }} />)}</View>
            <ThemedText style={st.chipLabel}>Brand Tone</ThemedText>
            <View style={st.chipRow}>{BRAND_TONES.map(t => <Chip key={t} label={t} selected={brand.tone === t} onPress={() => setBrand({ ...brand, tone: t })} />)}</View>
            <ThemedText style={st.chipLabel}>Personal Archetype</ThemedText>
            <View style={st.chipRow}>{ARCHETYPES.map(a => <Chip key={a} label={a} selected={brand.archetype === a} onPress={() => setBrand({ ...brand, archetype: a })} />)}</View>
            <ToggleRow label="I have existing brand colors" value={brand.has_brand_colors} onToggle={v => setBrand({ ...brand, has_brand_colors: v })} icon={<Palette size={16} color={C.textSec} />} />
            {brand.has_brand_colors && <Field label="Brand Colors (HEX)" value={brand.brand_colors.join(", ")} onChange={(v: string) => setBrand({ ...brand, brand_colors: v.split(",").map(c => c.trim()) })} placeholder="#0B1F3B, #00C2FF" icon={<Eye size={15} color={C.accent} />} />}
        </Animated.View>
    );

    const renderPurpose = () => (
        <Animated.View entering={FadeInDown.duration(400).springify()}>
            <SectionHeader icon={<Crosshair size={22} color={C.accent} />} title="Website Purpose" subtitle="Define your conversion strategy" />
            <ThemedText style={st.chipLabel}>Primary Purpose</ThemedText>
            <View style={st.chipRow}>{PRIMARY_PURPOSES.map(p => <Chip key={p} label={p} selected={purpose.primary_purpose === p} onPress={() => setPurpose({ ...purpose, primary_purpose: p })} />)}</View>
            <ThemedText style={st.chipLabel}>Secondary Goals (multi-select)</ThemedText>
            <View style={st.chipRow}>{SECONDARY_GOALS.map(g => <Chip key={g} label={g} selected={purpose.secondary_goals.includes(g)} onPress={() => toggleMulti(purpose.secondary_goals, g, v => setPurpose({ ...purpose, secondary_goals: v }))} />)}</View>
            <ThemedText style={st.chipLabel}>Main Call-to-Action</ThemedText>
            <View style={st.chipRow}>{CTA_OPTIONS.map(c => <Chip key={c} label={c} selected={purpose.main_cta === c} onPress={() => setPurpose({ ...purpose, main_cta: c })} />)}</View>
        </Animated.View>
    );

    const renderMyWorks = () => (
        <Animated.View entering={FadeInDown.duration(400).springify()}>
            <SectionHeader icon={<FolderOpen size={22} color={C.accent} />} title="My Works" subtitle="Showcase your projects & career" />

            {/* ── Empty State ── */}
            {projects.length === 0 && experiences.length === 0 && educations.length === 0 && (
                <Animated.View entering={FadeInDown.delay(100).duration(400)} style={st.emptyWorksCard}>
                    <View style={st.emptyWorksIconWrap}>
                        <FolderOpen size={32} color={C.accent} />
                    </View>
                    <ThemedText style={st.emptyWorksTitle}>No works yet</ThemedText>
                    <ThemedText style={st.emptyWorksSub}>Start building your portfolio by adding projects, experience, or education below.</ThemedText>
                </Animated.View>
            )}

            {/* ── Projects ── */}
            <View style={st.listHeaderRow}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <View style={st.miniIconBadge}><Layers size={14} color={C.accent} /></View>
                    <ThemedText style={st.listTitle}>Projects</ThemedText>
                    <View style={st.countBadge}><ThemedText style={st.countBadgeText}>{projects.length}</ThemedText></View>
                </View>
                <AddButton onPress={addProject} label="Add Project" />
            </View>
            {projects.map((p, i) => (
                <ListCard key={p.id} index={i} onRemove={() => removeProject(p.id)}>
                    <ListInput value={p.name} onChange={(v: string) => updateProject(p.id, "name", v)} placeholder="Project name" />
                    <ListInput value={p.description || ""} onChange={(v: string) => updateProject(p.id, "description", v)} placeholder="Description" multiline />
                    <ListInput value={p.project_url || ""} onChange={(v: string) => updateProject(p.id, "project_url", v)} placeholder="Project URL" />
                    <ListInput value={(p.technologies || []).join(", ")} onChange={(v: string) => updateProject(p.id, "technologies", v.split(",").map((t: string) => t.trim()))} placeholder="Tech: React, Node..." />
                </ListCard>
            ))}

            {/* ── Experience ── */}
            <View style={st.listHeaderRow}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <View style={st.miniIconBadge}><Briefcase size={14} color={C.accent} /></View>
                    <ThemedText style={st.listTitle}>Work Experience</ThemedText>
                    <View style={st.countBadge}><ThemedText style={st.countBadgeText}>{experiences.length}</ThemedText></View>
                </View>
                <AddButton onPress={addExperience} label="Add" />
            </View>
            {experiences.map((e, i) => (
                <ListCard key={e.id} index={i} onRemove={() => removeExperience(e.id)}>
                    <ListInput value={e.company_name} onChange={(v: string) => updateExperience(e.id, "company_name", v)} placeholder="Company" />
                    <ListInput value={e.role} onChange={(v: string) => updateExperience(e.id, "role", v)} placeholder="Role" />
                    <ListInput value={e.duration || ""} onChange={(v: string) => updateExperience(e.id, "duration", v)} placeholder="Duration (e.g. 2020-2023)" />
                </ListCard>
            ))}

            {/* ── Education ── */}
            <View style={st.listHeaderRow}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <View style={st.miniIconBadge}><GraduationCap size={14} color={C.accent} /></View>
                    <ThemedText style={st.listTitle}>Education</ThemedText>
                    <View style={st.countBadge}><ThemedText style={st.countBadgeText}>{educations.length}</ThemedText></View>
                </View>
                <AddButton onPress={addEducation} label="Add" />
            </View>
            {educations.map((ed, i) => (
                <ListCard key={ed.id} index={i} onRemove={() => removeEducation(ed.id)}>
                    <ListInput value={ed.degree} onChange={(v: string) => { const upd = [...educations]; upd[i] = { ...ed, degree: v }; setEducations(upd); supabase.from("educations").update({ degree: v }).eq("id", ed.id); }} placeholder="Degree" />
                    <ListInput value={ed.institution} onChange={(v: string) => { const upd = [...educations]; upd[i] = { ...ed, institution: v }; setEducations(upd); supabase.from("educations").update({ institution: v }).eq("id", ed.id); }} placeholder="Institution" />
                </ListCard>
            ))}

            {/* Skills / Tags — HIDDEN per user request */}
        </Animated.View>
    );

    const renderServices = () => (
        <Animated.View entering={FadeInDown.duration(400).springify()}>
            <SectionHeader icon={<Briefcase size={22} color={C.accent} />} title="Services" subtitle="Showcase what you offer" />
            <View style={st.listHeaderRow}><ThemedText style={st.listTitle}>Your Services</ThemedText><AddButton onPress={addService} label="Add" /></View>
            {services.map((sv, i) => (
                <ListCard key={sv.id} index={i} onRemove={() => removeService(sv.id)}>
                    <ListInput value={sv.name} onChange={(v: string) => { const u = [...services]; u[i] = { ...sv, name: v }; setServices(u); supabase.from("services").update({ name: v }).eq("id", sv.id); }} placeholder="Service name" />
                    <ListInput value={sv.description || ""} onChange={(v: string) => { const u = [...services]; u[i] = { ...sv, description: v }; setServices(u); supabase.from("services").update({ description: v }).eq("id", sv.id); }} placeholder="Description" multiline />
                    <ListInput value={sv.price || ""} onChange={(v: string) => { const u = [...services]; u[i] = { ...sv, price: v }; setServices(u); supabase.from("services").update({ price: v }).eq("id", sv.id); }} placeholder="Price (optional)" />
                </ListCard>
            ))}
        </Animated.View>
    );

    const renderSocial = () => (
        <Animated.View entering={FadeInDown.duration(400).springify()}>
            <SectionHeader icon={<Share2 size={22} color={C.accent} />} title="Social & Authority" subtitle="Build trust with links & testimonials" />
            <Field label="LinkedIn" value={social.linkedin} onChange={(v: string) => setSocial({ ...social, linkedin: v })} placeholder="linkedin.com/in/you" icon={<Linkedin size={15} color="#0077b5" />} />
            <Field label="GitHub" value={social.github} onChange={(v: string) => setSocial({ ...social, github: v })} placeholder="github.com/you" icon={<Github size={15} color={C.text} />} />
            <Field label="Twitter / X" value={social.twitter} onChange={(v: string) => setSocial({ ...social, twitter: v })} placeholder="x.com/you" icon={<Twitter size={15} color="#1DA1F2" />} />
            <Field label="Instagram" value={social.instagram} onChange={(v: string) => setSocial({ ...social, instagram: v })} placeholder="instagram.com/you" icon={<Instagram size={15} color="#E1306C" />} />
            <Field label="YouTube" value={social.youtube} onChange={(v: string) => setSocial({ ...social, youtube: v })} placeholder="youtube.com/@you" icon={<Youtube size={15} color="#FF0000" />} />
            <Field label="Portfolio" value={social.portfolio} onChange={(v: string) => setSocial({ ...social, portfolio: v })} placeholder="yoursite.com" icon={<Globe size={15} color={C.accent} />} />
            <Field label="Blog" value={social.medium} onChange={(v: string) => setSocial({ ...social, medium: v })} placeholder="medium.com/@you" icon={<BookOpen size={15} color={C.text} />} />
            {/* Testimonials */}
            <View style={st.listHeaderRow}><ThemedText style={st.listTitle}>Testimonials</ThemedText><AddButton onPress={addTestimonial} label="Add" /></View>
            {testimonials.map((t, i) => (
                <ListCard key={t.id} index={i} onRemove={() => removeTestimonial(t.id)}>
                    <ListInput value={t.client_name} onChange={(v: string) => { const u = [...testimonials]; u[i] = { ...t, client_name: v }; setTestimonials(u); supabase.from("testimonials").update({ client_name: v }).eq("id", t.id); }} placeholder="Client name" />
                    <ListInput value={t.testimonial_text} onChange={(v: string) => { const u = [...testimonials]; u[i] = { ...t, testimonial_text: v }; setTestimonials(u); supabase.from("testimonials").update({ testimonial_text: v }).eq("id", t.id); }} placeholder="What did they say?" multiline />
                </ListCard>
            ))}
        </Animated.View>
    );

    const renderDesign = () => (
        <Animated.View entering={FadeInDown.duration(400).springify()}>
            <SectionHeader icon={<Paintbrush size={22} color={C.accent} />} title="Design Preferences" subtitle="Control visual generation" />
            <ThemedText style={st.chipLabel}>Preferred Style</ThemedText>
            <View style={st.chipRow}>{DESIGN_STYLES.map(d => <Chip key={d} label={d} selected={design.preferred_style === d} onPress={() => setDesign({ ...design, preferred_style: d })} />)}</View>
            <ThemedText style={st.chipLabel}>Animation Level</ThemedText>
            <View style={st.chipRow}>{ANIMATION_LEVELS.map(a => <Chip key={a} label={a} selected={design.animation_level === a} onPress={() => setDesign({ ...design, animation_level: a })} />)}</View>
            <ThemedText style={st.chipLabel}>Layout Density</ThemedText>
            <View style={st.chipRow}>{LAYOUT_DENSITIES.map(l => <Chip key={l} label={l} selected={design.layout_density === l} onPress={() => setDesign({ ...design, layout_density: l })} />)}</View>
            <ThemedText style={st.chipLabel}>Dark Mode</ThemedText>
            <View style={st.chipRow}>{DARK_MODE_OPTIONS.map(d => <Chip key={d} label={d} selected={design.dark_mode_pref === d} onPress={() => setDesign({ ...design, dark_mode_pref: d })} />)}</View>
            <ThemedText style={st.chipLabel}>Font Preference</ThemedText>
            <View style={st.chipRow}>{FONT_OPTIONS.map(f => <Chip key={f} label={f} selected={design.font_pref === f} onPress={() => setDesign({ ...design, font_pref: f })} />)}</View>
        </Animated.View>
    );

    const renderFunctional = () => (
        <Animated.View entering={FadeInDown.duration(400).springify()}>
            <SectionHeader icon={<Grid3X3 size={22} color={C.accent} />} title="Functional Intelligence" subtitle="Choose your website features" />
            <ThemedText style={st.chipLabel}>Required Sections</ThemedText>
            <View style={st.chipRow}>{SECTION_OPTIONS.map(sec => <Chip key={sec} label={sec} selected={functional.required_sections.includes(sec)} onPress={() => toggleMulti(functional.required_sections, sec, v => setFunctional({ ...functional, required_sections: v }))} />)}</View>
            <ToggleRow label="Contact Form" value={functional.contact_form} onToggle={v => setFunctional({ ...functional, contact_form: v })} icon={<Mail size={16} color={C.textSec} />} />
            <ToggleRow label="Blog" value={functional.blog} onToggle={v => setFunctional({ ...functional, blog: v })} icon={<BookOpen size={16} color={C.textSec} />} />
            <ToggleRow label="Analytics" value={functional.analytics} onToggle={v => setFunctional({ ...functional, analytics: v })} icon={<BarChart3 size={16} color={C.textSec} />} />
            <ToggleRow label="Email Notifications" value={functional.email_notifications} onToggle={v => setFunctional({ ...functional, email_notifications: v })} icon={<Bell size={16} color={C.textSec} />} />
        </Animated.View>
    );

    const renderDomain = () => (
        <Animated.View entering={FadeInDown.duration(400).springify()}>
            <SectionHeader icon={<Globe size={22} color={C.accent} />} title="Domain & Deployment" subtitle="Configure hosting & visibility" />
            <ThemedText style={st.chipLabel}>Domain Preference</ThemedText>
            <View style={st.chipRow}>{DOMAIN_PREFS.map(d => <Chip key={d} label={d} selected={domain.domain_pref === d} onPress={() => setDomain({ ...domain, domain_pref: d })} />)}</View>
            {domain.domain_pref === "Custom Domain" && <Field label="Custom Domain" value={domain.custom_domain} onChange={(v: string) => setDomain({ ...domain, custom_domain: v })} placeholder="yourdomain.com" icon={<Globe size={15} color={C.accent} />} />}
            <Field label="SEO Keywords" value={domain.seo_keywords} onChange={(v: string) => setDomain({ ...domain, seo_keywords: v })} placeholder="keyword1, keyword2..." icon={<Search size={15} color={C.accent} />} tooltip="Comma-separated keywords" />
            <ThemedText style={st.chipLabel}>Visibility</ThemedText>
            <View style={st.chipRow}>{VISIBILITY_OPTIONS.map(v => <Chip key={v} label={v} selected={domain.visibility === v} onPress={() => setDomain({ ...domain, visibility: v })} />)}</View>
        </Animated.View>
    );

    const renderAdvanced = () => (
        <Animated.View entering={FadeInDown.duration(400).springify()}>
            <SectionHeader icon={<Cpu size={22} color={C.accent} />} title="AI Optimization" subtitle="Fine-tune the AI engine" />
            <ThemedText style={st.chipLabel}>Target Audience</ThemedText>
            <View style={st.chipRow}>{TARGET_AUDIENCES.map(a => <Chip key={a} label={a} selected={advanced.target_audience.includes(a)} onPress={() => toggleMulti(advanced.target_audience, a, v => setAdvanced({ ...advanced, target_audience: v }))} />)}</View>
            <Field label="Industry" value={advanced.industry} onChange={(v: string) => setAdvanced({ ...advanced, industry: v })} placeholder="Technology, Finance..." icon={<Building2 size={15} color={C.accent} />} />
            <Field label="Competitor Websites" value={advanced.competitors} onChange={(v: string) => setAdvanced({ ...advanced, competitors: v })} placeholder="site1.com, site2.com" icon={<ExternalLink size={15} color={C.accent} />} tooltip="Comma-separated" />
            <Field label="Websites You Like" value={advanced.liked_sites} onChange={(v: string) => setAdvanced({ ...advanced, liked_sites: v })} placeholder="inspiration.com..." icon={<Heart size={15} color={C.success} />} />
            <Field label="Websites You Dislike" value={advanced.disliked_sites} onChange={(v: string) => setAdvanced({ ...advanced, disliked_sites: v })} placeholder="avoid.com..." icon={<X size={15} color={C.error} />} />
        </Animated.View>
    );

    const renderAutomation = () => (
        <Animated.View entering={FadeInDown.duration(400).springify()}>
            <SectionHeader icon={<RefreshCw size={22} color={C.accent} />} title="Automation" subtitle="Let AI continuously evolve your site" />
            <ToggleRow label="Auto-improve website" value={automation.auto_improve} onToggle={v => setAutomation({ ...automation, auto_improve: v })} icon={<Sparkles size={16} color={C.textSec} />} />
            <ToggleRow label="Auto-optimize SEO" value={automation.auto_seo} onToggle={v => setAutomation({ ...automation, auto_seo: v })} icon={<Search size={16} color={C.textSec} />} />
            <ToggleRow label="Auto-update design" value={automation.auto_design} onToggle={v => setAutomation({ ...automation, auto_design: v })} icon={<Paintbrush size={16} color={C.textSec} />} />
        </Animated.View>
    );

    const renderUploads = () => (
        <Animated.View entering={FadeInDown.duration(400).springify()}>
            <SectionHeader icon={<Upload size={22} color={C.accent} />} title="File Uploads" subtitle="Manage your media assets" />

            {/* Resume Upload */}
            <View style={st.uploadCard}>
                <View style={st.uploadIconWrap}><FileText size={28} color={C.accent} /></View>
                <ThemedText style={st.uploadTitle}>Resume / CV</ThemedText>
                <ThemedText style={st.uploadSub}>{resumeUrl ? "Resume uploaded" : "Upload your resume (PDF)"}</ThemedText>
                <Pressable onPress={pickDocument} style={[st.addBtn, { marginTop: 12 }]}>
                    {isUploading && uploadType === "resume" ? <ActivityIndicator size="small" color={C.white} /> : <ThemedText style={st.addBtnText}>{resumeUrl ? "Replace Resume" : "Upload Resume"}</ThemedText>}
                </Pressable>
                {resumeUrl && <ThemedText style={{ color: C.success, fontSize: 12, marginTop: 8 }}>✓ File on record</ThemedText>}
            </View>

            {/* Banner Upload */}
            <View style={[st.uploadCard, { marginTop: 12 }]}>
                <View style={st.uploadIconWrap}><ImageIcon size={28} color={C.accent} /></View>
                <ThemedText style={st.uploadTitle}>Profile Banner</ThemedText>
                <ThemedText style={st.uploadSub}>Background image for your profile</ThemedText>
                <Pressable onPress={() => pickImage("banner")} style={[st.addBtn, { marginTop: 12 }]}>
                    {isUploading && uploadType === "banner" ? <ActivityIndicator size="small" color={C.white} /> : <ThemedText style={st.addBtnText}>{bannerUrl ? "Replace Banner" : "Upload Banner"}</ThemedText>}
                </Pressable>
            </View>
        </Animated.View>
    );

    const renderActiveSection = () => {
        switch (activeTab) {
            case "identity": return renderIdentity();
            case "brand": return renderBrand();
            case "purpose": return renderPurpose();
            case "my-works": return renderMyWorks();
            case "services": return renderServices();
            case "social": return renderSocial();
            case "design": return renderDesign();
            case "functional": return renderFunctional();
            case "domain": return renderDomain();
            case "advanced": return renderAdvanced();
            case "automation": return renderAutomation();
            case "uploads": return renderUploads();
            default: return renderIdentity();
        }
    };

    // ═══════════════════════════════════════════
    // RENDER
    // ═══════════════════════════════════════════
    return (
        <View style={st.container}>
            <LinearGradient colors={[C.bgDeep, C.bg, C.bgSoft]} style={StyleSheet.absoluteFill} />

            {/* ── Header ── */}
            <Animated.View entering={FadeIn.duration(300)} style={[st.header, { paddingTop: insets.top + 8 }]}>
                <Pressable onPress={() => navigation.goBack()} style={st.headerBtn}>
                    <ArrowLeft size={22} color={C.text} />
                </Pressable>
                <View style={st.headerCenter}>
                    <Cpu size={18} color={C.accent} />
                    <ThemedText style={st.headerTitle}>Profile Intelligence</ThemedText>
                </View>
                <Pressable onPress={handleSave} style={st.saveHeaderBtn} disabled={saving}>
                    {saving ? <ActivityIndicator size="small" color={C.white} /> : <Check size={20} color={C.white} />}
                </Pressable>
            </Animated.View>

            {/* ── Progress Bar ── */}
            <View style={st.progressContainer}>
                <Animated.View style={[st.progressBar, progressStyle]} />
            </View>

            {/* ── Tab Bar ── */}
            <View style={st.tabBarWrap}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.tabBarContent}>
                    {TABS.map((tab, idx) => {
                        const isActive = activeTab === tab.id;
                        return (
                            <Pressable
                                key={tab.id}
                                onPress={() => { setActiveTab(tab.id); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { }); }}
                                style={[st.tab, isActive && st.tabActive]}
                            >
                                <tab.Icon size={15} color={isActive ? C.accent : C.textMuted} />
                                <ThemedText style={[st.tabLabel, isActive && st.tabLabelActive]}>{tab.label}</ThemedText>
                                {isActive && <View style={st.tabGlow} />}
                            </Pressable>
                        );
                    })}
                </ScrollView>
            </View>

            {/* ── Content ── */}
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
                <ScrollView style={st.scrollContent} contentContainerStyle={{ paddingBottom: 120, paddingTop: 8 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                    {renderActiveSection()}
                </ScrollView>
            </KeyboardAvoidingView>

            {/* ── Floating Next / Save ── */}
            <Animated.View entering={FadeInDown.delay(300)} style={[st.floatWrap, { paddingBottom: insets.bottom + 12 }]}>
                {activeTab === TABS[TABS.length - 1].id ? (
                    <Pressable onPress={handleSave} disabled={saving}>
                        <LinearGradient colors={[C.accent, "#0099CC"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={st.floatBtn}>
                            {saving ? <ActivityIndicator size="small" color={C.white} /> : (
                                <>
                                    <Check size={18} color={C.white} />
                                    <ThemedText style={st.floatText}>Save All Changes</ThemedText>
                                </>
                            )}
                        </LinearGradient>
                    </Pressable>
                ) : (
                    <Pressable onPress={handleNext}>
                        <LinearGradient colors={[C.accent, "#0099CC"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={st.floatBtn}>
                            <ThemedText style={st.floatText}>Next Step</ThemedText>
                            <ArrowRight size={18} color={C.white} />
                        </LinearGradient>
                    </Pressable>
                )}
            </Animated.View>
        </View>
    );
}

// ═══════════════════════════════════════════════
// STYLES — 60/30/10 Color System
// ═══════════════════════════════════════════════
const st = StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },

    // Header
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: C.border },
    headerBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: C.cardDark },
    headerCenter: { flexDirection: "row", alignItems: "center", gap: 8 },
    headerTitle: { fontSize: 17, fontWeight: "700", color: C.text, letterSpacing: -0.3 },
    saveHeaderBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: C.accent },

    // Tab Bar
    tabBarWrap: { borderBottomWidth: 1, borderBottomColor: C.border },
    tabBarContent: { paddingHorizontal: 12, paddingVertical: 10, gap: 6 },
    tab: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: "transparent", backgroundColor: "transparent", position: "relative", overflow: "hidden" },
    tabActive: { backgroundColor: C.accentSoft, borderColor: C.borderLight },
    tabLabel: { fontSize: 12, fontWeight: "600", color: C.textMuted },
    tabLabelActive: { color: C.accent },
    tabGlow: { position: "absolute", bottom: 0, left: "20%", right: "20%", height: 2, backgroundColor: C.accent, borderRadius: 1 },

    // Content
    scrollContent: { flex: 1, paddingHorizontal: 16 },

    // Section Header
    sectionHeader: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 24, marginTop: 8 },
    sectionIconWrap: { width: 44, height: 44, borderRadius: 14, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.borderLight },
    sectionTitle: { fontSize: 20, fontWeight: "800", color: C.text, letterSpacing: -0.3 },
    sectionSubtitle: { fontSize: 13, color: C.textSec, marginTop: 2 },

    // Field
    fieldWrap: { marginBottom: 18 },
    fieldHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
    fieldLabelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    fieldLabel: { fontSize: 13, fontWeight: "600", color: C.textSec },
    tipText: { fontSize: 11, color: C.textMuted, marginBottom: 6, fontStyle: "italic", paddingLeft: 22 },
    input: { backgroundColor: C.cardDark, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: C.text, borderWidth: 1, borderColor: C.border },
    inputMulti: { minHeight: 88, textAlignVertical: "top" },
    inputFocused: { borderColor: C.accent, backgroundColor: C.bgSoft, shadowColor: C.accent, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.15, shadowRadius: 8 },

    // Chips
    chipLabel: { fontSize: 13, fontWeight: "600", color: C.textSec, marginBottom: 10, marginTop: 6 },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 },
    chip: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: C.border, backgroundColor: C.cardDark },
    chipActive: { backgroundColor: C.accentSoft, borderColor: C.accent },
    chipText: { fontSize: 13, color: C.textSec, fontWeight: "500" },
    chipTextActive: { color: C.accent, fontWeight: "600" },

    // Toggle
    toggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.border },
    toggleLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
    toggleLabel: { fontSize: 14, color: C.text, fontWeight: "500" },

    // List Items
    listHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 24, marginBottom: 14 },
    listTitle: { fontSize: 16, fontWeight: "700", color: C.text },
    addBtn: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: C.accent, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10 },
    addBtnText: { color: C.white, fontSize: 13, fontWeight: "600" },
    listCard: { backgroundColor: C.cardDark, borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: C.border },
    listCardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
    listCardBadge: { width: 24, height: 24, borderRadius: 8, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center" },
    listCardIdx: { fontSize: 11, color: C.accent, fontWeight: "800" },
    removeBtn: { padding: 4 },
    listInput: { backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: C.text, marginBottom: 8, borderWidth: 1, borderColor: C.border },

    // Upload
    uploadCard: { alignItems: "center", justifyContent: "center", padding: 40, backgroundColor: C.cardDark, borderRadius: 16, borderWidth: 2, borderColor: C.borderLight, borderStyle: "dashed", marginTop: 16 },
    uploadIconWrap: { width: 56, height: 56, borderRadius: 16, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center", marginBottom: 12 },
    uploadTitle: { fontSize: 15, fontWeight: "600", color: C.text },
    uploadSub: { fontSize: 12, color: C.textMuted, marginTop: 4 },

    // Floating Save
    floatWrap: { position: "absolute", bottom: 0, left: 0, right: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: "rgba(11, 31, 59, 0.95)", borderTopWidth: 1, borderTopColor: C.border },
    floatBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 52, borderRadius: 14, shadowColor: C.accent, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 12, elevation: 8 },
    floatText: { color: C.white, fontSize: 16, fontWeight: "700", letterSpacing: -0.2 },

    // Loading
    loadingPulse: { width: 64, height: 64, borderRadius: 20, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.borderLight },

    // AI Bio Card
    aiBioCard: { marginBottom: 20, borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: C.borderLight },
    aiBioGradient: { padding: 16, borderRadius: 16 },
    aiBioHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
    aiBioIconWrap: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: C.borderLight },
    aiBioTitle: { fontSize: 15, fontWeight: "700", color: C.text },
    aiBioSubtitle: { fontSize: 11, color: C.textSec, marginTop: 2 },
    aiBioBtn: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: C.accent, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, shadowColor: C.accent, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 6 },
    aibioBtnText: { color: C.white, fontSize: 11, fontWeight: "700" },

    // My Works — Empty state & badges
    emptyWorksCard: { alignItems: "center", padding: 40, backgroundColor: C.cardDark, borderRadius: 16, borderWidth: 1, borderColor: C.border, marginBottom: 20 },
    emptyWorksIconWrap: { width: 56, height: 56, borderRadius: 16, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center", marginBottom: 12, borderWidth: 1, borderColor: C.borderLight },
    emptyWorksTitle: { fontSize: 16, fontWeight: "700", color: C.text },
    emptyWorksSub: { fontSize: 12, color: C.textMuted, marginTop: 6, textAlign: "center", lineHeight: 18, paddingHorizontal: 20 },
    miniIconBadge: { width: 26, height: 26, borderRadius: 8, backgroundColor: C.accentSoft, alignItems: "center", justifyContent: "center" },
    countBadge: { minWidth: 20, height: 20, borderRadius: 6, backgroundColor: C.cardLight, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 },
    countBadgeText: { fontSize: 10, fontWeight: "800", color: C.accent },
    progressContainer: { height: 2, width: "100%", backgroundColor: "rgba(255, 255, 255, 0.05)" },
    progressBar: { height: "100%", backgroundColor: C.accent, shadowColor: C.accent, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.5, shadowRadius: 4 },
});
