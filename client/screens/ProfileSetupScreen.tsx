import React, { useState } from "react";
import {
    StyleSheet,
    View,
    TextInput,
    Pressable,
    ScrollView,
    Dimensions,
    Platform,
    Image,
    KeyboardAvoidingView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming,
    FadeIn,
    FadeInDown,
    SlideInRight,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    User,
    Briefcase,
    GraduationCap,
    Building2,
    Camera,
    MapPin,
    Link,
    ChevronRight,
    ChevronLeft,
    Check,
    Rocket,
    TrendingUp,
    DollarSign,
    Lightbulb,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");

// Professional categories
const CATEGORIES = [
    { id: "student", label: "Student", icon: GraduationCap, color: "#6366f1" },
    { id: "founder", label: "Founder", icon: Rocket, color: "#a855f7" },
    { id: "employee", label: "Employee", icon: Building2, color: "#3b82f6" },
    { id: "entrepreneur", label: "Entrepreneur", icon: Lightbulb, color: "#22c55e" },
    { id: "investor", label: "Investor", icon: DollarSign, color: "#f59e0b" },
    { id: "mentor", label: "Mentor", icon: TrendingUp, color: "#ec4899" },
    { id: "freelancer", label: "Freelancer", icon: User, color: "#06b6d4" },
    { id: "other", label: "Other", icon: Briefcase, color: "#757575" },
];

interface ProfileSetupScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

export default function ProfileSetupScreen({
    navigation,
}: ProfileSetupScreenProps) {
    const insets = useSafeAreaInsets();
    const { user, clearNewSignupFlag } = useAuth();
    const [step, setStep] = useState(1);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Form data
    const [formData, setFormData] = useState({
        fullName: "",
        avatar: null as string | null,
        city: "",
        country: "",
        professionalCategory: "",
        headline: "",
        currentRole: "",
        currentCompany: "",
        linkedinUrl: "",
        websiteUrl: "",
    });

    const buttonScale = useSharedValue(1);
    const totalSteps = 4;

    const triggerHaptic = async (type: "light" | "success" | "error" = "light") => {
        if (Platform.OS === "web") return;
        try {
            if (type === "success") {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } else if (type === "error") {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            } else {
                await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }
        } catch { }
    };

    const pickImage = async () => {
        triggerHaptic();
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
        });

        if (!result.canceled) {
            setFormData({ ...formData, avatar: result.assets[0].uri });
        }
    };

    const handleNext = () => {
        triggerHaptic();
        if (step < totalSteps) {
            setStep(step + 1);
        } else {
            handleSubmit();
        }
    };

    const handleBack = () => {
        triggerHaptic();
        if (step > 1) {
            setStep(step - 1);
        }
    };

    const handleSubmit = async () => {
        if (!user) return;

        setIsLoading(true);
        setError(null);

        try {
            // First, check if profile exists
            const { data: existingProfile } = await supabase
                .from("profiles")
                .select("id")
                .eq("id", user.id)
                .single();

            if (!existingProfile) {
                // Profile doesn't exist, create it
                const { error: insertError } = await supabase
                    .from("profiles")
                    .insert({
                        id: user.id,
                        email: user.email || "",
                        full_name: formData.fullName,
                        avatar_url: formData.avatar,
                        city: formData.city,
                        country: formData.country,
                        professional_category: formData.professionalCategory,
                        headline: formData.headline,
                        job_title: formData.currentRole,
                        company_name: formData.currentCompany,
                        linkedin_url: formData.linkedinUrl,
                        website_url: formData.websiteUrl,
                        is_profile_complete: true,
                        profile_completion_percentage: 100,
                    });

                if (insertError) throw insertError;
            } else {
                // Profile exists, update it
                const { error: updateError } = await supabase
                    .from("profiles")
                    .update({
                        full_name: formData.fullName,
                        avatar_url: formData.avatar,
                        city: formData.city,
                        country: formData.country,
                        professional_category: formData.professionalCategory,
                        headline: formData.headline,
                        job_title: formData.currentRole,
                        company_name: formData.currentCompany,
                        linkedin_url: formData.linkedinUrl,
                        website_url: formData.websiteUrl,
                        is_profile_complete: true,
                        profile_completion_percentage: 100,
                    })
                    .eq("id", user.id);

                if (updateError) throw updateError;
            }

            triggerHaptic("success");

            // Clear the new signup flag so future logins go directly to Dashboard
            await clearNewSignupFlag();

            // Navigate to Dashboard
            navigation.reset({
                index: 0,
                routes: [{ name: "Dashboard" as any }],
            });
        } catch (e: any) {
            triggerHaptic("error");
            setError(e.message || "Failed to save profile");
        } finally {
            setIsLoading(false);
        }
    };

    const selectCategory = (categoryId: string) => {
        triggerHaptic();
        setFormData({ ...formData, professionalCategory: categoryId });
    };

    const buttonAnimatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: buttonScale.value }],
    }));

    const renderStep1 = () => (
        <Animated.View entering={FadeInDown.delay(200)} style={styles.stepContent}>
            <ThemedText style={styles.stepTitle}>Let's get started</ThemedText>
            <ThemedText style={styles.stepSubtitle}>
                Tell us about yourself
            </ThemedText>

            {/* Avatar Picker */}
            <Pressable onPress={pickImage} style={styles.avatarPicker}>
                {formData.avatar ? (
                    <Image source={{ uri: formData.avatar }} style={styles.avatarImage} />
                ) : (
                    <LinearGradient
                        colors={["#1E1E1E", "#252525"]}
                        style={styles.avatarPlaceholder}
                    >
                        <Camera size={32} color="#757575" />
                    </LinearGradient>
                )}
                <View style={styles.avatarBadge}>
                    <Camera size={16} color="#FFFFFF" />
                </View>
            </Pressable>
            <ThemedText style={styles.avatarHint}>Add a profile photo</ThemedText>

            {/* Name Input */}
            <View style={styles.inputContainer}>
                <User size={20} color="#757575" style={styles.inputIcon} />
                <TextInput
                    style={styles.input}
                    placeholder="Your full name"
                    placeholderTextColor="#757575"
                    value={formData.fullName}
                    onChangeText={(text) => setFormData({ ...formData, fullName: text })}
                />
            </View>

            {/* Location Inputs */}
            <View style={styles.row}>
                <View style={[styles.inputContainer, { flex: 1, marginRight: 8 }]}>
                    <MapPin size={20} color="#757575" style={styles.inputIcon} />
                    <TextInput
                        style={styles.input}
                        placeholder="City"
                        placeholderTextColor="#757575"
                        value={formData.city}
                        onChangeText={(text) => setFormData({ ...formData, city: text })}
                    />
                </View>
                <View style={[styles.inputContainer, { flex: 1, marginLeft: 8 }]}>
                    <TextInput
                        style={styles.input}
                        placeholder="Country"
                        placeholderTextColor="#757575"
                        value={formData.country}
                        onChangeText={(text) => setFormData({ ...formData, country: text })}
                    />
                </View>
            </View>
        </Animated.View>
    );

    const renderStep2 = () => (
        <Animated.View entering={SlideInRight.delay(100)} style={styles.stepContent}>
            <ThemedText style={styles.stepTitle}>What describes you best?</ThemedText>
            <ThemedText style={styles.stepSubtitle}>
                Select your professional category
            </ThemedText>

            <View style={styles.categoriesGrid}>
                {CATEGORIES.map((category) => {
                    const Icon = category.icon;
                    const isSelected = formData.professionalCategory === category.id;

                    return (
                        <Pressable
                            key={category.id}
                            onPress={() => selectCategory(category.id)}
                            style={[
                                styles.categoryCard,
                                isSelected && { borderColor: category.color, borderWidth: 2 },
                            ]}
                        >
                            <BlurView intensity={30} tint="dark" style={styles.categoryBlur}>
                                <View
                                    style={[
                                        styles.categoryIcon,
                                        { backgroundColor: `${category.color}20` },
                                    ]}
                                >
                                    <Icon size={24} color={category.color} />
                                </View>
                                <ThemedText style={styles.categoryLabel}>
                                    {category.label}
                                </ThemedText>
                                {isSelected && (
                                    <View
                                        style={[
                                            styles.categoryCheck,
                                            { backgroundColor: category.color },
                                        ]}
                                    >
                                        <Check size={12} color="#FFFFFF" />
                                    </View>
                                )}
                            </BlurView>
                        </Pressable>
                    );
                })}
            </View>
        </Animated.View>
    );

    const renderStep3 = () => (
        <Animated.View entering={SlideInRight.delay(100)} style={styles.stepContent}>
            <ThemedText style={styles.stepTitle}>Your professional identity</ThemedText>
            <ThemedText style={styles.stepSubtitle}>
                This will appear on your digital card
            </ThemedText>

            {/* Headline Input */}
            <View style={styles.inputContainer}>
                <TextInput
                    style={styles.input}
                    placeholder="Your headline (e.g., Building the future)"
                    placeholderTextColor="#757575"
                    value={formData.headline}
                    onChangeText={(text) => setFormData({ ...formData, headline: text })}
                />
            </View>

            {/* Role Input */}
            <View style={styles.inputContainer}>
                <Briefcase size={20} color="#757575" style={styles.inputIcon} />
                <TextInput
                    style={styles.input}
                    placeholder="Current role"
                    placeholderTextColor="#757575"
                    value={formData.currentRole}
                    onChangeText={(text) => setFormData({ ...formData, currentRole: text })}
                />
            </View>

            {/* Company Input */}
            <View style={styles.inputContainer}>
                <Building2 size={20} color="#757575" style={styles.inputIcon} />
                <TextInput
                    style={styles.input}
                    placeholder="Company / Organization"
                    placeholderTextColor="#757575"
                    value={formData.currentCompany}
                    onChangeText={(text) =>
                        setFormData({ ...formData, currentCompany: text })
                    }
                />
            </View>
        </Animated.View>
    );

    const renderStep4 = () => (
        <Animated.View entering={SlideInRight.delay(100)} style={styles.stepContent}>
            <ThemedText style={styles.stepTitle}>Connect your profiles</ThemedText>
            <ThemedText style={styles.stepSubtitle}>
                Optional but helps others find you
            </ThemedText>

            {/* LinkedIn Input */}
            <View style={styles.inputContainer}>
                <Link size={20} color="#0077b5" style={styles.inputIcon} />
                <TextInput
                    style={styles.input}
                    placeholder="LinkedIn URL"
                    placeholderTextColor="#757575"
                    value={formData.linkedinUrl}
                    onChangeText={(text) =>
                        setFormData({ ...formData, linkedinUrl: text })
                    }
                    autoCapitalize="none"
                    keyboardType="url"
                />
            </View>

            {/* Website Input */}
            <View style={styles.inputContainer}>
                <Link size={20} color="#757575" style={styles.inputIcon} />
                <TextInput
                    style={styles.input}
                    placeholder="Personal website"
                    placeholderTextColor="#757575"
                    value={formData.websiteUrl}
                    onChangeText={(text) =>
                        setFormData({ ...formData, websiteUrl: text })
                    }
                    autoCapitalize="none"
                    keyboardType="url"
                />
            </View>

            <View style={styles.completionMessage}>
                <ThemedText style={styles.completionText}>
                    🎉 You're all set! Ready to start networking.
                </ThemedText>
            </View>
        </Animated.View>
    );

    const renderCurrentStep = () => {
        switch (step) {
            case 1:
                return renderStep1();
            case 2:
                return renderStep2();
            case 3:
                return renderStep3();
            case 4:
                return renderStep4();
            default:
                return renderStep1();
        }
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#0f172a", "#050505", "#050505"]}
                style={StyleSheet.absoluteFill}
            />

            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                style={styles.keyboardView}
            >
                {/* Progress Bar */}
                <View style={[styles.progressContainer, { paddingTop: insets.top + 16 }]}>
                    <View style={styles.progressBar}>
                        <Animated.View
                            style={[
                                styles.progressFill,
                                { width: `${(step / totalSteps) * 100}%` },
                            ]}
                        >
                            <LinearGradient
                                colors={["#6366f1", "#a855f7"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={StyleSheet.absoluteFill}
                            />
                        </Animated.View>
                    </View>
                    <ThemedText style={styles.progressText}>
                        Step {step} of {totalSteps}
                    </ThemedText>
                </View>

                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {renderCurrentStep()}

                    {error && (
                        <Animated.View entering={FadeIn} style={styles.errorContainer}>
                            <ThemedText style={styles.errorText}>{error}</ThemedText>
                        </Animated.View>
                    )}
                </ScrollView>

                {/* Navigation Buttons */}
                <View style={[styles.bottomButtons, { paddingBottom: insets.bottom + 16 }]}>
                    {step > 1 && (
                        <Pressable onPress={handleBack} style={styles.backButton}>
                            <ChevronLeft size={24} color="#FFFFFF" />
                            <ThemedText style={styles.backButtonText}>Back</ThemedText>
                        </Pressable>
                    )}

                    <Animated.View style={[buttonAnimatedStyle, { flex: 1, marginLeft: step > 1 ? 12 : 0 }]}>
                        <Pressable
                            onPress={handleNext}
                            onPressIn={() => {
                                buttonScale.value = withSpring(0.95);
                            }}
                            onPressOut={() => {
                                buttonScale.value = withSpring(1);
                            }}
                            disabled={isLoading}
                        >
                            <LinearGradient
                                colors={["#6366f1", "#a855f7"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={styles.nextButton}
                            >
                                <ThemedText style={styles.nextButtonText}>
                                    {step === totalSteps
                                        ? isLoading
                                            ? "Saving..."
                                            : "Complete Setup"
                                        : "Continue"}
                                </ThemedText>
                                <ChevronRight size={20} color="#FFFFFF" />
                            </LinearGradient>
                        </Pressable>
                    </Animated.View>
                </View>
            </KeyboardAvoidingView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050505",
    },
    keyboardView: {
        flex: 1,
    },
    progressContainer: {
        paddingHorizontal: 24,
        paddingBottom: 16,
    },
    progressBar: {
        height: 4,
        backgroundColor: "#1E1E1E",
        borderRadius: 2,
        overflow: "hidden",
    },
    progressFill: {
        height: "100%",
        borderRadius: 2,
    },
    progressText: {
        fontSize: 14,
        color: "#757575",
        marginTop: 8,
        textAlign: "center",
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 24,
        paddingBottom: 24,
    },
    stepContent: {
        paddingTop: 24,
    },
    stepTitle: {
        fontSize: 28,
        fontWeight: "800",
        color: "#FFFFFF",
        marginBottom: 8,
    },
    stepSubtitle: {
        fontSize: 16,
        color: "#757575",
        marginBottom: 32,
    },
    avatarPicker: {
        alignSelf: "center",
        marginBottom: 8,
        position: "relative",
    },
    avatarImage: {
        width: 120,
        height: 120,
        borderRadius: 60,
    },
    avatarPlaceholder: {
        width: 120,
        height: 120,
        borderRadius: 60,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 2,
        borderColor: "#252525",
        borderStyle: "dashed",
    },
    avatarBadge: {
        position: "absolute",
        bottom: 0,
        right: 0,
        backgroundColor: "#6366f1",
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 3,
        borderColor: "#050505",
    },
    avatarHint: {
        fontSize: 14,
        color: "#757575",
        textAlign: "center",
        marginBottom: 24,
    },
    inputContainer: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#1E1E1E",
        borderRadius: 12,
        paddingHorizontal: 16,
        marginBottom: 16,
        height: 56,
    },
    inputIcon: {
        marginRight: 12,
    },
    input: {
        flex: 1,
        fontSize: 16,
        color: "#FFFFFF",
    },
    row: {
        flexDirection: "row",
    },
    categoriesGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        marginHorizontal: -8,
    },
    categoryCard: {
        width: (width - 64) / 2,
        marginHorizontal: 8,
        marginBottom: 16,
        borderRadius: 16,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "#252525",
    },
    categoryBlur: {
        padding: 20,
        alignItems: "center",
        backgroundColor: "rgba(25, 25, 25, 0.8)",
    },
    categoryIcon: {
        width: 56,
        height: 56,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 12,
    },
    categoryLabel: {
        fontSize: 14,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    categoryCheck: {
        position: "absolute",
        top: 12,
        right: 12,
        width: 24,
        height: 24,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    completionMessage: {
        backgroundColor: "rgba(34, 197, 94, 0.1)",
        borderRadius: 16,
        padding: 24,
        marginTop: 24,
        borderWidth: 1,
        borderColor: "rgba(34, 197, 94, 0.2)",
    },
    completionText: {
        fontSize: 16,
        color: "#22c55e",
        textAlign: "center",
    },
    errorContainer: {
        backgroundColor: "rgba(239, 68, 68, 0.1)",
        borderRadius: 12,
        padding: 16,
        marginTop: 16,
        borderWidth: 1,
        borderColor: "rgba(239, 68, 68, 0.2)",
    },
    errorText: {
        color: "#ef4444",
        fontSize: 14,
        textAlign: "center",
    },
    bottomButtons: {
        flexDirection: "row",
        paddingHorizontal: 24,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: "#1E1E1E",
    },
    backButton: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 16,
        paddingHorizontal: 16,
    },
    backButtonText: {
        fontSize: 16,
        color: "#FFFFFF",
        marginLeft: 4,
    },
    nextButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 18,
        borderRadius: 16,
    },
    nextButtonText: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
        marginRight: 8,
    },
});
