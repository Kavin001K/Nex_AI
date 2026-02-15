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
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuthContext } from "@/context/AuthContext";
import { CARD_THEMES } from "@/constants/CardThemes";
import { Colors, Spacing, BorderRadius, Shadows } from "@/constants/theme";
import { Skeleton } from "@/components/AnimatedLoading";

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
  headline: string;
  job_title: string;
  company_name: string;
  city: string;
  country: string;
  avatar_url: string | null;
  connection_count: number;
  professional_category: string;
  email: string;
  card_theme: string;
}

// ============================================
// MAIN COMPONENT
// ============================================
export default function NetworkingDashboard({
  navigation,
}: DashboardScreenProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuthContext();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [todaysEvents, setTodaysEvents] = useState<any[]>([]);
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
    await Promise.all([
      fetchProfile(),
      fetchTodaysEvents(),
      fetchUnreadNotifications(),
    ]);
    setIsLoading(false);
  };

  const fetchProfile = async () => {
    if (!user) return;
    try {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      if (data) {
        setAvatarError(false);
        setProfile(data);
      }
    } catch (e) {
      console.log("Error fetching profile:", e);
    }
  };

  const fetchTodaysEvents = async () => {
    try {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);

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
        .gte("start_date", todayStart.toISOString())
        .lt("start_date", todayEnd.toISOString())
        .neq("status", "cancelled")
        .order("start_date", { ascending: true })
        .limit(10);

      setTodaysEvents(data || []);
    } catch (e) {
      console.log("Error fetching today's events:", e);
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
                <Image source={{ uri: `${profile.avatar_url}?width=200&height=200&resize=cover` }} style={styles.bigAvatar} onError={() => setAvatarError(true)} />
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

        {/* Events Today */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <ThemedText style={styles.sectionTitle}>Events Today</ThemedText>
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
          ) : todaysEvents.length > 0 ? (
            <View style={{ gap: 16 }}>
              {todaysEvents.map((event, index) => (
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
                        source={{ uri: event.cover_image_url }}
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
              <ThemedText style={[styles.emptyText, { marginTop: 12 }]}>No events today</ThemedText>
              <Pressable onPress={() => navigation.navigate("Events")} style={{ marginTop: 12 }}>
                <ThemedText style={{ color: Colors.dark.accent, fontSize: 14, fontWeight: '600' }}>Browse Events</ThemedText>
              </Pressable>
            </View>
          )}
        </View>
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
    padding: 24,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  logoBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.3)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  brandDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  brandText: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 12,
    letterSpacing: 2,
  },
  miniQrBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  cardBody: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },
  avatarContainer: {
    marginRight: 16,
  },
  bigAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.8)",
  },
  bigAvatarPlaceholder: {
    backgroundColor: "#334155",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitials: {
    fontSize: 24,
    fontWeight: "700",
    color: "#FFF",
  },
  onlineBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#22c55e",
    borderWidth: 2,
    borderColor: "#0B1F3B",
  },
  infoCol: {
    flex: 1,
  },
  cardName: {
    color: "#FFF",
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 4,
  },
  cardRole: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 14,
    marginBottom: 8,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metaText: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 12,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  statBox: {},
  statNum: {
    color: "#FFF",
    fontSize: 24,
    fontWeight: "700",
  },
  statLabel: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 12,
  },
  viewBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  viewBtnText: {
    color: "#FFF",
    fontSize: 13,
    fontWeight: "600",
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
