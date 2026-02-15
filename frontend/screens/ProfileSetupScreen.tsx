import { generateBio } from "@/lib/aiUtils";
import React, { useState, useRef, useEffect } from "react";
import {
  StyleSheet,
  View,
  Pressable,
  ScrollView,
  Dimensions,
  TextInput,
  Image,
  Alert,
  Switch,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import Animated, {
  FadeIn,
  Layout,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  User,
  Briefcase,
  Sparkles,
  Link2,
  Check,
  Camera,
  ChevronRight,
  ChevronLeft,
  Globe,
  Monitor,
  Palette,
  Zap,
  Shield,
  MapPin,
  Linkedin,
  Github,
  Twitter,
  Instagram,
  Code,
  PenTool,
  Megaphone,
  BarChart,
  BrainCircuit,
  GraduationCap,
  Eye,
  X,
  Crown,
  Gem,
  Cpu,
  Wind,
  Layers,
  Leaf,
  Scale,
  Users,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { useAuthContext } from "@/context/AuthContext";

const { width } = Dimensions.get("window");

// --- HELPER FUNCTIONS ---

const formatSocialHandle = (platform: string, input: string) => {
  input = input.trim();
  if (!input) return "";
  if (input.startsWith("http")) return input;

  switch (platform) {
    case "Instagram":
      return `https://www.instagram.com/${input.replace("@", "")}`;
    case "Twitter/X":
      return `https://x.com/${input.replace("@", "")}`;
    case "LinkedIn":
      return `https://www.linkedin.com/in/${input.replace("@", "")}`;
    case "GitHub":
      return `https://github.com/${input.replace("@", "")}`;
    default:
      return input;
  }
};

// --- CONSTANTS & OPTIONS ---

const PROFESSIONAL_ROLES = [
  "Founder 🚀",
  "Entrepreneur 💼",
  "Developer 💻",
  "Designer 🎨",
  "Product Manager 🎯",
  "Student 🎓",
  "Freelancer 🌍",
  "Consultant 📊",
  "Agency Owner 🏢",
  "Content Creator 🎥",
  "Investor 💰",
  "Other 🌐",
];

const EXPERIENCE_LEVELS = [
  "Student 🎓",
  "Entry-Level 🌱",
  "Mid-Level ⚡",
  "Senior 🔥",
  "Executive 👔",
  "Founder 🚀",
];

const JOINING_GOALS = [
  "Get more clients 💰",
  "Get hired 💼",
  "Showcase my work 🎨",
  "Build authority 📢",
  "Grow my network 🤝",
  "Find Co-founder 🚀",
  "Hire Talent 👥",
  "Launch Brand 🌟",
  "Mentorship 💡",
];

const TARGET_AUDIENCE = [
  "Recruiters 🕵️",
  "Business Owners 👔",
  "Startups 🚀",
  "Agencies 🏢",
  "Investors 💰",
  "Students 🎓",
  "Mentors 💡",
  "Prospective Clients 🤝",
  "General Audience 🌍",
];

const CALL_TO_ACTION = [
  "Contact me 📩",
  "Book a call 📅",
  "Hire me 💼",
  "View my work 🎨",
  "Connect with me 🤝",
  "Visit Website 🌐",
];

const TOP_CITIES = [
  "San Francisco",
  "New York",
  "London",
  "Bangalore",
  "Berlin",
  "Toronto",
  "Singapore",
  "Dubai",
  "Mumbai",
  "Austin",
];

const TOP_COUNTRIES = [
  "USA",
  "India",
  "UK",
  "Canada",
  "Germany",
  "Australia",
  "UAE",
  "France",
];

const CITY_TO_COUNTRY: Record<string, string> = {
  "San Francisco": "USA",
  "New York": "USA",
  "Austin": "USA",
  "London": "UK",
  "Bangalore": "India",
  "Mumbai": "India",
  "Berlin": "Germany",
  "Toronto": "Canada",
  "Singapore": "Singapore",
  "Dubai": "UAE",
};

const PRIMARY_FIELDS = [
  {
    label: "Technology",
    icon: Monitor,
    desc: "Software, Hardware, IT & Tech Services",
  },
  {
    label: "Design",
    icon: Palette,
    desc: "UI/UX, Graphic, Product & Interaction",
  },
  {
    label: "Marketing",
    icon: Megaphone,
    desc: "Digital, Content, SEO & Growth",
  },
  {
    label: "Finance",
    icon: BarChart,
    desc: "Banking, Investing, Accounting & Fintech",
  },
  {
    label: "AI / Data",
    icon: BrainCircuit,
    desc: "ML, Data Science, Analytics & Research",
  },
  {
    label: "Education",
    icon: GraduationCap,
    desc: "Teaching, EdTech, Research & Academia",
  },
  {
    label: "Business",
    icon: Briefcase,
    desc: "Management, Operations, Sales & Strategy",
  },
  {
    label: "Creative",
    icon: PenTool,
    desc: "Writing, Art, Music & Content Creation",
  },
  {
    label: "Engineering",
    icon: Code,
    desc: "Civil, Mech, Electrical & Systems",
  },
  { label: "Other", icon: Globe, desc: "Anything else not listed above" },
];

const VIBES = [
  {
    label: "Clean & Minimal",
    desc: "Clutter-free, simple, and elegant.",
    colors: ["#0E2445", "#1A3358"] as const,
    icon: Layers,
    iconColor: "#8DA4C4",
  },
  {
    label: "Bold & Powerful",
    desc: "Strong colors, high contrast, and impact.",
    colors: ["#450a0a", "#7f1d1d"] as const,
    icon: Zap,
    iconColor: "#fca5a5",
  },
  {
    label: "Modern & Sleek",
    desc: "Contemporary, polished, and professional.",
    colors: ["#172554", "#1e3a8a"] as const, // Dark Blue
    icon: Wind,
    iconColor: "#60a5fa",
  },
  {
    label: "Creative & Artistic",
    desc: "Expressive, unique, and out-of-the-box.",
    colors: ["#0B1F3B", "#2E4A7D"] as const, // Violet
    icon: Palette,
    iconColor: "#c4b5fd",
  },
  {
    label: "Luxury & Premium",
    desc: "High-end, sophisticated, and exclusive.",
    colors: ["#3f2c22", "#451a03"] as const, // Brown/Gold-ish dark
    icon: Crown,
    iconColor: "#fcd34d",
  },
  {
    label: "Futuristic & Techy",
    desc: "Neon, dark mode, and cutting-edge feel.",
    colors: ["#071629", "#00C2FF"] as const, // Cyan gradient
    icon: Cpu,
    iconColor: "#00C2FF",
  },
];

const ENERGY_LEVELS = [
  {
    label: "Calm",
    desc: "Stable & Relaxed",
    icon: Leaf,
    colors: ["#6ee7b7", "#2E4A7D"] as const,
  },
  {
    label: "Balanced",
    desc: "Mix of both",
    icon: Scale,
    colors: ["#fbbf24", "#f87171"] as const,
  },
  {
    label: "Dynamic",
    desc: "High Energy",
    icon: Zap,
    colors: ["#f472b6", "#2E4A7D"] as const,
  },
];

const SKILLS_BY_FIELD: Record<string, string[]> = {
  Technology: [
    "Web Development",
    "Mobile Apps",
    "AI Automation",
    "UI/UX",
    "Backend Systems",
    "DevOps",
    "Cybersecurity",
    "Cloud",
    "Data Science",
    "Machine Learning",
    "API Development",
    "System Architecture",
  ],
  Design: [
    "UI Design",
    "UX Research",
    "Graphic Design",
    "Motion Graphics",
    "Branding",
    "Illustration",
    "Product Design",
    "3D Modeling",
    "Typography",
    "Design Systems",
  ],
  Marketing: [
    "Digital Marketing",
    "SEO",
    "Content Strategy",
    "Social Media",
    "Email Marketing",
    "PPC",
    "Brand Strategy",
    "Analytics",
    "Copywriting",
    "Growth Hacking",
  ],
  Business: [
    "Strategy",
    "Management",
    "Operations",
    "Sales",
    "Finance",
    "Entrepreneurship",
    "Leadership",
    "Project Management",
    "Business Development",
    "Consulting",
  ],
  "AI / Data": [
    "Machine Learning",
    "Deep Learning",
    "NLP",
    "Computer Vision",
    "Data Analysis",
    "Big Data",
    "TensorFlow",
    "PyTorch",
    "AI Ethics",
  ],
  Engineering: [
    "Civil Engineering",
    "Mechanical Engineering",
    "Electrical Engineering",
    "Robotics",
    "CAD",
    "Systems Engineering",
    "Automation",
  ],
  Finance: [
    "Financial Analysis",
    "Investment Banking",
    "Accounting",
    "Risk Management",
    "Corporate Finance",
    "Trading",
    "Fintech",
  ],
  // Default/Other
  Other: [
    "Communication",
    "Leadership",
    "Problem Solving",
    "Project Management",
    "Writing",
    "Public Speaking",
    "Teamwork",
    "Creativity",
    "Critical Thinking",
    "Time Management",
  ],
};

const STEPS = [
  { id: 1, title: "Identity", subtitle: "Who are you?", icon: User },
  { id: 2, title: "Your Goal", subtitle: "Why are you here?", icon: Sparkles },
  { id: 3, title: "Expertise", subtitle: "What do you do?", icon: Briefcase },
  { id: 4, title: "Your Style", subtitle: "Pick your vibe", icon: Palette },
  { id: 5, title: "Socials", subtitle: "Connect profiles", icon: Link2 },
  { id: 6, title: "Permissions", subtitle: "Final touches", icon: Shield },
];

// --- TYPES ---

interface StepData {
  // Screen 1: Identity
  fullName: string;
  username: string;
  role: string;
  customRole: string;
  level: string;
  avatarUrl: string | null;

  // Screen 2: Goal
  goal: string;
  targetAudience: string[];
  action: string[];

  // Screen 3: Expertise
  primaryField: string[];
  skills: string[];
  yearsExperience: string;
  projects: { name: string; description: string; link: string }[];

  // Screen 4: Style
  vibe: string;
  baseStyle: "Dark" | "Light" | "Auto";
  energy: string;

  // Screen 5: Social
  socialLinks: { platform: string; url: string }[];
  city: string;
  country: string;

  // Screen 6: Permissions
  permissions: {
    improveProfile: boolean;
    optimizeDiscovery: boolean;
    autoUpdate: boolean;
    suggestImprovements: boolean;
  };
  visibility: "Public" | "Network Only" | "Private";
}

// --- COMPONENTS ---

const SelectionChip = ({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  multiSelect?: boolean;
}) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => [
      styles.chip,
      selected && styles.chipSelected,
      pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
    ]}
  >
    <ThemedText style={[styles.chipText, selected && styles.chipTextSelected]}>
      {label}
    </ThemedText>
    {selected && (
      <View style={styles.checkBadge}>
        <Check size={10} color="#FFF" />
      </View>
    )}
  </Pressable>
);

const InputField = ({
  placeholder,
  value,
  onChangeText,
  icon: Icon,
  autoCapitalize = "sentences",
  keyboardType = "default",
}: any) => (
  <View style={styles.inputContainer}>
    {Icon && (
      <View style={styles.inputIconWrapper}>
        <Icon size={18} color="rgba(255,255,255,0.5)" />
      </View>
    )}
    <TextInput
      style={styles.input}
      placeholder={placeholder}
      placeholderTextColor="rgba(255,255,255,0.3)"
      value={value}
      onChangeText={onChangeText}
      autoCapitalize={autoCapitalize}
      keyboardType={keyboardType}
    />
  </View>
);

// --- MAIN COMPONENT ---

export default function ProfileSetupScreen({
  navigation,
}: {
  navigation: NativeStackNavigationProp<any>;
}) {
  const insets = useSafeAreaInsets();
  const { user, clearNewSignupFlag } = useAuth();
  const { refreshProfileStatus } = useAuthContext();

  const scrollViewRef = useRef<ScrollView>(null);

  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [data, setData] = useState<StepData>({
    fullName: "",
    username: "",
    role: "",
    level: "",
    avatarUrl: null,
    customRole: "",
    goal: "",
    targetAudience: [],
    action: [],
    primaryField: [],
    skills: [],
    yearsExperience: "",
    projects: [],
    vibe: "",
    baseStyle: "Dark",
    energy: "",
    socialLinks: [],
    city: "",
    country: "",
    permissions: {
      improveProfile: true,
      optimizeDiscovery: true,
      autoUpdate: true,
      suggestImprovements: true,
    },
    visibility: "Public",
  });

  // Scroll to top on step change
  useEffect(() => {
    scrollViewRef.current?.scrollTo({ y: 0, animated: true });
  }, [currentStep]);

  const [customSkill, setCustomSkill] = useState("");
  const [isAddingSkill, setIsAddingSkill] = useState(false);

  // Animation values
  const progressValue = useSharedValue(0);

  useEffect(() => {
    progressValue.value = withSpring((currentStep / STEPS.length) * 100);
  }, [currentStep]);

  const updateData = (key: keyof StepData, value: any) => {
    setData((prev) => ({ ...prev, [key]: value }));
  };

  const toggleSelection = (
    key: keyof StepData,
    value: string,
    multi: boolean = false
  ) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!multi) {
      updateData(key, value);
    } else {
      const current = data[key] as string[];
      if (current.includes(value)) {
        updateData(
          key,
          current.filter((i) => i !== value)
        );
      } else {
        updateData(key, [...current, value]);
      }
    }
  };

  const validateStep = () => {
    switch (currentStep) {
      case 1:
        if (!data.fullName) return "Full Name is required";
        if (!data.username) return "Username is required";
        if (!data.role) return "Please select a role";
        if (data.role === "Other 🌐" && !data.customRole.trim())
          return "Please specify your role";
        if (!data.level) return "Please select your level";
        if (!data.avatarUrl) return "Profile photo is required";
        break;
      case 2:
        if (!data.goal) return "Please select a goal";
        if (data.targetAudience.length === 0)
          return "Select at least one audience";
        if (data.action.length === 0) return "Select at least one action";
        break;
      case 3:
        if (data.primaryField.length === 0) return "Select your primary field";
        if (data.skills.length < 3) return "Select at least 3 skills";
        if (!data.yearsExperience) return "Select years of experience";
        break;
      case 4:
        if (!data.vibe) return "Select a vibe";
        if (!data.baseStyle) return "Select a base style";
        if (!data.energy) return "Select an energy level";
        break;
      case 5:
        if (!data.city || !data.country) return "City and Country are required";
        if (
          !data.socialLinks.some((l) => l.url.length > 0) &&
          !data.socialLinks.length
        )
          return "Add at least one social profile";
        break;
      case 6:
        if (!data.visibility) return "Select visibility";
        break;
    }
    return null;
  };

  const checkUsernameAvailability = async (username: string) => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("username")
        .eq("username", username)
        .single();

      // If we find a row, it's taken (unless it's us, but we are checking new username)
      if (data) return false;
      return true; // No row found = available (or error means not found)
    } catch (e) {
      // Error usually means no row found, which is good
      return true;
    }
  };

  const handleNext = async () => {
    const error = validateStep();
    if (error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert("Missing Info", error);
      return;
    }

    if (currentStep === 1) {
      setIsLoading(true);
      // Check username uniqueness
      // But first, skip if it's the current user's username (if they already have one)
      // For new signup, user.username might be null or we are setting it now.
      // We'll simplisticly check if it exists in DB.
      const available = await checkUsernameAvailability(data.username);
      setIsLoading(false);

      if (!available) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert("Username Taken", "Please choose a different username.");
        return;
      }
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (currentStep < STEPS.length) {
      setCurrentStep((prev) => prev + 1);
    } else {
      await saveProfile();
    }
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!result.canceled) {
      updateData("avatarUrl", result.assets[0].uri);
    }
  };

  const uploadToSupabase = async (uri: string, path: string) => {
    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      const arrayBuffer = await new Response(blob).arrayBuffer();
      const { data: uploadData, error } = await supabase.storage
        .from("avatars")
        .upload(path, arrayBuffer, {
          contentType: "image/jpeg",
          upsert: true,
        });

      if (error) throw error;
      const { data: urlData } = supabase.storage
        .from("avatars")
        .getPublicUrl(path);

      return urlData.publicUrl;
    } catch (e) {
      console.log("Upload error:", e);
      return null;
    }
  };

  const saveProfile = async () => {
    if (!user) return;
    setIsLoading(true);

    try {
      let finalAvatarUrl = data.avatarUrl;
      if (data.avatarUrl && !data.avatarUrl.startsWith("http")) {
        const path = `${user.id}/avatar_${Date.now()}.jpg`;
        const uploaded = await uploadToSupabase(data.avatarUrl, path);
        if (uploaded) finalAvatarUrl = uploaded;
      }

      // 1. Construct the DATA OBJECT as requested
      const finalRole =
        data.role === "Other 🌐" ? data.customRole : data.role;

      const finalDataObject = {
        identity: {
          fullName: data.fullName,
          username: data.username,
          role: finalRole,
          level: data.level,
          avatarUrl: finalAvatarUrl,
        },
        goals: {
          primary: data.goal,
          audience: data.targetAudience,
          action: data.action,
        },
        expertise: {
          field: data.primaryField,
          skills: data.skills,
          experience: data.yearsExperience,
          projects: data.projects,
        },
        style: {
          vibe: data.vibe,
          base: data.baseStyle,
          energy: data.energy,
        },
        social: {
          links: data.socialLinks,
          city: data.city,
          country: data.country,
        },
        permissions: data.permissions,
        visibility: data.visibility,
      };

      console.log(
        "📦 GENERATED DATA OBJECT (FOR PIPELINE):",
        JSON.stringify(finalDataObject, null, 2)
      );

      // 2. Map to existing Schema
      // Mapping 'role' to 'professional_category' enum
      let category = "other";
      const cleanRole = finalRole.split(" ")[0]; // Basic clean
      if (
        ["Founder", "Entrepreneur", "Student", "Freelancer"].includes(cleanRole)
      ) {
        category = cleanRole.toLowerCase();
      }

      // Generate AI Bio
      const bioResult = generateBio({
        display_name: data.fullName,
        professional_title: `${finalRole} (${data.level})`,
        role_category: category,
        skills: data.skills,
        tagline: `${finalRole} | ${data.primaryField.join(", ")}`,
        city: data.city,
        country: data.country,
        personalities: [data.vibe],
        goals: [data.goal]
      });

      const updates = {
        id: user.id || undefined, // Ensure ID is present if creating
        full_name: data.fullName,
        username: data.username,
        avatar_url: finalAvatarUrl,
        city: data.city,
        country: data.country,
        professional_category: category,
        job_title: `${finalRole} (${data.level})`, // Storing level in job title or combined
        headline: `${finalRole} | ${data.primaryField.join(", ")}`,
        industry: data.primaryField.join(", "),
        skills: data.skills,
        // Store targets in 'looking_for' array
        looking_for: data.targetAudience,
        bio: bioResult.full_bio, // Use AI Generated Bio
        intelligence_identity: { short_bio: bioResult.short_bio }, // Save short bio

        // NEW COLUMNS
        onboarding_data: finalDataObject,
        primary_field: data.primaryField[0],
        experience_level: data.level,
        working_goal: data.goal,

        // Socials - flattening the first ones found
        linkedin_url: data.socialLinks.find((l) => l.platform === "LinkedIn")
          ?.url,
        twitter_url: data.socialLinks.find((l) => l.platform === "Twitter/X")
          ?.url,
        github_url: data.socialLinks.find((l) => l.platform === "GitHub")?.url,
        website_url: data.socialLinks.find((l) => l.platform === "Website")
          ?.url,

        // Settings mapping
        is_public: data.visibility === "Public",
        is_profile_complete: true,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase.from("profiles").upsert(updates);

      if (error) throw error;

      // Update Business Card preferences based on Style
      await supabase.from("business_cards").upsert({
        user_id: user.id,
        template_id: data.vibe.toLowerCase().replace(/\s/g, "_"), // e.g. clean_&_minimal
        primary_color:
          data.energy === "Dynamic"
            ? "#ef4444"
            : data.energy === "Calm"
              ? "#2E4A7D"
              : "#2E4A7D",
      });

      // Update AI Permissions in user_settings
      await supabase.from("user_settings").upsert({
        user_id: user.id,
        ai_permissions: data.permissions,
        updated_at: new Date().toISOString(),
      });

      triggerHaptic("success");
      clearNewSignupFlag();
      await refreshProfileStatus();
    } catch (error: any) {
      Alert.alert("Error", error.message);
      setIsLoading(false);
    }
  };

  const triggerHaptic = (type: "light" | "success" = "light") => {
    if (type === "success") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  // --- RENDER STEPS ---

  const renderScreen1 = () => (
    <Animated.View entering={FadeIn} style={styles.stepContainer}>
      <View style={styles.avatarSection}>
        <Pressable onPress={pickImage} style={styles.avatarWrapper}>
          {data.avatarUrl ? (
            <Image source={{ uri: data.avatarUrl }} style={styles.avatar} />
          ) : (
            <LinearGradient
              colors={["#2E4A7D", "#2E4A7D"]}
              style={styles.avatarPlaceholder}
            >
              <Camera size={32} color="rgba(255,255,255,0.8)" />
            </LinearGradient>
          )}
          <View style={styles.editBadge}>
            <Camera size={12} color="#FFF" />
          </View>
        </Pressable>
        <ThemedText style={styles.helperText}>Upload Profile Photo</ThemedText>
      </View>

      <InputField
        placeholder="Full Name"
        value={data.fullName}
        onChangeText={(text: string) => updateData("fullName", text)}
        icon={User}
      />

      <InputField
        placeholder="Username"
        value={data.username}
        onChangeText={(text: string) => updateData("username", text)}
        icon={Link2}
        autoCapitalize="none"
      />
      {data.username.length > 0 && (
        <ThemedText style={styles.previewText}>
          {data.username}.nexai.com
        </ThemedText>
      )}

      <ThemedText style={styles.sectionLabel}>
        What best describes you?
      </ThemedText>
      <View style={styles.grid}>
        {PROFESSIONAL_ROLES.map((role) => (
          <SelectionChip
            key={role}
            label={role}
            selected={data.role === role}
            onPress={() => toggleSelection("role", role)}
          />
        ))}
      </View>
      {data.role === "Other 🌐" && (
        <View style={{ marginTop: 15 }}>
          <InputField
            placeholder="Specify your role..."
            value={data.customRole}
            onChangeText={(t: string) => updateData("customRole", t)}
            icon={User}
          />
        </View>
      )}

      <ThemedText style={styles.sectionLabel}>Current Level</ThemedText>
      <View style={styles.grid}>
        {EXPERIENCE_LEVELS.map((lvl) => (
          <SelectionChip
            key={lvl}
            label={lvl}
            selected={data.level === lvl}
            onPress={() => toggleSelection("level", lvl)}
          />
        ))}
      </View>
    </Animated.View>
  );

  const renderScreen2 = () => (
    <Animated.View entering={FadeIn} style={styles.stepContainer}>
      <ThemedText style={styles.sectionLabel}>Why are you joining?</ThemedText>
      <View style={styles.list}>
        {JOINING_GOALS.map((goal) => (
          <Pressable
            key={goal}
            onPress={() => toggleSelection("goal", goal)}
            style={[
              styles.listItem,
              data.goal === goal && styles.listItemSelected,
            ]}
          >
            <ThemedText
              style={[
                styles.listItemText,
                data.goal === goal && { color: "#FFF", fontWeight: "600" },
              ]}
            >
              {goal}
            </ThemedText>
            {data.goal === goal && <Check size={16} color="#FFF" />}
          </Pressable>
        ))}
      </View>

      <ThemedText style={styles.sectionLabel}>Who should discover you?</ThemedText>
      <View style={styles.grid}>
        {TARGET_AUDIENCE.map((aud) => (
          <SelectionChip
            key={aud}
            label={aud}
            selected={data.targetAudience.includes(aud)}
            onPress={() => toggleSelection("targetAudience", aud, true)}
          />
        ))}
      </View>

      <ThemedText style={styles.sectionLabel}>
        What action should people take? (Select multiple)
      </ThemedText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ maxHeight: 50 }}
      >
        {CALL_TO_ACTION.map((action) => (
          <Pressable
            key={action}
            onPress={() => toggleSelection("action", action, true)}
            style={[
              styles.horizontalChip,
              data.action.includes(action) && styles.horizontalChipSelected,
            ]}
          >
            <ThemedText
              style={{ color: data.action.includes(action) ? "#FFF" : "#aaa" }}
            >
              {action}
            </ThemedText>
          </Pressable>
        ))}
      </ScrollView>
    </Animated.View>
  );

  const renderScreen3 = () => {
    // Collect all relevant skills based on selected fields
    const relevantSkills = Array.from(
      new Set(
        data.primaryField.length > 0
          ? data.primaryField.reduce<string[]>((acc, f) => {
            const skills = SKILLS_BY_FIELD[f] || [];
            return [...acc, ...skills];
          }, [])
          : SKILLS_BY_FIELD["Other"]
      )
    );

    return (
      <Animated.View entering={FadeIn} style={styles.stepContainer}>
        <ThemedText style={styles.sectionLabel}>Select Primary Field</ThemedText>
        <View style={styles.cardGrid}>
          {PRIMARY_FIELDS.map((field) => (
            <Pressable
              key={field.label}
              onPress={() => toggleSelection("primaryField", field.label, true)}
              style={[
                styles.cardChip,
                data.primaryField.includes(field.label) &&
                styles.cardChipSelected,
              ]}
            >
              <field.icon
                size={24}
                color={
                  data.primaryField.includes(field.label) ? "#FFF" : "#aaa"
                }
              />
              <View style={{ flex: 1, justifyContent: "center" }}>
                <ThemedText
                  style={[
                    styles.cardChipText,
                    data.primaryField.includes(field.label) && {
                      color: "#FFF",
                    },
                  ]}
                >
                  {field.label}
                </ThemedText>
                <ThemedText style={styles.cardChipDesc}>
                  {field.desc}
                </ThemedText>
              </View>
              {data.primaryField.includes(field.label) && (
                <View style={{ position: "absolute", top: 8, right: 8 }}>
                  <Check size={16} color="#FFF" />
                </View>
              )}
            </Pressable>
          ))}
        </View>

        <ThemedText style={styles.sectionLabel}>Years of Experience</ThemedText>
        <View style={styles.grid}>
          {["< 1", "1-3", "3-5", "5-10", "10+"].map((yr) => (
            <SelectionChip
              key={yr}
              label={yr}
              selected={data.yearsExperience === yr}
              onPress={() => toggleSelection("yearsExperience", yr)}
            />
          ))}
        </View>

        <ThemedText style={styles.sectionLabel}>Skills (Select a few)</ThemedText>

        {/* Selected Skills Reference List */}
        {data.skills.length > 0 && (
          <View style={[styles.grid, { marginBottom: 16 }]}>
            {data.skills.map((s) => (
              <Pressable
                key={s}
                onPress={() => toggleSelection("skills", s, true)}
                style={styles.selectedSkillChip}
              >
                <ThemedText style={styles.selectedSkillText}>{s}</ThemedText>
                <X size={14} color="#FFF" />
              </Pressable>
            ))}
          </View>
        )}

        <View style={styles.grid}>
          {relevantSkills.map((s) => {
            // If already selected, hide from list (or keep style distinct)
            // User requested "list all entered skills... so they can add or delt them whenever".
            // If I remove them from here, user can't re-add easily? No, they can use Custom or re-select if I toggle.
            // But if I remove them from suggestions, it's cleaner.
            if (data.skills.includes(s)) return null;

            return (
              <SelectionChip
                key={s}
                label={s}
                selected={false}
                onPress={() => toggleSelection("skills", s, true)}
              />
            );
          })}

          <SelectionChip
            label="+ Add Custom"
            selected={isAddingSkill}
            onPress={() => setIsAddingSkill(!isAddingSkill)}
          />
        </View>

        {isAddingSkill && (
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Type skill & press enter..."
              placeholderTextColor="rgba(255,255,255,0.3)"
              value={customSkill}
              onChangeText={setCustomSkill}
              onSubmitEditing={() => {
                if (customSkill.trim()) {
                  toggleSelection("skills", customSkill.trim(), true);
                  setCustomSkill("");
                }
              }}
            />
            <Pressable onPress={() => {
              if (customSkill.trim()) {
                toggleSelection("skills", customSkill.trim(), true);
                setCustomSkill("");
              }
            }} style={{ paddingRight: 16 }}>
              <Check size={20} color="#00C2FF" />
            </Pressable>
          </View>
        )}
      </Animated.View>
    );
  };

  const renderScreen4 = () => {
    return (
      <Animated.View entering={FadeIn} style={styles.stepContainer}>
        <ThemedText style={styles.sectionLabel}>Define your aesthetic</ThemedText>
        <ThemedText style={styles.sectionSubLabel}>
          Choose the visual language for your profile.
        </ThemedText>

        <View style={styles.vibeGrid}>
          {VIBES.map((v) => {
            const isSelected = data.vibe === v.label;
            const Icon = v.icon;

            return (
              <Pressable
                key={v.label}
                onPress={() => toggleSelection("vibe", v.label)}
                style={[
                  styles.vibeCardVertical,
                  isSelected && styles.vibeCardVerticalSelected,
                ]}
              >
                <LinearGradient
                  colors={v.colors as any}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.vibeCardGradientVertical}
                >
                  <View style={styles.vibeIconBadge}>
                    {Icon && (
                      <Icon
                        size={16}
                        color={isSelected ? "#FFF" : "rgba(255,255,255,0.7)"}
                      />
                    )}
                  </View>

                  <View style={styles.vibeCardContent}>
                    <ThemedText style={styles.vibeTitleVertical}>
                      {v.label}
                    </ThemedText>
                    <ThemedText style={styles.vibeDescVertical}>
                      {v.desc}
                    </ThemedText>
                  </View>

                  {isSelected && (
                    <View style={styles.checkOverlayVertical}>
                      <Check size={14} color="#FFF" />
                    </View>
                  )}
                </LinearGradient>
              </Pressable>
            );
          })}
        </View>

        <ThemedText style={styles.sectionLabel}>Interface Mode</ThemedText>
        <View style={styles.segmentedControl}>
          {(["Dark", "Light", "Auto"] as const).map((mode) => {
            const isActive = data.baseStyle === mode;
            return (
              <Pressable
                key={mode}
                onPress={() => updateData("baseStyle", mode)}
                style={[
                  styles.segmentedButton,
                  isActive && styles.segmentedButtonActive,
                ]}
              >
                <ThemedText
                  style={[
                    styles.segmentedButtonText,
                    isActive && styles.segmentedButtonTextActive,
                  ]}
                >
                  {mode}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>

        <ThemedText style={styles.sectionLabel}>Profile Energy</ThemedText>
        <View style={styles.row}>
          {ENERGY_LEVELS.map((e) => {
            const isSelected = data.energy === e.label;
            const Icon = e.icon;

            return (
              <Pressable
                key={e.label}
                onPress={() => toggleSelection("energy", e.label)}
                style={[
                  styles.energyCard,
                  isSelected && styles.energyCardSelected,
                ]}
              >
                <LinearGradient
                  colors={e.colors as any}
                  style={styles.energyGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  {Icon && <Icon size={24} color="#FFF" />}
                  <ThemedText style={styles.energyTitle}>{e.label}</ThemedText>
                </LinearGradient>
              </Pressable>
            );
          })}
        </View>
      </Animated.View>
    );
  };

  const renderScreen5 = () => {
    return (
      <Animated.View entering={FadeIn} style={styles.stepContainer}>
        {/* Location Section */}
        <ThemedText style={styles.sectionLabel}>Location Presence</ThemedText>

        {/* Abstract Map Visual Hint */}
        <View style={styles.mapVisualContainer}>
          <LinearGradient
            colors={['rgba(0,194,255,0.15)', 'rgba(0,194,255,0.02)']}
            style={styles.mapVisualGradient}
          >
            <MapPin size={32} color="#00C2FF" />
            <ThemedText style={styles.mapVisualText}>Select your home base</ThemedText>
          </LinearGradient>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingRight: 20 }}
          style={{ marginBottom: 16, maxHeight: 45 }}
        >
          {[...TOP_COUNTRIES, ...TOP_CITIES].map(loc => (
            <SelectionChip
              key={loc}
              label={loc}
              selected={data.city === loc || data.country === loc}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                if (TOP_COUNTRIES.includes(loc)) {
                  updateData("country", loc);
                } else {
                  updateData("city", loc);
                  const mapped = CITY_TO_COUNTRY[loc];
                  if (mapped) updateData("country", mapped);
                }
              }}
            />
          ))}
        </ScrollView>

        <View style={{ flexDirection: 'row', gap: 12, marginBottom: 20 }}>
          <View style={{ flex: 1 }}>
            <InputField
              placeholder="City"
              value={data.city}
              onChangeText={(t: string) => updateData("city", t)}
              icon={MapPin}
            />
          </View>
          <View style={{ flex: 1 }}>
            <InputField
              placeholder="Country"
              value={data.country}
              onChangeText={(t: string) => updateData("country", t)}
              icon={Globe}
            />
          </View>
        </View>

        <View style={styles.divider} />

        {/* Social Section */}
        <ThemedText style={styles.sectionLabel}>
          Social Footprint
        </ThemedText>
        <ThemedText style={styles.sectionSubLabel}>Connect your professional links.</ThemedText>

        <View style={{ gap: 12 }}>
          {[
            { name: "LinkedIn", icon: Linkedin, color: '#0077b5' },
            { name: "Twitter/X", icon: Twitter, color: '#1DA1F2' },
            { name: "GitHub", icon: Github, color: '#FFF' },
            { name: "Instagram", icon: Instagram, color: '#E4405F' },
            { name: "Website", icon: Globe, color: '#00C2FF' },
          ].map((p) => {
            const existing = data.socialLinks.find((l) => l.platform === p.name);
            return (
              <View key={p.name} style={[
                styles.socialInputRowEnhanced,
                existing?.url && styles.socialInputRowActive
              ]}>
                <View style={[styles.socialIconContainer, { backgroundColor: p.color + '20' }]}>
                  <p.icon size={18} color={p.color} />
                </View>
                <TextInput
                  placeholder={`${p.name} URL / Handle`}
                  placeholderTextColor="rgba(255,255,255,0.3)"
                  style={styles.socialInputNew}
                  value={existing?.url || ""}
                  onChangeText={(t) => {
                    const filtered = data.socialLinks.filter(
                      (l) => l.platform !== p.name
                    );
                    if (t) filtered.push({ platform: p.name, url: t });
                    updateData("socialLinks", filtered);
                  }}
                  onBlur={() => {
                    if (existing?.url) {
                      const formatted = formatSocialHandle(p.name, existing.url);
                      if (formatted !== existing.url) {
                        const filtered = data.socialLinks.filter(
                          (l) => l.platform !== p.name
                        );
                        filtered.push({ platform: p.name, url: formatted });
                        updateData("socialLinks", filtered);
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      }
                    }
                  }}
                  autoCapitalize="none"
                />
                {existing?.url && (
                  <Check size={14} color="#00C2FF" style={{ marginRight: 12 }} />
                )}
              </View>
            );
          })}
        </View>
      </Animated.View>
    );
  };

  const renderScreen6 = () => (
    <Animated.View entering={FadeIn} style={styles.stepContainer}>
      <ThemedText style={styles.sectionLabel}>AI Assistant Settings</ThemedText>
      <View style={styles.premiumCardContainer}>
        <View style={styles.permissionRowEnhanced}>
          <View style={{ flex: 1 }}>
            <ThemedText style={styles.permTitle}>Smart Enhancement</ThemedText>
            <ThemedText style={styles.permDesc}>Allow AI to polish your profile details</ThemedText>
          </View>
          <Switch
            value={data.permissions.improveProfile}
            onValueChange={(v) =>
              setData((d) => ({
                ...d,
                permissions: { ...d.permissions, improveProfile: v },
              }))
            }
            trackColor={{ true: "#00C2FF", false: "#0E2445" }}
            thumbColor={Platform.OS === 'ios' ? undefined : (data.permissions.improveProfile ? "#FFF" : "#444")}
          />
        </View>
        <View style={styles.dividerLight} />
        <View style={styles.permissionRowEnhanced}>
          <View style={{ flex: 1 }}>
            <ThemedText style={styles.permTitle}>Optimize Discovery</ThemedText>
            <ThemedText style={styles.permDesc}>Boost ranking in recruiter searches</ThemedText>
          </View>
          <Switch
            value={data.permissions.optimizeDiscovery}
            onValueChange={(v) =>
              setData((d) => ({
                ...d,
                permissions: { ...d.permissions, optimizeDiscovery: v },
              }))
            }
            trackColor={{ true: "#00C2FF", false: "#0E2445" }}
            thumbColor={Platform.OS === 'ios' ? undefined : (data.permissions.optimizeDiscovery ? "#FFF" : "#444")}
          />
        </View>
      </View>

      <ThemedText style={styles.sectionLabel}>Profile Visibility</ThemedText>
      <View style={{ gap: 12 }}>
        {[
          { label: "Public", desc: "Visible to everyone on and off NEX AI", icon: Globe },
          { label: "Network Only", desc: "Only visible to your confirmed connections", icon: Users },
          { label: "Private", desc: "Hidden from search, invite only", icon: Shield },
        ].map((v) => {
          const isSelected = data.visibility === v.label;
          const VIcon = v.icon;
          return (
            <Pressable
              key={v.label}
              onPress={() => updateData("visibility", v.label)}
              style={[
                styles.visibilityCard,
                isSelected && styles.visibilityCardSelected,
              ]}
            >
              <View style={[styles.visibilityIconContainer, isSelected && { backgroundColor: 'rgba(0,194,255,0.2)' }]}>
                <VIcon size={20} color={isSelected ? "#00C2FF" : "#888"} />
              </View>
              <View style={{ flex: 1 }}>
                <ThemedText style={[styles.visibilityTitle, isSelected && { color: "#FFF" }]}>{v.label}</ThemedText>
                <ThemedText style={styles.visibilityDesc}>{v.desc}</ThemedText>
              </View>
              {isSelected && (
                <View style={styles.radioOuter}>
                  <View style={styles.radioInner} />
                </View>
              )}
              {!isSelected && (
                <View style={styles.radioOuterEmpty} />
              )}
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      <LinearGradient
        colors={["#0B1F3B", "#0E2445"]}
        style={StyleSheet.absoluteFill}
      />
      <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />

      {/* HEADER */}
      <View style={[styles.header, { marginTop: insets.top }]}>
        <View style={styles.progressBar}>
          {STEPS.map((_, i) => (
            <View
              key={i}
              style={[
                styles.progressPill,
                i < currentStep && styles.progressPillActive,
              ]}
            />
          ))}
        </View>
        <View style={styles.headerContent}>
          {currentStep > 1 && (
            <Pressable onPress={handleBack} style={styles.backBtn}>
              <ChevronLeft size={24} color="#FFF" />
            </Pressable>
          )}
          <View style={{ flex: 1 }}>
            <ThemedText style={styles.stepName}>
              Step {currentStep} of {STEPS.length}
            </ThemedText>
            <ThemedText style={styles.headerTitle}>
              {STEPS[currentStep - 1].title}
            </ThemedText>
            <ThemedText style={styles.stepSubtitle}>
              {STEPS[currentStep - 1].subtitle}
            </ThemedText>
          </View>
          <View style={styles.iconCircle}>
            {React.createElement(STEPS[currentStep - 1].icon, {
              size: 20,
              color: "#00C2FF",
            })}
          </View>
        </View>
      </View>

      {/* CONTENT */}
      <ScrollView
        ref={scrollViewRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 100 },
        ]}
      >
        {currentStep === 1 && renderScreen1()}
        {currentStep === 2 && renderScreen2()}
        {currentStep === 3 && renderScreen3()}
        {currentStep === 4 && renderScreen4()}
        {currentStep === 5 && renderScreen5()}
        {currentStep === 6 && renderScreen6()}
      </ScrollView>

      {/* FOOTER */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 20 }]}>
        <LinearGradient
          colors={["transparent", "rgba(11, 31, 59, 0.9)", "#0B1F3B"]}
          style={StyleSheet.absoluteFill}
        />
        <Pressable
          onPress={handleNext}
          disabled={isLoading}
          style={({ pressed }) => [
            styles.nextBtn,
            pressed && { transform: [{ scale: 0.98 }] },
            isLoading && { opacity: 0.7 },
          ]}
        >
          <LinearGradient
            colors={["#00A3D9", "#00C2FF"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.nextBtnGradient}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <ThemedText style={styles.nextBtnText}>
                  {currentStep === STEPS.length ? "Finish & Build" : "Continue"}
                </ThemedText>
                <ChevronRight size={20} color="#FFF" />
              </>
            )}
          </LinearGradient>
        </Pressable>
        {currentStep < STEPS.length && (
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setCurrentStep((prev) => Math.min(prev + 1, STEPS.length));
            }}
            style={styles.skipLink}
          >
            <ThemedText style={styles.skipLinkText}>Skip for now</ThemedText>
          </Pressable>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0B1F3B",
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 20,
    gap: 12,
  },
  progressBar: {
    flexDirection: "row",
    gap: 4,
    marginBottom: 10,
    width: "100%",
  },
  progressPill: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  progressPillActive: {
    backgroundColor: "#00C2FF",
  },
  stepName: {
    color: "#8DA4C4",
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  headerTitle: {
    color: "#FFF",
    fontSize: 24,
    fontWeight: "800",
  },
  stepSubtitle: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 14,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0, 194, 255, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(0, 194, 255, 0.3)",
  },
  backBtn: {
    padding: 8,
    marginRight: 4,
  },
  content: {
    paddingHorizontal: 20,
  },
  stepContainer: {
    gap: 24,
  },
  sectionLabel: {
    color: "#8DA4C4",
    fontSize: 14,
    fontWeight: "600",
    marginTop: 8,
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  avatarSection: {
    alignItems: "center",
    marginBottom: 20,
  },
  avatarWrapper: {
    position: "relative",
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: "#FFF",
  },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  editBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#00C2FF",
    padding: 6,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#0B1F3B",
  },
  helperText: {
    color: "#3A5A8F",
    fontSize: 14,
    marginTop: 10,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    height: 56,
  },
  inputIconWrapper: {
    paddingLeft: 16,
  },
  input: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 16,
    color: "#FFF",
    fontSize: 16,
  },
  previewText: {
    color: "#22c55e",
    fontSize: 13,
    marginTop: -16,
    marginLeft: 4,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    flexDirection: "row",
    alignItems: "center",
  },
  chipSelected: {
    backgroundColor: "#0087B3",
    borderColor: "#00C2FF",
  },
  chipText: {
    color: "#8DA4C4",
    fontSize: 14,
    fontWeight: "500",
  },
  chipTextSelected: {
    color: "#FFF",
  },
  checkBadge: {
    marginLeft: 6,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 10,
    padding: 2,
  },
  list: {
    gap: 12,
  },
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255,255,255,0.03)",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  listItemSelected: {
    backgroundColor: "rgba(79, 70, 229, 0.2)",
    borderColor: "#00C2FF",
  },
  listItemText: {
    color: "#8DA4C4",
    fontSize: 16,
  },
  horizontalChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    marginRight: 10,
  },
  horizontalChipSelected: {
    backgroundColor: "#2E4A7D",
    borderColor: "#00C2FF",
  },
  cardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "space-between",
  },
  cardChip: {
    width: "48%",
    padding: 16,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    marginBottom: 10,
  },
  cardChipSelected: {
    backgroundColor: "#0087B3",
    borderColor: "#00C2FF",
  },
  cardChipText: {
    color: "#8DA4C4",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "left",
  },
  cardChipDesc: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 11,
    marginTop: 2,
  },
  bigSelectDesc: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 13,
    marginTop: 4,
  },
  selectedSkillChip: {
    backgroundColor: "#0087B3",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    marginRight: 8,
    marginBottom: 8,
    gap: 6,
  },
  selectedSkillText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "600",
  },
  vibeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "space-between",
    marginBottom: 24,
  },
  vibeCardVertical: {
    width: "48%",
    aspectRatio: 0.8,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  vibeCardVerticalSelected: {
    borderColor: "#00C2FF",
    borderWidth: 2,
    transform: [{ scale: 1.02 }],
  },
  vibeCardGradientVertical: {
    flex: 1,
    padding: 12,
    justifyContent: "space-between",
  },
  vibeCardContent: {
    marginTop: "auto",
  },
  vibeTitleVertical: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4,
  },
  vibeDescVertical: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 11,
  },
  vibeIconBadge: {
    alignSelf: "flex-end",
    backgroundColor: "rgba(255,255,255,0.1)",
    padding: 6,
    borderRadius: 20,
  },
  checkOverlayVertical: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: "#00C2FF",
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionSubLabel: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 14,
    marginBottom: 16,
    marginTop: -8,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  energyCard: {
    flex: 1,
    marginHorizontal: 4,
    borderRadius: 20,
    height: 100,
    overflow: "hidden",
  },
  energyCardSelected: {
    borderWidth: 2,
    borderColor: "#FFF",
    transform: [{ scale: 1.02 }],
  },
  energyGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 10,
  },
  energyTitle: {
    color: "#FFF",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 8,
    textAlign: "center",
  },
  socialInputRowEnhanced: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    height: 56,
  },
  socialInputRowActive: {
    borderColor: "rgba(0,194,255,0.5)",
    backgroundColor: "rgba(0,194,255,0.05)",
  },
  socialIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  socialInputNew: {
    flex: 1,
    color: "#FFF",
    fontSize: 14,
    paddingHorizontal: 12,
  },
  mapVisualContainer: {
    height: 100,
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(0,194,255,0.2)",
  },
  mapVisualGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  mapVisualText: {
    fontSize: 12,
    color: "rgba(255,255,255,0.6)",
    fontWeight: "500",
  },
  premiumCardContainer: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 20,
    padding: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    marginBottom: 24,
  },
  permissionRowEnhanced: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  dividerLight: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.05)",
    marginHorizontal: 16,
  },
  visibilityCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "transparent",
    gap: 16,
  },
  visibilityCardSelected: {
    borderColor: "rgba(0,194,255,0.5)",
    backgroundColor: "rgba(0,194,255,0.08)",
  },
  visibilityIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
    justifyContent: "center",
  },
  visibilityTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "rgba(255,255,255,0.7)",
  },
  visibilityDesc: {
    fontSize: 12,
    color: "rgba(255,255,255,0.4)",
    marginTop: 2,
  },
  permTitle: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "600",
  },
  permDesc: {
    color: "#3A5A8F",
    fontSize: 12,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.1)",
    marginVertical: 16,
  },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  nextBtn: {
    borderRadius: 30,
    overflow: "hidden",
    shadowColor: "#00C2FF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  nextBtnGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    gap: 8,
  },
  nextBtnText: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "700",
  },
  segmentedControl: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 12,
    padding: 4,
    marginBottom: 8,
  },
  segmentedButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentedButtonActive: {
    backgroundColor: "rgba(255,255,255,0.1)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2,
  },
  segmentedButtonText: {
    color: "rgba(255,255,255,0.4)",
    fontSize: 14,
    fontWeight: "500",
  },
  segmentedButtonTextActive: {
    color: "#FFF",
    fontWeight: "600",
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#00C2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#00C2FF",
  },
  radioOuterEmpty: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.2)",
  },
  skipLink: {
    alignItems: "center",
    paddingVertical: 12,
    marginTop: 4,
  },
  skipLinkText: {
    color: "rgba(255,255,255,0.4)",
    fontSize: 14,
    fontWeight: "500",
  },
});
