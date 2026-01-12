/**
 * NetworkingDashboard - Optimized Main Dashboard
 *
 * Redesigned for productivity and performance:
 * - Reduced animation complexity
 * - Cleaner, more focused UI
 * - Better information hierarchy
 * - Lighter weight components
 *
 * Key optimizations:
 * 1. Removed complex flip card animations
 * 2. Simplified bottom navigation
 * 3. Reduced gradient usage
 * 4. Better loading states
 * 5. Cleaner typography
 */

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
  QrCode,
  Scan,
  Bell,
  Users,
  Calendar,
  ChevronRight,
  Network,
  MessageSquare,
  TrendingUp,
  Building2,
  Plus,
  Crown,
  Briefcase,
  Sparkles,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuthContext } from "@/context/AuthContext";
import QRCode from "react-native-qrcode-svg";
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

interface Connection {
  id: string;
  connected_user_id: string;
  relationship_strength: number;
  profile: {
    full_name: string;
    headline: string;
    avatar_url: string | null;
    professional_category: string;
    job_title: string;
    company_name: string;
  };
  created_at: string;
}

// ============================================
// QUICK ACTIONS
// ============================================
const QUICK_ACTIONS = [
  { id: "scan", icon: Scan, label: "Scan", color: Colors.dark.accent },
  { id: "mycard", icon: QrCode, label: "My Card", color: "#00CEC9" },
  { id: "post", icon: Plus, label: "Post", color: "#00B894" },
  { id: "events", icon: Calendar, label: "Events", color: "#FDCB6E" },
];

// ============================================
// MAIN COMPONENT
// ============================================
export default function NetworkingDashboard({
  navigation,
}: DashboardScreenProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuthContext();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [recentConnections, setRecentConnections] = useState<Connection[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [eventStaffRole, setEventStaffRole] = useState<string | null>(null);
  const [myEventId, setMyEventId] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);

  const currentTheme =
    CARD_THEMES.find((t) => t.id === profile?.card_theme) || CARD_THEMES[0];

  // Fetch data on mount and focus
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
      fetchRecentConnections(),
      fetchUnreadNotifications(),
      fetchEventStaffRole(),
    ]);
    setIsLoading(false);
  };

  const fetchEventStaffRole = async () => {
    if (!user) return;
    try {
      const { data } = await supabase.rpc("get_my_staff_roles");
      if (data?.success && data.roles?.length > 0) {
        const activeRole = data.roles.find(
          (r: any) =>
            r.status === "accepted" &&
            (r.event_status === "upcoming" || r.event_status === "ongoing"),
        );
        if (activeRole) {
          setEventStaffRole(activeRole.role);
          setMyEventId(activeRole.event_id);
          return;
        }
      }
      setEventStaffRole(null);
      setMyEventId(null);
    } catch (e) {
      console.log("Error fetching event staff role:", e);
    }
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

  const fetchRecentConnections = async () => {
    if (!user) return;
    try {
      const { data } = await supabase
        .from("connections")
        .select(
          `
                    id,
                    connected_user_id,
                    relationship_strength,
                    created_at,
                    profile:connected_user_id (
                        full_name,
                        headline,
                        avatar_url,
                        professional_category,
                        job_title,
                        company_name
                    )
                `,
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5);
      if (data) {
        setRecentConnections(data as any);
      }
    } catch (e) {
      console.log("Error fetching connections:", e);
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

  const handleQuickAction = (actionId: string) => {
    triggerHaptic();
    switch (actionId) {
      case "scan":
        navigation.navigate("Scanner");
        break;
      case "manage":
        if (myEventId && eventStaffRole) {
          navigation.navigate("EventRoleDashboard", { eventId: myEventId });
        } else {
          navigation.navigate("Events");
        }
        break;
      case "mycard":
        navigation.navigate("MyCard");
        break;
      case "post":
        navigation.navigate("AddWork");
        break;
      case "events":
        navigation.navigate("Events");
        break;
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  // ============================================
  // PROFILE CARD (Simplified)
  // ============================================
  const renderProfileCard = () => (
    <Pressable
      style={styles.profileCard}
      onPress={() => navigation.navigate("MyCard")}
    >
      <LinearGradient
        colors={currentTheme.colors as any}
        style={styles.profileCardGradient}
      >
        {/* Header */}
        <View style={styles.profileCardHeader}>
          <View style={styles.brandRow}>
            <View
              style={[
                styles.brandDot,
                { backgroundColor: currentTheme.accent },
              ]}
            />
            <ThemedText
              style={[styles.brandText, { color: currentTheme.accent }]}
            >
              Nex AI
            </ThemedText>
          </View>
          <Pressable
            style={styles.qrButton}
            onPress={() => navigation.navigate("MyCard")}
          >
            <QrCode size={18} color={currentTheme.accent} />
          </Pressable>
        </View>

        {/* Profile Info */}
        <View style={styles.profileInfo}>
          {/* Avatar */}
          {profile?.avatar_url && !avatarError ? (
            <Image
              source={{ uri: profile.avatar_url }}
              style={[
                styles.profileAvatar,
                { borderColor: currentTheme.accent },
              ]}
              onError={() => setAvatarError(true)}
            />
          ) : (
            <View
              style={[
                styles.profileAvatarPlaceholder,
                { backgroundColor: currentTheme.accent },
              ]}
            >
              <ThemedText style={styles.profileAvatarText}>
                {profile?.full_name?.charAt(0)?.toUpperCase() || "?"}
              </ThemedText>
            </View>
          )}

          {/* Details */}
          <View style={styles.profileDetails}>
            <ThemedText
              style={[styles.profileName, { color: currentTheme.textColor }]}
              numberOfLines={1}
            >
              {profile?.full_name || "Complete Your Profile"}
            </ThemedText>
            <ThemedText
              style={[
                styles.profileHeadline,
                { color: currentTheme.textColor + "CC" },
              ]}
              numberOfLines={1}
            >
              {profile?.headline || profile?.job_title || "Add a headline"}
            </ThemedText>
            {profile?.company_name && (
              <View style={styles.profileCompany}>
                <Building2 size={12} color={currentTheme.accent} />
                <ThemedText
                  style={[
                    styles.profileCompanyText,
                    { color: currentTheme.textColor + "AA" },
                  ]}
                  numberOfLines={1}
                >
                  {profile.company_name}
                </ThemedText>
              </View>
            )}
          </View>
        </View>

        {/* Footer Stats */}
        <View style={styles.profileFooter}>
          <View style={styles.statItem}>
            <ThemedText
              style={[styles.statNumber, { color: currentTheme.textColor }]}
            >
              {profile?.connection_count || 0}
            </ThemedText>
            <ThemedText
              style={[
                styles.statLabel,
                { color: currentTheme.textColor + "80" },
              ]}
            >
              Connections
            </ThemedText>
          </View>
          <View
            style={[
              styles.footerDivider,
              { backgroundColor: currentTheme.textColor + "20" },
            ]}
          />
          <View style={styles.viewCardBtn}>
            <ThemedText
              style={[styles.viewCardText, { color: currentTheme.accent }]}
            >
              View Card
            </ThemedText>
            <ChevronRight size={16} color={currentTheme.accent} />
          </View>
        </View>
      </LinearGradient>
    </Pressable>
  );

  // ============================================
  // QUICK ACTIONS (Simplified)
  // ============================================
  const renderQuickActions = () => {
    const canManageEvent =
      eventStaffRole && ["chairman", "coordinator"].includes(eventStaffRole);

    const actions = QUICK_ACTIONS.map((action) => {
      if (action.id === "scan" && canManageEvent) {
        return {
          id: "manage",
          icon: Crown,
          label: "My Event",
          color: "#FDCB6E",
        };
      }
      return action;
    });

    return (
      <View style={styles.quickActionsContainer}>
        {actions.map((action, index) => {
          const Icon = action.icon;
          return (
            <Pressable
              key={action.id}
              style={styles.quickActionItem}
              onPress={() => handleQuickAction(action.id)}
            >
              <View
                style={[
                  styles.quickActionIcon,
                  { backgroundColor: action.color + "20" },
                ]}
              >
                <Icon size={22} color={action.color} />
              </View>
              <ThemedText style={styles.quickActionLabel}>
                {action.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    );
  };

  // ============================================
  // RECENT CONNECTIONS (Simplified)
  // ============================================
  const renderRecentConnections = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <ThemedText style={styles.sectionTitle}>Recent Connections</ThemedText>
        <Pressable onPress={() => navigation.navigate("Connections")}>
          <ThemedText style={styles.seeAllText}>See All</ThemedText>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.connectionsRow}>
          {[1, 2, 3].map((i) => (
            <View key={i} style={styles.connectionCardSkeleton}>
              <Skeleton width={44} height={44} borderRadius={22} />
              <Skeleton width={60} height={12} style={{ marginTop: 8 }} />
            </View>
          ))}
        </View>
      ) : recentConnections.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.connectionsRow}
        >
          {recentConnections.map((connection) => (
            <Pressable
              key={connection.id}
              style={styles.connectionCard}
              onPress={() => {
                triggerHaptic();
                navigation.navigate("ConnectionDetail", {
                  id: connection.connected_user_id,
                });
              }}
            >
              {connection.profile?.avatar_url ? (
                <Image
                  source={{ uri: connection.profile.avatar_url }}
                  style={styles.connectionAvatar}
                />
              ) : (
                <View style={styles.connectionAvatarPlaceholder}>
                  <ThemedText style={styles.connectionAvatarText}>
                    {connection.profile?.full_name?.charAt(0) || "?"}
                  </ThemedText>
                </View>
              )}
              <ThemedText style={styles.connectionName} numberOfLines={1}>
                {connection.profile?.full_name?.split(" ")[0] || "Unknown"}
              </ThemedText>
              <ThemedText style={styles.connectionTitle} numberOfLines={1}>
                {connection.profile?.job_title || ""}
              </ThemedText>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.emptyState}>
          <Users size={28} color={Colors.neutral[600]} />
          <ThemedText style={styles.emptyText}>No connections yet</ThemedText>
          <ThemedText style={styles.emptySubtext}>
            Scan a QR code to connect
          </ThemedText>
        </View>
      )}
    </View>
  );

  // ============================================
  // INSIGHTS (Simplified)
  // ============================================
  const renderInsights = () => (
    <View style={styles.section}>
      <ThemedText style={styles.sectionTitle}>Network Insights</ThemedText>
      <View style={styles.insightsGrid}>
        <Pressable
          style={styles.insightCard}
          onPress={() => navigation.navigate("NetworkTree")}
        >
          <View
            style={[
              styles.insightIcon,
              { backgroundColor: Colors.dark.accent + "20" },
            ]}
          >
            <Network size={20} color={Colors.dark.accent} />
          </View>
          <ThemedText style={styles.insightTitle}>Network Map</ThemedText>
          <ThemedText style={styles.insightDesc}>View connections</ThemedText>
        </Pressable>

        <View style={styles.insightCard}>
          <View
            style={[styles.insightIcon, { backgroundColor: "#00B894" + "20" }]}
          >
            <TrendingUp size={20} color="#00B894" />
          </View>
          <ThemedText style={styles.insightTitle}>This Month</ThemedText>
          <ThemedText style={styles.insightDesc}>
            +{recentConnections.length} new
          </ThemedText>
        </View>
      </View>
    </View>
  );

  // ============================================
  // BOTTOM NAV (Simplified)
  // ============================================
  const renderBottomNav = () => (
    <View
      style={[styles.bottomNav, { paddingBottom: Math.max(insets.bottom, 8) }]}
    >
      <View style={styles.bottomNavBorder} />
      <View style={styles.bottomNavContent}>
        <Pressable style={styles.navItem}>
          <Network size={22} color={Colors.dark.accent} strokeWidth={2} />
          <ThemedText style={styles.navLabelActive}>Home</ThemedText>
        </Pressable>

        <Pressable
          style={styles.navItem}
          onPress={() => navigation.navigate("Connections")}
        >
          <Users size={22} color={Colors.neutral[500]} strokeWidth={1.75} />
          <ThemedText style={styles.navLabel}>Network</ThemedText>
        </Pressable>

        <Pressable
          style={styles.navItemCenter}
          onPress={() => {
            triggerHaptic();
            navigation.navigate("Scanner");
          }}
        >
          <LinearGradient
            colors={[Colors.dark.accent, Colors.primary]}
            style={styles.navCenterButton}
          >
            <Scan size={24} color="#FFFFFF" strokeWidth={2} />
          </LinearGradient>
        </Pressable>

        <Pressable
          style={styles.navItem}
          onPress={() => navigation.navigate("Chat")}
        >
          <MessageSquare
            size={22}
            color={Colors.neutral[500]}
            strokeWidth={1.75}
          />
          <ThemedText style={styles.navLabel}>Chat</ThemedText>
        </Pressable>

        <Pressable
          style={styles.navItem}
          onPress={() => navigation.navigate("MyProfile")}
        >
          {profile?.avatar_url && !avatarError ? (
            <Image
              source={{ uri: profile.avatar_url }}
              style={styles.navProfileImage}
            />
          ) : (
            <View style={styles.navProfilePlaceholder}>
              <ThemedText style={styles.navProfileInitial}>
                {profile?.full_name?.charAt(0) || "?"}
              </ThemedText>
            </View>
          )}
          <ThemedText style={styles.navLabel}>Profile</ThemedText>
        </Pressable>
      </View>
    </View>
  );

  // ============================================
  // RENDER
  // ============================================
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

        {/* Quick Actions */}
        {renderQuickActions()}

        {/* Recent Connections */}
        {renderRecentConnections()}

        {/* Insights */}
        {renderInsights()}
      </ScrollView>

      {/* Bottom Navigation */}
      {renderBottomNav()}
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
    paddingHorizontal: Spacing.lg,
  },

  // Header
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: Spacing.xl,
  },
  headerLeft: {},
  greeting: {
    fontSize: 15,
    color: Colors.neutral[400],
    fontWeight: "400",
  },
  userName: {
    fontSize: 24,
    fontWeight: "700",
    color: Colors.dark.text,
    marginTop: 2,
  },
  notificationBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.dark.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  notificationBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.error,
  },

  // Profile Card
  profileCard: {
    borderRadius: BorderRadius.xl,
    marginBottom: Spacing.xl,
    overflow: "hidden",
    ...Shadows.lg,
  },
  profileCardGradient: {
    padding: Spacing.xl,
  },
  profileCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.lg,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  brandDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  brandText: {
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 3,
  },
  qrButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  profileInfo: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.lg,
  },
  profileAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
  },
  profileAvatarPlaceholder: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  profileAvatarText: {
    fontSize: 28,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  profileDetails: {
    flex: 1,
    marginLeft: Spacing.lg,
  },
  profileName: {
    fontSize: 20,
    fontWeight: "700",
  },
  profileHeadline: {
    fontSize: 14,
    marginTop: 4,
  },
  profileCompany: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  profileCompanyText: {
    fontSize: 13,
    flex: 1,
  },
  profileFooter: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
  },
  statItem: {
    flex: 1,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: "700",
  },
  statLabel: {
    fontSize: 12,
  },
  footerDivider: {
    width: 1,
    height: 28,
    marginHorizontal: Spacing.lg,
  },
  viewCardBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  viewCardText: {
    fontSize: 14,
    fontWeight: "600",
  },

  // Quick Actions
  quickActionsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: Spacing.xl,
  },
  quickActionItem: {
    alignItems: "center",
    flex: 1,
  },
  quickActionIcon: {
    width: 52,
    height: 52,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  quickActionLabel: {
    fontSize: 11,
    fontWeight: "500",
    color: Colors.neutral[300],
  },

  // Sections
  section: {
    marginBottom: Spacing.xl,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: Colors.dark.text,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: "500",
    color: Colors.dark.accent,
  },

  // Connections
  connectionsRow: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  connectionCard: {
    width: 90,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.surface,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  connectionCardSkeleton: {
    width: 90,
    padding: Spacing.md,
    alignItems: "center",
  },
  connectionAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginBottom: 8,
  },
  connectionAvatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.dark.accent,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  connectionAvatarText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  connectionName: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.dark.text,
    textAlign: "center",
  },
  connectionTitle: {
    fontSize: 10,
    color: Colors.neutral[500],
    textAlign: "center",
    marginTop: 2,
  },
  emptyState: {
    alignItems: "center",
    padding: Spacing.xl,
    backgroundColor: Colors.dark.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: "500",
    color: Colors.neutral[300],
    marginTop: Spacing.sm,
  },
  emptySubtext: {
    fontSize: 12,
    color: Colors.neutral[500],
    marginTop: 4,
  },

  // Insights
  insightsGrid: {
    flexDirection: "row",
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  insightCard: {
    flex: 1,
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.dark.surface,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  insightIcon: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.sm,
  },
  insightTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: Colors.dark.text,
  },
  insightDesc: {
    fontSize: 11,
    color: Colors.neutral[500],
    marginTop: 2,
  },

  // Bottom Nav
  bottomNav: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.dark.background,
  },
  bottomNavBorder: {
    height: 1,
    backgroundColor: Colors.dark.border,
  },
  bottomNavContent: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-around",
    paddingTop: 10,
    paddingHorizontal: Spacing.sm,
  },
  navItem: {
    alignItems: "center",
    paddingVertical: 4,
    minWidth: 56,
  },
  navLabel: {
    fontSize: 10,
    color: Colors.neutral[500],
    marginTop: 4,
    fontWeight: "500",
  },
  navLabelActive: {
    fontSize: 10,
    color: Colors.dark.accent,
    marginTop: 4,
    fontWeight: "600",
  },
  navItemCenter: {
    marginTop: -24,
  },
  navCenterButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    ...Shadows.accent,
  },
  navProfileImage: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  navProfilePlaceholder: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.dark.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  navProfileInitial: {
    fontSize: 11,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});
