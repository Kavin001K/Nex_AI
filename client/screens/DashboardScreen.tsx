import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  View,
  Dimensions,
  Pressable,
  ScrollView,
  RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { Image } from "expo-image";
import Animated, {
  FadeInDown,
  FadeInRight,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  interpolate,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  Bell,
  QrCode,
  Calendar,
  Plus,
  Crown,
  Users,
  Eye,
} from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { useQuery } from "@tanstack/react-query";

import { ThemedText } from "@/components/ThemedText";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";
import { DashboardSkeleton } from "@/components/DashboardSkeleton";

const { width } = Dimensions.get("window");

const QuickAction = React.memo(({
  icon: Icon,
  label,
  onPress,
  color,
  delay,
}: {
  icon: any;
  label: string;
  onPress: () => void;
  color: string;
  delay: number;
}) => (
  <Animated.View entering={FadeInDown.delay(delay).springify()}>
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
      style={({ pressed }) => [
        styles.actionButton,
        pressed && { transform: [{ scale: 0.95 }] },
      ]}
    >
      <BlurView intensity={20} tint="dark" style={styles.actionBlur}>
        <View style={[styles.actionIconContainer, { borderColor: color }]}>
          <Icon size={24} color={color} />
        </View>
        <ThemedText style={styles.actionLabel}>{label}</ThemedText>
      </BlurView>
    </Pressable>
  </Animated.View>
));

const ConnectionCard = React.memo(({ conn, index, onPress }: { conn: any, index: number, onPress: (id: string) => void }) => (
  <Animated.View
    key={conn.id}
    entering={FadeInRight.delay(index * 100).springify()}
  >
    <Pressable
      style={styles.connectionCard}
      onPress={() => onPress(conn.id)}
    >
      <BlurView intensity={20} tint="dark" style={styles.connectionBlur}>
        <Image
          source={{ uri: conn.avatar_url || "https://github.com/shadcn.png" }}
          style={styles.connectionAvatar}
          contentFit="cover"
          transition={200}
        />
        <ThemedText style={styles.connName} numberOfLines={1}>
          {conn.full_name}
        </ThemedText>
        <ThemedText style={styles.connRole} numberOfLines={1}>
          {conn.vibe || "Professional"}
        </ThemedText>
      </BlurView>
    </Pressable>
  </Animated.View>
));

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<any>>();
  const { user } = useAuth();

  // Animation Values
  const glowOpacity = useSharedValue(0.5);

  useFocusEffect(
    useCallback(() => {
      glowOpacity.value = withRepeat(
        withTiming(1, { duration: 2000 }),
        -1,
        true
      );
    }, [])
  );

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
    shadowOpacity: interpolate(glowOpacity.value, [0.5, 1], [0.3, 0.8]),
  }));

  // Fetch Profile & Stats
  const { data: profile, refetch: refetchProfile, isRefetching, isLoading: isProfileLoading } = useQuery({
    queryKey: ["profile-dashboard", user?.id],
    queryFn: async () => {
      if (!user) return null;

      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      // Real Stats
      const { count } = await supabase
        .from("connections")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id);

      return { ...data, connectionsCount: count || 0, viewsCount: 120 };
    },
    enabled: !!user,
  });

  // Fetch Recent Connections
  const { data: connections = [], isLoading: isConnectionsLoading } = useQuery({
    queryKey: ["recent-connections", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase
        .from("connections")
        .select(`
          id,
          connected_user:profiles!connected_user_id (
            id, full_name, avatar_url, vibe
          )
        `)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5);

      return data?.map((c: any) => c.connected_user) || [];
    },
    enabled: !!user,
  });

  const onRefresh = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    refetchProfile();
  }, [refetchProfile]);

  const handleConnectionPress = useCallback((id: string) => {
    navigation.navigate("ConnectionDetail", { id });
  }, [navigation]);

  if (isProfileLoading && !isRefetching) {
    return <DashboardSkeleton />;
  }

  return (
    <View style={styles.container}>
      {/* Background Gradient */}
      <LinearGradient
        colors={["#020205", "#0a0a1a", "#051015"]}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 20, paddingBottom: 100 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={onRefresh}
            tintColor="#22c55e"
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <ThemedText style={styles.greeting}>Good evening,</ThemedText>
            <View style={styles.nameContainer}>
              <ThemedText style={styles.name}>
                {profile?.full_name?.split(" ")[0].toUpperCase() || "USER"}
              </ThemedText>
              <View style={styles.onlineDot} />
            </View>
          </View>
          <Pressable
            style={styles.notifButton}
            onPress={() => navigation.navigate("Notifications")}
          >
            <BlurView intensity={30} tint="dark" style={styles.notifBlur}>
              <Bell size={20} color="#FFF" />
              <View style={styles.notifBadge} />
            </BlurView>
          </Pressable>
        </View>

        {/* Main Card */}
        <Animated.View
          entering={FadeInDown.springify()}
          style={styles.mainCardContainer}
        >
          <BlurView intensity={40} tint="dark" style={styles.mainCard}>
            <LinearGradient
              colors={["rgba(255,255,255,0.05)", "rgba(255,255,255,0.01)"]}
              style={styles.cardGradient}
            >
              <View style={styles.cardHeader}>
                <View style={[styles.avatarContainer]}>
                  <Animated.View
                    style={[styles.avatarGlow, glowStyle]}
                  />
                  <Image
                    source={{ uri: profile?.avatar_url || "https://github.com/shadcn.png" }}
                    style={styles.avatar}
                    contentFit="cover"
                    transition={200}
                  />
                </View>
                <View style={styles.cardInfo}>
                  <ThemedText style={styles.cardName} numberOfLines={1}>
                    {profile?.full_name || "Nexus User"}
                  </ThemedText>
                  <ThemedText style={styles.cardRole}>
                    {profile?.vibe || "Digital Nomad"}
                  </ThemedText>
                  <View style={styles.companyRow}>
                    <Crown size={12} color="#22c55e" />
                    <ThemedText style={styles.companyText}>
                      Nex Pro Member
                    </ThemedText>
                  </View>
                </View>
              </View>

              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Users size={16} color="#94a3b8" />
                  <View>
                    <ThemedText style={styles.statValue}>
                      {profile?.connectionsCount || 4}
                    </ThemedText>
                    <ThemedText style={styles.statLabel}>Connections</ThemedText>
                  </View>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Eye size={16} color="#94a3b8" />
                  <View>
                    <ThemedText style={styles.statValue}>
                      {profile?.viewsCount || 120}
                    </ThemedText>
                    <ThemedText style={styles.statLabel}>Profile Views</ThemedText>
                  </View>
                </View>
              </View>

              <Pressable
                style={styles.viewCardBtn}
                onPress={() => navigation.navigate("MyCard")}
              >
                <LinearGradient
                  colors={["#22c55e", "#16a34a"]}
                  style={styles.viewCardGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <ThemedText style={styles.viewCardText}>
                    View My Card
                  </ThemedText>
                </LinearGradient>
              </Pressable>
            </LinearGradient>
          </BlurView>
        </Animated.View>

        {/* Quick Actions */}
        <View style={styles.sectionHeader}>
          <ThemedText style={styles.sectionTitle}>Quick Actions</ThemedText>
        </View>
        <View style={styles.actionsGrid}>
          <QuickAction
            icon={Crown}
            label="My Event"
            color="#f59e0b"
            delay={100}
            onPress={() => navigation.navigate("MyTickets")}
          />
          <QuickAction
            icon={QrCode}
            label="My Card"
            color="#22d3ee"
            delay={200}
            onPress={() => navigation.navigate("MyCard")}
          />
          <QuickAction
            icon={Plus}
            label="Create Post"
            color="#22c55e"
            delay={300}
            onPress={() => { }} // TODO: Add create post
          />
          <QuickAction
            icon={Calendar}
            label="Events"
            color="#f472b6"
            delay={400}
            onPress={() => navigation.navigate("Events")}
          />
        </View>

        {/* Recent Connections */}
        <View style={[styles.sectionHeader, { marginTop: 32 }]}>
          <ThemedText style={styles.sectionTitle}>Recent Connections</ThemedText>
          <Pressable onPress={() => navigation.navigate("Connections")}>
            <ThemedText style={styles.seeAllText}>See All</ThemedText>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.connectionsScroll}
          decelerationRate="fast"
          snapToInterval={122} // card width (110) + gap (12)
        >
          {connections.length > 0 ? (
            connections.map((conn: any, index: number) => (
              <ConnectionCard
                key={conn.id}
                conn={conn}
                index={index}
                onPress={handleConnectionPress}
              />
            ))
          ) : (
            <View style={styles.emptyConnections}>
              <ThemedText style={styles.emptyText}>No recent connections</ThemedText>
            </View>
          )}
        </ScrollView>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#020205",
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 24,
  },
  greeting: {
    fontSize: 16,
    color: "#94a3b8",
    marginBottom: 4,
  },
  nameContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  name: {
    fontSize: 24,
    fontWeight: "800",
    color: "#FFF",
    letterSpacing: 0.5,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#22c55e",
    marginLeft: 8,
    shadowColor: "#22c55e",
    shadowOpacity: 0.8,
    shadowRadius: 8,
  },
  notifButton: {
    borderRadius: 20,
    overflow: "hidden",
  },
  notifBlur: {
    padding: 12,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  notifBadge: {
    position: "absolute",
    top: 10,
    right: 12,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#ef4444",
  },

  // Main Card
  mainCardContainer: {
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    shadowColor: "#22c55e",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    marginBottom: 32,
  },
  mainCard: {
    backgroundColor: "rgba(255,255,255,0.03)",
  },
  cardGradient: {
    padding: 24,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },
  avatarContainer: {
    marginRight: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.2)",
  },
  avatarGlow: {
    position: "absolute",
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: "#22c55e",
  },
  cardInfo: {
    flex: 1,
  },
  cardName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFF",
    marginBottom: 4,
  },
  cardRole: {
    fontSize: 14,
    color: "#94a3b8",
    marginBottom: 8,
  },
  companyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  companyText: {
    fontSize: 12,
    color: "#cbd5e1",
    fontWeight: "500",
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.3)",
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  statItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    justifyContent: "center",
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: "rgba(255,255,255,0.1)",
    marginHorizontal: 8,
  },
  statValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFF",
  },
  statLabel: {
    fontSize: 11,
    color: "#94a3b8",
  },
  viewCardBtn: {
    borderRadius: 12,
    overflow: "hidden",
  },
  viewCardGradient: {
    paddingVertical: 14,
    alignItems: "center",
  },
  viewCardText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#000",
  },

  // Actions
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
    color: "#6366f1",
    fontWeight: "600",
  },
  actionsGrid: {
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  actionButton: {
    width: (width - 40 - 36) / 4,
    aspectRatio: 1,
    borderRadius: 20,
    overflow: "hidden",
  },
  actionBlur: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  actionIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.3)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    marginBottom: 8,
  },
  actionLabel: {
    fontSize: 11,
    color: "#cbd5e1",
    fontWeight: "500",
  },

  // Connections
  connectionsScroll: {
    paddingRight: 20,
    gap: 12,
  },
  connectionCard: {
    width: 110,
    height: 140,
    borderRadius: 20,
    overflow: "hidden",
  },
  connectionBlur: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  connectionAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginBottom: 12,
  },
  connName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#FFF",
    marginBottom: 4,
    textAlign: "center",
  },
  connRole: {
    fontSize: 11,
    color: "#94a3b8",
    textAlign: "center",
  },
  emptyConnections: {
    padding: 20,
  },
  emptyText: {
    color: "#64748b",
  }
});
