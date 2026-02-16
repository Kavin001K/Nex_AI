import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  View,
  Pressable,
  ScrollView,
  Dimensions,
  Platform,
  RefreshControl,
  Image,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  MapPin,
  Calendar,
  Building2,
  Share2,
  QrCode,
  ChevronRight,
  Bell,
} from "lucide-react-native";
import QRCode from "react-native-qrcode-svg";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuthContext } from "@/context/AuthContext";
import { CARD_THEMES } from "@/constants/CardThemes";
import { Colors, Spacing, BorderRadius, Shadows } from "@/constants/theme";
import { Skeleton } from "@/components/AnimatedLoading";
import ConnectionStack from "@/components/ConnectionStack";
import { getOptimizedImageUrl } from "@/lib/utils";

const { width } = Dimensions.get("window");

// ============================================
// TYPES
// ============================================
interface DashboardScreenProps {
  navigation: NativeStackNavigationProp<any>;
}

interface Profile {
  id: string;
  full_name: string;
  headline?: string | null;
  job_title?: string | null;
  company_name?: string | null;
  city?: string | null;
  country?: string | null;
  avatar_url: string | null;
  connection_count?: number | null;
  professional_category?: string | null;
  email?: string | null;
  card_theme?: string | null;
}

// ============================================
// MAIN COMPONENT
// ============================================
export default function NetworkingDashboard({
  navigation,
}: DashboardScreenProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuthContext();
  const queryClient = useQueryClient();
  // Allow profile to be null initially or from query
  const { data: profile, refetch: refetchProfile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (error) throw error;
      return data as Profile;
    },
    enabled: !!user,
  });

  const [upcomingEvents, setUpcomingEvents] = useState<any[]>([]);
  const [recentConnections, setRecentConnections] = useState<any[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [avatarError, setAvatarError] = useState(false);

  const currentTheme =
    CARD_THEMES.find((t) => t.id === profile?.card_theme) || CARD_THEMES[0];

  useFocusEffect(
    useCallback(() => {
      if (user) {
        fetchAllData();
        refetchProfile();
      }
    }, [user, refetchProfile]),
  );

  const fetchAllData = async () => {
    setIsLoading(true);
    // Profile is handled by useQuery, we just need to invalidate or refetch if needed,
    // but useQuery with proper keys handles it. 
    // We can manually refetch others.
    await Promise.all([
      fetchUpcomingEvents(),
      fetchUnreadNotifications(),
      fetchRecentConnections(),
      queryClient.invalidateQueries({ queryKey: ['profile', user?.id] }) // Force refresh profile
    ]);
    setIsLoading(false);
  };


  const fetchUpcomingEvents = async () => {
    try {
      const now = new Date();

      const { data } = await supabase
        .from("events")
        .select(`
          id,
          title,
          cover_image_url,
          start_date,
          venue_name,
          city,
          event_type
        `)
        .gte("start_date", now.toISOString())
        .neq("status", "cancelled")
        .order("start_date", { ascending: true })
        .limit(5);

      setUpcomingEvents(data || []);
    } catch (e) {
      console.log("Error fetching upcoming events:", e);
    }
  };

  const fetchUnreadNotifications = async () => {
    if (!user) return;
    try {
      const { count } = await supabase
        .from("notifications")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_read", false);
      setUnreadNotifications(count || 0);
    } catch (e) {
      console.log("Error fetching notifications:", e);
    }
  };

  const fetchRecentConnections = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('connections')
        .select(`
                connected_user_id,
                created_at,
                profiles:connected_user_id (
                    id,
                    full_name,
                    job_title,
                    company_name,
                    city,
                    avatar_url,
                    connection_count
                )
            `)
        .eq('user_id', user.id)
        .eq('status', 'accepted')
        .order('created_at', { ascending: false })
        .limit(10); // Limit to recent 10

      if (error) throw error;

      // Transform data
      const formatted = data?.map((item: any) => item.profiles).filter(Boolean) || [];
      setRecentConnections(formatted);

    } catch (e) {
      console.log("Error fetching recent connections:", e);
    }
  };

  const onRefresh = async () => {
    setIsRefreshing(true);
    await fetchAllData();
    setIsRefreshing(false);
  };

  const triggerHaptic = async () => {
    if (Platform.OS === "web") return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch { }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  // ============================================
  // FLIP CARD LOGIC
  // ============================================
  // ============================================
  // PROFILE CARD (Static - Navigates to Detail)
  // ============================================
  const renderProfileCard = () => (
    <Animated.View
      entering={FadeIn.duration(600).springify()}
      style={styles.profileCardWrapper}
    >
      <Pressable
        style={styles.profileCard}
        onPress={async () => {
          if (Platform.OS !== "web") await Haptics.selectionAsync();
          navigation.navigate("MyCard");
        }}
      >
        <LinearGradient
          colors={currentTheme.colors as any}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.profileCardGradient}
        >
          {/* Subtle Grain/Texture Overlay */}
          <LinearGradient
            colors={["rgba(255,255,255,0.1)", "rgba(0,0,0,0.05)"]}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.cardContentContainer}>
            {/* Top Row: Avatar & Logo */}
            <View style={styles.cardTopRow}>
              <View style={styles.avatarContainer}>
                {profile?.avatar_url && !avatarError ? (
                  <Image
                    source={{ uri: getOptimizedImageUrl(profile.avatar_url, 150) || undefined }}
                    style={styles.cardAvatar}
                    onError={() => setAvatarError(true)}
                  />
                ) : (
                  <View style={[styles.cardAvatar, styles.cardAvatarPlaceholder]}>
                    <ThemedText style={styles.avatarInitialsText}>{profile?.full_name?.charAt(0) || "U"}</ThemedText>
                  </View>
                )}
              </View>

              <View style={styles.logoBadge}>
                <View style={[styles.brandDot, { backgroundColor: currentTheme.accent }]} />
                <ThemedText style={styles.brandText}>NEX</ThemedText>
              </View>
            </View>

            {/* Middle Row: Identity */}
            <View style={styles.cardIdentity}>
              <ThemedText style={styles.tradName} numberOfLines={1}>
                {profile?.full_name || "Your Name"}
              </ThemedText>
              <ThemedText style={styles.tradRole} numberOfLines={1}>
                {profile?.job_title || profile?.headline || "Title / Role"}
              </ThemedText>
              <ThemedText style={styles.tradCompany} numberOfLines={1}>
                {profile?.company_name || ""}
              </ThemedText>
            </View>

            {/* Bottom Row: Contact & Action */}
            <View style={styles.cardBottomRow}>
              <View style={styles.contactInfo}>
                <View style={styles.contactItem}>
                  <MapPin size={12} color="rgba(255,255,255,0.7)" />
                  <ThemedText style={styles.contactText}>
                    {profile?.city || profile?.country || "Location"}
                  </ThemedText>
                </View>
              </View>

              <View style={styles.tapHintBadge}>
                <ThemedText style={styles.tapHintText}>View Card</ThemedText>
                <ChevronRight size={14} color="#FFF" />
              </View>
            </View>
          </View>
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + Spacing.sm, paddingBottom: 100 },
        ]}
        showsVerticalScrollIndicator={false}
        decelerationRate="fast"
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={Colors.dark.accent}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <ThemedText style={styles.greeting}>{getGreeting()},</ThemedText>
            <ThemedText style={styles.userName}>
              {profile?.full_name?.split(" ")[0] ||
                user?.email?.split("@")[0] ||
                "there"}
            </ThemedText>
          </View>
          <Pressable
            style={styles.notificationBtn}
            onPress={() => navigation.navigate("Notifications")}
          >
            <Bell size={22} color={Colors.dark.text} />
            {unreadNotifications > 0 && (
              <View style={styles.notificationBadge} />
            )}
          </Pressable>
        </View>

        {/* Profile Card */}
        {renderProfileCard()}

        {/* Upcoming Events */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <ThemedText style={styles.sectionTitle}>Upcoming Events</ThemedText>
            <Pressable onPress={() => navigation.navigate("Events")}>
              <ThemedText style={styles.seeAllText}>See All</ThemedText>
            </Pressable>
          </View>

          {isLoading ? (
            <View style={styles.connectionsRow}>
              {[1, 2].map((i) => (
                <Skeleton key={i} width={width * 0.7} height={160} borderRadius={24} style={{ marginRight: 16 }} />
              ))}
            </View>
          ) : upcomingEvents.length > 0 ? (
            <View style={{ gap: 16 }}>
              {upcomingEvents.map((event, index) => (
                <Animated.View
                  key={event.id}
                  entering={FadeIn.delay(index * 100).springify()}
                  style={styles.eventCardWrapper}
                >
                  <Pressable
                    style={{ flex: 1 }}
                    onPress={() => {
                      triggerHaptic();
                      navigation.navigate("EventDetail", { eventId: event.id });
                    }}
                  >
                    {event.cover_image_url ? (
                      <Image
                        source={{ uri: getOptimizedImageUrl(event.cover_image_url, 600) || undefined }}
                        style={StyleSheet.absoluteFill}
                      />
                    ) : (
                      <LinearGradient
                        colors={['#6366f1', '#8b5cf6']}
                        style={StyleSheet.absoluteFill}
                      />
                    )}
                    <LinearGradient
                      colors={['transparent', 'rgba(0,0,0,0.8)']}
                      style={StyleSheet.absoluteFill}
                    />

                    <View style={styles.eventCardContent}>
                      <View style={styles.eventTimeBadge}>
                        <ThemedText style={styles.eventTimeText}>
                          {new Date(event.start_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </ThemedText>
                      </View>

                      <ThemedText style={styles.eventTitle} numberOfLines={2}>
                        {event.title}
                      </ThemedText>

                      <View style={styles.eventMetaRow}>
                        <MapPin size={14} color="#94a3b8" />
                        <ThemedText style={styles.eventMetaText} numberOfLines={1}>
                          {event.venue_name || event.city || "Virtual Event"}
                        </ThemedText>
                      </View>
                    </View>
                  </Pressable>
                </Animated.View>
              ))}
            </View>
          ) : (
            <View style={[styles.emptyState, { height: 160 }]}>
              <Calendar size={32} color={Colors.neutral[600]} />
              <ThemedText style={[styles.emptyText, { marginTop: 12 }]}>No upcoming events</ThemedText>
              <Pressable onPress={() => navigation.navigate("Events")} style={{ marginTop: 12 }}>
                <ThemedText style={{ color: Colors.dark.accent, fontSize: 14, fontWeight: '600' }}>Browse Events</ThemedText>
              </Pressable>
            </View>
          )}
        </View>

        {/* 3D Connect Stack */}
        <ConnectionStack connections={recentConnections} />
      </ScrollView>
    </View>
  );
}

// ============================================
// STYLES
// ============================================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#020205",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },

  // Header
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  greeting: {
    fontSize: 14,
    color: "#94A3B8",
    fontWeight: "500",
    marginBottom: 4,
  },
  userName: {
    fontSize: 22,
    fontWeight: "700",
    color: "#FFF",
  },
  headerLeft: {},
  notificationBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  notificationBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#ef4444",
    borderWidth: 1.5,
    borderColor: "#020205",
  },

  // CARD REDESIGN (Traditional Style)
  profileCardWrapper: {
    marginBottom: 32,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
    width: "100%",
    aspectRatio: 1.586, // Credit Card Ratio (85.6mm x 53.98mm)
  },
  profileCard: {
    borderRadius: 16, // Slightly sharper corners for "card" feel
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    width: "100%",
    height: "100%",
  },
  profileCardGradient: {
    padding: 26, // Increased padding
    height: "100%",
    width: "100%",
  },
  cardContentContainer: {
    flex: 1,
    justifyContent: "space-between",
  },

  // Top Row
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  logoBadge: {
    flexDirection: "row",
    alignItems: "center",
    opacity: 0.9,
  },
  brandDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  brandText: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 12,
    letterSpacing: 2,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', // Tech feel
  },

  // Avatar for Card
  avatarContainer: {
    // Container for shadow or layout if needed
  },
  cardAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.8)",
  },
  cardAvatarPlaceholder: {
    backgroundColor: "#334155",
    alignItems: "center",
    justifyContent: "center",
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.8)",
  },
  avatarInitialsText: {
    fontSize: 22,
    fontWeight: "700",
    color: "#FFF",
  },

  // Identity / Middle
  cardIdentity: {
    marginTop: 10,
  },
  tradName: {
    color: "#FFF",
    fontSize: 24, // Slightly larger
    fontWeight: "800",
    letterSpacing: -0.5, // Tighter tracking for modern look
    marginBottom: 4,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  tradRole: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 2,
  },
  tradCompany: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    fontWeight: "400",
  },

  // Bottom Row
  cardBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  contactInfo: {
    gap: 4,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  contactText: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 11,
    fontWeight: "400",
  },
  tapHintBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  tapHintText: {
    color: "#FFF",
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.5,
  },

  // CARD CONTAINER
  // CARD CONTAINER
  profileCardWrapper: {
    marginBottom: 32,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
    width: "100%",
    aspectRatio: 1.586, // Credit Card Ratio
  },
  profileCard: {
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    width: "100%",
    height: "100%",
  },

  // Events & Sections
  section: {
    marginBottom: 40,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFF",
  },
  seeAllText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#00C2FF",
  },
  connectionsRow: {
    flexDirection: "row",
    gap: 16,
  },
  eventCardWrapper: {
    width: "100%",
    height: 180,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  eventCardContent: {
    flex: 1,
    padding: 20,
    justifyContent: 'flex-end',
  },
  eventTimeBadge: {
    position: 'absolute',
    top: 20,
    right: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  eventTimeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFF',
  },
  eventTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 8,
  },
  eventMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eventMetaText: {
    fontSize: 13,
    color: '#94a3b8',
  },
  emptyState: {
    alignItems: "center",
    padding: 24,
    backgroundColor: "rgba(255,255,255,0.03)",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  emptyText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#94A3B8",
    marginTop: 12,
  },
});
