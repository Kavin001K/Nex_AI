import React, { useState } from "react";
import {
  StyleSheet,
  View,
  TextInput,
  Pressable,
  Dimensions,
  Platform,
  Alert,
  ActivityIndicator,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  Layout,
  SlideInDown,
} from "react-native-reanimated";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Mail, Lock, ArrowRight, Chrome } from "lucide-react-native";

import { ThemedText } from "@/components/ThemedText";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");

export default function AuthScreen() {
  const insets = useSafeAreaInsets();
  const { signIn, signUp, signInWithGoogle, loading: authLoading } = useAuth();

  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAuth = async () => {
    if (!email || !password) {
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
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    try {
      setLoading(true);
      await signInWithGoogle();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
        style={{ flex: 1, justifyContent: "center" }}
      >
        <Animated.ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          entering={FadeIn.duration(500)}
        >
          {/* Header Section */}
          <View style={styles.header}>
            <Animated.View
              key={isLogin ? "login-title" : "signup-title"}
              entering={SlideInDown.springify()}
              exiting={FadeOut.duration(100)}
            >
              <ThemedText style={styles.title}>
                {isLogin ? "Welcome Back" : "Create Account"}
              </ThemedText>
              <ThemedText style={styles.subtitle}>
                {isLogin
                  ? "Enter your details to continue."
                  : "Join us and start building today."}
              </ThemedText>
            </Animated.View>
          </View>

          {/* Google Sign In (Primary) */}
          <Pressable
            onPress={handleGoogle}
            disabled={loading || authLoading}
            style={({ pressed }) => [
              styles.googleBtn,
              pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
            ]}
          >
            {/* Using Chrome icon as a proxy for Google logo in this minimalist set */}
            <Chrome size={20} color="#000" style={{ marginRight: 10 }} />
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

            <View style={styles.inputGroup}>
              <View style={styles.inputIcon}>
                <Mail size={20} color="#71717a" />
              </View>
              <TextInput
                placeholder="Email address"
                placeholderTextColor="#52525b"
                value={email}
                onChangeText={setEmail}
                style={styles.input}
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>

            <View style={styles.inputGroup}>
              <View style={styles.inputIcon}>
                <Lock size={20} color="#71717a" />
              </View>
              <TextInput
                placeholder="Password"
                placeholderTextColor="#52525b"
                value={password}
                onChangeText={setPassword}
                style={styles.input}
                secureTextEntry
              />
            </View>

            <Pressable
              onPress={handleAuth}
              disabled={loading || authLoading}
              style={({ pressed }) => [
                styles.submitBtn,
                pressed && { transform: [{ scale: 0.98 }] },
                (loading || authLoading) && { opacity: 0.7 },
              ]}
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
            </Pressable>
          </Animated.View>

          {/* Toggle Mode */}
          <Pressable
            onPress={() => {
              setIsLogin(!isLogin);
              setError(null);
              Layout.springify();
            }}
            style={styles.toggleBtn}
          >
            <ThemedText style={styles.toggleText}>
              {isLogin ? "New here? " : "Already have an account? "}
              <ThemedText style={styles.toggleTextHighlight}>
                {isLogin ? "Sign up" : "Sign in"}
              </ThemedText>
            </ThemedText>
          </Pressable>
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
    padding: 24,
  },
  header: {
    marginBottom: 32,
    alignItems: "center",
  },
  title: {
    fontSize: 32,
    fontWeight: "700",
    color: "#FFF",
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    color: "#a1a1aa",
    textAlign: "center",
  },
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF",
    paddingVertical: 16,
    borderRadius: 16,
    marginBottom: 24,
    shadowColor: "#FFF",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 2,
  },
  googleBtnText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#000",
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#27272a",
  },
  dividerText: {
    marginHorizontal: 16,
    color: "#52525b",
    fontSize: 14,
  },
  form: {
    gap: 16,
  },
  inputGroup: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1a1a2e",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#27272a",
    height: 56,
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
  errorContainer: {
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  errorText: {
    color: "#ef4444",
    fontSize: 14,
    textAlign: "center",
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#6366f1", // Indigo accent
    paddingVertical: 16,
    borderRadius: 16,
    marginTop: 8,
    shadowColor: "#6366f1",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  },
  submitBtnText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFF",
  },
  toggleBtn: {
    marginTop: 24,
    alignItems: "center",
    padding: 12,
  },
  toggleText: {
    color: "#a1a1aa",
    fontSize: 14,
  },
  toggleTextHighlight: {
    color: "#FFF",
    fontWeight: "600",
  },
});
