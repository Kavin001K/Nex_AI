import React, { useState, useEffect, useRef } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    Dimensions,
    Platform,
    Image,
    Share,
    Animated as RNAnimated,
    Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
    ZoomIn,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Share2,
    QrCode,
    Edit,
    MapPin,
    Building2,
    Check,
    Palette,
    X,
    Wifi,
    Smartphone,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import QRCode from "react-native-qrcode-svg";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { useNFC, createNFCContactData } from "@/hooks/useNFC";
import { NFCSharingOverlay } from "@/components/NFCSharingOverlay";

const { width } = Dimensions.get("window");

interface MyCardScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface Profile {
    id: string;
    full_name: string;
    headline: string;
    job_title: string;
    company_name: string;
    city: string;
    country: string;
    email: string;
    phone: string;
    avatar_url: string | null;
    linkedin_url: string;
    website_url: string;
    card_theme: string;
}

// Card Theme Options
const CARD_THEMES = [
    {
        id: "midnight",
        name: "Midnight",
        colors: ["#1a1a2e", "#16213e", "#0f0f23"],
        accent: "#6366f1",
        textColor: "#FFFFFF",
    },
    {
        id: "ocean",
        name: "Ocean",
        colors: ["#0c4a6e", "#075985", "#0369a1"],
        accent: "#22d3ee",
        textColor: "#FFFFFF",
    },
    {
        id: "forest",
        name: "Forest",
        colors: ["#14532d", "#166534", "#15803d"],
        accent: "#4ade80",
        textColor: "#FFFFFF",
    },
    {
        id: "sunset",
        name: "Sunset",
        colors: ["#7c2d12", "#9a3412", "#c2410c"],
        accent: "#fb923c",
        textColor: "#FFFFFF",
    },
    {
        id: "royal",
        name: "Royal",
        colors: ["#4c1d95", "#5b21b6", "#6d28d9"],
        accent: "#a78bfa",
        textColor: "#FFFFFF",
    },
    {
        id: "rose",
        name: "Rose",
        colors: ["#831843", "#9d174d", "#be185d"],
        accent: "#f472b6",
        textColor: "#FFFFFF",
    },
    {
        id: "gold",
        name: "Gold",
        colors: ["#78350f", "#92400e", "#a16207"],
        accent: "#fbbf24",
        textColor: "#FFFFFF",
    },
    {
        id: "slate",
        name: "Slate",
        colors: ["#1e293b", "#334155", "#475569"],
        accent: "#94a3b8",
        textColor: "#FFFFFF",
    },
    {
        id: "neon",
        name: "Neon",
        colors: ["#0f0f0f", "#1a1a1a", "#0a0a0a"],
        accent: "#00ff88",
        textColor: "#FFFFFF",
    },
];

// Font Style Options
const FONT_STYLES = [
    { id: "modern", name: "Modern", nameSize: 24, headlineSize: 14, weight: "600" as const },
    { id: "bold", name: "Bold", nameSize: 28, headlineSize: 16, weight: "800" as const },
    { id: "compact", name: "Compact", nameSize: 20, headlineSize: 12, weight: "500" as const },
    { id: "elegant", name: "Elegant", nameSize: 22, headlineSize: 13, weight: "400" as const },
];

// Card Layout Styles
const CARD_LAYOUTS = [
    { id: "modern", name: "Modern", description: "Centered with large avatar" },
    { id: "classic", name: "Classic", description: "Left-aligned professional" },
    { id: "minimal", name: "Minimal", description: "Clean and simple" },
];

export default function MyCardScreen({ navigation }: MyCardScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const [profile, setProfile] = useState<Profile | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isCardFlipped, setIsCardFlipped] = useState(false);
    const [showThemePicker, setShowThemePicker] = useState(false);
    const [selectedTheme, setSelectedTheme] = useState(CARD_THEMES[0]);
    const [selectedFont, setSelectedFont] = useState(FONT_STYLES[0]);
    const [showNFCOverlay, setShowNFCOverlay] = useState(false);

    // NFC Hook
    const {
        isSupported: nfcSupported,
        isEnabled: nfcEnabled,
        status: nfcStatus,
        shareViaBeam,
        checkNFCStatus
    } = useNFC();

    const flipAnim = useRef(new RNAnimated.Value(0)).current;

    useEffect(() => {
        fetchProfile();
    }, [user]);

    const fetchProfile = async () => {
        if (!user) return;

        try {
            const { data, error } = await supabase
                .from("profiles")
                .select("*")
                .eq("id", user.id)
                .maybeSingle(); // Use maybeSingle to avoid error when no profile exists

            if (data) {
                setProfile(data);
                // Load saved theme
                if (data.card_theme) {
                    const savedTheme = CARD_THEMES.find(t => t.id === data.card_theme);
                    if (savedTheme) setSelectedTheme(savedTheme);
                }
            }
            // Don't log error for missing profile - it's expected for new users
        } catch (e) {
            console.log("Error fetching profile:", e);
        } finally {
            setIsLoading(false);
        }
    };

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const flipCard = () => {
        triggerHaptic();

        RNAnimated.spring(flipAnim, {
            toValue: isCardFlipped ? 0 : 1,
            friction: 8,
            tension: 10,
            useNativeDriver: true,
        }).start();

        setIsCardFlipped(!isCardFlipped);
    };

    const selectTheme = async (theme: typeof CARD_THEMES[0]) => {
        triggerHaptic();
        setSelectedTheme(theme);

        // Save to database
        if (user) {
            await supabase
                .from("profiles")
                .update({ card_theme: theme.id })
                .eq("id", user.id);
        }
    };

    const handleShare = async () => {
        triggerHaptic();
        try {
            const profileLink = `https://nex.app/profile/${user?.id}`;

            // Create a rich share message with card info
            const shareMessage = [
                `🎴 ${profile?.full_name}'s Digital Business Card`,
                "",
                profile?.headline || profile?.job_title || "",
                profile?.company_name ? `🏢 ${profile.company_name}` : "",
                profile?.city ? `📍 ${profile.city}${profile?.country ? `, ${profile.country}` : ""}` : "",
                "",
                "━━━━━━━━━━━━━━━━━━━━━",
                "",
                "📱 Connect with me on NEX:",
                profileLink,
                "",
                "🔗 Scan the QR code in my profile to instantly connect!",
            ].filter(Boolean).join("\n");

            await Share.share({
                message: shareMessage,
                title: `${profile?.full_name}'s Digital Card`,
                url: profileLink, // iOS will use this for the share preview
            });
        } catch (e) {
            console.log("Share error:", e);
        }
    };

    const handleNFCShare = async () => {
        triggerHaptic();

        if (!nfcSupported) {
            Alert.alert(
                "NFC Not Available",
                "Your device doesn't support NFC. Use QR code sharing instead.",
                [{ text: "OK" }]
            );
            return;
        }

        if (!nfcEnabled) {
            await checkNFCStatus();
            return;
        }

        if (!user || !profile) {
            Alert.alert("Error", "Please complete your profile first.");
            return;
        }

        // Show NFC overlay
        setShowNFCOverlay(true);

        // Create contact data and start sharing
        const contactData = createNFCContactData(
            user.id,
            profile.full_name || "Anonymous",
            profile.headline || profile.job_title,
            profile.avatar_url || undefined
        );

        const success = await shareViaBeam(contactData);

        if (!success) {
            setShowNFCOverlay(false);
        }
    };

    // Card flip interpolation - Front
    const frontRotate = flipAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ["0deg", "180deg"],
    });

    const frontOpacity = flipAnim.interpolate({
        inputRange: [0, 0.5, 0.5, 1],
        outputRange: [1, 1, 0, 0],
    });

    // Card flip interpolation - Back
    const backRotate = flipAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ["180deg", "360deg"],
    });

    const backOpacity = flipAnim.interpolate({
        inputRange: [0, 0.5, 0.5, 1],
        outputRange: [0, 0, 1, 1],
    });

    const renderCardFront = () => (
        <RNAnimated.View
            style={[
                styles.cardFace,
                {
                    transform: [{ perspective: 1000 }, { rotateY: frontRotate }],
                    opacity: frontOpacity,
                },
            ]}
        >
            <LinearGradient
                colors={selectedTheme.colors as any}
                style={styles.cardGradient}
            >
                {/* Decorative patterns */}
                <View style={styles.cardPattern}>
                    <View style={[styles.patternCircle, { backgroundColor: selectedTheme.accent + "10" }]} />
                    <View style={[styles.patternCircle2, { backgroundColor: selectedTheme.accent + "08" }]} />
                </View>

                {/* Header */}
                <View style={styles.cardHeader}>
                    <View style={styles.brandContainer}>
                        <View style={[styles.brandDot, { backgroundColor: selectedTheme.accent }]} />
                        <ThemedText style={[styles.brandText, { color: selectedTheme.accent }]}>
                            NEX
                        </ThemedText>
                    </View>
                </View>

                {/* Main Content */}
                <View style={styles.cardContent}>
                    {/* Avatar - Large */}
                    <View style={styles.avatarContainer}>
                        {profile?.avatar_url ? (
                            <Image
                                source={{ uri: profile.avatar_url }}
                                style={[styles.avatar, { borderColor: selectedTheme.accent }]}
                            />
                        ) : (
                            <LinearGradient
                                colors={[selectedTheme.accent, selectedTheme.accent + "99"]}
                                style={styles.avatarPlaceholder}
                            >
                                <ThemedText style={styles.avatarText}>
                                    {profile?.full_name?.charAt(0)?.toUpperCase() || "?"}
                                </ThemedText>
                            </LinearGradient>
                        )}
                    </View>

                    {/* Info */}
                    <ThemedText
                        style={[
                            styles.cardName,
                            { fontSize: selectedFont.nameSize, color: selectedTheme.textColor },
                        ]}
                    >
                        {profile?.full_name || "Your Name"}
                    </ThemedText>
                    <ThemedText
                        style={[
                            styles.cardHeadline,
                            { fontSize: selectedFont.headlineSize, color: selectedTheme.textColor + "CC" },
                        ]}
                        numberOfLines={2}
                    >
                        {profile?.headline || profile?.job_title || "Your headline"}
                    </ThemedText>

                    {/* Details */}
                    <View style={styles.detailsContainer}>
                        {profile?.company_name && (
                            <View style={styles.detailItem}>
                                <Building2 size={14} color={selectedTheme.accent} />
                                <ThemedText style={[styles.detailText, { color: selectedTheme.textColor + "99" }]}>
                                    {profile.company_name}
                                </ThemedText>
                            </View>
                        )}
                        {(profile?.city || profile?.country) && (
                            <View style={styles.detailItem}>
                                <MapPin size={14} color={selectedTheme.accent} />
                                <ThemedText style={[styles.detailText, { color: selectedTheme.textColor + "99" }]}>
                                    {[profile.city, profile.country].filter(Boolean).join(", ")}
                                </ThemedText>
                            </View>
                        )}
                    </View>
                </View>

                {/* Footer */}
                <View style={[styles.cardFooterLine, { backgroundColor: selectedTheme.accent + "30" }]} />
                <ThemedText style={styles.tapToFlip}>Tap card to see QR code</ThemedText>
            </LinearGradient>
        </RNAnimated.View>
    );

    const renderCardBack = () => (
        <RNAnimated.View
            style={[
                styles.cardFace,
                styles.cardBack,
                {
                    transform: [{ perspective: 1000 }, { rotateY: backRotate }],
                    opacity: backOpacity,
                },
            ]}
        >
            <LinearGradient
                colors={[...selectedTheme.colors].reverse() as any}
                style={styles.cardGradient}
            >
                {/* Header */}
                <View style={styles.cardHeader}>
                    <View style={styles.brandContainer}>
                        <View style={[styles.brandDot, { backgroundColor: selectedTheme.accent }]} />
                        <ThemedText style={[styles.brandText, { color: selectedTheme.accent }]}>
                            NEX
                        </ThemedText>
                    </View>
                </View>

                {/* QR Code */}
                <View style={styles.qrSection}>
                    <View style={[styles.qrContainer, { borderColor: selectedTheme.accent + "40" }]}>
                        <QRCode
                            value={JSON.stringify({
                                type: "nex_connect",
                                version: "1.0",
                                userId: user?.id || "demo",
                                name: profile?.full_name || "Unknown",
                                timestamp: Date.now(),
                            })}
                            size={160}
                            color={selectedTheme.accent}
                            backgroundColor="transparent"
                        />
                    </View>
                    <ThemedText style={[styles.qrTitle, { color: selectedTheme.textColor }]}>
                        Scan to Connect
                    </ThemedText>
                    <ThemedText style={[styles.qrSubtitle, { color: selectedTheme.textColor + "80" }]}>
                        Share your digital card instantly
                    </ThemedText>
                </View>

                <ThemedText style={styles.tapToFlip}>Tap card to see details</ThemedText>
            </LinearGradient>
        </RNAnimated.View>
    );

    const renderThemePicker = () => (
        <Animated.View entering={FadeIn} style={styles.themePickerOverlay}>
            <BlurView intensity={80} tint="dark" style={styles.themePickerBlur}>
                <View style={styles.themePickerContent}>
                    <View style={styles.themePickerHeader}>
                        <ThemedText style={styles.themePickerTitle}>Customize Your Card</ThemedText>
                        <Pressable onPress={() => setShowThemePicker(false)} style={styles.closeButton}>
                            <X size={24} color="#FFFFFF" />
                        </Pressable>
                    </View>

                    {/* Theme Colors */}
                    <ThemedText style={styles.pickerSectionTitle}>Card Theme</ThemedText>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.themesScroll}
                    >
                        {CARD_THEMES.map((theme) => (
                            <Pressable
                                key={theme.id}
                                onPress={() => selectTheme(theme)}
                                style={styles.themeOption}
                            >
                                <LinearGradient
                                    colors={theme.colors as any}
                                    style={[
                                        styles.themePreview,
                                        selectedTheme.id === theme.id && styles.themePreviewSelected,
                                    ]}
                                >
                                    <View style={[styles.themeAccent, { backgroundColor: theme.accent }]} />
                                    {selectedTheme.id === theme.id && (
                                        <View style={styles.themeCheck}>
                                            <Check size={16} color="#FFFFFF" />
                                        </View>
                                    )}
                                </LinearGradient>
                                <ThemedText style={styles.themeName}>{theme.name}</ThemedText>
                            </Pressable>
                        ))}
                    </ScrollView>

                    {/* Font Styles */}
                    <ThemedText style={styles.pickerSectionTitle}>Text Style</ThemedText>
                    <View style={styles.fontOptions}>
                        {FONT_STYLES.map((font) => (
                            <Pressable
                                key={font.id}
                                onPress={() => {
                                    triggerHaptic();
                                    setSelectedFont(font);
                                }}
                                style={[
                                    styles.fontOption,
                                    selectedFont.id === font.id && styles.fontOptionSelected,
                                ]}
                            >
                                <ThemedText
                                    style={[
                                        styles.fontOptionText,
                                        { fontSize: font.nameSize * 0.6 },
                                        selectedFont.id === font.id && styles.fontOptionTextSelected,
                                    ]}
                                >
                                    Aa
                                </ThemedText>
                                <ThemedText style={styles.fontName}>{font.name}</ThemedText>
                            </Pressable>
                        ))}
                    </View>

                    {/* Done Button */}
                    <Pressable
                        onPress={() => setShowThemePicker(false)}
                        style={styles.doneButton}
                    >
                        <LinearGradient
                            colors={[selectedTheme.accent, selectedTheme.accent + "CC"]}
                            style={styles.doneButtonGradient}
                        >
                            <ThemedText style={styles.doneButtonText}>Done</ThemedText>
                        </LinearGradient>
                    </Pressable>
                </View>
            </BlurView>
        </Animated.View>
    );

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#0a0a1a", "#050510", "#020208"]}
                style={StyleSheet.absoluteFill}
            />

            {/* Header */}
            <Animated.View
                entering={FadeIn}
                style={[styles.header, { paddingTop: insets.top + 8 }]}
            >
                <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
                    <ArrowLeft size={24} color="#FFFFFF" />
                </Pressable>
                <ThemedText style={styles.headerTitle}>My Card</ThemedText>
                <Pressable onPress={handleShare} style={styles.shareButton}>
                    <Share2 size={22} color="#FFFFFF" />
                </Pressable>
            </Animated.View>

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Business Card */}
                <Animated.View entering={ZoomIn.delay(200)} style={styles.cardContainer}>
                    <Pressable onPress={flipCard} style={styles.cardWrapper}>
                        {renderCardFront()}
                        {renderCardBack()}
                    </Pressable>
                </Animated.View>

                {/* Action Buttons */}
                <Animated.View entering={FadeInDown.delay(400)} style={styles.actionsContainer}>
                    <Pressable
                        onPress={() => setShowThemePicker(true)}
                        style={styles.actionCard}
                    >
                        <BlurView intensity={40} tint="dark" style={styles.actionCardContent}>
                            <View style={styles.actionIconContainer}>
                                <Palette size={24} color="#a855f7" />
                            </View>
                            <View style={styles.actionTextContainer}>
                                <ThemedText style={styles.actionTitle}>Customize Theme</ThemedText>
                                <ThemedText style={styles.actionDesc}>
                                    Choose colors and fonts
                                </ThemedText>
                            </View>
                        </BlurView>
                    </Pressable>

                    <Pressable
                        onPress={() => navigation.navigate("EditProfile")}
                        style={styles.actionCard}
                    >
                        <BlurView intensity={40} tint="dark" style={styles.actionCardContent}>
                            <View style={styles.actionIconContainer}>
                                <Edit size={24} color="#22c55e" />
                            </View>
                            <View style={styles.actionTextContainer}>
                                <ThemedText style={styles.actionTitle}>Edit Profile</ThemedText>
                                <ThemedText style={styles.actionDesc}>
                                    Update your information
                                </ThemedText>
                            </View>
                        </BlurView>
                    </Pressable>

                    {/* NFC Share Button */}
                    <Pressable onPress={handleNFCShare} style={styles.actionCard}>
                        <BlurView intensity={40} tint="dark" style={styles.actionCardContent}>
                            <View style={[styles.actionIconContainer, { backgroundColor: 'rgba(34, 197, 94, 0.15)' }]}>
                                <View style={styles.nfcIconContainer}>
                                    <Smartphone size={20} color="#22c55e" />
                                    <Wifi size={12} color="#22c55e" style={styles.nfcWifiIcon} />
                                </View>
                            </View>
                            <View style={styles.actionTextContainer}>
                                <View style={styles.actionTitleRow}>
                                    <ThemedText style={styles.actionTitle}>NFC Share</ThemedText>
                                    {nfcSupported && (
                                        <View style={styles.nfcBadge}>
                                            <ThemedText style={styles.nfcBadgeText}>TAP</ThemedText>
                                        </View>
                                    )}
                                </View>
                                <ThemedText style={styles.actionDesc}>
                                    {nfcSupported ? "Tap phones together" : "Not available"}
                                </ThemedText>
                            </View>
                        </BlurView>
                    </Pressable>

                    <Pressable onPress={handleShare} style={styles.actionCard}>
                        <BlurView intensity={40} tint="dark" style={styles.actionCardContent}>
                            <View style={styles.actionIconContainer}>
                                <Share2 size={24} color="#06b6d4" />
                            </View>
                            <View style={styles.actionTextContainer}>
                                <ThemedText style={styles.actionTitle}>Share Card</ThemedText>
                                <ThemedText style={styles.actionDesc}>
                                    Share card with profile link
                                </ThemedText>
                            </View>
                        </BlurView>
                    </Pressable>
                </Animated.View>
            </ScrollView>

            {/* Theme Picker Modal */}
            {showThemePicker && renderThemePicker()}

            {/* NFC Sharing Overlay */}
            <NFCSharingOverlay
                visible={showNFCOverlay}
                status={nfcStatus === "scanning" || nfcStatus === "writing" ? "scanning" : nfcStatus === "success" ? "success" : nfcStatus === "error" ? "error" : "idle"}
                contactName={profile?.full_name}
                onDismiss={() => setShowNFCOverlay(false)}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050510",
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingBottom: 16,
    },
    backButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    shareButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 20,
        paddingBottom: 40,
    },

    // Card Styles
    cardContainer: {
        height: 360,
        marginBottom: 32,
    },
    cardWrapper: {
        flex: 1,
    },
    cardFace: {
        position: "absolute",
        width: "100%",
        height: "100%",
        borderRadius: 24,
        overflow: "hidden",
        backfaceVisibility: "hidden",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.4,
        shadowRadius: 20,
        elevation: 12,
    },
    cardBack: {},
    cardGradient: {
        flex: 1,
        padding: 24,
    },
    cardPattern: {
        position: "absolute",
        top: 0,
        right: 0,
        width: 200,
        height: 200,
    },
    patternCircle: {
        position: "absolute",
        top: -50,
        right: -50,
        width: 180,
        height: 180,
        borderRadius: 90,
    },
    patternCircle2: {
        position: "absolute",
        top: 30,
        right: -80,
        width: 160,
        height: 160,
        borderRadius: 80,
    },
    cardHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    brandContainer: {
        flexDirection: "row",
        alignItems: "center",
    },
    brandDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        marginRight: 10,
    },
    brandText: {
        fontSize: 14,
        fontWeight: "800",
        letterSpacing: 4,
    },
    cardContent: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    avatarContainer: {
        marginBottom: 20,
    },
    avatar: {
        width: 120,
        height: 120,
        borderRadius: 60,
        borderWidth: 4,
    },
    avatarPlaceholder: {
        width: 120,
        height: 120,
        borderRadius: 60,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarText: {
        fontSize: 48,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    cardName: {
        fontWeight: "700",
        textAlign: "center",
        letterSpacing: -0.5,
    },
    cardHeadline: {
        textAlign: "center",
        marginTop: 6,
        paddingHorizontal: 20,
    },
    detailsContainer: {
        marginTop: 16,
        alignItems: "center",
        gap: 8,
    },
    detailItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    detailText: {
        fontSize: 13,
    },
    cardFooterLine: {
        height: 2,
        marginVertical: 16,
        borderRadius: 1,
    },
    tapToFlip: {
        fontSize: 11,
        color: "rgba(255, 255, 255, 0.4)",
        textAlign: "center",
    },

    // QR Section
    qrSection: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    qrContainer: {
        padding: 20,
        borderRadius: 20,
        backgroundColor: "rgba(255, 255, 255, 0.05)",
        borderWidth: 1,
    },
    qrTitle: {
        fontSize: 18,
        fontWeight: "700",
        marginTop: 20,
    },
    qrSubtitle: {
        fontSize: 13,
        marginTop: 4,
    },

    // Actions
    actionsContainer: {
        gap: 12,
    },
    actionCard: {
        borderRadius: 16,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.06)",
    },
    actionCardContent: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        backgroundColor: "rgba(20, 20, 30, 0.8)",
    },
    actionIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 14,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
    },
    actionTextContainer: {
        flex: 1,
        marginLeft: 14,
    },
    actionTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    actionDesc: {
        fontSize: 13,
        color: "#6b7280",
        marginTop: 2,
    },
    actionTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    nfcIconContainer: {
        position: "relative",
        alignItems: "center",
        justifyContent: "center",
    },
    nfcWifiIcon: {
        position: "absolute",
        top: -6,
        right: -8,
    },
    nfcBadge: {
        backgroundColor: "rgba(34, 197, 94, 0.2)",
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 6,
    },
    nfcBadgeText: {
        fontSize: 10,
        fontWeight: "700",
        color: "#22c55e",
        letterSpacing: 0.5,
    },

    // Theme Picker
    themePickerOverlay: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 100,
    },
    themePickerBlur: {
        flex: 1,
        justifyContent: "flex-end",
    },
    themePickerContent: {
        backgroundColor: "rgba(20, 20, 30, 0.98)",
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        padding: 24,
        paddingBottom: 40,
    },
    themePickerHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 24,
    },
    themePickerTitle: {
        fontSize: 22,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    closeButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        alignItems: "center",
        justifyContent: "center",
    },
    pickerSectionTitle: {
        fontSize: 14,
        fontWeight: "600",
        color: "#9ca3af",
        marginBottom: 12,
        marginTop: 8,
    },
    themesScroll: {
        paddingVertical: 8,
        gap: 14,
    },
    themeOption: {
        alignItems: "center",
        marginRight: 14,
    },
    themePreview: {
        width: 72,
        height: 96,
        borderRadius: 14,
        padding: 8,
        justifyContent: "flex-end",
    },
    themePreviewSelected: {
        borderWidth: 2,
        borderColor: "#FFFFFF",
    },
    themeAccent: {
        height: 6,
        borderRadius: 3,
    },
    themeCheck: {
        position: "absolute",
        top: 8,
        right: 8,
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: "#22c55e",
        alignItems: "center",
        justifyContent: "center",
    },
    themeName: {
        fontSize: 12,
        color: "#d1d5db",
        marginTop: 8,
    },
    fontOptions: {
        flexDirection: "row",
        gap: 12,
        marginTop: 8,
    },
    fontOption: {
        flex: 1,
        paddingVertical: 16,
        borderRadius: 14,
        backgroundColor: "rgba(255, 255, 255, 0.05)",
        alignItems: "center",
        borderWidth: 1,
        borderColor: "transparent",
    },
    fontOptionSelected: {
        borderColor: "#6366f1",
        backgroundColor: "rgba(99, 102, 241, 0.1)",
    },
    fontOptionText: {
        color: "#FFFFFF",
        fontWeight: "700",
    },
    fontOptionTextSelected: {
        color: "#6366f1",
    },
    fontName: {
        fontSize: 11,
        color: "#6b7280",
        marginTop: 6,
    },
    doneButton: {
        marginTop: 28,
        borderRadius: 16,
        overflow: "hidden",
    },
    doneButtonGradient: {
        paddingVertical: 16,
        alignItems: "center",
    },
    doneButtonText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
});
