import React, { useState, useEffect } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    Dimensions,
    Platform,
    Image,
    TextInput,
    Alert,
    ActivityIndicator,
    Switch,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import Animated, {
    FadeIn,
    FadeInDown,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Camera,
    Check,
    User,
    Briefcase,
    Building2,
    MapPin,
    Link,
    Linkedin,
    Globe,
    FileText,
    Eye,
    EyeOff,
    Shield,
    RefreshCw,
    Image as ImageIcon,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as FileSystem from "expo-file-system";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");

interface EditProfileScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface Profile {
    id: string;
    nex_id?: string;
    full_name: string;
    headline: string;
    bio: string;
    job_title: string;
    company_name: string;
    city: string;
    country: string;
    avatar_url: string | null;
    banner_url: string | null;
    linkedin_url: string;
    website_url: string;
    twitter_url: string;
    github_url: string;
    phone: string;
    professional_category: string;
    skills: string[];
    resume_url: string | null;
    resume_visible: boolean;
}

export default function EditProfileScreen({ navigation }: EditProfileScreenProps) {
    const insets = useSafeAreaInsets();
    const { user, refreshProfile } = useAuth();
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [formData, setFormData] = useState({
        full_name: "",
        headline: "",
        bio: "",
        job_title: "",
        company_name: "",
        city: "",
        country: "",
        avatar_url: null as string | null,
        banner_url: null as string | null,
        linkedin_url: "",
        website_url: "",
        phone: "",
        resume_url: null as string | null,
        resume_visible: true,
    });
    const [avatarError, setAvatarError] = useState(false);
    const [localAvatarUri, setLocalAvatarUri] = useState<string | null>(null);
    const [localBannerUri, setLocalBannerUri] = useState<string | null>(null);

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
                .maybeSingle();

            if (data) {
                setProfile(data);
                setFormData({
                    full_name: data.full_name || "",
                    headline: data.headline || "",
                    bio: data.bio || "",
                    job_title: data.job_title || "",
                    company_name: data.company_name || "",
                    city: data.city || "",
                    country: data.country || "",
                    avatar_url: data.avatar_url,
                    banner_url: data.banner_url || null,
                    linkedin_url: data.linkedin_url || "",
                    website_url: data.website_url || "",
                    phone: data.phone || "",
                    resume_url: data.resume_url || null,
                    resume_visible: data.resume_visible ?? true,
                });
            }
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

    const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
    const [isUploadingBanner, setIsUploadingBanner] = useState(false);
    const [uploadRetryCount, setUploadRetryCount] = useState(0);

    const pickImage = async (type: 'avatar' | 'banner') => {
        triggerHaptic();

        // Request permissions first
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert(
                "Permission Required",
                "Please allow access to your photos to update your profile.",
                [{ text: "OK" }]
            );
            return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: type === 'avatar' ? [1, 1] : [3, 1], // 3:1 aspect ratio for banner
            quality: 0.8,
            base64: true, // Get base64 for more reliable upload
        });

        if (!result.canceled && result.assets[0]) {
            const asset = result.assets[0];
            const localUri = asset.uri;

            // Immediately show the selected image in UI (optimistic update)
            if (type === 'avatar') {
                setLocalAvatarUri(localUri);
                setAvatarError(false);
                // Start upload with retry logic
                await uploadImageWithRetry(asset, 0, 'avatar');
            } else {
                setLocalBannerUri(localUri);
                // Start upload with retry logic
                await uploadImageWithRetry(asset, 0, 'banner');
            }
        }
    };

    // Generic upload function for both avatar and banner
    const uploadImageWithRetry = async (
        asset: ImagePicker.ImagePickerAsset,
        retryCount: number,
        type: 'avatar' | 'banner'
    ): Promise<void> => {
        if (!user) return;

        const MAX_RETRIES = 3;
        const setUploading = type === 'avatar' ? setIsUploadingPhoto : setIsUploadingBanner;
        setUploading(true);
        setUploadRetryCount(retryCount);

        try {
            const fileExt = asset.uri.split('.').pop()?.toLowerCase() || 'jpg';
            const timestamp = Date.now();
            const fileName = `${type}_${timestamp}.${fileExt}`;
            const filePath = `${user.id}/${fileName}`;
            const bucket = type === 'avatar' ? 'avatars' : 'banners'; // Banners bucket or folder

            // Note: If using 'avatars' bucket for both, filePath is fine. If separate buckets, ensure 'banners' bucket exists.
            // For simplicity, we'll store everything in 'avatars' bucket but with distinctive names, or 'portfolio' if available.
            // Let's use 'avatars' bucket for now as it's definitely configured for this user.
            const targetBucket = 'avatars';

            let uploadResult;

            // Method 1: Try base64 upload (most reliable for React Native)
            if (asset.base64) {
                const base64Data = asset.base64;
                const arrayBuffer = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));

                uploadResult = await supabase.storage
                    .from(targetBucket)
                    .upload(filePath, arrayBuffer, {
                        cacheControl: '0',
                        upsert: true,
                        contentType: `image/${fileExt === 'jpg' ? 'jpeg' : fileExt}`,
                    });
            } else {
                // Method 2: Fetch and upload as blob
                const response = await fetch(asset.uri);
                const blob = await response.blob();

                uploadResult = await supabase.storage
                    .from(targetBucket)
                    .upload(filePath, blob, {
                        cacheControl: '0',
                        upsert: true,
                        contentType: `image/${fileExt === 'jpg' ? 'jpeg' : fileExt}`,
                    });
            }

            if (uploadResult.error) {
                throw uploadResult.error;
            }

            // Get public URL with cache-busting timestamp
            const { data: urlData } = supabase.storage
                .from(targetBucket)
                .getPublicUrl(filePath);

            const publicUrlWithCacheBust = `${urlData.publicUrl}?t=${timestamp}`;

            // Update database immediately
            const updateField = type === 'avatar' ? 'avatar_url' : 'banner_url';
            const { error: updateError } = await supabase
                .from('profiles')
                .update({
                    [updateField]: publicUrlWithCacheBust,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', user.id);

            if (updateError) {
                throw updateError;
            }

            // Update local state for immediate UI refresh
            setFormData(prev => ({ ...prev, [updateField]: publicUrlWithCacheBust }));
            if (profile) {
                setProfile({ ...profile, [updateField]: publicUrlWithCacheBust });
            }

            if (type === 'avatar') setLocalAvatarUri(null);
            else setLocalBannerUri(null);

            // Force context refresh for app-wide update
            if (refreshProfile) {
                await refreshProfile();
            }

            console.log(`✅ ${type} uploaded and saved successfully:`, publicUrlWithCacheBust);
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        } catch (error: any) {
            console.log(`Upload attempt ${retryCount + 1} failed:`, error);

            if (retryCount < MAX_RETRIES - 1) {
                // Retry with exponential backoff
                const delay = Math.pow(2, retryCount) * 1000;
                setTimeout(() => {
                    uploadImageWithRetry(asset, retryCount + 1, type);
                }, delay);
            } else {
                // All retries exhausted
                if (type === 'avatar') setLocalAvatarUri(null);
                else setLocalBannerUri(null);

                Alert.alert(
                    "Upload Failed",
                    `Could not upload ${type}. Please check your connection and try again.`,
                    [{ text: "OK" }]
                );
            }
        } finally {
            if (type === 'avatar') setIsUploadingPhoto(false);
            else setIsUploadingBanner(false);
        }
    };

    const handleSave = async () => {
        if (!user) {
            Alert.alert("Error", "You must be logged in to save your profile");
            return;
        }

        // Validation
        if (!formData.full_name.trim()) {
            Alert.alert("Required Field", "Please enter your full name");
            return;
        }

        // Don't save while photo is uploading
        if (isUploadingPhoto || isUploadingBanner) {
            Alert.alert("Please Wait", "Image upload in progress...");
            return;
        }

        triggerHaptic();
        setIsSaving(true);

        try {
            let avatarUrl = formData.avatar_url;
            let bannerUrl = formData.banner_url;

            // If avatar_url is still a local file (edge case where upload failed silently)
            if (avatarUrl && (avatarUrl.startsWith('file://') || avatarUrl.startsWith('content://'))) {
                avatarUrl = profile?.avatar_url || null;
            }
            if (bannerUrl && (bannerUrl.startsWith('file://') || bannerUrl.startsWith('content://'))) {
                bannerUrl = profile?.banner_url || null;
            }

            // Prepare update data
            const updateData = {
                full_name: formData.full_name.trim(),
                headline: formData.headline.trim() || null,
                bio: formData.bio.trim() || null,
                job_title: formData.job_title.trim() || null,
                company_name: formData.company_name.trim() || null,
                city: formData.city.trim() || null,
                country: formData.country.trim() || null,
                avatar_url: avatarUrl,
                banner_url: bannerUrl,
                linkedin_url: formData.linkedin_url.trim() || null,
                website_url: formData.website_url.trim() || null,
                phone: formData.phone.trim() || null,
                resume_visible: formData.resume_visible,
                updated_at: new Date().toISOString(),
            };

            // Use update with select to verify it worked
            const { data: updatedData, error } = await supabase
                .from("profiles")
                .update(updateData)
                .eq("id", user.id)
                .select()
                .single();

            if (error) throw error;

            if (!updatedData) {
                throw new Error("Profile update failed - no data returned.");
            }

            // Update local state
            if (profile) {
                setProfile({
                    ...profile,
                    ...updateData,
                    avatar_url: avatarUrl,
                    banner_url: bannerUrl,
                } as Profile);
            }

            // **CRITICAL: Force context refresh for app-wide update**
            if (refreshProfile) {
                await refreshProfile();
            }

            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Alert.alert("Success", "Your profile has been updated!", [
                { text: "OK", onPress: () => navigation.goBack() }
            ]);
        } catch (e: any) {
            console.log("[EditProfile] Error:", e);
            Alert.alert("Error", e.message || "Failed to save profile. Please try again.");
        } finally {
            setIsSaving(false);
        }
    };

    const updateField = (key: keyof typeof formData, value: string) => {
        setFormData(prev => ({ ...prev, [key]: value }));
    };

    const renderInput = (
        icon: React.ReactNode,
        label: string,
        value: string,
        onChange: (value: string) => void,
        placeholder: string,
        multiline = false
    ) => (
        <View style={styles.inputGroup}>
            <View style={styles.inputLabel}>
                {icon}
                <ThemedText style={styles.inputLabelText}>{label}</ThemedText>
            </View>
            <TextInput
                style={[styles.input, multiline && styles.inputMultiline]}
                value={value}
                onChangeText={onChange}
                placeholder={placeholder}
                placeholderTextColor="#6b7280"
                multiline={multiline}
                numberOfLines={multiline ? 4 : 1}
            />
        </View>
    );

    // Get the current display avatar URL
    const getDisplayAvatarUrl = () => {
        if (localAvatarUri) return localAvatarUri;
        if (formData.avatar_url && !avatarError) return formData.avatar_url;
        return null; // Return null to show placeholder
    };

    // Get banner URL
    const getDisplayBannerUrl = () => {
        if (localBannerUri) return localBannerUri;
        if (formData.banner_url) return formData.banner_url;
        return null;
    };

    if (isLoading) {
        return (
            <View style={styles.loadingContainer}>
                <LinearGradient
                    colors={["#0a0a1a", "#050510", "#020208"]}
                    style={StyleSheet.absoluteFill}
                />
                <ActivityIndicator size="large" color="#6366f1" />
            </View>
        );
    }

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
                <ThemedText style={styles.headerTitle}>Edit Profile</ThemedText>
                <Pressable onPress={handleSave} style={styles.saveButton} disabled={isSaving}>
                    {isSaving ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                        <Check size={24} color="#FFFFFF" />
                    )}
                </Pressable>
            </Animated.View>

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Banner Section */}
                <Animated.View entering={FadeInDown.delay(100)} style={styles.bannerSection}>
                    <Pressable onPress={() => pickImage('banner')} style={styles.bannerContainer}>
                        {getDisplayBannerUrl() ? (
                            <Image
                                source={{ uri: getDisplayBannerUrl()! }}
                                style={styles.bannerImage}
                                resizeMode="cover"
                            />
                        ) : (
                            <View style={styles.bannerPlaceholder}>
                                <ImageIcon size={32} color="#a5b4fc" />
                                <ThemedText style={styles.bannerPlaceholderText}>Tap to add cover photo</ThemedText>
                            </View>
                        )}

                        {isUploadingBanner && (
                            <View style={styles.uploadingOverlay}>
                                <ActivityIndicator size="small" color="#FFFFFF" />
                            </View>
                        )}

                        <View style={styles.bannerEditBadge}>
                            <Camera size={14} color="#FFFFFF" />
                        </View>
                    </Pressable>
                </Animated.View>

                {/* Avatar Section */}
                <Animated.View entering={FadeInDown.delay(150)} style={styles.avatarSection}>
                    <Pressable onPress={() => pickImage('avatar')} style={styles.avatarContainer} disabled={isUploadingPhoto}>
                        {getDisplayAvatarUrl() ? (
                            <View style={styles.avatarWrapper}>
                                <Image
                                    key={getDisplayAvatarUrl()}
                                    source={{ uri: getDisplayAvatarUrl()! }}
                                    style={styles.avatarImage}
                                    resizeMode="cover"
                                    onError={() => {
                                        console.log("EditProfile avatar failed to load");
                                        setAvatarError(true);
                                    }}
                                    onLoad={() => setAvatarError(false)}
                                />
                            </View>
                        ) : (
                            <LinearGradient
                                colors={["#6366f1", "#a855f7"]}
                                style={styles.avatarPlaceholder}
                            >
                                <ThemedText style={styles.avatarText}>
                                    {formData.full_name?.charAt(0)?.toUpperCase() || "?"}
                                </ThemedText>
                            </LinearGradient>
                        )}
                        {isUploadingPhoto && (
                            <View style={styles.uploadingOverlay}>
                                <ActivityIndicator size="small" color="#FFFFFF" />
                                {uploadRetryCount > 0 && (
                                    <View style={styles.retryIndicator}>
                                        <RefreshCw size={10} color="#FFFFFF" />
                                    </View>
                                )}
                            </View>
                        )}
                        <View style={styles.cameraButton}>
                            <Camera size={16} color="#FFFFFF" />
                        </View>
                    </Pressable>
                    <ThemedText style={styles.avatarHint}>
                        {isUploadingPhoto
                            ? (uploadRetryCount > 0 ? `Retrying... (${uploadRetryCount + 1}/3)` : "Uploading...")
                            : "Tap to change photo"}
                    </ThemedText>
                </Animated.View>

                {/* Basic Info */}
                <Animated.View entering={FadeInDown.delay(200)} style={styles.section}>
                    <ThemedText style={styles.sectionTitle}>Basic Information</ThemedText>

                    <View style={styles.inputGroup}>
                        <View style={styles.inputLabel}>
                            <Shield size={18} color="#6366f1" />
                            <ThemedText style={styles.inputLabelText}>NEX ID</ThemedText>
                        </View>
                        <TextInput
                            style={[styles.input, { opacity: 0.7 }]}
                            value={profile?.nex_id || user?.id || "Loading..."}
                            editable={false}
                            placeholder="User ID"
                            placeholderTextColor="#6b7280"
                        />
                        <ThemedText style={styles.helperText}>Unique identifier for your account</ThemedText>
                    </View>

                    {renderInput(
                        <User size={18} color="#6366f1" />,
                        "Full Name",
                        formData.full_name,
                        (v) => updateField("full_name", v),
                        "Your full name"
                    )}

                    {renderInput(
                        <Briefcase size={18} color="#a855f7" />,
                        "Headline",
                        formData.headline,
                        (v) => updateField("headline", v),
                        "Product Designer at Company"
                    )}

                    {renderInput(
                        <User size={18} color="#22c55e" />,
                        "Bio",
                        formData.bio,
                        (v) => updateField("bio", v),
                        "Tell us about yourself...",
                        true
                    )}
                </Animated.View>

                {/* Work */}
                <Animated.View entering={FadeInDown.delay(300)} style={styles.section}>
                    <ThemedText style={styles.sectionTitle}>Work</ThemedText>

                    {renderInput(
                        <Briefcase size={18} color="#6366f1" />,
                        "Job Title",
                        formData.job_title,
                        (v) => updateField("job_title", v),
                        "Senior Product Designer"
                    )}

                    {renderInput(
                        <Building2 size={18} color="#a855f7" />,
                        "Company",
                        formData.company_name,
                        (v) => updateField("company_name", v),
                        "Acme Inc."
                    )}
                </Animated.View>

                {/* Location */}
                <Animated.View entering={FadeInDown.delay(400)} style={styles.section}>
                    <ThemedText style={styles.sectionTitle}>Location</ThemedText>

                    {renderInput(
                        <MapPin size={18} color="#6366f1" />,
                        "City",
                        formData.city,
                        (v) => updateField("city", v),
                        "San Francisco"
                    )}

                    {renderInput(
                        <MapPin size={18} color="#a855f7" />,
                        "Country",
                        formData.country,
                        (v) => updateField("country", v),
                        "USA"
                    )}
                </Animated.View>

                {/* Links */}
                <Animated.View entering={FadeInDown.delay(500)} style={styles.section}>
                    <ThemedText style={styles.sectionTitle}>Links</ThemedText>

                    {renderInput(
                        <Linkedin size={18} color="#0077b5" />,
                        "LinkedIn",
                        formData.linkedin_url,
                        (v) => updateField("linkedin_url", v),
                        "linkedin.com/in/username"
                    )}

                    {renderInput(
                        <Globe size={18} color="#22c55e" />,
                        "Website",
                        formData.website_url,
                        (v) => updateField("website_url", v),
                        "yourwebsite.com"
                    )}
                </Animated.View>

                {/* Resume Settings */}
                {formData.resume_url && (
                    <Animated.View entering={FadeInDown.delay(550)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Resume Settings</ThemedText>

                        <View style={styles.resumeCard}>
                            <View style={styles.resumeInfo}>
                                <View style={styles.resumeIcon}>
                                    <FileText size={24} color="#6366f1" />
                                </View>
                                <View style={styles.resumeDetails}>
                                    <ThemedText style={styles.resumeTitle}>Resume Uploaded</ThemedText>
                                    <ThemedText style={styles.resumeSubtitle}>
                                        {formData.resume_visible ? "Visible to profile visitors" : "Hidden from visitors"}
                                    </ThemedText>
                                </View>
                            </View>
                        </View>

                        <View style={styles.visibilityToggle}>
                            <View style={styles.visibilityInfo}>
                                {formData.resume_visible ? (
                                    <Eye size={20} color="#22c55e" />
                                ) : (
                                    <EyeOff size={20} color="#6b7280" />
                                )}
                                <View style={styles.visibilityText}>
                                    <ThemedText style={styles.visibilityTitle}>
                                        {formData.resume_visible ? "Resume Visible" : "Resume Hidden"}
                                    </ThemedText>
                                    <ThemedText style={styles.visibilitySubtitle}>
                                        {formData.resume_visible
                                            ? "Others can view and download your resume"
                                            : "Your resume is private"}
                                    </ThemedText>
                                </View>
                            </View>
                            <Switch
                                value={formData.resume_visible}
                                onValueChange={(val) => setFormData(prev => ({ ...prev, resume_visible: val }))}
                                trackColor={{ false: "#252525", true: "rgba(34, 197, 94, 0.5)" }}
                                thumbColor={formData.resume_visible ? "#22c55e" : "#757575"}
                                ios_backgroundColor="#252525"
                            />
                        </View>
                    </Animated.View>
                )}

                {/* Save Button */}
                <Animated.View entering={FadeInDown.delay(600)} style={styles.saveSection}>
                    <Pressable onPress={handleSave} style={styles.saveButtonLarge} disabled={isSaving}>
                        <LinearGradient
                            colors={["#6366f1", "#a855f7"]}
                            style={styles.saveButtonGradient}
                        >
                            {isSaving ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                                <>
                                    <Check size={20} color="#FFFFFF" />
                                    <ThemedText style={styles.saveButtonText}>Save Changes</ThemedText>
                                </>
                            )}
                        </LinearGradient>
                    </Pressable>
                </Animated.View>

                <View style={{ height: 50 }} />
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050510",
    },
    loadingContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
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
    saveButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 20,
    },

    // Banner
    bannerSection: {
        marginBottom: -50, // Overlap with avatar
        borderRadius: 12,
        overflow: 'hidden',
    },
    bannerContainer: {
        width: '100%',
        height: 120,
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 12,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    bannerImage: {
        width: '100%',
        height: '100%',
    },
    bannerPlaceholder: {
        alignItems: 'center',
        gap: 8,
    },
    bannerPlaceholderText: {
        color: '#a5b4fc',
        fontSize: 12,
        fontWeight: '500',
    },
    bannerEditBadge: {
        position: 'absolute',
        bottom: 8,
        right: 8,
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: '#6366f1',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: '#000',
    },

    // Avatar
    avatarSection: {
        alignItems: "center",
        marginBottom: 32,
    },
    avatarContainer: {
        position: "relative",
    },
    avatarWrapper: {
        width: 100,
        height: 100,
        borderRadius: 50,
        borderWidth: 3,
        borderColor: '#050510', // Dark border to match bg for cutout effect
        overflow: "hidden",
        backgroundColor: '#050510',
    },
    avatar: {
        width: 100,
        height: 100,
        borderRadius: 50,
        borderWidth: 3,
        borderColor: "#6366f1",
    },
    avatarImage: {
        width: "100%",
        height: "100%",
    },
    avatarPlaceholder: {
        width: 100,
        height: 100,
        borderRadius: 50,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 3,
        borderColor: '#050510',
    },
    avatarText: {
        fontSize: 40,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    cameraButton: {
        position: "absolute",
        bottom: 0,
        right: 0,
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: "#050510",
    },
    avatarHint: {
        fontSize: 13,
        color: "#6b7280",
        marginTop: 12,
    },
    uploadingOverlay: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(0,0,0,0.6)",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 50,
        zIndex: 10,
    },
    retryIndicator: {
        position: "absolute",
        bottom: 25,
    },

    // Form
    section: {
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 16,
    },
    inputGroup: {
        marginBottom: 16,
    },
    inputLabel: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginBottom: 8,
    },
    inputLabelText: {
        fontSize: 14,
        fontWeight: "600",
        color: "#9ca3af",
    },
    input: {
        backgroundColor: "rgba(255, 255, 255, 0.05)",
        borderRadius: 12,
        padding: 16,
        fontSize: 15,
        color: "#FFFFFF",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    inputMultiline: {
        minHeight: 100,
        textAlignVertical: "top",
    },
    helperText: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 6,
        marginLeft: 4,
    },

    // Resume
    resumeCard: {
        backgroundColor: "rgba(99, 102, 241, 0.1)",
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.3)",
        borderStyle: 'dashed',
    },
    resumeInfo: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    resumeIcon: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(99, 102, 241, 0.2)",
        alignItems: "center",
        justifyContent: "center",
    },
    resumeDetails: {},
    resumeTitle: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    resumeSubtitle: {
        fontSize: 13,
        color: "#9ca3af",
        marginTop: 2,
    },
    visibilityToggle: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "rgba(255, 255, 255, 0.03)",
        borderRadius: 12,
        padding: 16,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.08)",
    },
    visibilityInfo: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        flex: 1,
        paddingRight: 16,
    },
    visibilityText: {
        flex: 1,
    },
    visibilityTitle: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    visibilitySubtitle: {
        fontSize: 13,
        color: "#6b7280",
        marginTop: 2,
    },

    // Save Button
    saveSection: {
        marginTop: 8,
        marginBottom: 20,
    },
    saveButtonLarge: {
        borderRadius: 16,
        overflow: "hidden",
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
        elevation: 6,
    },
    saveButtonGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        paddingVertical: 18,
    },
    saveButtonText: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
    },
});
