import React, { useState, useEffect } from "react";
import {
    View,
    TextInput,
    Pressable,
    ActivityIndicator,
    StyleSheet,
    Alert,
    KeyboardAvoidingView,
    Platform,
    Dimensions,
    Text,
    Keyboard,
} from "react-native";
import Animated, {
    FadeIn,
    FadeOut,
    SlideInDown,
    FadeInDown,
    Layout,
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withTiming,
    withSequence,
    Easing,
    interpolate,
    useDerivedValue,
    interpolateColor,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Mail, Lock, Chrome, ArrowRight, Eye, EyeOff } from "lucide-react-native";
import { useAuth } from "@/hooks/useAuth";
import { ThemedText } from "@/components/ThemedText";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useNavigation } from "@react-navigation/native";

const { width, height } = Dimensions.get("window");

// Blob Component for Animated Background
const AnimatedBlob = ({
    delay = 0,
    duration = 10000,
    startPos = { x: 0, y: 0 },
    colors = ["#0B1F3B", "#2E4A7D", "transparent"],
    size = 300
}: any) => {
    const translateX = useSharedValue(startPos.x);
    const translateY = useSharedValue(startPos.y);
    const scale = useSharedValue(1);

    useEffect(() => {
        translateX.value = withRepeat(
            withSequence(
                withTiming(startPos.x + 100, { duration: duration, easing: Easing.inOut(Easing.quad) }),
                withTiming(startPos.x - 100, { duration: duration * 1.2, easing: Easing.inOut(Easing.quad) }),
                withTiming(startPos.x, { duration: duration, easing: Easing.inOut(Easing.quad) })
            ),
            -1,
            true
        );

        translateY.value = withRepeat(
            withSequence(
                withTiming(startPos.y - 100, { duration: duration * 1.1, easing: Easing.inOut(Easing.quad) }),
                withTiming(startPos.y + 100, { duration: duration * 0.9, easing: Easing.inOut(Easing.quad) }),
                withTiming(startPos.y, { duration: duration, easing: Easing.inOut(Easing.quad) })
            ),
            -1,
            true
        );

        scale.value = withRepeat(
            withSequence(
                withTiming(1.2, { duration: duration * 0.8, easing: Easing.inOut(Easing.quad) }),
                withTiming(0.8, { duration: duration * 1.2, easing: Easing.inOut(Easing.quad) }),
                withTiming(1, { duration: duration, easing: Easing.inOut(Easing.quad) })
            ),
            -1,
            true
        );
    }, []);

    const style = useAnimatedStyle(() => ({
        transform: [
            { translateX: translateX.value },
            { translateY: translateY.value },
            { scale: scale.value }
        ],
    }));

    return (
        <Animated.View style={[{ position: "absolute", width: size, height: size }, style]}>
            <LinearGradient
                colors={colors}
                style={{ width: "100%", height: "100%", borderRadius: size / 2 }}
            />
        </Animated.View>
    );
};

// Animated Input Component
const AnimatedInput = ({
    icon: Icon,
    placeholder,
    value,
    onChangeText,
    secureTextEntry,
    isPasswordToggle
}: any) => {
    const [isFocused, setIsFocused] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const focusProgress = useSharedValue(0);

    useEffect(() => {
        focusProgress.value = withTiming(isFocused ? 1 : 0, { duration: 200 });
    }, [isFocused]);

    const animatedStyle = useAnimatedStyle(() => {
        const borderColor = interpolateColor(
            focusProgress.value,
            [0, 1],
            ["rgba(255,255,255,0.15)", "rgba(59, 130, 246, 0.6)"]
        );
        const borderWidth = interpolate(focusProgress.value, [0, 1], [1, 1.5]);

        return {
            borderColor,
            borderWidth,
        };
    });

    const handleTogglePassword = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setShowPassword(!showPassword);
    };

    return (
        <Animated.View style={[styles.inputWrapper, animatedStyle]}>
            <BlurView intensity={20} tint="light" style={StyleSheet.absoluteFill} />
            <View style={[styles.inputGroup, { backgroundColor: "rgba(0,0,0,0.2)" }]}>
                <View style={styles.inputIcon}>
                    <Icon size={20} color={isFocused ? "#60a5fa" : "rgba(255,255,255,0.7)"} />
                </View>
                <TextInput
                    placeholder={placeholder}
                    placeholderTextColor="rgba(255,255,255,0.5)"
                    value={value}
                    onChangeText={onChangeText}
                    style={styles.input}
                    autoCapitalize="none"
                    secureTextEntry={secureTextEntry && !showPassword}
                    onFocus={() => {
                        setIsFocused(true);
                        Haptics.selectionAsync();
                    }}
                    onBlur={() => setIsFocused(false)}
                />
                {isPasswordToggle && (
                    <Pressable onPress={handleTogglePassword} style={styles.eyeIcon} hitSlop={10}>
                        {showPassword ? (
                            <EyeOff size={20} color="rgba(255,255,255,0.5)" />
                        ) : (
                            <Eye size={20} color="rgba(255,255,255,0.5)" />
                        )}
                    </Pressable>
                )}
            </View>
        </Animated.View>
    );
};

export default function AuthScreen() {
    const insets = useSafeAreaInsets();
    const navigation = useNavigation();
    const { signIn, signUp, signInWithGoogle, loading: authLoading } = useAuth();

    const [isLogin, setIsLogin] = useState(true);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleAuth = async () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        if (!email || !password) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            setError("Please fill in all fields");
            return;
        }
        setError(null);
        setLoading(true);
        try {
            if (isLogin) {
                await signIn(email, password);
            } else {
                await signUp(email, password);
                Alert.alert("Success", "Account created! Please verify your email.");
                setIsLogin(true);
            }
        } catch (err: any) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            setError(err.message || "Something went wrong");
        } finally {
            setLoading(false);
        }
    };

    const handleGoogle = async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        try {
            setLoading(true);
            await signInWithGoogle();
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const toggleMode = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setIsLogin(!isLogin);
        setError(null);
        Layout.springify();
    };

    return (
        <View style={styles.container}>
            {/* Animated Video-like Background */}
            <View style={StyleSheet.absoluteFill}>
                <LinearGradient
                    colors={["#0f0c29", "#302b63", "#24243e"]}
                    style={StyleSheet.absoluteFill}
                />
                <AnimatedBlob
                    startPos={{ x: -50, y: 0 }}
                    colors={["rgba(100, 20, 200, 0.6)", "rgba(50, 10, 100, 0.3)", "transparent"]}
                    duration={8000}
                />
                <AnimatedBlob
                    startPos={{ x: width - 200, y: height - 300 }}
                    colors={["rgba(20, 100, 200, 0.6)", "rgba(10, 50, 100, 0.3)", "transparent"]}
                    duration={12000}
                    delay={2000}
                />
                <AnimatedBlob
                    startPos={{ x: width / 2 - 100, y: height / 2 }}
                    colors={["rgba(200, 50, 100, 0.5)", "transparent"]}
                    size={200}
                    duration={15000}
                />
                <BlurView intensity={30} style={StyleSheet.absoluteFill} tint="dark" />
            </View>

            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
                style={{ flex: 1 }}
            >
                <Animated.ScrollView
                    contentContainerStyle={[
                        styles.scrollContent,
                        {
                            paddingTop: insets.top + 40, // Added more padding to prevent clipping
                            paddingBottom: insets.bottom + 20
                        }
                    ]}
                    keyboardShouldPersistTaps="handled"
                    entering={FadeIn.duration(800)}
                    showsVerticalScrollIndicator={false}
                >
                    {/* Glass Card */}
                    <BlurView intensity={40} tint="dark" style={styles.glassCard}>

                        {/* Header Section */}
                        <View style={styles.header}>
                            <Animated.View
                                key={isLogin ? "login-title" : "signup-title"}
                                entering={SlideInDown.springify()}
                                exiting={FadeOut.duration(100)}
                            >
                                {/* Ensure text container has enough space */}
                                <View style={{ marginBottom: 8, alignItems: "center", paddingHorizontal: 10 }}>
                                    <ThemedText style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
                                        {isLogin ? "Welcome Back" : "Create Account"}
                                    </ThemedText>
                                </View>

                                <ThemedText style={styles.subtitle}>
                                    {isLogin
                                        ? "Enter your details to continue."
                                        : "Join us and start building today."}
                                </ThemedText>
                            </Animated.View>
                        </View>

                        {/* Google Sign In */}
                        <Pressable
                            onPress={handleGoogle}
                            disabled={loading || authLoading}
                            style={({ pressed }) => [
                                styles.googleBtn,
                                pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
                            ]}
                        >
                            {/* Custom Gradient Border Hack */}
                            <LinearGradient
                                colors={["rgba(255,255,255,0.2)", "rgba(255,255,255,0.05)"]}
                                style={StyleSheet.absoluteFill}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                            />

                            <Chrome size={20} color="#FFF" style={{ marginRight: 10 }} />
                            <ThemedText style={styles.googleBtnText}>Continue with Google</ThemedText>
                        </Pressable>

                        <View style={styles.divider}>
                            <View style={styles.dividerLine} />
                            <ThemedText style={styles.dividerText}>or email</ThemedText>
                            <View style={styles.dividerLine} />
                        </View>

                        {/* Form */}
                        <Animated.View layout={Layout.springify()} style={styles.form}>
                            {error && (
                                <Animated.View entering={FadeInDown} style={styles.errorContainer}>
                                    <ThemedText style={styles.errorText}>{error}</ThemedText>
                                </Animated.View>
                            )}

                            <AnimatedInput
                                icon={Mail}
                                placeholder="Email address"
                                value={email}
                                onChangeText={setEmail}
                            />

                            <AnimatedInput
                                icon={Lock}
                                placeholder="Password"
                                value={password}
                                onChangeText={setPassword}
                                secureTextEntry={true}
                                isPasswordToggle={true}
                            />

                            {isLogin && (
                                <Pressable
                                    onPress={() => {
                                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                        (navigation as any).navigate("ForgotPassword");
                                    }}
                                    style={{ alignSelf: "flex-end" }}
                                    hitSlop={10}
                                >
                                    <ThemedText style={styles.forgotPass}>Forgot Password?</ThemedText>
                                </Pressable>
                            )}

                            <Pressable
                                onPress={handleAuth}
                                disabled={loading || authLoading}
                                style={({ pressed }) => [
                                    styles.submitBtnContainer,
                                    pressed && { transform: [{ scale: 0.98 }] },
                                    (loading || authLoading) && { opacity: 0.7 },
                                ]}
                            >
                                <LinearGradient
                                    colors={["#00C2FF", "#2E4A7D", "#2E4A7D"]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                    style={styles.submitBtn}
                                >
                                    {loading || authLoading ? (
                                        <ActivityIndicator color="#FFF" />
                                    ) : (
                                        <>
                                            <ThemedText style={styles.submitBtnText}>
                                                {isLogin ? "Sign In" : "Sign Up"}
                                            </ThemedText>
                                            <ArrowRight size={18} color="#FFF" style={{ marginLeft: 8 }} />
                                        </>
                                    )}
                                </LinearGradient>
                            </Pressable>
                        </Animated.View>

                        {/* Toggle Mode */}
                        <Pressable
                            onPress={toggleMode}
                            style={styles.toggleBtn}
                            hitSlop={20}
                        >
                            <ThemedText style={styles.toggleText}>
                                {isLogin ? "New here? " : "Already have an account? "}
                                <ThemedText style={styles.toggleTextHighlight}>
                                    {isLogin ? "Sign up" : "Sign in"}
                                </ThemedText>
                            </ThemedText>
                        </Pressable>
                    </BlurView>
                </Animated.ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050505",
    },
    scrollContent: {
        flexGrow: 1,
        justifyContent: "center",
        padding: 16,
    },
    glassCard: {
        borderRadius: 30,
        paddingHorizontal: 24,
        paddingVertical: 32, // More internal padding
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.1)",
    },
    header: {
        marginBottom: 32,
        alignItems: "center",
    },
    title: {
        fontSize: 34,
        fontWeight: "800",
        color: "#FFF",
        textAlign: "center",
        // Standard shadow as a fallback for no gradient text in baseline RN
        textShadowColor: "rgba(59, 130, 246, 0.5)",
        textShadowOffset: { width: 0, height: 0 },
        textShadowRadius: 10,
        lineHeight: 42, // Fix clipping by increasing line height
    },
    subtitle: {
        fontSize: 16,
        color: "rgba(255,255,255,0.6)",
        textAlign: "center",
        marginTop: 8,
    },
    googleBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        height: 56,
        borderRadius: 16,
        marginBottom: 24,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.2)",
        backgroundColor: "rgba(0,0,0,0.3)",
    },
    googleBtnText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFF",
    },
    divider: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 24,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: "rgba(255,255,255,0.1)",
    },
    dividerText: {
        marginHorizontal: 16,
        color: "rgba(255,255,255,0.4)",
        fontSize: 14,
    },
    form: {
        gap: 16,
    },
    inputWrapper: {
        borderRadius: 16,
        overflow: "hidden",
        height: 56,
    },
    inputGroup: {
        flexDirection: "row",
        alignItems: "center",
        height: "100%",
        paddingHorizontal: 16,
    },
    inputIcon: {
        marginRight: 12,
    },
    input: {
        flex: 1,
        color: "#FFF",
        fontSize: 16,
        height: "100%",
    },
    eyeIcon: {
        padding: 8,
    },
    errorContainer: {
        backgroundColor: "rgba(239, 68, 68, 0.2)",
        padding: 12,
        borderRadius: 12,
        marginBottom: 8,
        borderWidth: 1,
        borderColor: "rgba(239, 68, 68, 0.3)",
    },
    errorText: {
        color: "#fca5a5",
        fontSize: 14,
        textAlign: "center",
    },
    forgotPass: {
        color: "#aeddff",
        fontSize: 14,
        fontWeight: "500",
        marginTop: -8,
        marginBottom: 8,
    },
    submitBtnContainer: {
        borderRadius: 30, // Pill shape
        overflow: 'hidden',
        marginTop: 8,
        shadowColor: "#2E4A7D",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.4,
        shadowRadius: 16,
        elevation: 8,
    },
    submitBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 18,
    },
    submitBtnText: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFF",
    },
    toggleBtn: {
        marginTop: 24,
        alignItems: "center",
        padding: 12,
    },
    toggleText: {
        color: "rgba(255,255,255,0.6)",
        fontSize: 14,
    },
    toggleTextHighlight: {
        color: "#60a5fa",
        fontWeight: "600",
    },
});
