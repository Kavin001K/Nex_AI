import React, { useState, useRef, useEffect } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    Dimensions,
    Platform,
    TextInput,
    KeyboardAvoidingView,
    Image,
    Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import Animated, {
    FadeIn,
    FadeInDown,
    FadeInUp,
    FadeOut,
    SlideInRight,
    SlideOutLeft,
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming,
    interpolate,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    User,
    Briefcase,
    Heart,
    Sparkles,
    Link2,
    FileText,
    ChevronRight,
    ChevronLeft,
    Check,
    Camera,
    X,
    Phone,
    Mail,
    MapPin,
    Calendar,
    Building2,
    GraduationCap,
    Linkedin,
    Twitter,
    Github,
    Globe,
    Instagram,
    MessageCircle,
    Upload,
    Search,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width, height } = Dimensions.get("window");

// Pre-defined options for selection
const GENDER_OPTIONS = ["Male", "Female", "Non-binary", "Prefer not to say"];
const AGE_RANGES = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"];
const INDUSTRIES = [
    "Technology", "Finance", "Healthcare", "Education", "Marketing",
    "Design", "Legal", "Real Estate", "Consulting", "Manufacturing",
    "Retail", "Media", "Non-profit", "Government", "Other"
];
const JOB_LEVELS = [
    "Student", "Entry Level", "Mid Level", "Senior", "Lead",
    "Manager", "Director", "VP", "C-Level", "Founder"
];
const INTERESTS = [
    "🎨 Art & Design", "📚 Reading", "🎮 Gaming", "🎵 Music",
    "🏋️ Fitness", "✈️ Travel", "📸 Photography", "🍳 Cooking",
    "🎬 Movies", "🧘 Mindfulness", "💻 Technology", "🌱 Sustainability",
    "🎯 Entrepreneurship", "📈 Investing", "🎭 Theater", "⚽ Sports"
];
const SKILLS = [
    "JavaScript", "Python", "React", "Node.js", "UI/UX Design",
    "Project Management", "Data Analysis", "Marketing", "Sales",
    "Communication", "Leadership", "Problem Solving", "Negotiation",
    "Public Speaking", "Writing", "AI/ML", "Cloud Computing",
    "Product Management", "Strategy", "Finance"
];

interface ProfileSetupScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface StepData {
    // Step 1: Personal
    fullName: string;
    gender: string;
    ageRange: string;
    location: string;
    phone: string;
    whatsapp: string;
    avatarUrl: string | null;
    // Step 2: Professional
    jobTitle: string;
    company: string;
    industry: string;
    jobLevel: string;
    yearsExperience: string;
    education: string;
    // Step 3: Interests
    interests: string[];
    bio: string;
    // Step 4: Skills
    skills: string[];
    customSkills: string[];
    // Step 5: Social Links
    linkedin: string;
    twitter: string;
    github: string;
    instagram: string;
    website: string;
    // Step 6: Resume
    resumeUrl: string | null;
    resumeName: string | null;
}

const TOTAL_STEPS = 6;

export default function ProfileSetupScreen({ navigation }: ProfileSetupScreenProps) {
    const insets = useSafeAreaInsets();
    const { user, clearNewSignupFlag } = useAuth();
    const [currentStep, setCurrentStep] = useState(1);
    const [isLoading, setIsLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");

    const [data, setData] = useState<StepData>({
        fullName: "",
        gender: "",
        ageRange: "",
        location: "",
        phone: "",
        whatsapp: "",
        avatarUrl: null,
        jobTitle: "",
        company: "",
        industry: "",
        jobLevel: "",
        yearsExperience: "",
        education: "",
        interests: [],
        bio: "",
        skills: [],
        customSkills: [],
        linkedin: "",
        twitter: "",
        github: "",
        instagram: "",
        website: "",
        resumeUrl: null,
        resumeName: null,
    });

    const progress = useSharedValue(1 / TOTAL_STEPS);

    useEffect(() => {
        progress.value = withSpring(currentStep / TOTAL_STEPS, { damping: 15 });
    }, [currentStep]);

    const progressStyle = useAnimatedStyle(() => ({
        width: `${progress.value * 100}%`,
    }));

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

    const updateData = (key: keyof StepData, value: any) => {
        setData(prev => ({ ...prev, [key]: value }));
    };

    const toggleArrayItem = (key: "interests" | "skills", item: string) => {
        triggerHaptic();
        setData(prev => {
            const arr = prev[key] as string[];
            if (arr.includes(item)) {
                return { ...prev, [key]: arr.filter(i => i !== item) };
            } else {
                return { ...prev, [key]: [...arr, item] };
            }
        });
    };

    const pickImage = async () => {
        triggerHaptic();
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
        });

        if (!result.canceled && result.assets[0]) {
            updateData("avatarUrl", result.assets[0].uri);
        }
    };

    const pickResume = async () => {
        triggerHaptic();
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
            });

            if (!result.canceled && result.assets[0]) {
                updateData("resumeUrl", result.assets[0].uri);
                updateData("resumeName", result.assets[0].name);
            }
        } catch (e) {
            console.log("Document pick error:", e);
        }
    };

    const canProceed = (): boolean => {
        switch (currentStep) {
            case 1:
                return data.fullName.trim().length >= 2;
            case 2:
                return true; // Professional info is optional
            case 3:
                return true; // Interests are optional
            case 4:
                return true; // Skills are optional
            case 5:
                return true; // Social links are optional
            case 6:
                return true; // Resume is optional
            default:
                return true;
        }
    };

    const nextStep = () => {
        if (!canProceed()) {
            triggerHaptic("error");
            return;
        }
        triggerHaptic("success");
        if (currentStep < TOTAL_STEPS) {
            setCurrentStep(prev => prev + 1);
        } else {
            saveProfile();
        }
    };

    const prevStep = () => {
        triggerHaptic();
        if (currentStep > 1) {
            setCurrentStep(prev => prev - 1);
        }
    };

    const saveProfile = async () => {
        if (!user) return;
        setIsLoading(true);

        try {
            // Upload avatar if local
            let avatarUrl = data.avatarUrl;
            if (avatarUrl && avatarUrl.startsWith("file://")) {
                // Upload to Supabase storage
                const filename = `${user.id}_avatar_${Date.now()}.jpg`;
                const response = await fetch(avatarUrl);
                const blob = await response.blob();

                const { data: uploadData, error: uploadError } = await supabase.storage
                    .from("avatars")
                    .upload(filename, blob);

                if (!uploadError && uploadData) {
                    const { data: urlData } = supabase.storage
                        .from("avatars")
                        .getPublicUrl(filename);
                    avatarUrl = urlData.publicUrl;
                }
            }

            // Save profile to Supabase
            const { error } = await supabase
                .from("profiles")
                .upsert({
                    id: user.id,
                    full_name: data.fullName,
                    gender: data.gender,
                    age_range: data.ageRange,
                    location: data.location,
                    phone: data.phone,
                    whatsapp: data.whatsapp,
                    avatar_url: avatarUrl,
                    job_title: data.jobTitle,
                    company_name: data.company,
                    industry: data.industry,
                    job_level: data.jobLevel,
                    years_experience: data.yearsExperience,
                    education: data.education,
                    interests: data.interests,
                    bio: data.bio,
                    skills: [...data.skills, ...data.customSkills],
                    linkedin_url: data.linkedin,
                    twitter_url: data.twitter,
                    github_url: data.github,
                    instagram_url: data.instagram,
                    website_url: data.website,
                    resume_url: data.resumeUrl,
                    profile_completed: true,
                    updated_at: new Date().toISOString(),
                });

            if (error) throw error;

            // Also create/update business card
            await supabase.from("business_cards").upsert({
                user_id: user.id,
                card_style: "modern",
                primary_color: "#6366f1",
                updated_at: new Date().toISOString(),
            });

            triggerHaptic("success");
            clearNewSignupFlag();
            navigation.replace("NetworkingDashboard");
        } catch (e: any) {
            console.log("Save profile error:", e);
            Alert.alert("Error", "Failed to save profile. Please try again.");
            triggerHaptic("error");
        } finally {
            setIsLoading(false);
        }
    };

    // Render selection chip
    const SelectionChip = ({
        label,
        selected,
        onPress
    }: {
        label: string;
        selected: boolean;
        onPress: () => void;
    }) => (
        <Pressable onPress={onPress}>
            <Animated.View
                entering={FadeIn.duration(200)}
                style={[
                    styles.chip,
                    selected && styles.chipSelected,
                ]}
            >
                <ThemedText style={[styles.chipText, selected && styles.chipTextSelected]}>
                    {label}
                </ThemedText>
                {selected && <Check size={14} color="#FFFFFF" style={{ marginLeft: 4 }} />}
            </Animated.View>
        </Pressable>
    );

    // Render single select option
    const SelectOption = ({
        label,
        selected,
        onPress,
    }: {
        label: string;
        selected: boolean;
        onPress: () => void;
    }) => (
        <Pressable onPress={onPress} style={[styles.selectOption, selected && styles.selectOptionSelected]}>
            <ThemedText style={[styles.selectOptionText, selected && styles.selectOptionTextSelected]}>
                {label}
            </ThemedText>
            {selected && (
                <View style={styles.selectCheck}>
                    <Check size={14} color="#FFFFFF" />
                </View>
            )}
        </Pressable>
    );

    // Render input field
    const InputField = ({
        icon: Icon,
        placeholder,
        value,
        onChangeText,
        keyboardType = "default",
        autoCapitalize = "sentences",
    }: {
        icon: any;
        placeholder: string;
        value: string;
        onChangeText: (text: string) => void;
        keyboardType?: "default" | "phone-pad" | "email-address" | "url";
        autoCapitalize?: "none" | "sentences" | "words";
    }) => (
        <View style={styles.inputContainer}>
            <Icon size={20} color="#6b7280" style={styles.inputIcon} />
            <TextInput
                style={styles.input}
                placeholder={placeholder}
                placeholderTextColor="#6b7280"
                value={value}
                onChangeText={onChangeText}
                keyboardType={keyboardType}
                autoCapitalize={autoCapitalize}
            />
        </View>
    );

    // Step 1: Personal Information
    const renderStep1 = () => (
        <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContent}>
            <View style={styles.stepHeader}>
                <View style={styles.stepIconContainer}>
                    <User size={28} color="#FFFFFF" />
                </View>
                <ThemedText style={styles.stepTitle}>Personal Information</ThemedText>
                <ThemedText style={styles.stepSubtitle}>Let's start with the basics</ThemedText>
            </View>

            {/* Avatar Picker */}
            <Pressable onPress={pickImage} style={styles.avatarPicker}>
                {data.avatarUrl ? (
                    <Image source={{ uri: data.avatarUrl }} style={styles.avatarImage} />
                ) : (
                    <LinearGradient colors={["#6366f1", "#a855f7"]} style={styles.avatarPlaceholder}>
                        <Camera size={32} color="#FFFFFF" />
                    </LinearGradient>
                )}
                <View style={styles.avatarEdit}>
                    <Camera size={14} color="#FFFFFF" />
                </View>
            </Pressable>
            <ThemedText style={styles.avatarHint}>Tap to add photo</ThemedText>

            <InputField
                icon={User}
                placeholder="Full Name *"
                value={data.fullName}
                onChangeText={(text) => updateData("fullName", text)}
                autoCapitalize="words"
            />

            <ThemedText style={styles.sectionLabel}>Gender</ThemedText>
            <View style={styles.optionsGrid}>
                {GENDER_OPTIONS.map((option) => (
                    <SelectOption
                        key={option}
                        label={option}
                        selected={data.gender === option}
                        onPress={() => { triggerHaptic(); updateData("gender", option); }}
                    />
                ))}
            </View>

            <ThemedText style={styles.sectionLabel}>Age Range</ThemedText>
            <View style={styles.chipsContainer}>
                {AGE_RANGES.map((range) => (
                    <SelectionChip
                        key={range}
                        label={range}
                        selected={data.ageRange === range}
                        onPress={() => { triggerHaptic(); updateData("ageRange", range); }}
                    />
                ))}
            </View>

            <InputField
                icon={MapPin}
                placeholder="City, Country"
                value={data.location}
                onChangeText={(text) => updateData("location", text)}
            />

            <InputField
                icon={Phone}
                placeholder="Phone Number"
                value={data.phone}
                onChangeText={(text) => updateData("phone", text)}
                keyboardType="phone-pad"
            />

            <InputField
                icon={MessageCircle}
                placeholder="WhatsApp Number"
                value={data.whatsapp}
                onChangeText={(text) => updateData("whatsapp", text)}
                keyboardType="phone-pad"
            />
        </Animated.View>
    );

    // Step 2: Professional Information
    const renderStep2 = () => (
        <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContent}>
            <View style={styles.stepHeader}>
                <View style={[styles.stepIconContainer, { backgroundColor: "rgba(34, 197, 94, 0.2)" }]}>
                    <Briefcase size={28} color="#22c55e" />
                </View>
                <ThemedText style={styles.stepTitle}>Professional Info</ThemedText>
                <ThemedText style={styles.stepSubtitle}>Tell us about your work</ThemedText>
            </View>

            <InputField
                icon={Briefcase}
                placeholder="Job Title"
                value={data.jobTitle}
                onChangeText={(text) => updateData("jobTitle", text)}
                autoCapitalize="words"
            />

            <InputField
                icon={Building2}
                placeholder="Company Name"
                value={data.company}
                onChangeText={(text) => updateData("company", text)}
                autoCapitalize="words"
            />

            <ThemedText style={styles.sectionLabel}>Industry</ThemedText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
                <View style={styles.chipsRow}>
                    {INDUSTRIES.map((ind) => (
                        <SelectionChip
                            key={ind}
                            label={ind}
                            selected={data.industry === ind}
                            onPress={() => { triggerHaptic(); updateData("industry", ind); }}
                        />
                    ))}
                </View>
            </ScrollView>

            <ThemedText style={styles.sectionLabel}>Job Level</ThemedText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
                <View style={styles.chipsRow}>
                    {JOB_LEVELS.map((level) => (
                        <SelectionChip
                            key={level}
                            label={level}
                            selected={data.jobLevel === level}
                            onPress={() => { triggerHaptic(); updateData("jobLevel", level); }}
                        />
                    ))}
                </View>
            </ScrollView>

            <InputField
                icon={GraduationCap}
                placeholder="Education (e.g. MBA, Stanford)"
                value={data.education}
                onChangeText={(text) => updateData("education", text)}
                autoCapitalize="words"
            />
        </Animated.View>
    );

    // Step 3: Interests
    const renderStep3 = () => (
        <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContent}>
            <View style={styles.stepHeader}>
                <View style={[styles.stepIconContainer, { backgroundColor: "rgba(236, 72, 153, 0.2)" }]}>
                    <Heart size={28} color="#ec4899" />
                </View>
                <ThemedText style={styles.stepTitle}>Interests & Hobbies</ThemedText>
                <ThemedText style={styles.stepSubtitle}>What do you enjoy? (Select multiple)</ThemedText>
            </View>

            <View style={styles.chipsWrap}>
                {INTERESTS.map((interest) => (
                    <SelectionChip
                        key={interest}
                        label={interest}
                        selected={data.interests.includes(interest)}
                        onPress={() => toggleArrayItem("interests", interest)}
                    />
                ))}
            </View>

            <ThemedText style={styles.sectionLabel}>Short Bio</ThemedText>
            <View style={styles.textAreaContainer}>
                <TextInput
                    style={styles.textArea}
                    placeholder="Tell people about yourself in a few sentences..."
                    placeholderTextColor="#6b7280"
                    value={data.bio}
                    onChangeText={(text) => updateData("bio", text)}
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                />
                <ThemedText style={styles.charCount}>{data.bio.length}/300</ThemedText>
            </View>
        </Animated.View>
    );

    // Step 4: Skills
    const renderStep4 = () => {
        const filteredSkills = SKILLS.filter(skill =>
            skill.toLowerCase().includes(searchQuery.toLowerCase())
        );

        return (
            <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContent}>
                <View style={styles.stepHeader}>
                    <View style={[styles.stepIconContainer, { backgroundColor: "rgba(234, 179, 8, 0.2)" }]}>
                        <Sparkles size={28} color="#eab308" />
                    </View>
                    <ThemedText style={styles.stepTitle}>Skills & Expertise</ThemedText>
                    <ThemedText style={styles.stepSubtitle}>Select or search for skills</ThemedText>
                </View>

                {/* Search */}
                <View style={styles.searchContainer}>
                    <Search size={18} color="#6b7280" />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search skills..."
                        placeholderTextColor="#6b7280"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                    {searchQuery.length > 0 && (
                        <Pressable onPress={() => setSearchQuery("")}>
                            <X size={18} color="#6b7280" />
                        </Pressable>
                    )}
                </View>

                <View style={styles.chipsWrap}>
                    {filteredSkills.map((skill) => (
                        <SelectionChip
                            key={skill}
                            label={skill}
                            selected={data.skills.includes(skill)}
                            onPress={() => toggleArrayItem("skills", skill)}
                        />
                    ))}
                </View>

                {data.skills.length > 0 && (
                    <View style={styles.selectedSection}>
                        <ThemedText style={styles.selectedLabel}>
                            Selected ({data.skills.length})
                        </ThemedText>
                        <View style={styles.selectedChips}>
                            {data.skills.map((skill) => (
                                <View key={skill} style={styles.selectedChip}>
                                    <ThemedText style={styles.selectedChipText}>{skill}</ThemedText>
                                    <Pressable onPress={() => toggleArrayItem("skills", skill)}>
                                        <X size={14} color="#6366f1" />
                                    </Pressable>
                                </View>
                            ))}
                        </View>
                    </View>
                )}
            </Animated.View>
        );
    };

    // Step 5: Social Links
    const renderStep5 = () => (
        <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContent}>
            <View style={styles.stepHeader}>
                <View style={[styles.stepIconContainer, { backgroundColor: "rgba(6, 182, 212, 0.2)" }]}>
                    <Link2 size={28} color="#06b6d4" />
                </View>
                <ThemedText style={styles.stepTitle}>Social Profiles</ThemedText>
                <ThemedText style={styles.stepSubtitle}>Connect your social accounts</ThemedText>
            </View>

            <View style={styles.socialInputContainer}>
                <View style={[styles.socialIcon, { backgroundColor: "#0077b5" }]}>
                    <Linkedin size={18} color="#FFFFFF" />
                </View>
                <TextInput
                    style={styles.socialInput}
                    placeholder="linkedin.com/in/username"
                    placeholderTextColor="#6b7280"
                    value={data.linkedin}
                    onChangeText={(text) => updateData("linkedin", text)}
                    autoCapitalize="none"
                    keyboardType="url"
                />
            </View>

            <View style={styles.socialInputContainer}>
                <View style={[styles.socialIcon, { backgroundColor: "#1DA1F2" }]}>
                    <Twitter size={18} color="#FFFFFF" />
                </View>
                <TextInput
                    style={styles.socialInput}
                    placeholder="twitter.com/username"
                    placeholderTextColor="#6b7280"
                    value={data.twitter}
                    onChangeText={(text) => updateData("twitter", text)}
                    autoCapitalize="none"
                    keyboardType="url"
                />
            </View>

            <View style={styles.socialInputContainer}>
                <View style={[styles.socialIcon, { backgroundColor: "#333" }]}>
                    <Github size={18} color="#FFFFFF" />
                </View>
                <TextInput
                    style={styles.socialInput}
                    placeholder="github.com/username"
                    placeholderTextColor="#6b7280"
                    value={data.github}
                    onChangeText={(text) => updateData("github", text)}
                    autoCapitalize="none"
                    keyboardType="url"
                />
            </View>

            <View style={styles.socialInputContainer}>
                <View style={[styles.socialIcon, { backgroundColor: "#E4405F" }]}>
                    <Instagram size={18} color="#FFFFFF" />
                </View>
                <TextInput
                    style={styles.socialInput}
                    placeholder="instagram.com/username"
                    placeholderTextColor="#6b7280"
                    value={data.instagram}
                    onChangeText={(text) => updateData("instagram", text)}
                    autoCapitalize="none"
                    keyboardType="url"
                />
            </View>

            <View style={styles.socialInputContainer}>
                <View style={[styles.socialIcon, { backgroundColor: "#6366f1" }]}>
                    <Globe size={18} color="#FFFFFF" />
                </View>
                <TextInput
                    style={styles.socialInput}
                    placeholder="yourwebsite.com"
                    placeholderTextColor="#6b7280"
                    value={data.website}
                    onChangeText={(text) => updateData("website", text)}
                    autoCapitalize="none"
                    keyboardType="url"
                />
            </View>
        </Animated.View>
    );

    // Step 6: Resume
    const renderStep6 = () => (
        <Animated.View entering={SlideInRight} exiting={SlideOutLeft} style={styles.stepContent}>
            <View style={styles.stepHeader}>
                <View style={[styles.stepIconContainer, { backgroundColor: "rgba(168, 85, 247, 0.2)" }]}>
                    <FileText size={28} color="#a855f7" />
                </View>
                <ThemedText style={styles.stepTitle}>Resume (Optional)</ThemedText>
                <ThemedText style={styles.stepSubtitle}>Upload your resume to share with connections</ThemedText>
            </View>

            <Pressable onPress={pickResume} style={styles.resumeUpload}>
                <LinearGradient
                    colors={["rgba(99, 102, 241, 0.1)", "rgba(168, 85, 247, 0.1)"]}
                    style={styles.resumeUploadGradient}
                >
                    {data.resumeUrl ? (
                        <>
                            <FileText size={48} color="#6366f1" />
                            <ThemedText style={styles.resumeName}>{data.resumeName}</ThemedText>
                            <ThemedText style={styles.resumeChange}>Tap to change</ThemedText>
                        </>
                    ) : (
                        <>
                            <Upload size={48} color="#6b7280" />
                            <ThemedText style={styles.resumeUploadText}>
                                Tap to upload resume
                            </ThemedText>
                            <ThemedText style={styles.resumeFormats}>
                                PDF, DOC, DOCX (Max 5MB)
                            </ThemedText>
                        </>
                    )}
                </LinearGradient>
            </Pressable>

            <View style={styles.completionCard}>
                <LinearGradient
                    colors={["rgba(34, 197, 94, 0.15)", "rgba(34, 197, 94, 0.05)"]}
                    style={styles.completionGradient}
                >
                    <Check size={32} color="#22c55e" />
                    <ThemedText style={styles.completionTitle}>Almost Done!</ThemedText>
                    <ThemedText style={styles.completionText}>
                        Tap "Complete Setup" to save your profile and start networking!
                    </ThemedText>
                </LinearGradient>
            </View>
        </Animated.View>
    );

    const renderCurrentStep = () => {
        switch (currentStep) {
            case 1: return renderStep1();
            case 2: return renderStep2();
            case 3: return renderStep3();
            case 4: return renderStep4();
            case 5: return renderStep5();
            case 6: return renderStep6();
            default: return null;
        }
    };

    const getStepInfo = () => {
        const steps = [
            { icon: User, label: "Personal", color: "#6366f1" },
            { icon: Briefcase, label: "Professional", color: "#22c55e" },
            { icon: Heart, label: "Interests", color: "#ec4899" },
            { icon: Sparkles, label: "Skills", color: "#eab308" },
            { icon: Link2, label: "Social", color: "#06b6d4" },
            { icon: FileText, label: "Resume", color: "#a855f7" },
        ];
        return steps[currentStep - 1];
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#0f172a", "#050510", "#050510"]}
                style={StyleSheet.absoluteFill}
            />

            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : undefined}
                style={styles.keyboardView}
            >
                {/* Header */}
                <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
                    <ThemedText style={styles.headerTitle}>Create Your Profile</ThemedText>
                    <ThemedText style={styles.headerStep}>Step {currentStep} of {TOTAL_STEPS}</ThemedText>

                    {/* Progress Bar */}
                    <View style={styles.progressBar}>
                        <Animated.View style={[styles.progressFill, progressStyle]}>
                            <LinearGradient
                                colors={["#6366f1", "#a855f7"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={StyleSheet.absoluteFill}
                            />
                        </Animated.View>
                    </View>

                    {/* Step Indicators */}
                    <View style={styles.stepIndicators}>
                        {[1, 2, 3, 4, 5, 6].map((step) => (
                            <View
                                key={step}
                                style={[
                                    styles.stepDot,
                                    step <= currentStep && styles.stepDotActive,
                                    step === currentStep && styles.stepDotCurrent,
                                ]}
                            />
                        ))}
                    </View>
                </View>

                {/* Content */}
                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {renderCurrentStep()}
                </ScrollView>

                {/* Bottom Navigation */}
                <View style={[styles.bottomNav, { paddingBottom: insets.bottom + 16 }]}>
                    <Pressable
                        onPress={prevStep}
                        style={[styles.navButton, currentStep === 1 && styles.navButtonDisabled]}
                        disabled={currentStep === 1}
                    >
                        <ChevronLeft size={20} color={currentStep === 1 ? "#4b5563" : "#FFFFFF"} />
                        <ThemedText style={[styles.navButtonText, currentStep === 1 && styles.navButtonTextDisabled]}>
                            Back
                        </ThemedText>
                    </Pressable>

                    {currentStep < TOTAL_STEPS ? (
                        <Pressable onPress={() => nextStep()} style={styles.skipButton}>
                            <ThemedText style={styles.skipText}>Skip</ThemedText>
                        </Pressable>
                    ) : null}

                    <Pressable onPress={nextStep} disabled={!canProceed() || isLoading}>
                        <LinearGradient
                            colors={canProceed() ? ["#6366f1", "#a855f7"] : ["#374151", "#374151"]}
                            style={styles.nextButton}
                        >
                            <ThemedText style={styles.nextButtonText}>
                                {isLoading ? "Saving..." : currentStep === TOTAL_STEPS ? "Complete Setup" : "Next"}
                            </ThemedText>
                            {!isLoading && <ChevronRight size={20} color="#FFFFFF" />}
                        </LinearGradient>
                    </Pressable>
                </View>
            </KeyboardAvoidingView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050510",
    },
    keyboardView: {
        flex: 1,
    },
    header: {
        paddingHorizontal: 24,
        paddingBottom: 20,
    },
    headerTitle: {
        fontSize: 28,
        fontWeight: "700",
        color: "#FFFFFF",
        letterSpacing: -0.5,
    },
    headerStep: {
        fontSize: 14,
        color: "#6b7280",
        marginTop: 4,
    },
    progressBar: {
        height: 4,
        backgroundColor: "#1f2937",
        borderRadius: 2,
        marginTop: 20,
        overflow: "hidden",
    },
    progressFill: {
        height: "100%",
        borderRadius: 2,
    },
    stepIndicators: {
        flexDirection: "row",
        justifyContent: "center",
        gap: 8,
        marginTop: 16,
    },
    stepDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: "#374151",
    },
    stepDotActive: {
        backgroundColor: "#6366f1",
    },
    stepDotCurrent: {
        width: 24,
        backgroundColor: "#6366f1",
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 24,
        paddingBottom: 24,
    },
    stepContent: {
        flex: 1,
    },
    stepHeader: {
        alignItems: "center",
        marginBottom: 32,
    },
    stepIconContainer: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: "rgba(99, 102, 241, 0.2)",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 16,
    },
    stepTitle: {
        fontSize: 24,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    stepSubtitle: {
        fontSize: 14,
        color: "#6b7280",
        marginTop: 4,
    },
    avatarPicker: {
        alignSelf: "center",
        marginBottom: 8,
    },
    avatarImage: {
        width: 100,
        height: 100,
        borderRadius: 50,
    },
    avatarPlaceholder: {
        width: 100,
        height: 100,
        borderRadius: 50,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarEdit: {
        position: "absolute",
        bottom: 0,
        right: 0,
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 3,
        borderColor: "#050510",
    },
    avatarHint: {
        fontSize: 12,
        color: "#6b7280",
        textAlign: "center",
        marginBottom: 24,
    },
    inputContainer: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#111827",
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "#1f2937",
        paddingHorizontal: 16,
        marginBottom: 16,
    },
    inputIcon: {
        marginRight: 12,
    },
    input: {
        flex: 1,
        height: 52,
        color: "#FFFFFF",
        fontSize: 16,
    },
    sectionLabel: {
        fontSize: 14,
        fontWeight: "600",
        color: "#9ca3af",
        marginBottom: 12,
        marginTop: 8,
    },
    optionsGrid: {
        gap: 10,
        marginBottom: 16,
    },
    selectOption: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "#111827",
        borderRadius: 12,
        padding: 16,
        borderWidth: 1,
        borderColor: "#1f2937",
    },
    selectOptionSelected: {
        borderColor: "#6366f1",
        backgroundColor: "rgba(99, 102, 241, 0.1)",
    },
    selectOptionText: {
        fontSize: 16,
        color: "#d1d5db",
    },
    selectOptionTextSelected: {
        color: "#FFFFFF",
        fontWeight: "600",
    },
    selectCheck: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
    },
    chipsContainer: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 10,
        marginBottom: 16,
    },
    chipsWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 10,
    },
    chip: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 20,
        backgroundColor: "#1f2937",
        borderWidth: 1,
        borderColor: "#374151",
    },
    chipSelected: {
        backgroundColor: "#6366f1",
        borderColor: "#6366f1",
    },
    chipText: {
        fontSize: 14,
        color: "#d1d5db",
    },
    chipTextSelected: {
        color: "#FFFFFF",
        fontWeight: "600",
    },
    horizontalScroll: {
        marginHorizontal: -24,
        paddingHorizontal: 24,
        marginBottom: 16,
    },
    chipsRow: {
        flexDirection: "row",
        gap: 10,
    },
    textAreaContainer: {
        backgroundColor: "#111827",
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "#1f2937",
        padding: 16,
        marginTop: 8,
    },
    textArea: {
        color: "#FFFFFF",
        fontSize: 16,
        minHeight: 100,
    },
    charCount: {
        fontSize: 12,
        color: "#6b7280",
        textAlign: "right",
        marginTop: 8,
    },
    searchContainer: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#111827",
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "#1f2937",
        paddingHorizontal: 16,
        marginBottom: 20,
    },
    searchInput: {
        flex: 1,
        height: 48,
        color: "#FFFFFF",
        fontSize: 16,
        marginLeft: 12,
    },
    selectedSection: {
        marginTop: 24,
    },
    selectedLabel: {
        fontSize: 14,
        fontWeight: "600",
        color: "#6366f1",
        marginBottom: 12,
    },
    selectedChips: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
    },
    selectedChip: {
        flexDirection: "row",
        alignItems: "center",
        paddingLeft: 12,
        paddingRight: 8,
        paddingVertical: 6,
        borderRadius: 16,
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        gap: 6,
    },
    selectedChipText: {
        fontSize: 13,
        color: "#6366f1",
    },
    socialInputContainer: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#111827",
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "#1f2937",
        marginBottom: 12,
        overflow: "hidden",
    },
    socialIcon: {
        width: 48,
        height: 48,
        alignItems: "center",
        justifyContent: "center",
    },
    socialInput: {
        flex: 1,
        height: 48,
        color: "#FFFFFF",
        fontSize: 15,
        paddingHorizontal: 12,
    },
    resumeUpload: {
        borderRadius: 20,
        overflow: "hidden",
        marginBottom: 24,
    },
    resumeUploadGradient: {
        padding: 40,
        alignItems: "center",
        borderWidth: 2,
        borderColor: "#374151",
        borderStyle: "dashed",
        borderRadius: 20,
    },
    resumeUploadText: {
        fontSize: 16,
        color: "#9ca3af",
        marginTop: 16,
    },
    resumeFormats: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 8,
    },
    resumeName: {
        fontSize: 16,
        color: "#6366f1",
        fontWeight: "600",
        marginTop: 16,
    },
    resumeChange: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 8,
    },
    completionCard: {
        borderRadius: 20,
        overflow: "hidden",
    },
    completionGradient: {
        padding: 24,
        alignItems: "center",
    },
    completionTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#22c55e",
        marginTop: 12,
    },
    completionText: {
        fontSize: 14,
        color: "#6b7280",
        textAlign: "center",
        marginTop: 8,
        lineHeight: 22,
    },
    bottomNav: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 24,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: "#1f2937",
        backgroundColor: "#050510",
    },
    navButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    navButtonDisabled: {
        opacity: 0.5,
    },
    navButtonText: {
        fontSize: 16,
        color: "#FFFFFF",
    },
    navButtonTextDisabled: {
        color: "#4b5563",
    },
    skipButton: {
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    skipText: {
        fontSize: 14,
        color: "#6b7280",
    },
    nextButton: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 24,
        paddingVertical: 14,
        borderRadius: 14,
        gap: 8,
    },
    nextButtonText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
});
