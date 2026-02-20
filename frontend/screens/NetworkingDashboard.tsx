import React, { useState, useCallback, useMemo, useRef } from "react";
import {
  StyleSheet,
  View,
  Pressable,
  ScrollView,
  Platform,
  RefreshControl,
  Image,
  useWindowDimensions,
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
  Bell,
  Building2,
  Calendar,
  ChevronRight,
  Compass,
  MapPin,
  QrCode,
  Share2,
  type LucideIcon,
} from "lucide-react-native";
import { useQuery } from "@tanstack/react-query";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import QRCode from "react-native-qrcode-svg";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuthContext } from "@/context/AuthContext";
import { CARD_THEMES } from "@/constants/CardThemes";
import { Colors, BorderRadius, Spacing } from "@/constants/theme";
import { Skeleton } from "@/components/AnimatedLoading";
import ConnectionStack, { type ConnectionItem } from "@/components/ConnectionStack";
import { getOptimizedImageUrl } from "@/lib/utils";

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

interface UpcomingEvent {
  id: string;
  title: string;
  cover_image_url?: string | null;
  start_date: string;
  venue_name?: string | null;
  city?: string | null;
  event_type?: string | null;
}

type QuickAction = {
  label: string;
  subtitle: string;
  icon: LucideIcon;
  colors: [string, string];
  onPress: () => void;
};

type Metric = {
  label: string;
  value: number;
  subtitle: string;
  icon: LucideIcon;
  accent: [string, string];
};

function BrandMark() {
  return (
    <LinearGradient
      colors={["#37e7c6", "#65b1ff", "#ff8a5b"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.brandMark}
    >
      <View style={styles.brandGlyph}>
        <View style={styles.brandStrokeLeft} />
        <View style={styles.brandStrokeDiagonal} />
        <View style={styles.brandStrokeRight} />
        <View style={styles.brandCoreDot} />
      </View>
    </LinearGradient>
  );
}

function MetricCard({
  label,
  value,
  subtitle,
  icon: Icon,
  accent,
  compact = false,
}: Metric & { compact?: boolean }) {
  return (
    <View style={[styles.metricCard, compact && styles.metricCardCompact]}>
      <LinearGradient
        colors={[`${accent[0]}2E`, `${accent[1]}14`]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.metricTopRow}>
        <View style={styles.metricIconWrap}>
          <Icon size={14} color="#d7e7ff" />
        </View>
        <ThemedText style={[styles.metricLabel, compact && styles.metricLabelCompact]}>
          {label}
        </ThemedText>
      </View>
      <ThemedText style={[styles.metricValue, compact && styles.metricValueCompact]}>
        {value}
      </ThemedText>
      <ThemedText style={[styles.metricSubtitle, compact && styles.metricSubtitleCompact]}>
        {subtitle}
      </ThemedText>
    </View>
  );
}

function formatEvent(startDate: string) {
  const date = new Date(startDate);

  if (Number.isNaN(date.getTime())) {
    return { day: "TBD", time: "TBD" };
  }

  return {
    day: date.toLocaleDateString([], {
      month: "short",
      day: "numeric",
    }),
    time: date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

export default function NetworkingDashboard({
  navigation,
}: DashboardScreenProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user } = useAuthContext();
  const rootNavigation = navigation.getParent();
  const isCompact = width < 390;

  const [isCardBack, setIsCardBack] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [avatarError, setAvatarError] = useState(false);
  const [upcomingEvents, setUpcomingEvents] = useState<UpcomingEvent[]>([]);
  const [recentConnections, setRecentConnections] = useState<ConnectionItem[]>(
    [],
  );
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const hasLoadedOnce = useRef(false);
  const cardFlipProgress = useSharedValue(0);

  const { data: profile, refetch: refetchProfile } = useQuery<Profile | null>({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      if (!user) return null;

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (error) throw error;
      return data as Profile | null;
    },
    enabled: !!user,
  });

  const currentTheme =
    CARD_THEMES.find((theme) => theme.id === profile?.card_theme) ||
    CARD_THEMES[0];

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

  const qrValue = useMemo(() => {
    const id = profile?.id || user?.id;
    if (!id) return "https://nex.ai/profile";
    return `https://nex.ai/profile/${id}`;
  }, [profile?.id, user?.id]);

  const quickActions = useMemo<QuickAction[]>(
    () => [
      {
        label: "Scan",
        subtitle: "Swap cards instantly",
        icon: QrCode,
        colors: ["#35e0bf", "#65b1ff"],
        onPress: () => navigation.navigate("Scanner"),
      },
      {
        label: "My Card",
        subtitle: "Open your profile card",
        icon: Share2,
        colors: ["#65b1ff", "#96c9ff"],
        onPress: () => rootNavigation?.navigate("MyCard"),
      },
      {
        label: "Events",
        subtitle: "See what is next",
        icon: Calendar,
        colors: ["#ff8a5b", "#fcb88f"],
        onPress: () => rootNavigation?.navigate("Events"),
      },
      {
        label: "Network",
        subtitle: "View your relationship map",
        icon: Building2,
        colors: ["#41c6ff", "#35e0bf"],
        onPress: () => rootNavigation?.navigate("NetworkTree"),
      },
    ],
    [navigation, rootNavigation],
  );

  const metrics = useMemo<Metric[]>(
    () => [
      {
        label: "Conex",
        value: profile?.connection_count ?? recentConnections.length,
        subtitle:
          recentConnections.length > 0
            ? `+${recentConnections.length} recently`
            : "Start connecting",
        icon: Building2,
        accent: ["#65b1ff", "#35e0bf"],
      },
      {
        label: "Upcoming",
        value: upcomingEvents.length,
        subtitle: upcomingEvents.length ? "Events scheduled" : "No events yet",
        icon: Calendar,
        accent: ["#ff8a5b", "#65b1ff"],
      },
      {
        label: "Alerts",
        value: unreadNotifications,
        subtitle: unreadNotifications ? "Needs your review" : "All clear",
        icon: Bell,
        accent: ["#35e0bf", "#65b1ff"],
      },
    ],
    [profile?.connection_count, recentConnections.length, upcomingEvents.length, unreadNotifications],
  );

  const fetchUpcomingEvents = useCallback(async () => {
    try {
      const now = new Date();

      const { data, error } = await supabase
        .from("events")
        .select(
          `
          id,
          title,
          cover_image_url,
          start_date,
          venue_name,
          city,
          event_type
        `,
        )
        .gte("start_date", now.toISOString())
        .neq("status", "cancelled")
        .order("start_date", { ascending: true })
        .limit(5);

      if (error) throw error;
      setUpcomingEvents((data as UpcomingEvent[]) || []);
    } catch (error) {
      console.log("Error fetching upcoming events:", error);
      setUpcomingEvents([]);
    }
  }, []);

  const fetchUnreadNotifications = useCallback(async () => {
    if (!user) return;

    try {
      const { count, error } = await supabase
        .from("notifications")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_read", false);

      if (error) throw error;
      setUnreadNotifications(count || 0);
    } catch (error) {
      console.log("Error fetching notifications:", error);
      setUnreadNotifications(0);
    }
  }, [user]);

  const fetchRecentConnections = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("connections")
        .select(
          `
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
          `,
        )
        .eq("user_id", user.id)
        .eq("status", "accepted")
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;

      const formatted: ConnectionItem[] =
        data?.flatMap((item: any) => {
          const record = item.profiles as ConnectionItem | ConnectionItem[] | null;
          if (!record) return [];
          return Array.isArray(record) ? record : [record];
        }) || [];

      setRecentConnections(formatted);
    } catch (error) {
      console.log("Error fetching recent connections:", error);
      setRecentConnections([]);
    }
  }, [user]);

  const fetchAllData = useCallback(
    async (showLoader = false) => {
      if (showLoader) setIsLoading(true);

      await Promise.allSettled([
        fetchUpcomingEvents(),
        fetchUnreadNotifications(),
        fetchRecentConnections(),
        refetchProfile(),
      ]);

      if (showLoader) setIsLoading(false);
    },
    [
      fetchUpcomingEvents,
      fetchUnreadNotifications,
      fetchRecentConnections,
      refetchProfile,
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

  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await fetchAllData(false);
    setIsRefreshing(false);
  }, [fetchAllData]);

  const triggerHaptic = useCallback(async () => {
    if (Platform.OS === "web") return;

    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // no-op
    }
  }, []);

  const flipCard = useCallback(async () => {
    await triggerHaptic();

    const next = !isCardBack;
    setIsCardBack(next);
    cardFlipProgress.value = withTiming(next ? 1 : 0, { duration: 420 });
  }, [cardFlipProgress, isCardBack, triggerHaptic]);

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

  const renderProfileCard = () => {
    return (
      <Animated.View
        entering={FadeIn.duration(620).springify()}
        style={styles.profileCardShell}
      >
        <Pressable onPress={flipCard} style={styles.profileCardContainer}>
          <Animated.View
            style={[styles.profileFace, frontCardAnimatedStyle]}
            pointerEvents={isCardBack ? "none" : "auto"}
          >
            <LinearGradient
              colors={currentTheme.colors as [string, string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.profileGradient}
            >
              <LinearGradient
                colors={[
                  "rgba(255,255,255,0.14)",
                  "rgba(10,20,36,0.25)",
                  "rgba(10,20,36,0.5)",
                ]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />

              <View style={styles.profileTopRow}>
                <View style={styles.profileIdentityWrap}>
                  {profile?.avatar_url && !avatarError ? (
                    <Image
                      source={{
                        uri:
                          getOptimizedImageUrl(profile.avatar_url, 220) ||
                          undefined,
                      }}
                      style={styles.profileAvatar}
                      onError={() => setAvatarError(true)}
                    />
                  ) : (
                    <View style={[styles.profileAvatar, styles.profileAvatarFallback]}>
                      <ThemedText style={styles.profileAvatarText}>
                        {profile?.full_name?.charAt(0) || "U"}
                      </ThemedText>
                    </View>
                  )}

                  <View style={styles.liveChip}>
                    <View style={styles.liveDot} />
                    <ThemedText style={styles.liveText}>Live</ThemedText>
                  </View>
                </View>

                <View style={styles.cardBrandRow}>
                  <BrandMark />
                  <View>
                    <ThemedText style={styles.cardBrandTitle}>NEX AI</ThemedText>
                    <ThemedText style={styles.cardBrandSubtitle}>Identity Card</ThemedText>
                  </View>
                </View>
              </View>

              <View style={styles.profileTextBlock}>
                <ThemedText numberOfLines={1} style={styles.profileName}>
                  {profile?.full_name || "Your Name"}
                </ThemedText>
                <ThemedText style={styles.profileRole} numberOfLines={2}>
                  {profile?.job_title || profile?.headline || "Role not set"}
                </ThemedText>
                <View style={styles.profileTagsRow}>
                  {profile?.company_name ? (
                    <View style={styles.profileTag}>
                      <ThemedText numberOfLines={1} style={styles.profileTagText}>
                        {profile.company_name}
                      </ThemedText>
                    </View>
                  ) : null}
                  <View style={[styles.profileTag, styles.profileTagSubtle]}>
                    <ThemedText style={styles.profileTagText}>Tap to flip</ThemedText>
                  </View>
                </View>
              </View>

              <View style={styles.profileBottomRow}>
                <View style={styles.locationRow}>
                  <MapPin size={14} color="rgba(235,245,255,0.85)" />
                  <ThemedText style={styles.locationText} numberOfLines={1}>
                    {profile?.city || profile?.country || "Set your location"}
                  </ThemedText>
                </View>

                <Pressable
                  style={styles.viewCardButton}
                  onPress={(event) => {
                    event.stopPropagation();
                    rootNavigation?.navigate("MyCard");
                  }}
                >
                  <ThemedText style={styles.viewCardText}>Open Card</ThemedText>
                  <ChevronRight size={14} color="#061224" />
                </Pressable>
              </View>
            </LinearGradient>
          </Animated.View>

          <Animated.View
            style={[styles.profileFace, backCardAnimatedStyle]}
            pointerEvents={isCardBack ? "auto" : "none"}
          >
            <LinearGradient
              colors={["#081729", "#102544", "#1f3557"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.profileGradient}
            >
              <View style={styles.qrHeader}>
                <ThemedText style={styles.qrTitle}>Share Instantly</ThemedText>
                <ThemedText style={styles.qrSubtitle}>
                  Scan to connect with {firstName}
                </ThemedText>
              </View>

              <View style={styles.qrBox}>
                <QRCode
                  value={qrValue}
                  size={152}
                  backgroundColor="#FFFFFF"
                  color="#0B1F3B"
                />
              </View>

              <View style={styles.qrFooter}>
                <ThemedText style={styles.qrFooterText}>
                  Tap again to return to your card
                </ThemedText>
              </View>
            </LinearGradient>
          </Animated.View>
        </Pressable>
      </Animated.View>
    );
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={["#050f1d", "#08182f", "#0a1f3b"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={styles.auroraLeft} />
      <View pointerEvents="none" style={styles.auroraRight} />
      <View pointerEvents="none" style={styles.grainOverlay} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          isCompact && styles.scrollContentCompact,
          {
            paddingTop: insets.top + Spacing.md,
            paddingBottom: Math.max(insets.bottom + Spacing.xl, Spacing["2xl"]),
          },
        ]}
        showsVerticalScrollIndicator={false}
        decelerationRate="fast"
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews={Platform.OS === "android"}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor="#35e0bf"
            colors={["#35e0bf", "#65b1ff"]}
          />
        }
      >
        <View style={[styles.topNavBar, isCompact && styles.topNavBarCompact]}>
          <View style={styles.brandCluster}>
            <BrandMark />
            <View>
              <ThemedText style={styles.brandLabel}>NEX AI</ThemedText>
              <ThemedText style={styles.brandSubLabel}>Command Center</ThemedText>
            </View>
          </View>

          <Pressable
            style={styles.notificationButton}
            onPress={() => rootNavigation?.navigate("Notifications")}
          >
            <Bell size={18} color="#e6f2ff" />
            {unreadNotifications > 0 ? <View style={styles.notificationDot} /> : null}
          </Pressable>
        </View>

        <Animated.View
          entering={FadeIn.duration(720).springify()}
          style={[styles.heroCard, isCompact && styles.heroCardCompact]}
        >
          <LinearGradient
            colors={[
              "rgba(53,224,191,0.2)",
              "rgba(101,177,255,0.14)",
              "rgba(255,138,91,0.16)",
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.heroBadge}>
            <Compass size={14} color="#d7ecff" />
            <ThemedText style={styles.heroBadgeText}>AI SYSTEMS LIVE</ThemedText>
          </View>

          <ThemedText style={styles.heroGreeting}>{greeting}, {firstName}</ThemedText>
          <ThemedText style={[styles.heroTitle, isCompact && styles.heroTitleCompact]}>
            Your intelligent networking home.
          </ThemedText>
          <ThemedText style={[styles.heroDescription, isCompact && styles.heroDescriptionCompact]}>
            Launch connections, events, and profile sharing from one calm dashboard built for high-output days.
          </ThemedText>

          <View style={[styles.heroButtonRow, isCompact && styles.heroButtonRowCompact]}>
            <Pressable
              style={styles.heroPrimaryButton}
              onPress={() => {
                triggerHaptic();
                navigation.navigate("Scanner");
              }}
            >
              <QrCode size={16} color="#042021" />
              <ThemedText style={styles.heroPrimaryText}>Scan Now</ThemedText>
            </Pressable>

            <Pressable
              style={styles.heroSecondaryButton}
              onPress={() => {
                triggerHaptic();
                rootNavigation?.navigate("MyCard");
              }}
            >
              <Share2 size={16} color="#eaf4ff" />
              <ThemedText style={styles.heroSecondaryText}>My Card</ThemedText>
            </Pressable>
          </View>
        </Animated.View>

        {renderProfileCard()}

        <View style={[styles.metricsRow, isCompact && styles.metricsRowCompact]}>
          {metrics.map((metric) => (
            <MetricCard
              key={metric.label}
              label={metric.label}
              value={metric.value}
              subtitle={metric.subtitle}
              icon={metric.icon}
              accent={metric.accent}
              compact={isCompact}
            />
          ))}
        </View>

        <View style={styles.sectionHeaderRow}>
          <View>
            <ThemedText style={styles.sectionEyebrow}>ACTION STUDIO</ThemedText>
            <ThemedText style={styles.sectionTitle}>Quick Launch</ThemedText>
          </View>
        </View>

        <View style={styles.quickActionsGrid}>
          {quickActions.map((action) => {
            const Icon = action.icon;

            return (
              <Pressable
                key={action.label}
                style={styles.quickActionCard}
                onPress={() => {
                  triggerHaptic();
                  action.onPress();
                }}
              >
                <LinearGradient
                  colors={action.colors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.quickIconGlow}
                >
                  <Icon size={18} color="#031325" />
                </LinearGradient>
                <View style={styles.quickTextWrap}>
                  <ThemedText style={styles.quickActionTitle}>{action.label}</ThemedText>
                  <ThemedText style={styles.quickActionSubtitle}>{action.subtitle}</ThemedText>
                </View>
                <ChevronRight size={14} color="#8aa5c8" />
              </Pressable>
            );
          })}
        </View>

        <View style={styles.sectionHeaderRow}>
          <View>
            <ThemedText style={styles.sectionEyebrow}>LIVE SCHEDULE</ThemedText>
            <ThemedText style={styles.sectionTitle}>Upcoming Events</ThemedText>
          </View>
          <Pressable onPress={() => rootNavigation?.navigate("Events")}>
            <ThemedText style={styles.sectionAction}>View all</ThemedText>
          </Pressable>
        </View>

        {isLoading ? (
          <View style={styles.skeletonColumn}>
            {[1, 2].map((index) => (
              <Skeleton
                key={index}
                width={width - (isCompact ? 32 : 40)}
                height={186}
                borderRadius={24}
              />
            ))}
          </View>
        ) : upcomingEvents.length > 0 ? (
          <View style={styles.eventsColumn}>
            {upcomingEvents.map((event, index) => {
              const { day, time } = formatEvent(event.start_date);

              return (
                <Animated.View
                  key={event.id}
                  entering={FadeIn.delay(index * 90).springify()}
                  style={styles.eventCard}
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
                            getOptimizedImageUrl(event.cover_image_url, 900) ||
                            undefined,
                        }}
                        style={StyleSheet.absoluteFill}
                      />
                    ) : (
                      <LinearGradient
                        colors={["#123760", "#0f2242", "#142a4b"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={StyleSheet.absoluteFill}
                      />
                    )}

                    <LinearGradient
                      colors={[
                        "rgba(0,0,0,0.1)",
                        "rgba(0,0,0,0.35)",
                        "rgba(1,6,12,0.9)",
                      ]}
                      style={StyleSheet.absoluteFill}
                    />

                    <View style={styles.eventDayBadge}>
                      <ThemedText style={styles.eventDayText}>{day}</ThemedText>
                      <ThemedText style={styles.eventTimeText}>{time}</ThemedText>
                    </View>

                    <View style={styles.eventContent}>
                      <ThemedText style={styles.eventTitle} numberOfLines={2}>
                        {event.title}
                      </ThemedText>

                      <View style={styles.eventLocationRow}>
                        <MapPin size={13} color="#b5cade" />
                        <ThemedText style={styles.eventLocationText} numberOfLines={1}>
                          {event.venue_name || event.city || "Virtual event"}
                        </ThemedText>
                      </View>
                    </View>
                  </Pressable>
                </Animated.View>
              );
            })}
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Calendar size={26} color="#89a3c1" />
            <ThemedText style={styles.emptyTitle}>No upcoming events</ThemedText>
            <Pressable onPress={() => rootNavigation?.navigate("Events")}>
              <ThemedText style={styles.emptyAction}>Explore Events</ThemedText>
            </Pressable>
          </View>
        )}

        <View style={styles.sectionHeaderRow}>
          <View>
            <ThemedText style={styles.sectionEyebrow}>RELATIONSHIP FEED</ThemedText>
            <ThemedText style={styles.sectionTitle}>Recent Connections</ThemedText>
          </View>
          <Pressable onPress={() => rootNavigation?.navigate("NetworkTree")}>
            <ThemedText style={styles.sectionAction}>Open map</ThemedText>
          </Pressable>
        </View>

        {recentConnections.length > 0 ? (
          <ConnectionStack connections={recentConnections} />
        ) : (
          <View style={styles.emptyCard}>
            <Building2 size={26} color="#89a3c1" />
            <ThemedText style={styles.emptyTitle}>No connections yet</ThemedText>
            <Pressable onPress={() => rootNavigation?.navigate("Scanner")}>
              <ThemedText style={styles.emptyAction}>Scan to connect</ThemedText>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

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
    gap: 20,
  },
  scrollContentCompact: {
    paddingHorizontal: 16,
    gap: 16,
  },

  auroraLeft: {
    position: "absolute",
    width: 300,
    height: 300,
    borderRadius: 150,
    top: -80,
    left: -120,
    backgroundColor: "rgba(53,224,191,0.19)",
    opacity: 0.8,
  },
  auroraRight: {
    position: "absolute",
    width: 320,
    height: 320,
    borderRadius: 160,
    top: 80,
    right: -130,
    backgroundColor: "rgba(255,138,91,0.16)",
    opacity: 0.75,
  },
  grainOverlay: {
    position: "absolute",
    inset: 0,
    opacity: 0.08,
    backgroundColor: "transparent",
    borderWidth: 0,
  },

  topNavBar: {
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: "rgba(8,20,38,0.72)",
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  topNavBarCompact: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  brandCluster: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#35e0bf",
    shadowOpacity: 0.35,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 14,
    elevation: 8,
  },
  brandGlyph: {
    width: 20,
    height: 20,
    position: "relative",
  },
  brandStrokeLeft: {
    position: "absolute",
    left: 1,
    top: 1,
    width: 4,
    height: 18,
    borderRadius: 2,
    backgroundColor: "#04111f",
  },
  brandStrokeDiagonal: {
    position: "absolute",
    left: 6,
    top: 1,
    width: 4,
    height: 18,
    borderRadius: 2,
    transform: [{ rotate: "-33deg" }],
    backgroundColor: "#04111f",
  },
  brandStrokeRight: {
    position: "absolute",
    right: 1,
    top: 1,
    width: 4,
    height: 18,
    borderRadius: 2,
    backgroundColor: "#04111f",
  },
  brandCoreDot: {
    position: "absolute",
    left: 7.5,
    bottom: 0,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: "#04111f",
  },
  brandLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: "#ecf5ff",
    letterSpacing: 1.8,
  },
  brandSubLabel: {
    fontSize: 11,
    color: "#a3b9d1",
    marginTop: -2,
  },
  notificationButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.09)",
  },
  notificationDot: {
    position: "absolute",
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#ff6c7c",
    borderWidth: 1.5,
    borderColor: "#0a1f3b",
  },

  heroCard: {
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    backgroundColor: "rgba(9,24,44,0.78)",
    overflow: "hidden",
    padding: 18,
    gap: 8,
  },
  heroCardCompact: {
    borderRadius: 22,
    padding: 16,
  },
  heroBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.24)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  heroBadgeText: {
    fontSize: 11,
    color: "#d7ecff",
    fontWeight: "700",
    letterSpacing: 0.9,
  },
  heroGreeting: {
    color: "#dbe9f8",
    fontSize: 14,
    fontWeight: "600",
    marginTop: 4,
  },
  heroTitle: {
    color: "#f4f9ff",
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -0.6,
    lineHeight: 34,
  },
  heroTitleCompact: {
    fontSize: 26,
    lineHeight: 30,
  },
  heroDescription: {
    color: "#b7cae0",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 2,
    marginRight: 8,
  },
  heroDescriptionCompact: {
    fontSize: 13,
    lineHeight: 19,
    marginRight: 2,
  },
  heroButtonRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 8,
  },
  heroButtonRowCompact: {
    gap: 8,
  },
  heroPrimaryButton: {
    flex: 1,
    minWidth: 130,
    minHeight: 46,
    borderRadius: BorderRadius.full,
    backgroundColor: "#35e0bf",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7,
  },
  heroPrimaryText: {
    color: "#042021",
    fontSize: 14,
    fontWeight: "800",
  },
  heroSecondaryButton: {
    flex: 1,
    minWidth: 130,
    minHeight: 46,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.24)",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  heroSecondaryText: {
    color: "#eaf4ff",
    fontSize: 14,
    fontWeight: "700",
  },

  profileCardShell: {
    width: "100%",
    aspectRatio: 1.18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 12,
  },
  profileCardContainer: {
    width: "100%",
    height: "100%",
    borderRadius: BorderRadius.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  profileFace: {
    ...StyleSheet.absoluteFillObject,
    backfaceVisibility: "hidden",
  },
  profileGradient: {
    flex: 1,
    padding: 18,
    justifyContent: "space-between",
  },

  profileTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  profileIdentityWrap: {
    gap: 8,
    alignItems: "flex-start",
  },
  profileAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.9)",
  },
  profileAvatarFallback: {
    backgroundColor: "#2b3f5c",
    alignItems: "center",
    justifyContent: "center",
  },
  profileAvatarText: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
  },
  liveChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.16)",
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#34d399",
  },
  liveText: {
    color: "#e6f3ff",
    fontSize: 11,
    fontWeight: "700",
  },

  cardBrandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardBrandTitle: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  cardBrandSubtitle: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 10,
  },

  profileTextBlock: {
    gap: 5,
  },
  profileName: {
    color: "#fff",
    fontSize: 27,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  profileRole: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 14,
    lineHeight: 19,
  },
  profileTagsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
  },
  profileTag: {
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.14)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    maxWidth: "70%",
  },
  profileTagSubtle: {
    backgroundColor: "rgba(53,224,191,0.2)",
  },
  profileTagText: {
    color: "#edf6ff",
    fontSize: 11,
    fontWeight: "700",
  },

  profileBottomRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 10,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  locationText: {
    color: "rgba(235,245,255,0.82)",
    fontSize: 12,
    flexShrink: 1,
  },
  viewCardButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    backgroundColor: "#f4f9ff",
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  viewCardText: {
    color: "#061224",
    fontSize: 12,
    fontWeight: "800",
  },

  qrHeader: {
    alignItems: "center",
    paddingTop: 2,
    gap: 4,
  },
  qrTitle: {
    color: "#ecf4ff",
    fontSize: 20,
    fontWeight: "800",
  },
  qrSubtitle: {
    color: "#b8cee6",
    fontSize: 13,
  },
  qrBox: {
    width: 196,
    height: 196,
    borderRadius: 24,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 9 },
    shadowRadius: 14,
  },
  qrFooter: {
    alignItems: "center",
    paddingBottom: 2,
  },
  qrFooterText: {
    color: "rgba(236,244,255,0.84)",
    fontSize: 11,
  },

  metricsRow: {
    flexDirection: "row",
    gap: 10,
  },
  metricsRowCompact: {
    flexWrap: "wrap",
    gap: 8,
  },
  metricCard: {
    flex: 1,
    overflow: "hidden",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(10,24,45,0.66)",
    padding: 12,
    minHeight: 106,
  },
  metricCardCompact: {
    flexBasis: "48%",
    minWidth: "48%",
    minHeight: 98,
  },
  metricTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metricIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  metricLabel: {
    color: "#adc1d9",
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: 0.7,
    fontWeight: "700",
  },
  metricLabelCompact: {
    fontSize: 9,
  },
  metricValue: {
    marginTop: 6,
    color: "#ffffff",
    fontSize: 22,
    fontWeight: "800",
  },
  metricValueCompact: {
    fontSize: 20,
  },
  metricSubtitle: {
    color: "#9db3cb",
    fontSize: 11,
    marginTop: 2,
  },
  metricSubtitleCompact: {
    fontSize: 10,
  },

  sectionHeaderRow: {
    marginTop: 4,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    gap: 10,
  },
  sectionEyebrow: {
    color: "#88a3c1",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
  },
  sectionTitle: {
    color: "#f5f9ff",
    fontSize: 22,
    fontWeight: "800",
    marginTop: 2,
    letterSpacing: -0.3,
  },
  sectionAction: {
    color: "#90c8ff",
    fontSize: 13,
    fontWeight: "700",
  },

  quickActionsGrid: {
    gap: 10,
  },
  quickActionCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(8,22,40,0.7)",
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  quickIconGlow: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  quickTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  quickActionTitle: {
    color: "#eff6ff",
    fontSize: 15,
    fontWeight: "800",
  },
  quickActionSubtitle: {
    color: "#9cb5cf",
    fontSize: 12,
    marginTop: 1,
  },

  skeletonColumn: {
    gap: 12,
  },

  eventsColumn: {
    gap: 12,
  },
  eventCard: {
    height: 186,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: "#10213f",
  },
  eventDayBadge: {
    position: "absolute",
    top: 14,
    right: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    backgroundColor: "rgba(3,10,20,0.65)",
    paddingHorizontal: 10,
    paddingVertical: 7,
    alignItems: "center",
  },
  eventDayText: {
    color: "#e9f4ff",
    fontSize: 11,
    fontWeight: "700",
  },
  eventTimeText: {
    color: "#acc7df",
    fontSize: 10,
    marginTop: 1,
  },
  eventContent: {
    flex: 1,
    justifyContent: "flex-end",
    padding: 16,
  },
  eventTitle: {
    color: "#fff",
    fontSize: 19,
    fontWeight: "800",
    lineHeight: 23,
  },
  eventLocationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  eventLocationText: {
    color: "#b5cade",
    fontSize: 13,
    flex: 1,
  },

  emptyCard: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(8,22,40,0.66)",
    minHeight: 150,
    gap: 8,
    paddingHorizontal: 16,
  },
  emptyTitle: {
    color: "#d5e6f7",
    fontSize: 14,
    fontWeight: "700",
  },
  emptyAction: {
    color: "#7ed6ff",
    fontSize: 13,
    fontWeight: "700",
  },
});
