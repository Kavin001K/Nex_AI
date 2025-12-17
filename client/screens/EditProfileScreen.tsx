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
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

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
    const { user } = useAuth();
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
        linkedin_url: "",
        website_url: "",
        phone: "",
        resume_url: null as string | null,
        resume_visible: true,
    });
    const [avatarError, setAvatarError] = useState(false);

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
                setFormData({
                    full_name: data.full_name || "",
                    headline: data.headline || "",
                    bio: data.bio || "",
                    job_title: data.job_title || "",
                    company_name: data.company_name || "",
                    city: data.city || "",
                    country: data.country || "",
                    avatar_url: data.avatar_url,
                    linkedin_url: data.linkedin_url || "",
                    website_url: data.website_url || "",
                    phone: data.phone || "",
                    resume_url: data.resume_url || null,
                    resume_visible: data.resume_visible ?? true,
                });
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

    const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

    const pickImage = async () => {
        triggerHaptic();
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
        });

        if (!result.canceled && result.assets[0]) {
            const localUri = result.assets[0].uri;
            // Immediately show the selected image in UI
            setFormData(prev => ({ ...prev, avatar_url: localUri }));

            // Start upload immediately for faster UX
            await uploadAvatarImmediately(localUri);
        }
    };

    // Upload avatar immediately after selection for instant feedback
    const uploadAvatarImmediately = async (localUri: string) => {
        if (!user) return;

        setIsUploadingPhoto(true);
        try {
            const fileExt = localUri.split('.').pop()?.toLowerCase() || 'jpg';
            const fileName = `avatar_${Date.now()}.${fileExt}`;
            const filePath = `${user.id}/${fileName}`;

            // Read the file and convert to blob
            const response = await fetch(localUri);
            const blob = await response.blob();

            // Delete old avatar if exists (clean up storage)
            if (profile?.avatar_url) {
                try {
                    const oldPath = profile.avatar_url.split('/avatars/')[1]?.split('?')[0];
                    if (oldPath) {
                        await supabase.storage.from('avatars').remove([oldPath]);
                    }
                } catch (e) {
                    // Ignore cleanup errors
                }
            }

            // Upload to Supabase Storage
            const { data: uploadData, error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(filePath, blob, {
                    cacheControl: '0', // No cache to ensure fresh image
                    upsert: true,
                    contentType: `image/${fileExt}`,
                });

            if (uploadError) {
                console.log("Avatar upload error:", uploadError);
                Alert.alert(
                    "Upload Issue",
                    "Could not upload profile picture. Please try again.",
                    [{ text: "OK" }]
                );
                // Revert to old avatar
                setFormData(prev => ({ ...prev, avatar_url: profile?.avatar_url || null }));
                return;
            }

            // Get public URL with cache-busting timestamp
            const { data: urlData } = supabase.storage
                .from('avatars')
                .getPublicUrl(filePath);

            // Add timestamp to bust CDN cache
            const publicUrlWithCacheBust = `${urlData.publicUrl}?t=${Date.now()}`;

            // Update formData with the new URL
            setFormData(prev => ({ ...prev, avatar_url: publicUrlWithCacheBust }));

            // Also update profile state for consistency
            if (profile) {
                setProfile({ ...profile, avatar_url: publicUrlWithCacheBust });
            }

            console.log("Avatar uploaded successfully:", publicUrlWithCacheBust);
            triggerHaptic();
        } catch (uploadErr) {
            console.log("Error uploading avatar:", uploadErr);
            Alert.alert("Error", "Failed to upload photo. Please try again.");
            // Revert to old avatar
            setFormData(prev => ({ ...prev, avatar_url: profile?.avatar_url || null }));
        } finally {
            setIsUploadingPhoto(false);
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
        if (isUploadingPhoto) {
            Alert.alert("Please Wait", "Photo is still uploading...");
            return;
        }

        triggerHaptic();
        setIsSaving(true);

        try {
            let avatarUrl = formData.avatar_url;

            // If avatar_url is still a local file (upload failed or wasn't triggered)
            // try to upload again
            if (avatarUrl && (avatarUrl.startsWith('file://') || avatarUrl.startsWith('content://'))) {
                try {
                    const fileExt = avatarUrl.split('.').pop()?.toLowerCase() || 'jpg';
                    const fileName = `avatar_${Date.now()}.${fileExt}`;
                    const filePath = `${user.id}/${fileName}`;

                    const response = await fetch(avatarUrl);
                    const blob = await response.blob();

                    const { data: uploadData, error: uploadError } = await supabase.storage
                        .from('avatars')
                        .upload(filePath, blob, {
                            cacheControl: '0',
                            upsert: true,
                            contentType: `image/${fileExt}`,
                        });

                    if (uploadError) {
                        console.log("Avatar upload error:", uploadError);
                        avatarUrl = profile?.avatar_url || null;
                        Alert.alert(
                            "Upload Issue",
                            "Could not upload profile picture. Using previous image if available.",
                            [{ text: "OK" }]
                        );
                    } else {
                        const { data: urlData } = supabase.storage
                            .from('avatars')
                            .getPublicUrl(filePath);
                        avatarUrl = `${urlData.publicUrl}?t=${Date.now()}`;
                        console.log("Avatar uploaded successfully:", avatarUrl);
                    }
                } catch (uploadErr) {
                    console.log("Error uploading avatar:", uploadErr);
                    avatarUrl = profile?.avatar_url || null;
                }
            }

            // Prepare update data (don't include id, it's used in the where clause)
            const updateData = {
                full_name: formData.full_name.trim(),
                headline: formData.headline.trim() || null,
                bio: formData.bio.trim() || null,
                job_title: formData.job_title.trim() || null,
                company_name: formData.company_name.trim() || null,
                city: formData.city.trim() || null,
                country: formData.country.trim() || null,
                avatar_url: avatarUrl,
                linkedin_url: formData.linkedin_url.trim() || null,
                website_url: formData.website_url.trim() || null,
                phone: formData.phone.trim() || null,
                resume_visible: formData.resume_visible,
                updated_at: new Date().toISOString(),
            };

            console.log("[EditProfile] User ID:", user.id);
            console.log("[EditProfile] Saving profile data:", updateData);

            // Use update with select to verify it worked
            const { data: updatedData, error, count } = await supabase
                .from("profiles")
                .update(updateData)
                .eq("id", user.id)
                .select()
                .single();

            console.log("[EditProfile] Response - data:", updatedData, "error:", error, "count:", count);

            if (error) {
                console.log("[EditProfile] Save error:", error);
                throw error;
            }

            if (!updatedData) {
                console.log("[EditProfile] No data returned - update may have failed");
                throw new Error("Profile update failed - no data returned. Please try again.");
            }

            console.log("[EditProfile] Profile saved successfully:", updatedData.id);

            // Update local state immediately for instant UI refresh
            setFormData(prev => ({ ...prev, avatar_url: avatarUrl }));
            if (profile) {
                setProfile({
                    ...profile,
                    full_name: formData.full_name.trim(),
                    headline: formData.headline.trim(),
                    bio: formData.bio.trim(),
                    job_title: formData.job_title.trim(),
                    company_name: formData.company_name.trim(),
                    city: formData.city.trim(),
                    country: formData.country.trim(),
                    avatar_url: avatarUrl,
                    linkedin_url: formData.linkedin_url.trim(),
                    website_url: formData.website_url.trim(),
                    phone: formData.phone.trim(),
                    resume_visible: formData.resume_visible,
                });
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
                {/* Avatar Section */}
                <Animated.View entering={FadeInDown.delay(100)} style={styles.avatarSection}>
                    <Pressable onPress={pickImage} style={styles.avatarContainer} disabled={isUploadingPhoto}>
                        {formData.avatar_url && !avatarError ? (
                            <View style={styles.avatarWrapper}>
                                <Image
                                    key={formData.avatar_url}
                                    source={{ uri: formData.avatar_url }}
                                    style={styles.avatarImage}
                                    resizeMode="cover"
                                    onError={() => {
                                        console.log("EditProfile avatar failed to load, showing placeholder");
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
                            </View>
                        )}
                        <View style={styles.cameraButton}>
                            <Camera size={16} color="#FFFFFF" />
                        </View>
                    </Pressable>
                    <ThemedText style={styles.avatarHint}>
                        {isUploadingPhoto ? "Uploading..." : "Tap to change photo"}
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

    // Avatar
    avatarSection: {
        alignItems: "center",
        marginBottom: 32,
    },
    avatarContainer: {
        position: "relative",
    },
    avatar: {
        width: 100,
        height: 100,
        borderRadius: 50,
        borderWidth: 3,
        borderColor: "#6366f1",
    },
    avatarWrapper: {
        width: 100,
        height: 100,
        borderRadius: 50,
        borderWidth: 3,
        borderColor: "#6366f1",
        overflow: "hidden",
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
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        borderRadius: 50,
        alignItems: "center",
        justifyContent: "center",
    },

    // Section
    section: {
        marginBottom: 28,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: "600",
        color: "#9ca3af",
        marginBottom: 16,
        textTransform: "uppercase",
        letterSpacing: 1,
    },

    // Input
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
        fontWeight: "500",
        color: "#d1d5db",
    },
    input: {
        backgroundColor: "rgba(255, 255, 255, 0.06)",
        borderRadius: 14,
        paddingHorizontal: 16,
        paddingVertical: 14,
        fontSize: 16,
        color: "#FFFFFF",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.08)",
    },
    inputMultiline: {
        minHeight: 100,
        textAlignVertical: "top",
    },

    // Save
    saveSection: {
        marginTop: 16,
    },
    saveButtonLarge: {
        borderRadius: 16,
        overflow: "hidden",
    },
    saveButtonGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 16,
        gap: 10,
    },
    saveButtonText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },

    // Resume Settings
    resumeCard: {
        backgroundColor: "rgba(99, 102, 241, 0.1)",
        borderRadius: 14,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.2)",
    },
    resumeInfo: {
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
    },
    resumeIcon: {
        width: 48,
        height: 48,
        borderRadius: 12,
        backgroundColor: "rgba(99, 102, 241, 0.2)",
        alignItems: "center",
        justifyContent: "center",
    },
    resumeDetails: {
        flex: 1,
    },
    resumeTitle: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    resumeSubtitle: {
        fontSize: 13,
        color: "#6b7280",
        marginTop: 2,
    },
    visibilityToggle: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "rgba(255, 255, 255, 0.04)",
        borderRadius: 14,
        padding: 16,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.08)",
    },
    visibilityInfo: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
        gap: 12,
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
    helperText: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 6,
        marginLeft: 4,
    },
});
