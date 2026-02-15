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
  ChevronRight,
  Bell,
  QrCode,
  MapPin,
  Calendar,
  Building2,
} from "lucide-react-native";
import { useQuery } from "@tanstack/react-query";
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
  // Allow profile to be null initially or from query
  const { data: profile } = useQuery({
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
      }
    }, [user]),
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
  // PROFILE CARD (Redesigned)
  // ============================================
  const renderProfileCard = () => (
    <Animated.View
      entering={FadeIn.duration(600).springify()}
      style={styles.profileCardWrapper}
    >
      <Pressable
        style={styles.profileCard}
        onPress={() => {
          triggerHaptic();
          navigation.navigate("MyCard");
        }}
      >
        <LinearGradient
          colors={currentTheme.colors as any}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.profileCardGradient}
        >
          {/* Glass / Pattern Effect Overlay */}
          <LinearGradient
            colors={["rgba(255,255,255,0.05)", "rgba(0,0,0,0.2)"]}
            style={StyleSheet.absoluteFill}
          />

          {/* Header: Logo & Action */}
          <View style={styles.cardHeader}>
            <View style={styles.logoBadge}>
              <View style={[styles.brandDot, { backgroundColor: currentTheme.accent }]} />
              <ThemedText style={styles.brandText}>NEX</ThemedText>
            </View>
            <Pressable
              style={styles.miniQrBtn}
              onPress={(e) => {
                e.stopPropagation();
                navigation.navigate("Scanner");
              }}
            >
              <QrCode size={16} color="#FFF" />
            </Pressable>
          </View>

          {/* Main Content */}
          <View style={styles.cardBody}>
            <View style={styles.avatarContainer}>
              {profile?.avatar_url && !avatarError ? (
                <Image source={{ uri: getOptimizedImageUrl(profile.avatar_url, 200) || undefined }} style={styles.bigAvatar} onError={() => setAvatarError(true)} />
              ) : (
                <View style={[styles.bigAvatar, styles.bigAvatarPlaceholder]}>
                  <ThemedText style={styles.avatarInitials}>{profile?.full_name?.charAt(0) || "U"}</ThemedText>
                </View>
              )}
              <View style={styles.onlineBadge} />
            </View>

            <View style={styles.infoCol}>
              <ThemedText style={styles.cardName} numberOfLines={1}>
                {profile?.full_name || "Nexus User"}
              </ThemedText>
              <ThemedText style={styles.cardRole} numberOfLines={1}>
                {profile?.headline || profile?.job_title || "Digital Professional"}
              </ThemedText>
              <View style={styles.metaRow}>
                <MapPin size={10} color="rgba(255,255,255,0.6)" />
                <ThemedText style={styles.metaText}>
                  {profile?.city || "Global"}
                </ThemedText>
              </View>
            </View>
          </View>

          {/* Footer stats */}
          <View style={styles.cardFooter}>
            <View style={styles.statBox}>
              <ThemedText style={styles.statNum}>{profile?.connection_count || 0}</ThemedText>
              <ThemedText style={styles.statLabel}>Connections</ThemedText>
            </View>
            <View style={styles.viewBtn}>
              <ThemedText style={styles.viewBtnText}>View Card</ThemedText>
              <ChevronRight size={14} color="#FFF" />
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

  // CARD REDESIGN
  profileCardWrapper: {
    marginBottom: 32,
    shadowColor: "#00C2FF",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
  },
  profileCard: {
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  profileCardGradient: {
    padding: 28,
    height: "100%",
    justifyContent: "space-between",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  logoBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  brandDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  brandText: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 14,
    letterSpacing: 3,
  },
  miniQrBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  cardBody: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 12,
  },
  avatarContainer: {
    marginRight: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  bigAvatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 3,
    borderColor: "#FFF",
  },
  bigAvatarPlaceholder: {
    backgroundColor: "#334155",
    alignItems: "center",
    justifyContent: "center",
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.2)",
  },
  avatarInitials: {
    fontSize: 32,
    fontWeight: "700",
    color: "#FFF",
  },
  onlineBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#22c55e",
    borderWidth: 3,
    borderColor: "#0f172a",
  },
  infoCol: {
    flex: 1,
    justifyContent: "center",
  },
  cardName: {
    color: "#FFF",
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginBottom: 6,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  cardRole: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 15,
    fontWeight: "500",
    marginBottom: 8,
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.2)",
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  metaText: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 13,
    fontWeight: "500",
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 8,
  },
  statBox: {
    backgroundColor: "rgba(0,0,0,0.2)",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    minWidth: 100,
  },
  statNum: {
    color: "#FFF",
    fontSize: 28,
    fontWeight: "800",
    lineHeight: 32,
  },
  statLabel: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    fontWeight: "500",
  },
  viewBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFF",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 30, // Pill shape
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  viewBtnText: {
    color: "#0F172A", // Dark text for contrast against white button
    fontSize: 14,
    fontWeight: "700",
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
