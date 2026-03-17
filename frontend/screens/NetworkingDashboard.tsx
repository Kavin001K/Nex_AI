import React, { useState, useCallback, useMemo } from "react";
import {
  StyleSheet,
  View,
  Pressable,
  ScrollView,
  Dimensions,
  Platform,
  RefreshControl,
} from "react-native";
import { Image } from "expo-image";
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
  Users,
  Globe,
} from "lucide-react-native";
import { AnimatedNodeBackground } from "@/components/AnimatedNodeBackground";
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
  website_url?: string | null;
  username?: string | null;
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
    const identifier = profile?.username || user?.id;
    if (!identifier) return "https://nexai.com";
    return `https://${identifier}.nexai.com`;
  }, [profile?.username, user?.id]);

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
          if (Platform.OS !== "web") await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setIsCardBack((prev) => !prev);
        }}
      >
        {isCardBack ? (
          <View style={[styles.cardInnerContainer, { backgroundColor: currentTheme.colors[0], padding: 20, alignItems: 'center', justifyContent: 'center' }]}>
            {/* Top: Scene to Connect */}
            <ThemedText style={{ color: currentTheme.textColor, fontSize: 18, fontWeight: '800', textAlign: 'center', marginBottom: 16 }}>
               Scene to Connect
            </ThemedText>

            {/* Center: QR Code */}
            <View style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 16,
                padding: 10,
                shadowColor: '#000',
                shadowOpacity: 0.1,
                shadowOffset: { width: 0, height: 4 },
                shadowRadius: 10,
                elevation: 3,
                marginBottom: 16,
            }}>
              <QRCode
                value={qrValue}
                size={100}
                backgroundColor="transparent"
                color={currentTheme.accent}
              />
            </View>

            {/* URL Link */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 12 }}>
               <Globe size={14} color={currentTheme.accent} />
               <ThemedText style={{ color: currentTheme.textColor + 'DD', fontSize: 13, fontWeight: '500' }}>
                 {`${profile?.username || "user"}.nexai.com`}
               </ThemedText>
            </View>

            {/* Bottom-left: Nex.Ai watermark */}
            <View style={{ position: 'absolute', bottom: 12, left: 16 }}>
              <ThemedText style={{ color: 'rgba(255,255,255,0.3)', fontSize: 10, fontWeight: '700', letterSpacing: 0.8 }}>
                 NEX_AI
              </ThemedText>
            </View>
          </View>
        ) : (
          <View style={[styles.cardInnerContainer, { backgroundColor: currentTheme.colors[0], padding: 16, flexDirection: 'column' }]}>
            <View style={{ flexDirection: 'row', flex: 1 }}>
              {/* Left Column: Avatar */}
              <View style={{ width: '40%' }}>
                <View style={{ 
                    borderRadius: 16, 
                    flex: 1, 
                    overflow: 'hidden',
                    alignItems: 'center', 
                    justifyContent: 'center',
                    backgroundColor: currentTheme.colors[1] + '40',
                }}>
                   {profile?.avatar_url ? (
                      <Image
                        source={{ uri: getOptimizedImageUrl(profile.avatar_url, 400) || undefined }}
                        style={{ width: '100%', height: '100%' }}
                        contentFit="cover"
                        transition={200}
                      />
                    ) : (
                      <View style={{ width: '100%', height: '100%', backgroundColor: currentTheme.accent, alignItems: 'center', justifyContent: 'center' }}>
                        <ThemedText style={{ fontSize: 32, fontWeight: '800', color: '#FFF' }}>
                          {profile?.full_name?.charAt(0) || "U"}
                        </ThemedText>
                      </View>
                    )}
                </View>
              </View>

              {/* Right Column: Info & Stats */}
              <View style={{ flex: 1, paddingLeft: 12 }}>
                <ThemedText style={{ color: currentTheme.textColor, fontSize: 20, fontWeight: '800', marginBottom: 2 }} numberOfLines={1}>
                  {profile?.full_name || "Your Name"}
                </ThemedText>
                
                <ThemedText style={{ color: currentTheme.textColor + '99', fontSize: 13, fontWeight: '500', marginBottom: 12 }} numberOfLines={1}>
                  {profile?.job_title || profile?.headline || "Title / Role"}
                </ThemedText>



                {/* Stats Row */}
                <View style={{ flexDirection: 'row', gap: 8, flex: 1, alignItems: 'center' }}>
                   {/* Conex Stat */}
                   <View style={{ 
                       flex: 1, 
                       backgroundColor: currentTheme.colors[1] + '40', 
                       borderRadius: 10, 
                       paddingVertical: 10, 
                       alignItems: 'center',
                       borderWidth: 1,
                       borderColor: currentTheme.accent + '20',
                   }}>
                       <ThemedText style={{ color: currentTheme.textColor, fontSize: 22, fontWeight: '800', marginBottom: 0 }}>
                         {profile?.connection_count ?? recentConnections.length ?? 0}
                       </ThemedText>
                       <ThemedText style={{ color: currentTheme.textColor + '99', fontSize: 11, fontWeight: '500' }}>
                         Conex
                       </ThemedText>
                   </View>

                   {/* Events Stat */}
                   <View style={{ 
                       flex: 1, 
                       backgroundColor: currentTheme.colors[1] + '40', 
                       borderRadius: 10, 
                       paddingVertical: 10, 
                       alignItems: 'center',
                       borderWidth: 1,
                       borderColor: currentTheme.accent + '20',
                   }}>
                       <ThemedText style={{ color: currentTheme.textColor, fontSize: 22, fontWeight: '800', marginBottom: 0 }}>
                         {upcomingEvents.length}
                       </ThemedText>
                       <ThemedText style={{ color: currentTheme.textColor + '99', fontSize: 11, fontWeight: '500' }}>
                         Events
                       </ThemedText>
                   </View>
                </View>
              </View>
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 12 }}>
              {/* Bottom-left: Nex.Ai */}
              <ThemedText style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, fontWeight: '700', letterSpacing: 0.8 }}>
                 NEX_AI
              </ThemedText>

              {/* Bottom-right: View Card Button */}
              <Pressable 
                onPress={async (e) => {
                  e.stopPropagation();
                  if (Platform.OS !== "web") {
                    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  }
                  rootNavigation?.navigate("MyCard");
                }}
                style={({ pressed }) => ({
                  backgroundColor: pressed ? currentTheme.accent + '40' : currentTheme.accent + '25',
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  transform: [{ scale: pressed ? 0.97 : 1 }]
                })}
              >
                <ThemedText style={{ color: '#FFF', fontSize: 12, fontWeight: '800' }}>View Card</ThemedText>
                <ChevronRight size={14} color="#FFF" />
              </Pressable>
            </View>
          </View>

        )}
      </Pressable>
    </Animated.View>
  );


  return (
    <View style={styles.container}>
      <AnimatedNodeBackground />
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
                      contentFit="cover"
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
    aspectRatio: 1.58, // Traditional rectangle ratio
  },
  profileCard: {
    borderRadius: BorderRadius.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    width: "100%",
    height: "100%",
  },
  profileCardGradient: {
    padding: 26,
    height: "100%",
    width: "100%",
  },
  // ===================================
  // NEW CARD PROILE STYLES
  // ===================================
  cardInnerContainer: {
    flex: 1,
    overflow: "hidden",
  },
  cardContentNew: {
    flex: 1,
    padding: 16,
    justifyContent: "space-between",
  },
  cardTopRowNew: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatarContainerNew: {
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
  },
  cardAvatarNew: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.9)",
  },
  cardAvatarPlaceholderNew: {
    backgroundColor: "#1E293B",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitialsTextNew: {
    fontSize: 24,
    fontWeight: "800",
    color: "#FFF",
  },
  cardTypographyNew: {
    flex: 1,
    justifyContent: "center",
  },
  nameTextNew: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginBottom: 2,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  titleTextNew: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 12,
    fontWeight: "500",
    marginBottom: 4,
  },
  taglineTextNew: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.5,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  statPanelsContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    marginTop: 8,
  },
  statPanel: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  statPanelDivider: {
    width: 1,
    height: "80%",
    backgroundColor: "rgba(255,255,255,0.15)",
    marginHorizontal: 8,
  },
  statPanelValue: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  statPanelValueView: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 2,
    marginBottom: 2,
  },
  statPanelLabel: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 10,
    fontWeight: "500",
  },
  cardBottomRowNew: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  logoTextNew: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
    opacity: 0.9,
    letterSpacing: 0.5,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },
  urlPillContainer: {
    flex: 1,
    alignItems: "center",
  },
  urlPillNew: {
    backgroundColor: "#3B82F6",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 999,
    shadowColor: "#3B82F6",
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 4,
  },
  urlPillTextNew: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.3,
  },

  // ===================================
  cardBackHeader: {
    alignItems: "flex-start",
    gap: 4,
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
    width: 200,
    height: 200,
    borderRadius: 20,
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
    paddingTop: 8,
  },
  qrHint: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 12,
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
