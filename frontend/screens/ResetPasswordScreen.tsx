import React, { useState, useEffect } from "react";
import {
    View,
    TextInput,
    Pressable,
    ActivityIndicator,
    StyleSheet,
    Dimensions,
    KeyboardAvoidingView,
    Platform,
    Alert,
} from "react-native";
import Animated, {
    FadeIn,
    FadeInDown,
    useSharedValue,
    useAnimatedStyle,
    withTiming,
    interpolateColor,
    interpolate,
    Easing,
    withRepeat,
    withSequence,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Lock, ArrowRight, Eye, EyeOff } from "lucide-react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useNavigation } from "@react-navigation/native";
import { supabase } from "@/lib/supabase";
import { ThemedText } from "@/components/ThemedText";

const { width, height } = Dimensions.get("window");

// Blob Component (Consistent with other Auth screens)
const AnimatedBlob = ({
    colors = ["#0B1F3B", "#2E4A7D", "transparent"],
    size = 300,
    startPos = { x: 0, y: 0 },
    duration = 10000,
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

const AnimatedInput = ({ icon: Icon, placeholder, value, onChangeText, secureTextEntry, isPasswordToggle }: any) => {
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
                    <Pressable onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon} hitSlop={10}>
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

export default function ResetPasswordScreen() {
    const navigation = useNavigation();
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleUpdatePassword = async () => {
        if (!password || !confirmPassword) {
            setError("Please fill in all fields");
            return;
        }

        if (password !== confirmPassword) {
            setError("Passwords do not match");
            return;
        }

        if (password.length < 6) {
            setError("Password must be at least 6 characters");
            return;
        }

        setError(null);
        setLoading(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

        try {
            const { error } = await supabase.auth.updateUser({
                password: password,
            });

            if (error) throw error;

            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Alert.alert(
                "Success",
                "Your password has been updated successfully. You can now sign in with your new password.",
                [{ text: "Sign In", onPress: () => (navigation as any).navigate('Auth') }]
            );
        } catch (err: any) {
            setError(err.message || "Failed to update password");
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <View style={styles.container}>
            {/* Animated Background */}
            <View style={StyleSheet.absoluteFill}>
                <LinearGradient
                    colors={["#0f0c29", "#302b63", "#24243e"]}
                    style={StyleSheet.absoluteFill}
                />
                <AnimatedBlob
                    startPos={{ x: -50, y: 0 }}
                    colors={["rgba(100, 20, 200, 0.4)", "rgba(50, 10, 100, 0.2)", "transparent"]}
                    duration={8000}
                />
                <AnimatedBlob
                    startPos={{ x: width - 200, y: height - 300 }}
                    colors={["rgba(20, 100, 200, 0.4)", "rgba(10, 50, 100, 0.2)", "transparent"]}
                    duration={12000}
                    delay={2000}
                />
                <BlurView intensity={30} style={StyleSheet.absoluteFill} tint="dark" />
            </View>

            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                style={styles.keyboardView}
            >
                <Animated.View 
                    entering={FadeIn.duration(800)}
                    style={styles.content}
                >
                    <BlurView intensity={40} tint="dark" style={styles.glassCard}>
                        <View style={styles.header}>
                            <ThemedText style={styles.title}>Reset Password</ThemedText>
                            <ThemedText style={styles.subtitle}>
                                Create a new secure password for your account.
                            </ThemedText>
                        </View>

                        {error && (
                            <Animated.View entering={FadeInDown} style={styles.errorContainer}>
                                <ThemedText style={styles.errorText}>{error}</ThemedText>
                            </Animated.View>
                        )}

                        <AnimatedInput
                            icon={Lock}
                            placeholder="New Password"
                            value={password}
                            onChangeText={setPassword}
                            secureTextEntry={true}
                            isPasswordToggle={true}
                        />

                        <AnimatedInput
                            icon={Lock}
                            placeholder="Confirm New Password"
                            value={confirmPassword}
                            onChangeText={setConfirmPassword}
                            secureTextEntry={true}
                            isPasswordToggle={true}
                        />

                        <Pressable
                            onPress={handleUpdatePassword}
                            disabled={loading}
                            style={({ pressed }) => [
                                styles.submitBtnContainer,
                                pressed && { transform: [{ scale: 0.98 }] },
                                loading && { opacity: 0.7 },
                            ]}
                        >
                            <LinearGradient
                                colors={["#00C2FF", "#2E4A7D", "#2E4A7D"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={styles.submitBtn}
                            >
                                {loading ? (
                                    <ActivityIndicator color="#FFF" />
                                ) : (
                                    <>
                                        <ThemedText style={styles.submitBtnText}>
                                            Update Password
                                        </ThemedText>
                                        <ArrowRight size={18} color="#FFF" style={{ marginLeft: 8 }} />
                                    </>
                                )}
                            </LinearGradient>
                        </Pressable>
                    </BlurView>
                </Animated.View>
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
        justifyContent: "center",
        padding: 20,
    },
    content: {
        width: "100%",
    },
    glassCard: {
        borderRadius: 30,
        paddingHorizontal: 24,
        paddingVertical: 40,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.1)",
    },
    header: {
        marginBottom: 32,
        alignItems: "center",
    },
    title: {
        fontSize: 32,
        fontWeight: "800",
        color: "#FFF",
        textAlign: "center",
        lineHeight: 40,
    },
    subtitle: {
        fontSize: 16,
        color: "rgba(255,255,255,0.6)",
        textAlign: "center",
        marginTop: 12,
        lineHeight: 22,
    },
    inputWrapper: {
        borderRadius: 16,
        overflow: "hidden",
        height: 56,
        marginBottom: 16,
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
    submitBtnContainer: {
        borderRadius: 30,
        overflow: 'hidden',
        marginTop: 24,
        shadowColor: "#00C2FF",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.3,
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
    errorContainer: {
        backgroundColor: "rgba(239, 68, 68, 0.2)",
        padding: 12,
        borderRadius: 12,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: "rgba(239, 68, 68, 0.3)",
    },
    errorText: {
        color: "#fca5a5",
        fontSize: 14,
        textAlign: "center",
    },
});
