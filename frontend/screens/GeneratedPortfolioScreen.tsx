import React, { useEffect, useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  Pressable,
  StatusBar,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInDown, FadeInUp } from "react-native-reanimated";
import {
  ArrowLeft,
  Share2,
  Sparkles,
  Mail,
  Briefcase,
  ExternalLink,
} from "lucide-react-native";

// Imports from your project structure
import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { parseThemeFromManifest, DEFAULT_THEME } from "@/lib/vibeEngine";
import { SiteConfig, ParsedTheme } from "@/types/portfolio";

const { width } = Dimensions.get("window");

export default function GeneratedPortfolioScreen({ route, navigation }: any) {
  const { username } = route.params; // Expecting { username: "Kavin" }
  const insets = useSafeAreaInsets();

  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [theme, setTheme] = useState<ParsedTheme>(DEFAULT_THEME);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetchPortfolio();
  }, [username]);

  const fetchPortfolio = async () => {
    try {
      setLoading(true);
      // Fetch the manifest from your table
      const { data, error } = await supabase
        .from("site_configs" as any)
        .select("*")
        .eq("username", username)
        .single();

      if (error || !data) throw error;

      setConfig(data as any as SiteConfig);
      // THE MAGIC: Parse the text description into real UI colors
      setTheme(parseThemeFromManifest((data as any).design_manifest.theme));
    } catch (err) {
      console.error("Error fetching portfolio:", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: "#071629" }]}>
        <ActivityIndicator size="large" color="#6366f1" />
      </View>
    );
  }

  if (error || !config) {
    return (
      <View style={[styles.center, { backgroundColor: "#071629" }]}>
        <ThemedText style={{ color: "white", marginBottom: 20 }}>
          Portfolio not found for @{username}
        </ThemedText>
        <Pressable onPress={() => navigation.goBack()} style={styles.errorBtn}>
          <ThemedText style={{ color: "white", fontWeight: "600" }}>
            Go Back
          </ThemedText>
        </Pressable>
      </View>
    );
  }

  const { headline, bio, layout } = config.design_manifest;

  return (
    <View style={styles.container}>
      <StatusBar barStyle={theme.isDark ? "light-content" : "dark-content"} />

      {/* 1. Dynamic Background based on AI Theme */}
      <LinearGradient
        colors={[theme.background[0], theme.background[1]] as const}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Header */}
      <View style={[styles.header, { marginTop: insets.top }]}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={[styles.iconButton, { backgroundColor: theme.cardBg }]}
        >
          <ArrowLeft size={24} color={theme.text} />
        </Pressable>
        <Pressable
          style={[styles.iconButton, { backgroundColor: theme.cardBg }]}
        >
          <Share2 size={24} color={theme.text} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 2. Hero Section */}
        <Animated.View
          entering={FadeInDown.delay(200).springify()}
          style={styles.hero}
        >
          <View
            style={[
              styles.badge,
              { borderColor: theme.accent, backgroundColor: theme.cardBg },
            ]}
          >
            <Sparkles size={12} color={theme.accent} />
            <ThemedText style={[styles.badgeText, { color: theme.accent }]}>
              AI GENERATED
            </ThemedText>
          </View>

          <ThemedText style={[styles.headline, { color: theme.text }]}>
            {headline}
          </ThemedText>

          <ThemedText
            style={[styles.bio, { color: theme.text, opacity: 0.85 }]}
          >
            {bio}
          </ThemedText>
        </Animated.View>

        {/* 3. Action Buttons (Styled dynamically) */}
        <Animated.View
          entering={FadeInDown.delay(400).springify()}
          style={styles.actions}
        >
          <Pressable
            style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
            onPress={() => { }}
          >
            <Mail
              size={20}
              color={theme.isDark ? "#fff" : "#fff"}
              style={{ marginRight: 8 }}
            />
            <ThemedText style={[styles.primaryBtnText, { color: "#fff" }]}>
              Contact Me
            </ThemedText>
          </Pressable>

          <Pressable
            style={[styles.secondaryBtn, { borderColor: theme.text }]}
            onPress={() => { }}
          >
            <ThemedText
              style={[styles.secondaryBtnText, { color: theme.text }]}
            >
              View Work
            </ThemedText>
          </Pressable>
        </Animated.View>

        {/* 4. Projects Grid */}
        <Animated.View
          entering={FadeInUp.delay(600).duration(500)}
          style={styles.section}
        >
          <View style={styles.sectionHeader}>
            <ThemedText style={[styles.sectionTitle, { color: theme.text }]}>
              Selected Work
            </ThemedText>
            <Briefcase size={16} color={theme.text} style={{ opacity: 0.5 }} />
          </View>

          <View style={styles.grid}>
            {[1, 2, 3].map((i) => (
              <View
                key={i}
                style={[styles.card, { backgroundColor: theme.cardBg }]}
              >
                <View
                  style={[
                    styles.cardImage,
                    { backgroundColor: theme.accent, opacity: 0.15 },
                  ]}
                >
                  {/* Placeholder for project image */}
                  <ExternalLink
                    size={32}
                    color={theme.accent}
                    style={{ opacity: 0.5 }}
                  />
                </View>
                <View style={styles.cardContent}>
                  <ThemedText style={[styles.cardTitle, { color: theme.text }]}>
                    Project Title {i}
                  </ThemedText>
                  <ThemedText
                    style={{
                      color: theme.text,
                      opacity: 0.6,
                      fontSize: 13,
                      lineHeight: 18,
                    }}
                  >
                    A showcase of technical excellence defined by the manifest
                    layout.
                  </ThemedText>
                </View>
              </View>
            ))}
          </View>
        </Animated.View>

        {/* Footer / Credits */}
        <View style={styles.footer}>
          <ThemedText style={{ color: theme.text, fontSize: 10, opacity: 0.4 }}>
            Powered by Nex AI • Theme:{" "}
            {config.design_manifest.theme.split(":")[0]}
          </ThemedText>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 10,
    zIndex: 10,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  errorBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: "#6366f1",
    borderRadius: 8,
  },
  scrollContent: { paddingHorizontal: 24, paddingBottom: 50 },
  hero: { marginTop: 20, marginBottom: 32 },
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 20,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  headline: {
    fontSize: 38,
    fontWeight: "800",
    lineHeight: 44,
    marginBottom: 16,
    letterSpacing: -0.5,
  },
  bio: { fontSize: 17, lineHeight: 26, fontWeight: "400" },

  actions: { flexDirection: "row", gap: 12, marginBottom: 48 },
  primaryBtn: {
    flex: 1,
    height: 54,
    borderRadius: 27,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryBtnText: { fontWeight: "700", fontSize: 16 },
  secondaryBtn: {
    flex: 1,
    height: 54,
    borderRadius: 27,
    borderWidth: 1.5,
    justifyContent: "center",
    alignItems: "center",
  },
  secondaryBtnText: { fontWeight: "600", fontSize: 16 },

  section: { marginBottom: 40 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  sectionTitle: { fontSize: 20, fontWeight: "700" },

  grid: { gap: 16 },
  card: { borderRadius: 20, overflow: "hidden" },
  cardImage: {
    height: 140,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  cardContent: { padding: 20 },
  cardTitle: { fontSize: 18, fontWeight: "700", marginBottom: 6 },

  footer: { alignItems: "center", paddingBottom: 20 },
});
