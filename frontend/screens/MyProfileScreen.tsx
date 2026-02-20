import React, { useState, useCallback, useMemo } from "react";
import {
  StyleSheet,
  View,
  Pressable,
  Image,
  RefreshControl,
  Share,
  Linking,
  FlatList,
  Alert,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { useFocusEffect } from "@react-navigation/native";
import {
  Menu,
  Link as LinkIcon,
  Briefcase,
  Users,
  Eye,
  PencilLine,
  IdCard,
  Copy,
} from "lucide-react-native";
import * as Clipboard from "expo-clipboard";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ProfileMenuModal } from "@/components/ProfileMenuModal";
import { ThemedText } from "@/components/ThemedText";
import { Skeleton } from "@/components/AnimatedLoading";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { getOptimizedImageUrl, normalizeHttpUrl } from "@/lib/utils";

const COLUMN_COUNT = 3;
const GRID_GAP = 2;

type Project = {
  id: string;
  image_url: string | null;
};

type ProfileData = {
  id?: string;
  username?: string | null;
  full_name?: string | null;
  email?: string | null;
  avatar_url?: string | null;
  headline?: string | null;
  job_title?: string | null;
  bio?: string | null;
  website_url?: string | null;
  city?: string | null;
  country?: string | null;
  projects?: Project[];
  connectionsCount?: number;
  viewsCount?: number;
};

interface MyProfileScreenProps {
  navigation: NativeStackNavigationProp<any>;
}

export default function MyProfileScreen({ navigation }: MyProfileScreenProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user, signOut } = useAuth();
  const [isMenuVisible, setIsMenuVisible] = useState(false);
  const compact = width < 390;
  const imageSize = useMemo(
    () => (width - GRID_GAP * (COLUMN_COUNT - 1)) / COLUMN_COUNT,
    [width],
  );

  const { data: profile, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["my-profile", user?.id],
    queryFn: async () => {
      if (!user) return null;

      const profilePromise = supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      const connectionsPromise = supabase
        .from("connections")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id);

      const projectsPromise = supabase
        .from("portfolio_projects")
        .select("id,image_url")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      const [profileResult, connectionsResult, projectsResult] = await Promise.all([
        profilePromise,
        connectionsPromise,
        projectsPromise,
      ]);

      let viewsCount = 0;
      try {
        const { count } = await supabase
          .from("profile_views" as any)
          .select("*", { count: "exact", head: true })
          .eq("profile_id", user.id);
        viewsCount = count || 0;
      } catch {
        viewsCount = 0;
      }

      return {
        ...(profileResult.data || {}),
        email: profileResult.data?.email || user.email || null,
        connectionsCount: connectionsResult.count || 0,
        viewsCount,
        projects: projectsResult.data || [],
      } as ProfileData;
    },
    enabled: !!user,
  });

  useFocusEffect(
    useCallback(() => {
      if (user) refetch();
    }, [user, refetch]),
  );

  const firstName = useMemo(() => {
    if (profile?.full_name?.trim()) return profile.full_name.split(" ")[0];
    if (user?.email) return user.email.split("@")[0];
    return "You";
  }, [profile?.full_name, user?.email]);

  const websiteUrl = useMemo(
    () => normalizeHttpUrl(profile?.website_url),
    [profile?.website_url],
  );

  const aiWebsiteUrl = useMemo(
    () => (profile?.username ? `https://${profile.username}.acedigital.space` : null),
    [profile?.username],
  );

  const customWebsiteUrl = useMemo(() => {
    if (!websiteUrl) return null;

    if (!aiWebsiteUrl) return websiteUrl;

    const normalizeComparable = (value: string) =>
      value.replace(/^https?:\/\//, "").replace(/\/$/, "").toLowerCase();

    if (normalizeComparable(websiteUrl) === normalizeComparable(aiWebsiteUrl)) {
      return null;
    }

    return websiteUrl;
  }, [websiteUrl, aiWebsiteUrl]);

  const profileLink = useMemo(() => {
    if (profile?.username) return `https://nex.ai/${profile.username}`;
    return `https://nex.ai/profile/${user?.id || "me"}`;
  }, [profile?.username, user?.id]);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Connect with ${profile?.full_name || firstName} on Nex AI\n${profileLink}`,
      });
    } catch {
      Alert.alert("Share failed", "Unable to share your profile right now.");
    }
  };

  const handleCopyProfileLink = async () => {
    try {
      await Clipboard.setStringAsync(profileLink);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Copied", "Your profile link is ready to share.");
    } catch {
      Alert.alert("Copy failed", "Could not copy the profile link.");
    }
  };

  const handleOpenLink = async (url: string | null | undefined) => {
    if (!url) {
      Alert.alert("Invalid link", "Please update your website URL in profile settings.");
      return;
    }

    const canOpen = await Linking.canOpenURL(url);
    if (!canOpen) {
      Alert.alert("Invalid link", "This link cannot be opened on this device.");
      return;
    }

    await Linking.openURL(url);
  };

  const handleMenuOption = async (optionId: string) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    switch (optionId) {
      case "settings":
        navigation.navigate("Settings");
        break;
      case "profile_settings":
      case "edit":
        navigation.navigate("ProfileManagement");
        break;
      case "add_event":
        navigation.navigate("CreateEvent");
        break;
      case "share":
        handleShare();
        break;
      case "mycard":
        navigation.navigate("MyCard");
        break;
      case "logout":
        Alert.alert("Sign Out", "Are you sure you want to sign out?", [
          { text: "Cancel", style: "cancel" },
          {
            text: "Sign Out",
            style: "destructive",
            onPress: async () => {
              await signOut();
            },
          },
        ]);
        break;
      default:
        break;
    }
  };

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      <LinearGradient
        colors={["#0D203D", "#0A152A", "#071021"]}
        style={[styles.heroCard, { paddingTop: insets.top + 12 }]}
      >
        <View style={styles.topBar}>
          <View>
            <ThemedText style={styles.eyebrow}>Profile</ThemedText>
            <ThemedText style={[styles.username, compact && styles.usernameCompact]} numberOfLines={1}>
              @{profile?.username || user?.email?.split("@")[0] || "you"}
            </ThemedText>
            {profile?.username ? (
              <ThemedText style={styles.domainHint} numberOfLines={1}>
                {profile.username}.acedigital.space
              </ThemedText>
            ) : null}
          </View>

          <Pressable onPress={() => setIsMenuVisible(true)} style={styles.menuButton}>
            <Menu size={22} color="#E5ECF6" />
          </Pressable>
        </View>

        <View style={styles.identityRow}>
          <Image
            source={{
              uri:
                getOptimizedImageUrl(profile?.avatar_url || null, 240) ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(
                  profile?.full_name || "User",
                )}&background=1f2937&color=ffffff`,
            }}
            style={styles.avatar}
          />

          <View style={styles.identityTextWrap}>
            <ThemedText style={[styles.fullName, compact && styles.fullNameCompact]} numberOfLines={2}>
              {profile?.full_name || firstName}
            </ThemedText>
            <ThemedText style={styles.roleText} numberOfLines={2}>
              {profile?.job_title || profile?.headline || "Professional"}
            </ThemedText>
            {(profile?.city || profile?.country) && (
              <ThemedText style={styles.locationText} numberOfLines={1}>
                {profile?.city || profile?.country}
              </ThemedText>
            )}
          </View>
        </View>

        {profile?.bio ? (
          <ThemedText style={styles.bioText} numberOfLines={3}>
            {profile.bio}
          </ThemedText>
        ) : null}

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Briefcase size={14} color="#8FC4FF" />
            <ThemedText style={styles.statValue}>{profile?.projects?.length || 0}</ThemedText>
            <ThemedText style={styles.statLabel}>Works</ThemedText>
          </View>

          <Pressable style={styles.statCard} onPress={() => navigation.navigate("NetworkTree")}>
            <Users size={14} color="#8FC4FF" />
            <ThemedText style={styles.statValue}>{profile?.connectionsCount || 0}</ThemedText>
            <ThemedText style={styles.statLabel}>Network</ThemedText>
          </Pressable>

          <View style={styles.statCard}>
            <Eye size={14} color="#8FC4FF" />
            <ThemedText style={styles.statValue}>{profile?.viewsCount || 0}</ThemedText>
            <ThemedText style={styles.statLabel}>Views</ThemedText>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            style={[styles.primaryAction, styles.actionFilled]}
            onPress={() => navigation.navigate("ProfileManagement")}
          >
            <PencilLine size={16} color="#081321" />
            <ThemedText style={styles.actionFilledText}>Edit Profile</ThemedText>
          </Pressable>

          <Pressable
            style={[styles.primaryAction, styles.actionOutlined]}
            onPress={() => navigation.navigate("MyCard")}
          >
            <IdCard size={16} color="#EAF1FA" />
            <ThemedText style={styles.actionOutlinedText}>My Card</ThemedText>
          </Pressable>

          <Pressable style={styles.iconAction} onPress={handleCopyProfileLink}>
            <Copy size={16} color="#EAF1FA" />
          </Pressable>
        </View>

        {aiWebsiteUrl || customWebsiteUrl ? (
          <View style={styles.linksColumn}>
            {aiWebsiteUrl ? (
              <Pressable
                style={[styles.websiteChip, styles.websiteChipPrimary]}
                onPress={() => handleOpenLink(aiWebsiteUrl)}
              >
                <LinkIcon size={14} color="#9FE0FF" />
                <View style={styles.websiteTextWrap}>
                  <ThemedText style={styles.websiteLabel}>AI Website</ThemedText>
                  <ThemedText style={styles.websiteText} numberOfLines={1}>
                    {aiWebsiteUrl.replace(/^https?:\/\//, "")}
                  </ThemedText>
                </View>
              </Pressable>
            ) : null}

            {customWebsiteUrl ? (
              <Pressable style={styles.websiteChip} onPress={() => handleOpenLink(customWebsiteUrl)}>
                <LinkIcon size={14} color="#8FC4FF" />
                <View style={styles.websiteTextWrap}>
                  <ThemedText style={styles.websiteLabel}>Website</ThemedText>
                  <ThemedText style={styles.websiteText} numberOfLines={1}>
                    {customWebsiteUrl.replace(/^https?:\/\//, "")}
                  </ThemedText>
                </View>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </LinearGradient>

      <View style={styles.sectionHeader}>
        <ThemedText style={styles.sectionTitle}>Portfolio</ThemedText>
        <Pressable onPress={handleShare}>
          <ThemedText style={styles.sectionAction}>Share</ThemedText>
        </Pressable>
      </View>
    </View>
  );

  const renderWorkItem = ({ item, index }: { item: Project; index: number }) => (
    <Pressable
      style={[
        styles.gridItem,
        {
          width: imageSize,
          height: imageSize,
          marginRight: (index + 1) % COLUMN_COUNT === 0 ? 0 : GRID_GAP,
          marginBottom: GRID_GAP,
        },
      ]}
      onPress={() => navigation.navigate("WorkDetail", { item })}
    >
      {item.image_url ? (
        <Image
          source={{ uri: getOptimizedImageUrl(item.image_url, 600) || undefined }}
          style={styles.gridImage}
        />
      ) : (
        <LinearGradient colors={["#0F172A", "#111827"]} style={styles.gridPlaceholder}>
          <Briefcase size={24} color="#6B7280" />
        </LinearGradient>
      )}
    </Pressable>
  );

  const renderEmptyState = () => (
    <Animated.View entering={FadeInDown.duration(350)} style={styles.emptyState}>
      <View style={styles.emptyIconContainer}>
        <Briefcase size={42} color="#D8E4F3" />
      </View>
      <ThemedText style={styles.emptyTitle}>No work added yet</ThemedText>
      <ThemedText style={styles.emptySubtitle}>
        Add projects to make your profile stand out during networking.
      </ThemedText>
      <Pressable style={styles.createFirstBtn} onPress={() => navigation.navigate("AddWork")}>
        <ThemedText style={styles.createFirstBtnText}>Add your first work</ThemedText>
      </Pressable>
    </Animated.View>
  );

  if (isLoading) {
    return (
      <View style={styles.container}>
        <View style={{ marginTop: insets.top + 24, paddingHorizontal: 20 }}>
          <Skeleton width="100%" height={280} borderRadius={24} />
          <Skeleton width="40%" height={20} style={{ marginTop: 20 }} />
          <View style={{ flexDirection: "row", marginTop: 12 }}>
            <Skeleton width={imageSize} height={imageSize} borderRadius={14} />
            <View style={{ width: GRID_GAP }} />
            <Skeleton width={imageSize} height={imageSize} borderRadius={14} />
            <View style={{ width: GRID_GAP }} />
            <Skeleton width={imageSize} height={imageSize} borderRadius={14} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={profile?.projects || []}
        ListHeaderComponent={renderHeader}
        renderItem={renderWorkItem}
        keyExtractor={(item) => item.id}
        numColumns={COLUMN_COUNT}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.contentContainer}
        ListEmptyComponent={renderEmptyState}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refetch}
            tintColor="#9EC9FF"
          />
        }
        removeClippedSubviews
        initialNumToRender={9}
        windowSize={7}
        maxToRenderPerBatch={12}
        updateCellsBatchingPeriod={40}
      />

      <ProfileMenuModal
        isVisible={isMenuVisible}
        onClose={() => setIsMenuVisible(false)}
        onOptionPress={handleMenuOption}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#05070F",
  },
  contentContainer: {
    paddingBottom: 120,
  },
  headerContainer: {
    paddingBottom: 16,
  },
  heroCard: {
    marginHorizontal: 16,
    marginTop: 8,
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    gap: 14,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "600",
    color: "#8CA5C7",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  username: {
    marginTop: 2,
    fontSize: 21,
    fontWeight: "800",
    color: "#F7FAFF",
    maxWidth: "82%",
  },
  usernameCompact: {
    fontSize: 19,
  },
  domainHint: {
    marginTop: 2,
    fontSize: 11,
    color: "#8FB9E8",
    maxWidth: "82%",
  },
  menuButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.25)",
  },
  identityTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  fullName: {
    fontSize: 24,
    fontWeight: "800",
    color: "#FFFFFF",
    lineHeight: 28,
  },
  fullNameCompact: {
    fontSize: 21,
    lineHeight: 25,
  },
  roleText: {
    fontSize: 14,
    marginTop: 2,
    color: "#CBD9EC",
    lineHeight: 18,
    maxWidth: "95%",
  },
  locationText: {
    marginTop: 4,
    fontSize: 12,
    color: "#8CA5C7",
  },
  bioText: {
    fontSize: 13,
    color: "#D5E3F6",
    lineHeight: 18,
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: "center",
    gap: 4,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "800",
    color: "#F8FBFF",
  },
  statLabel: {
    fontSize: 11,
    color: "#AFC3DE",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  primaryAction: {
    flex: 1,
    minWidth: 138,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  actionFilled: {
    backgroundColor: "#8FC4FF",
  },
  actionFilledText: {
    color: "#081321",
    fontWeight: "700",
    fontSize: 13,
  },
  actionOutlined: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },
  actionOutlinedText: {
    color: "#EAF1FA",
    fontWeight: "700",
    fontSize: 13,
  },
  iconAction: {
    width: 44,
    minHeight: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },
  linksColumn: {
    gap: 8,
  },
  websiteChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(143,196,255,0.12)",
    borderColor: "rgba(143,196,255,0.32)",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: "100%",
  },
  websiteChipPrimary: {
    backgroundColor: "rgba(80, 221, 251, 0.14)",
    borderColor: "rgba(126, 242, 255, 0.35)",
  },
  websiteTextWrap: {
    flex: 1,
  },
  websiteLabel: {
    fontSize: 10,
    color: "#8EBEE4",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 1,
  },
  websiteText: {
    fontSize: 12,
    color: "#BFD7F3",
  },
  sectionHeader: {
    marginTop: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#EEF5FF",
  },
  sectionAction: {
    fontSize: 13,
    fontWeight: "700",
    color: "#8FC4FF",
  },
  gridItem: {
    borderRadius: 14,
    overflow: "hidden",
  },
  gridImage: {
    width: "100%",
    height: "100%",
  },
  gridPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyState: {
    marginHorizontal: 20,
    marginTop: 20,
    padding: 24,
    borderRadius: 20,
    backgroundColor: "#0B1322",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
  },
  emptyIconContainer: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#EEF5FF",
    marginBottom: 8,
  },
  emptySubtitle: {
    textAlign: "center",
    color: "#9AB4D5",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16,
  },
  createFirstBtn: {
    backgroundColor: "#8FC4FF",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  createFirstBtnText: {
    color: "#081321",
    fontWeight: "700",
    fontSize: 13,
  },
});
