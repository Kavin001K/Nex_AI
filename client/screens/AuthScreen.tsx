import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  View,
  TextInput,
  Pressable,
  ActivityIndicator,
  Dimensions,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withSequence,
  withRepeat,
  interpolate,
  Extrapolation,
  FadeIn,
  FadeOut,
  SlideInDown,
  SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { User, Lock, Eye, EyeOff, Mail, ArrowLeft } from "lucide-react-native";
import Svg, { Path, G, Defs, ClipPath, Rect } from "react-native-svg";

import { ThemedText } from "@/components/ThemedText";
import { useAuth } from "@/hooks/useAuth";
import {
  Colors,
  Spacing,
  BorderRadius,
  Gradients,
  Shadows,
  AnimationConfig,
} from "@/constants/theme";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Social Login Icons
const GoogleIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24">
    <Path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <Path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <Path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <Path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </Svg>
);

const AppleIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="#FFFFFF">
    <Path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
  </Svg>
);

const GitHubIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="#FFFFFF">
    <Path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
  </Svg>
);

type AuthMode = "login" | "signup" | "forgot-password";

export default function AuthScreen() {
  const insets = useSafeAreaInsets();
  const { signIn, signUp, signInWithOAuth, resetPassword } = useAuth();

  // Form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>("login");

  // Focus states
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [confirmPasswordFocused, setConfirmPasswordFocused] = useState(false);
  const [nameFocused, setNameFocused] = useState(false);

  // Refs
  const passwordInputRef = useRef<TextInput>(null);
  const confirmPasswordInputRef = useRef<TextInput>(null);
  const nameInputRef = useRef<TextInput>(null);

  // Animations
  const logoOpacity = useSharedValue(0);
  const logoLetterSpacing = useSharedValue(10);
  const cardTranslateY = useSharedValue(50);
  const cardOpacity = useSharedValue(0);
  const buttonScale = useSharedValue(1);
  const buttonOpacity = useSharedValue(1);
  const emailShake = useSharedValue(0);
  const passwordShake = useSharedValue(0);
  const orb1Position = useSharedValue(0);
  const orb2Position = useSharedValue(0);

  useEffect(() => {
    logoOpacity.value = withTiming(1, { duration: 800 });
    logoLetterSpacing.value = withSpring(2, AnimationConfig.spring);
    cardTranslateY.value = withSpring(0, AnimationConfig.spring);
    cardOpacity.value = withTiming(1, { duration: 600 });

    orb1Position.value = withRepeat(
      withTiming(1, { duration: 8000 }),
      -1,
      true,
    );
    orb2Position.value = withRepeat(
      withTiming(1, { duration: 10000 }),
      -1,
      true,
    );
  }, []);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    letterSpacing: logoLetterSpacing.value,
  }));

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: cardTranslateY.value }],
    opacity: cardOpacity.value,
  }));

  const buttonAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
    opacity: buttonOpacity.value,
  }));

  const emailInputStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: emailShake.value }],
  }));

  const passwordInputStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: passwordShake.value }],
  }));

  const orb1Style = useAnimatedStyle(() => {
    const translateX = interpolate(
      orb1Position.value,
      [0, 1],
      [-50, 50],
      Extrapolation.CLAMP,
    );
    const translateY = interpolate(
      orb1Position.value,
      [0, 1],
      [0, 100],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateX }, { translateY }],
    };
  });

  const orb2Style = useAnimatedStyle(() => {
    const translateX = interpolate(
      orb2Position.value,
      [0, 1],
      [30, -70],
      Extrapolation.CLAMP,
    );
    const translateY = interpolate(
      orb2Position.value,
      [0, 1],
      [50, -50],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateX }, { translateY }],
    };
  });

  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const shakeInput = (shakeValue: SharedValue<number>) => {
    shakeValue.value = withSequence(
      withTiming(-10, { duration: 50 }),
      withTiming(10, { duration: 50 }),
      withTiming(-10, { duration: 50 }),
      withTiming(10, { duration: 50 }),
      withTiming(0, { duration: 50 }),
    );
  };

  const triggerHaptic = async (
    type: "success" | "error" | "light" | "heavy",
  ) => {
    if (Platform.OS === "web") return;
    try {
      switch (type) {
        case "success":
          await Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Success,
          );
          break;
        case "error":
          await Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Error,
          );
          break;
        case "light":
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          break;
        case "heavy":
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          break;
      }
    } catch (e) {}
  };

  const handleSubmit = async () => {
    setError(null);
    setSuccessMessage(null);

    if (!validateEmail(email)) {
      shakeInput(emailShake);
      triggerHaptic("error");
      setError("Invalid email format");
      return;
    }

    if (authMode === "forgot-password") {
      setIsLoading(true);
      try {
        const { error: resetError } = await resetPassword(email);
        if (resetError) {
          triggerHaptic("error");
          setError(resetError.message);
        } else {
          triggerHaptic("success");
          setSuccessMessage("Password reset email sent! Check your inbox.");
        }
      } catch (e) {
        triggerHaptic("error");
        setError("Failed to send reset email");
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      shakeInput(passwordShake);
      triggerHaptic("error");
      setError("Password must be at least 6 characters");
      return;
    }

    if (authMode === "signup" && password !== confirmPassword) {
      triggerHaptic("error");
      setError("Passwords do not match");
      return;
    }

    setIsLoading(true);
    buttonOpacity.value = withRepeat(
      withTiming(0.8, { duration: 500 }),
      -1,
      true,
    );

    try {
      const { error: authError } =
        authMode === "signup"
          ? await signUp(email, password)
          : await signIn(email, password);

      if (authError) {
        triggerHaptic("error");
        // Parse error message for user-friendly display
        let errorMessage = authError.message;
        if (errorMessage.includes("Database error")) {
          errorMessage = "Account creation failed. Please try again.";
        } else if (errorMessage.includes("Invalid login")) {
          errorMessage = "Invalid email or password.";
        } else if (errorMessage.includes("Email not confirmed")) {
          errorMessage = "Please verify your email before signing in.";
        } else if (errorMessage.includes("User already registered")) {
          errorMessage = "An account with this email already exists.";
        }
        setError(errorMessage);
        buttonOpacity.value = withTiming(1, { duration: 200 });
      } else {
        triggerHaptic("success");
        if (authMode === "signup") {
          setSuccessMessage(
            "Account created! Please check your email to verify.",
          );
        }
      }
    } catch (e: any) {
      triggerHaptic("error");
      setError(e?.message || "An unexpected error occurred. Please try again.");
      buttonOpacity.value = withTiming(1, { duration: 200 });
    } finally {
      setIsLoading(false);
    }
  };

  const handleOAuthSignIn = async (provider: "google" | "apple" | "github") => {
    setError(null);
    setSuccessMessage(null);
    setOauthLoading(provider);
    triggerHaptic("light");

    try {
      const { error: oauthError } = await signInWithOAuth(provider);
      if (oauthError) {
        triggerHaptic("error");
        setError(oauthError.message);
      } else {
        triggerHaptic("success");
      }
    } catch (e) {
      triggerHaptic("error");
      setError("Failed to sign in with " + provider);
    } finally {
      setOauthLoading(null);
    }
  };

  const handlePressIn = () => {
    buttonScale.value = withSpring(0.96, AnimationConfig.springFast);
    triggerHaptic("light");
  };

  const handlePressOut = () => {
    buttonScale.value = withSpring(1, AnimationConfig.springFast);
  };

  const togglePasswordVisibility = () => {
    triggerHaptic("light");
    setShowPassword(!showPassword);
  };

  const switchAuthMode = (mode: AuthMode) => {
    triggerHaptic("light");
    setAuthMode(mode);
    setError(null);
    setSuccessMessage(null);
  };

  const getTitle = () => {
    switch (authMode) {
      case "signup":
        return "Create Account";
      case "forgot-password":
        return "Reset Password";
      default:
        return "Welcome Back";
    }
  };

  const getSubtitle = () => {
    switch (authMode) {
      case "signup":
        return "Join the future of AI";
      case "forgot-password":
        return "Enter your email to reset";
      default:
        return "Architect Your Reality";
    }
  };

  const getButtonText = () => {
    switch (authMode) {
      case "signup":
        return "CREATE ACCOUNT";
      case "forgot-password":
        return "SEND RESET LINK";
      default:
        return "SIGN IN";
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={Gradients.authBackground}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <Animated.View style={[styles.orb, styles.orb1, orb1Style]} />
      <Animated.View style={[styles.orb, styles.orb2, orb2Style]} />

      <KeyboardAwareScrollViewCompat
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + Spacing["2xl"],
            paddingBottom: insets.bottom + Spacing["2xl"],
          },
        ]}
      >
        {/* Back button for sub-modes */}
        {authMode !== "login" && (
          <Animated.View entering={FadeIn} style={styles.backButtonContainer}>
            <Pressable
              onPress={() => switchAuthMode("login")}
              style={styles.backButton}
            >
              <ArrowLeft size={24} color={Colors.dark.text} />
            </Pressable>
          </Animated.View>
        )}

        <View style={styles.brandContainer}>
          <Animated.Text style={[styles.brandText, logoStyle]}>
            NEX AI
          </Animated.Text>
          <ThemedText type="caption" style={styles.tagline}>
            {getSubtitle()}
          </ThemedText>
        </View>

        <Animated.View style={[styles.glassCardWrapper, cardStyle]}>
          <BlurView intensity={40} tint="dark" style={styles.glassCard}>
            <View style={styles.cardContent}>
              {/* Title */}
              <ThemedText type="h3" style={styles.cardTitle}>
                {getTitle()}
              </ThemedText>

              {/* Email Input */}
              <Animated.View style={[styles.inputContainer, emailInputStyle]}>
                <View
                  style={[
                    styles.inputWrapper,
                    emailFocused && styles.inputWrapperFocused,
                    error &&
                      !validateEmail(email) &&
                      email.length > 0 &&
                      styles.inputWrapperError,
                  ]}
                >
                  <Mail
                    size={20}
                    color={
                      emailFocused
                        ? Colors.dark.accent
                        : Colors.dark.textPlaceholder
                    }
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Email Address"
                    placeholderTextColor={Colors.dark.textPlaceholder}
                    value={email}
                    onChangeText={setEmail}
                    onFocus={() => setEmailFocused(true)}
                    onBlur={() => setEmailFocused(false)}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    returnKeyType="next"
                    onSubmitEditing={() => {
                      if (authMode === "forgot-password") {
                        handleSubmit();
                      } else {
                        passwordInputRef.current?.focus();
                      }
                    }}
                  />
                </View>
              </Animated.View>

              {/* Password Input - Hidden for forgot password */}
              {authMode !== "forgot-password" && (
                <Animated.View
                  entering={SlideInDown.duration(300)}
                  style={[styles.inputContainer, passwordInputStyle]}
                >
                  <View
                    style={[
                      styles.inputWrapper,
                      passwordFocused && styles.inputWrapperFocused,
                      error &&
                        password.length > 0 &&
                        password.length < 6 &&
                        styles.inputWrapperError,
                    ]}
                  >
                    <Lock
                      size={20}
                      color={
                        passwordFocused
                          ? Colors.dark.accent
                          : Colors.dark.textPlaceholder
                      }
                      style={styles.inputIcon}
                    />
                    <TextInput
                      ref={passwordInputRef}
                      style={styles.input}
                      placeholder="Password"
                      placeholderTextColor={Colors.dark.textPlaceholder}
                      value={password}
                      onChangeText={setPassword}
                      onFocus={() => setPasswordFocused(true)}
                      onBlur={() => setPasswordFocused(false)}
                      secureTextEntry={!showPassword}
                      returnKeyType={authMode === "signup" ? "next" : "go"}
                      onSubmitEditing={() => {
                        if (authMode === "signup") {
                          confirmPasswordInputRef.current?.focus();
                        } else {
                          handleSubmit();
                        }
                      }}
                    />
                    <Pressable
                      onPress={togglePasswordVisibility}
                      style={styles.eyeButton}
                    >
                      {showPassword ? (
                        <EyeOff size={20} color={Colors.dark.textPlaceholder} />
                      ) : (
                        <Eye size={20} color={Colors.dark.textPlaceholder} />
                      )}
                    </Pressable>
                  </View>
                </Animated.View>
              )}

              {/* Confirm Password - Only for signup */}
              {authMode === "signup" && (
                <Animated.View
                  entering={SlideInDown.duration(300).delay(100)}
                  style={[styles.inputContainer]}
                >
                  <View
                    style={[
                      styles.inputWrapper,
                      confirmPasswordFocused && styles.inputWrapperFocused,
                      error &&
                        confirmPassword !== password &&
                        confirmPassword.length > 0 &&
                        styles.inputWrapperError,
                    ]}
                  >
                    <Lock
                      size={20}
                      color={
                        confirmPasswordFocused
                          ? Colors.dark.accent
                          : Colors.dark.textPlaceholder
                      }
                      style={styles.inputIcon}
                    />
                    <TextInput
                      ref={confirmPasswordInputRef}
                      style={styles.input}
                      placeholder="Confirm Password"
                      placeholderTextColor={Colors.dark.textPlaceholder}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      onFocus={() => setConfirmPasswordFocused(true)}
                      onBlur={() => setConfirmPasswordFocused(false)}
                      secureTextEntry={!showConfirmPassword}
                      returnKeyType="go"
                      onSubmitEditing={handleSubmit}
                    />
                    <Pressable
                      onPress={() => {
                        triggerHaptic("light");
                        setShowConfirmPassword(!showConfirmPassword);
                      }}
                      style={styles.eyeButton}
                    >
                      {showConfirmPassword ? (
                        <EyeOff size={20} color={Colors.dark.textPlaceholder} />
                      ) : (
                        <Eye size={20} color={Colors.dark.textPlaceholder} />
                      )}
                    </Pressable>
                  </View>
                </Animated.View>
              )}

              {/* Forgot Password Link - Only for login */}
              {authMode === "login" && (
                <Pressable
                  onPress={() => switchAuthMode("forgot-password")}
                  style={styles.forgotPasswordButton}
                >
                  <ThemedText type="small" style={styles.forgotPasswordText}>
                    Forgot password?
                  </ThemedText>
                </Pressable>
              )}

              {/* Error/Success Messages */}
              {error && (
                <ThemedText type="small" style={styles.errorText}>
                  {error}
                </ThemedText>
              )}
              {successMessage && (
                <ThemedText type="small" style={styles.successText}>
                  {successMessage}
                </ThemedText>
              )}

              {/* Submit Button */}
              <AnimatedPressable
                onPress={handleSubmit}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                disabled={isLoading}
                style={[styles.buttonWrapper, buttonAnimatedStyle]}
              >
                <LinearGradient
                  colors={Gradients.primaryButton}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.submitButton}
                >
                  {isLoading ? (
                    <ActivityIndicator color={Colors.dark.text} />
                  ) : (
                    <ThemedText type="button" style={styles.buttonText}>
                      {getButtonText()}
                    </ThemedText>
                  )}
                </LinearGradient>
              </AnimatedPressable>

              {/* Social Login Section - Only for login/signup */}
              {authMode !== "forgot-password" && (
                <>
                  <View style={styles.dividerContainer}>
                    <View style={styles.dividerLine} />
                    <ThemedText type="small" style={styles.dividerText}>
                      or continue with
                    </ThemedText>
                    <View style={styles.dividerLine} />
                  </View>

                  {/* Social Buttons */}
                  <View style={styles.socialButtonsContainer}>
                    {/* Google */}
                    <Pressable
                      onPress={() => handleOAuthSignIn("google")}
                      disabled={oauthLoading !== null}
                      style={({ pressed }) => [
                        styles.socialButton,
                        pressed && styles.socialButtonPressed,
                      ]}
                    >
                      {oauthLoading === "google" ? (
                        <ActivityIndicator
                          size="small"
                          color={Colors.dark.text}
                        />
                      ) : (
                        <GoogleIcon />
                      )}
                    </Pressable>

                    {/* Apple */}
                    <Pressable
                      onPress={() => handleOAuthSignIn("apple")}
                      disabled={oauthLoading !== null}
                      style={({ pressed }) => [
                        styles.socialButton,
                        styles.socialButtonApple,
                        pressed && styles.socialButtonPressed,
                      ]}
                    >
                      {oauthLoading === "apple" ? (
                        <ActivityIndicator
                          size="small"
                          color={Colors.dark.text}
                        />
                      ) : (
                        <AppleIcon />
                      )}
                    </Pressable>

                    {/* GitHub */}
                    <Pressable
                      onPress={() => handleOAuthSignIn("github")}
                      disabled={oauthLoading !== null}
                      style={({ pressed }) => [
                        styles.socialButton,
                        styles.socialButtonGithub,
                        pressed && styles.socialButtonPressed,
                      ]}
                    >
                      {oauthLoading === "github" ? (
                        <ActivityIndicator
                          size="small"
                          color={Colors.dark.text}
                        />
                      ) : (
                        <GitHubIcon />
                      )}
                    </Pressable>
                  </View>
                </>
              )}

              {/* Toggle Auth Mode */}
              <Pressable
                onPress={() =>
                  switchAuthMode(authMode === "login" ? "signup" : "login")
                }
                style={styles.toggleButton}
              >
                <ThemedText type="small" style={styles.toggleText}>
                  {authMode === "login"
                    ? "Don't have an account? "
                    : "Already have an account? "}
                  <ThemedText type="small" style={styles.toggleTextAccent}>
                    {authMode === "login" ? "Sign Up" : "Sign In"}
                  </ThemedText>
                </ThemedText>
              </Pressable>
            </View>
          </BlurView>
        </Animated.View>

        {/* Terms & Privacy - Only for signup */}
        {authMode === "signup" && (
          <Animated.View
            entering={FadeIn.delay(300)}
            style={styles.termsContainer}
          >
            <ThemedText type="small" style={styles.termsText}>
              By signing up, you agree to our{" "}
              <ThemedText type="small" style={styles.termsLink}>
                Terms of Service
              </ThemedText>{" "}
              and{" "}
              <ThemedText type="small" style={styles.termsLink}>
                Privacy Policy
              </ThemedText>
            </ThemedText>
          </Animated.View>
        )}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.backgroundRoot,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: Spacing["2xl"],
  },
  backButtonContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    zIndex: 10,
  },
  backButton: {
    padding: Spacing.md,
    borderRadius: BorderRadius.full,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  orb: {
    position: "absolute",
    width: 200,
    height: 200,
    borderRadius: 100,
    opacity: 0.15,
  },
  orb1: {
    top: SCREEN_HEIGHT * 0.15,
    left: -50,
    backgroundColor: Colors.dark.accent,
  },
  orb2: {
    top: SCREEN_HEIGHT * 0.5,
    right: -80,
    backgroundColor: Colors.dark.accentEnd,
  },
  brandContainer: {
    alignItems: "center",
    marginBottom: Spacing["3xl"],
  },
  brandText: {
    fontSize: 32,
    fontWeight: "700",
    color: Colors.dark.text,
    letterSpacing: 10,
  },
  tagline: {
    color: Colors.dark.textPlaceholder,
    marginTop: Spacing.md,
  },
  glassCardWrapper: {
    borderRadius: BorderRadius.xl,
    overflow: "hidden",
    ...Shadows.glassCard,
  },
  glassCard: {
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    overflow: "hidden",
  },
  cardContent: {
    padding: Spacing["2xl"],
  },
  cardTitle: {
    textAlign: "center",
    marginBottom: Spacing.xl,
    color: Colors.dark.text,
  },
  inputContainer: {
    marginBottom: Spacing.lg,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    height: Spacing.inputHeight,
    backgroundColor: Colors.dark.backgroundInput,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: "transparent",
  },
  inputWrapperFocused: {
    backgroundColor: Colors.dark.backgroundInputFocused,
    borderColor: Colors.dark.accent,
  },
  inputWrapperError: {
    borderColor: Colors.dark.error,
  },
  inputIcon: {
    marginLeft: Spacing.lg,
  },
  input: {
    flex: 1,
    height: "100%",
    paddingHorizontal: Spacing.md,
    color: Colors.dark.text,
    fontSize: 16,
  },
  eyeButton: {
    padding: Spacing.lg,
  },
  forgotPasswordButton: {
    alignSelf: "flex-end",
    marginBottom: Spacing.md,
    marginTop: -Spacing.sm,
  },
  forgotPasswordText: {
    color: Colors.dark.accent,
  },
  errorText: {
    color: Colors.dark.error,
    textAlign: "center",
    marginBottom: Spacing.lg,
  },
  successText: {
    color: Colors.dark.success,
    textAlign: "center",
    marginBottom: Spacing.lg,
  },
  buttonWrapper: {
    borderRadius: BorderRadius.md,
    overflow: "hidden",
    marginTop: Spacing.sm,
    ...Shadows.button,
  },
  submitButton: {
    height: Spacing.buttonHeight,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: Colors.dark.text,
  },
  dividerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: Spacing.xl,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.dark.border,
  },
  dividerText: {
    color: Colors.dark.textPlaceholder,
    marginHorizontal: Spacing.lg,
  },
  socialButtonsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    gap: Spacing.lg,
  },
  socialButton: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.backgroundInput,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    alignItems: "center",
    justifyContent: "center",
  },
  socialButtonApple: {
    backgroundColor: "#000000",
  },
  socialButtonGithub: {
    backgroundColor: "#24292e",
  },
  socialButtonPressed: {
    opacity: 0.7,
    transform: [{ scale: 0.95 }],
  },
  toggleButton: {
    alignItems: "center",
    marginTop: Spacing["2xl"],
    padding: Spacing.sm,
  },
  toggleText: {
    color: Colors.dark.textSecondary,
  },
  toggleTextAccent: {
    color: Colors.dark.accent,
  },
  termsContainer: {
    marginTop: Spacing["2xl"],
    paddingHorizontal: Spacing.lg,
  },
  termsText: {
    color: Colors.dark.textPlaceholder,
    textAlign: "center",
    lineHeight: 20,
  },
  termsLink: {
    color: Colors.dark.accent,
  },
});
