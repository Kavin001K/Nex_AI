import React, { useState, useCallback, useMemo, useRef } from "react";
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
import Animated, {
  Extrapolation,
  FadeIn,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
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
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import QRCode from "react-native-qrcode-svg";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuthContext } from "@/context/AuthContext";
import { CARD_THEMES } from "@/constants/CardThemes";
import { Colors, Spacing, BorderRadius } from "@/constants/theme";
import { Skeleton } from "@/components/AnimatedLoading";
import ConnectionStack from "@/components/ConnectionStack";
import { getOptimizedImageUrl } from "@/lib/utils";
import { ActionChip, SectionHeader, MetricTile } from "@/components/ui";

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
  const rootNavigation = navigation.getParent();
  const queryClient = useQueryClient();
  const [isCardBack, setIsCardBack] = useState(false);
  const hasLoadedOnce = useRef(false);
  const cardFlipProgress = useSharedValue(0);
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

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  }, []);

  const firstName = useMemo(() => {
    if (profile?.full_name) return profile.full_name.split(" ")[0];
    if (user?.email) return user.email.split("@")[0];
    return "there";
  }, [profile?.full_name, user?.email]);

  const quickActions = useMemo(
    () => [
      {
        label: "Scan",
        icon: <QrCode size={18} color={Colors.dark.text} />,
        onPress: () => navigation.navigate("Scanner"),
      },
      {
        label: "My Card",
        icon: <Share2 size={18} color={Colors.dark.text} />,
        onPress: () => rootNavigation?.navigate("MyCard"),
      },
      {
        label: "Events",
        icon: <Calendar size={18} color={Colors.dark.text} />,
        onPress: () => rootNavigation?.navigate("Events"),
      },
      {
        label: "Network",
        icon: <Building2 size={18} color={Colors.dark.text} />,
        onPress: () => rootNavigation?.navigate("NetworkTree"),
      },
    ],
    [navigation, rootNavigation],
  );

  const qrValue = useMemo(() => {
    const id = profile?.id || user?.id;
    if (!id) return "https://nex.ai/profile";
    return `https://nex.ai/profile/${id}`;
  }, [profile?.id, user?.id]);

  const fetchUpcomingEvents = useCallback(async () => {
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
  }, []);

  const fetchUnreadNotifications = useCallback(async () => {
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
  }, [user]);

  const fetchRecentConnections = useCallback(async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from("connections")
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
        .eq("user_id", user.id)
        .eq("status", "accepted")
        .order("created_at", { ascending: false })
        .limit(10); // Limit to recent 10

      if (error) throw error;

      // Transform data
      const formatted =
        data?.map((item: any) => item.profiles).filter(Boolean) || [];
      setRecentConnections(formatted);
    } catch (e) {
      console.log("Error fetching recent connections:", e);
    }
  }, [user]);

  const fetchAllData = useCallback(
    async (showLoader = false) => {
      if (showLoader) setIsLoading(true);

      await Promise.allSettled([
        fetchUpcomingEvents(),
        fetchUnreadNotifications(),
        fetchRecentConnections(),
        queryClient.invalidateQueries({ queryKey: ["profile", user?.id] }),
        refetchProfile(),
      ]);

      if (showLoader) setIsLoading(false);
    },
    [
      fetchUpcomingEvents,
      fetchUnreadNotifications,
      fetchRecentConnections,
      queryClient,
      refetchProfile,
      user?.id,
    ],
  );

  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      const showLoader = !hasLoadedOnce.current;
      hasLoadedOnce.current = true;
      fetchAllData(showLoader);
    }, [user, fetchAllData]),
  );

  const onRefresh = async () => {
    setIsRefreshing(true);
    await fetchAllData(false);
    setIsRefreshing(false);
  };

  const triggerHaptic = async () => {
    if (Platform.OS === "web") return;
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
  };

  const flipCard = useCallback(async () => {
    if (Platform.OS !== "web") {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    const next = !isCardBack;
    setIsCardBack(next);
    cardFlipProgress.value = withTiming(next ? 1 : 0, { duration: 420 });
  }, [isCardBack, cardFlipProgress]);

  const frontCardAnimatedStyle = useAnimatedStyle(() => {
    const rotateY = interpolate(
      cardFlipProgress.value,
      [0, 1],
      [0, 180],
      Extrapolation.CLAMP,
    );
    const opacity = interpolate(
      cardFlipProgress.value,
      [0, 0.5, 1],
      [1, 0, 0],
      Extrapolation.CLAMP,
    );

    return {
      transform: [{ perspective: 1200 }, { rotateY: `${rotateY}deg` }],
      opacity,
    };
  });

  const backCardAnimatedStyle = useAnimatedStyle(() => {
    const rotateY = interpolate(
      cardFlipProgress.value,
      [0, 1],
      [180, 360],
      Extrapolation.CLAMP,
    );
    const opacity = interpolate(
      cardFlipProgress.value,
      [0, 0.5, 1],
      [0, 0, 1],
      Extrapolation.CLAMP,
    );

    return {
      transform: [{ perspective: 1200 }, { rotateY: `${rotateY}deg` }],
      opacity,
    };
  });

  const renderProfileCard = () => (
    <Animated.View
      entering={FadeIn.duration(600).springify()}
      style={styles.profileCardWrapper}
    >
      <Pressable style={styles.profileCard} onPress={flipCard}>
        <Animated.View
          style={[styles.cardFace, frontCardAnimatedStyle]}
          pointerEvents={isCardBack ? "none" : "auto"}
        >
          <LinearGradient
            colors={currentTheme.colors as any}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.profileCardGradient}
          >
            <LinearGradient
              colors={["rgba(255,255,255,0.08)", "rgba(0,0,0,0.05)"]}
              style={StyleSheet.absoluteFill}
            />

            <View style={styles.cardContentContainer}>
              <View style={styles.cardTopRow}>
                <View style={styles.avatarContainer}>
                  {profile?.avatar_url && !avatarError ? (
                    <Image
                      source={{
                        uri:
                          getOptimizedImageUrl(profile.avatar_url, 220) ||
                          undefined,
                      }}
                      style={styles.cardAvatar}
                      onError={() => setAvatarError(true)}
                    />
                  ) : (
                    <View style={[styles.cardAvatar, styles.cardAvatarPlaceholder]}>
                      <ThemedText style={styles.avatarInitialsText}>
                        {profile?.full_name?.charAt(0) || "U"}
                      </ThemedText>
                    </View>
                  )}
                </View>

                <View style={styles.logoBadge}>
                  <View
                    style={[
                      styles.brandDot,
                      { backgroundColor: currentTheme.accent },
                    ]}
                  />
                  <ThemedText style={styles.brandText}>NEX</ThemedText>
                </View>
              </View>

              <View style={styles.cardIdentity}>
                <ThemedText style={styles.tradName} numberOfLines={1}>
                  {profile?.full_name || "Your Name"}
                </ThemedText>
                <ThemedText style={styles.tradRole} numberOfLines={2}>
                  {profile?.job_title || profile?.headline || "Title / Role"}
                </ThemedText>
                <View style={styles.tagRow}>
                  {profile?.company_name ? (
                    <View style={styles.tagPill}>
                      <ThemedText style={styles.tagText} numberOfLines={1}>
                        {profile.company_name}
                      </ThemedText>
                    </View>
                  ) : null}
                  <View style={[styles.tagPill, styles.statusPill]}>
                    <View style={styles.statusDot} />
                    <ThemedText style={styles.tagText}>Available</ThemedText>
                  </View>
                </View>
              </View>

              <View style={styles.cardBottomRow}>
                <View style={styles.contactInfo}>
                  <View style={styles.contactItem}>
                    <MapPin size={14} color="rgba(255,255,255,0.8)" />
                    <ThemedText style={styles.contactText} numberOfLines={1}>
                      {profile?.city || profile?.country || "Tap to set location"}
                    </ThemedText>
                  </View>
                </View>

                <Pressable
                  style={styles.viewCardBtn}
                  onPress={(e) => {
                    e.stopPropagation();
                    rootNavigation?.navigate("MyCard");
                  }}
                >
                  <ThemedText style={styles.viewCardText}>View card</ThemedText>
                  <ChevronRight size={14} color="#0B1F3B" />
                </Pressable>
              </View>
              <ThemedText style={styles.flipHint}>
                Tap anywhere on the card to flip and share QR
              </ThemedText>
            </View>
          </LinearGradient>
        </Animated.View>

        <Animated.View
          style={[styles.cardFace, backCardAnimatedStyle]}
          pointerEvents={isCardBack ? "auto" : "none"}
        >
          <LinearGradient
            colors={["#0b1f3b", "#142f5e", "#0b1f3b"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.profileCardGradient}
          >
            <View style={styles.cardBackContent}>
              <View style={styles.cardBackHeader}>
                <ThemedText style={styles.cardBackTitle}>Share instantly</ThemedText>
                <ThemedText style={styles.cardBackSubtitle}>
                  Scan to connect with {profile?.full_name?.split(" ")[0] || "me"}
                </ThemedText>
              </View>
              <View style={styles.qrContainer}>
                <QRCode
                  value={qrValue}
                  size={168}
                  backgroundColor="transparent"
                  color="#0D1E38"
                />
              </View>
              <View style={styles.cardBackFooter}>
                <ThemedText style={styles.qrHint}>
                  Tap again to return to your business card
                </ThemedText>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[Colors.dark.background, Colors.dark.backgroundSecondary]}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + Spacing.lg, paddingBottom: 120 },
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
            <ThemedText style={styles.greeting}>{greeting},</ThemedText>
            <ThemedText style={styles.userName}>{firstName}</ThemedText>
          </View>
          <Pressable
            style={styles.notificationBtn}
            onPress={() => rootNavigation?.navigate("Notifications")}
          >
            <Bell size={22} color={Colors.dark.text} />
            {unreadNotifications > 0 && (
              <View style={styles.notificationBadge} />
            )}
          </Pressable>
        </View>

        {/* Profile Card */}
        {renderProfileCard()}

        {/* Metrics */}
        <View style={styles.metricsRow}>
          <MetricTile
            label="Connections"
            value={profile?.connection_count ?? recentConnections.length ?? 0}
            delta={
              recentConnections.length
                ? `+${recentConnections.length} this week`
                : undefined
            }
            icon={<Building2 size={16} color={Colors.dark.textSecondary} />}
          />
          <MetricTile
            label="Events"
            value={upcomingEvents.length}
            delta={upcomingEvents.length ? "Scheduled" : "Add one"}
            icon={<Calendar size={16} color={Colors.dark.textSecondary} />}
          />
          <MetricTile
            label="Alerts"
            value={unreadNotifications}
            delta={unreadNotifications ? "Unread" : "All caught up"}
            icon={<Bell size={16} color={Colors.dark.textSecondary} />}
          />
        </View>

        {/* Quick actions */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.actionsRow}
        >
          {quickActions.map((action) => (
            <ActionChip
              key={action.label}
              label={action.label}
              icon={action.icon}
              onPress={action.onPress}
              style={{ marginRight: Spacing.sm }}
            />
          ))}
        </ScrollView>

        {/* Upcoming Events */}
        <SectionHeader
          title="Upcoming events"
          subtitle="Stay ahead and show up prepared"
          onActionPress={() => rootNavigation?.navigate("Events")}
        />

        {isLoading ? (
          <View style={styles.connectionsRow}>
            {[1, 2].map((i) => (
              <Skeleton
                key={i}
                width={width * 0.7}
                height={170}
                borderRadius={24}
                style={{ marginRight: 16 }}
              />
            ))}
          </View>
        ) : upcomingEvents.length > 0 ? (
          <View style={{ gap: 16 }}>
            {upcomingEvents.map((event, index) => (
              <Animated.View
                key={event.id}
                entering={FadeIn.delay(index * 80).springify()}
                style={styles.eventCardWrapper}
              >
                <Pressable
                  style={{ flex: 1 }}
                  onPress={() => {
                    triggerHaptic();
                    rootNavigation?.navigate("EventDetail", { eventId: event.id });
                  }}
                >
                  {event.cover_image_url ? (
                    <Image
                      source={{
                        uri:
                          getOptimizedImageUrl(event.cover_image_url, 600) ||
                          undefined,
                      }}
                      style={StyleSheet.absoluteFill}
                    />
                  ) : (
                    <LinearGradient
                      colors={["#0ea5e9", "#312e81"]}
                      style={StyleSheet.absoluteFill}
                    />
                  )}
                  <LinearGradient
                    colors={["transparent", "rgba(0,0,0,0.85)"]}
                    style={StyleSheet.absoluteFill}
                  />

                  <View style={styles.eventCardContent}>
                    <View style={styles.eventTimeBadge}>
                      <ThemedText style={styles.eventTimeText}>
                        {new Date(event.start_date).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </ThemedText>
                    </View>

                    <ThemedText style={styles.eventTitle} numberOfLines={2}>
                      {event.title}
                    </ThemedText>

                    <View style={styles.eventMetaRow}>
                      <MapPin size={14} color="#94a3b8" />
                      <ThemedText
                        style={styles.eventMetaText}
                        numberOfLines={1}
                      >
                        {event.venue_name || event.city || "Virtual Event"}
                      </ThemedText>
                    </View>
                  </View>
                </Pressable>
              </Animated.View>
            ))}
          </View>
        ) : (
          <View style={[styles.emptyState, { height: 170 }]}>
            <Calendar size={32} color={Colors.neutral[600]} />
            <ThemedText style={[styles.emptyText, { marginTop: 12 }]}>
              No upcoming events
            </ThemedText>
            <Pressable
              onPress={() => navigation.navigate("Events")}
              style={{ marginTop: 12 }}
            >
              <ThemedText
                style={{
                  color: Colors.dark.accent,
                  fontSize: 14,
                  fontWeight: "600",
                }}
              >
                Browse Events
              </ThemedText>
            </Pressable>
          </View>
        )}

        {/* Recent connections */}
        <SectionHeader
          title="Recent connections"
          subtitle="Celebrate new intros and follow up fast"
          onActionPress={() => rootNavigation?.navigate("NetworkTree")}
        />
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
    backgroundColor: Colors.dark.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    gap: 24,
  },

  // Header
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  greeting: {
    fontSize: 14,
    color: Colors.dark.textSecondary,
    fontWeight: "600",
    marginBottom: 4,
  },
  userName: {
    fontSize: 24,
    fontWeight: "800",
    color: Colors.dark.text,
  },
  headerLeft: {},
  notificationBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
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
    borderColor: Colors.dark.background,
  },

  // Profile card
  profileCardWrapper: {
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 10,
    width: "100%",
    aspectRatio: 1.18,
  },
  profileCard: {
    borderRadius: BorderRadius.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    width: "100%",
    height: "100%",
    position: "relative",
  },
  cardFace: {
    ...StyleSheet.absoluteFillObject,
    backfaceVisibility: "hidden",
  },
  profileCardGradient: {
    padding: 24,
    height: "100%",
    width: "100%",
  },
  cardContentContainer: {
    flex: 1,
    justifyContent: "space-between",
    gap: 14,
  },
  tagRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
  },
  tagPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  statusPill: {
    backgroundColor: "rgba(0,194,255,0.15)",
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#34D399",
    marginRight: 6,
  },
  tagText: {
    color: "#E8EDF5",
    fontSize: 12,
    fontWeight: "600",
  },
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
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },
  avatarContainer: {},
  cardAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.85)",
  },
  cardAvatarPlaceholder: {
    backgroundColor: "#334155",
    alignItems: "center",
    justifyContent: "center",
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.8)",
  },
  avatarInitialsText: {
    fontSize: 22,
    fontWeight: "700",
    color: "#FFF",
  },
  cardIdentity: {
    marginTop: 10,
  },
  tradName: {
    color: "#FFF",
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginBottom: 4,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  tradRole: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 15,
    fontWeight: "500",
    marginBottom: 4,
  },
  tradCompany: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    fontWeight: "400",
  },
  cardBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    gap: 10,
  },
  contactInfo: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  contactItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  contactText: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 12,
    fontWeight: "400",
    flexShrink: 1,
  },
  flipHint: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 11,
    marginTop: 8,
    textAlign: "right",
  },
  tapHintBadge: {
    flexDirection: "row",
    alignItems: "center",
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
  viewCardBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 6,
    flexShrink: 0,
  },
  viewCardText: {
    color: "#0B1F3B",
    fontWeight: "700",
    fontSize: 13,
  },
  cardBackHeader: {
    alignItems: "flex-start",
    gap: 4,
  },
  cardBackContent: {
    flex: 1,
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardBackTitle: {
    color: "#E8EDF5",
    fontSize: 18,
    fontWeight: "800",
  },
  cardBackSubtitle: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 13,
    fontWeight: "500",
  },
  qrContainer: {
    width: 212,
    height: 212,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 12,
  },
  cardBackFooter: {
    alignItems: "center",
    paddingTop: 2,
  },
  qrHint: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 11,
  },
  qrShell: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  qrSubtext: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 13,
    fontWeight: "600",
  },

  metricsRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "stretch",
  },
  actionsRow: {
    paddingVertical: Spacing.sm,
    paddingRight: Spacing.lg,
  },

  connectionsRow: {
    flexDirection: "row",
    gap: 16,
  },
  eventCardWrapper: {
    width: "100%",
    height: 180,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#1E293B",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  eventCardContent: {
    flex: 1,
    padding: 20,
    justifyContent: "flex-end",
  },
  eventTimeBadge: {
    position: "absolute",
    top: 20,
    right: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  eventTimeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#FFF",
  },
  eventTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFF",
    marginBottom: 8,
  },
  eventMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  eventMetaText: {
    fontSize: 13,
    color: "#94a3b8",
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
