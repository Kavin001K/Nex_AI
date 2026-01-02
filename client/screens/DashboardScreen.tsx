import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  StyleSheet,
  View,
  TextInput,
  Pressable,
  ActivityIndicator,
  Dimensions,
  Platform,
  Alert,
  KeyboardAvoidingView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withRepeat,
  withSequence,
  runOnJS,
  FadeIn,
  FadeOut,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { WebView } from "react-native-webview";
import NetInfo from "@react-native-community/netinfo";
import { Sparkles, LogOut, User, Maximize2 } from "lucide-react-native";

import { ThemedText } from "@/components/ThemedText";
import { useAuth } from "@/hooks/useAuth";
import { supabase, Profile } from "@/lib/supabase";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import {
  Colors,
  Spacing,
  BorderRadius,
  Gradients,
  Shadows,
  AnimationConfig,
  Fonts,
} from "@/constants/theme";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const LOADING_MESSAGES = [
  "Analyzing semantic request...",
  "Constructing DOM hierarchy...",
  "Applying CSS styling vectors...",
  "Finalizing render...",
];

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp>();
  const { user, signOut } = useAuth();

  const [vibe, setVibe] = useState("");
  const [htmlContent, setHtmlContent] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingMessageIndex, setLoadingMessageIndex] = useState(0);
  const [isOnline, setIsOnline] = useState(true);
  const [showFlash, setShowFlash] = useState(false);

  const inputRef = useRef<TextInput>(null);
  const loadingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );

  const buttonScale = useSharedValue(1);
  const buttonOpacity = useSharedValue(1);
  const gridOpacity = useSharedValue(1);
  const flashOpacity = useSharedValue(0);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsOnline(state.isConnected ?? true);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`public:profiles:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
          filter: `id=eq.${user.id}`,
        },
        (payload) => {
          const newData = payload.new as Profile;
          if (newData.website_html) {
            handleHtmlReceived(newData.website_html);
          }
        },
      )
      .subscribe();

    supabase
      .from("profiles")
      .select("website_html")
      .eq("id", user.id)
      .single()
      .then(({ data }) => {
        if (data?.website_html) {
          setHtmlContent(data.website_html);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const handleHtmlReceived = useCallback((html: string) => {
    if (loadingIntervalRef.current) {
      clearInterval(loadingIntervalRef.current);
      loadingIntervalRef.current = null;
    }

    setShowFlash(true);
    flashOpacity.value = withSequence(
      withTiming(1, { duration: 50 }),
      withTiming(0, { duration: 150 }),
    );

    setTimeout(() => {
      setHtmlContent(html);
      setIsGenerating(false);
      setShowFlash(false);
      triggerHaptic("success");
    }, 100);
  }, []);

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

  const handleGenerate = async () => {
    if (!vibe.trim() || !user?.id || !isOnline) return;

    triggerHaptic("heavy");
    setIsGenerating(true);
    setLoadingMessageIndex(0);
    buttonOpacity.value = withRepeat(
      withTiming(0.8, { duration: 500 }),
      -1,
      true,
    );

    loadingIntervalRef.current = setInterval(() => {
      setLoadingMessageIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 1500);

    try {
      const { error } = await supabase
        .from("profiles")
        .update({ vibe: vibe.trim() })
        .eq("id", user.id);

      if (error) {
        throw error;
      }

      setTimeout(() => {
        if (isGenerating) {
          if (loadingIntervalRef.current) {
            clearInterval(loadingIntervalRef.current);
            loadingIntervalRef.current = null;
          }
          setIsGenerating(false);
          buttonOpacity.value = withTiming(1, { duration: 200 });
          triggerHaptic("error");
          Alert.alert("Neural Link Unstable", "Please retry your request.");
        }
      }, 30000);
    } catch (e) {
      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current);
        loadingIntervalRef.current = null;
      }
      setIsGenerating(false);
      buttonOpacity.value = withTiming(1, { duration: 200 });
      triggerHaptic("error");
      Alert.alert("Error", "Failed to send request. Please try again.");
    }
  };

  const handleSignOut = () => {
    Alert.alert(
      "Sign Out",
      "Are you sure you want to terminate this session?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out",
          style: "destructive",
          onPress: () => {
            triggerHaptic("light");
            signOut();
          },
        },
      ],
    );
  };

  const handleFullscreen = () => {
    if (htmlContent) {
      triggerHaptic("light");
      navigation.navigate("FullscreenWebView", { html: htmlContent });
    }
  };

  const handlePressIn = () => {
    if (!isOnline) return;
    buttonScale.value = withSpring(0.96, AnimationConfig.springFast);
    triggerHaptic("light");
  };

  const handlePressOut = () => {
    buttonScale.value = withSpring(1, AnimationConfig.springFast);
  };

  const buttonAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
    opacity: buttonOpacity.value,
  }));

  const flashStyle = useAnimatedStyle(() => ({
    opacity: flashOpacity.value,
  }));

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable style={styles.avatarButton}>
          <View style={styles.avatar}>
            <User size={20} color={Colors.dark.textSecondary} />
          </View>
        </Pressable>

        <View style={styles.statusContainer}>
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor: isOnline
                  ? Colors.dark.success
                  : Colors.dark.error,
              },
            ]}
          />
          <ThemedText type="small" style={styles.statusText}>
            {isOnline ? "SYSTEM ONLINE" : "OFFLINE"}
          </ThemedText>
        </View>

        <Pressable style={styles.signOutButton} onPress={handleSignOut}>
          <LogOut size={22} color={Colors.dark.textSecondary} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={insets.top + 60}
      >
        <View style={styles.commandConsole}>
          <TextInput
            ref={inputRef}
            style={styles.vibeInput}
            placeholder="Describe the digital construct you wish to manifest..."
            placeholderTextColor={Colors.dark.textPlaceholder}
            value={vibe}
            onChangeText={setVibe}
            multiline
            editable={!isGenerating}
            textAlignVertical="top"
          />
        </View>

        <AnimatedPressable
          onPress={handleGenerate}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          disabled={isGenerating || !isOnline || !vibe.trim()}
          style={[
            styles.generateButtonWrapper,
            buttonAnimatedStyle,
            (!isOnline || !vibe.trim()) && styles.buttonDisabled,
          ]}
        >
          <LinearGradient
            colors={Gradients.generateButton}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.generateButton}
          >
            {isGenerating ? (
              <View style={styles.generatingContent}>
                <ActivityIndicator color={Colors.dark.text} size="small" />
                <ThemedText type="button" style={styles.buttonText}>
                  TRANSMITTING...
                </ThemedText>
              </View>
            ) : (
              <View style={styles.buttonContent}>
                <Sparkles size={20} color={Colors.dark.text} />
                <ThemedText type="button" style={styles.buttonText}>
                  {isOnline ? "GENERATE" : "RECONNECTING..."}
                </ThemedText>
              </View>
            )}
          </LinearGradient>
        </AnimatedPressable>

        <View style={styles.viewport}>
          {htmlContent && !isGenerating ? (
            <View style={styles.webviewContainer}>
              <WebView
                source={{ html: htmlContent }}
                style={styles.webview}
                javaScriptEnabled
                scalesPageToFit
                originWhitelist={["*"]}
                // Security hardening
                allowFileAccess={false}
                allowFileAccessFromFileURLs={false}
                allowUniversalAccessFromFileURLs={false}
                mixedContentMode="never"
                domStorageEnabled={false}
                thirdPartyCookiesEnabled={false}
                cacheEnabled={false}
              />
              <Pressable
                style={[
                  styles.fullscreenButton,
                  { bottom: insets.bottom + Spacing.lg },
                ]}
                onPress={handleFullscreen}
              >
                <Maximize2 size={20} color={Colors.dark.text} />
              </Pressable>
            </View>
          ) : (
            <View style={styles.emptyViewport}>
              <View style={styles.gridPattern}>
                {[...Array(12)].map((_, i) => (
                  <View
                    key={`h-${i}`}
                    style={[
                      styles.gridLine,
                      styles.gridLineHorizontal,
                      { top: `${(i + 1) * 8}%` },
                    ]}
                  />
                ))}
                {[...Array(8)].map((_, i) => (
                  <View
                    key={`v-${i}`}
                    style={[
                      styles.gridLine,
                      styles.gridLineVertical,
                      { left: `${(i + 1) * 12.5}%` },
                    ]}
                  />
                ))}
              </View>
              <ThemedText type="small" style={styles.emptyText}>
                {isGenerating
                  ? LOADING_MESSAGES[loadingMessageIndex]
                  : "Waiting for input coordinates..."}
              </ThemedText>
            </View>
          )}

          {showFlash ? (
            <Animated.View style={[styles.flash, flashStyle]} />
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.backgroundRoot,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  avatarButton: {
    padding: Spacing.xs,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  statusContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: Spacing.sm,
  },
  statusText: {
    color: Colors.dark.textSecondary,
    letterSpacing: 1,
  },
  signOutButton: {
    padding: Spacing.sm,
  },
  content: {
    flex: 1,
  },
  commandConsole: {
    height: SCREEN_HEIGHT * 0.2,
    marginHorizontal: Spacing.xl,
    marginTop: Spacing.md,
    backgroundColor: Colors.dark.backgroundSecondary,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
  },
  vibeInput: {
    flex: 1,
    color: Colors.dark.text,
    fontSize: 14,
    fontFamily: Fonts?.mono,
  },
  generateButtonWrapper: {
    marginHorizontal: Spacing.xl,
    marginTop: -Spacing.lg,
    zIndex: 10,
    borderRadius: BorderRadius.md,
    overflow: "hidden",
    ...Shadows.button,
  },
  generateButton: {
    height: Spacing.buttonHeight,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  generatingContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  buttonText: {
    color: Colors.dark.text,
  },
  viewport: {
    flex: 1,
    marginTop: Spacing["2xl"],
    marginHorizontal: Spacing.xl,
    backgroundColor: Colors.dark.backgroundDefault,
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    overflow: "hidden",
  },
  webviewContainer: {
    flex: 1,
  },
  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
  fullscreenButton: {
    position: "absolute",
    right: Spacing.lg,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.dark.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
    ...Shadows.button,
  },
  emptyViewport: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing["2xl"],
  },
  gridPattern: {
    ...StyleSheet.absoluteFillObject,
  },
  gridLine: {
    position: "absolute",
    backgroundColor: Colors.dark.backgroundSecondary,
  },
  gridLineHorizontal: {
    left: 0,
    right: 0,
    height: 1,
  },
  gridLineVertical: {
    top: 0,
    bottom: 0,
    width: 1,
  },
  emptyText: {
    color: Colors.dark.textPlaceholder,
    textAlign: "center",
    fontFamily: Fonts?.mono,
  },
  flash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#FFFFFF",
  },
});
