import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  View,
  Pressable,
  Dimensions,
  Image,
  RefreshControl,
  Share,
  Linking,
  FlatList,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { useFocusEffect } from "@react-navigation/native";
import {
  Menu,
  PlusSquare,
  Grid,
  MapPin,
  Link as LinkIcon,
  Briefcase,
  Users,
  Eye,
  Edit3,
  Share2,
  Settings,
  MoreHorizontal,
  Plus,
} from "lucide-react-native";
import * as Clipboard from 'expo-clipboard';
import { Alert } from "react-native";
import { ProfileMenuModal } from "@/components/ProfileMenuModal";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { Skeleton } from "@/components/AnimatedLoading";
import { getOptimizedImageUrl } from "@/lib/utils";

const { width } = Dimensions.get("window");
const COLUMN_COUNT = 3;
const IMAGE_SIZE = width / COLUMN_COUNT;

interface MyProfileScreenProps {
  navigation: NativeStackNavigationProp<any>;
}

export default function MyProfileScreen({ navigation }: MyProfileScreenProps) {
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const [isMenuVisible, setIsMenuVisible] = useState(false);

  // Fetch Profile Data
  const { data: profile, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["my-profile", user?.id],
    queryFn: async () => {
      if (!user) return null;

      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();

      const { count: connections } = await supabase
        .from("connections")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id);

      // Try to fetch profile views if table exists
      let views = 0;
      try {
        const { count } = await supabase
          .from("profile_views" as any)
          .select("*", { count: "exact", head: true })
          .eq("profile_id", user.id);
        views = count || 0;
      } catch (e) { }

      const { data: projects } = await supabase
        .from("portfolio_projects")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      return {
        ...data,
        connectionsCount: connections || 0,
        viewsCount: views,
        projects: projects || []
      };
    },
    enabled: !!user
  });

  useFocusEffect(
    useCallback(() => {
      if (user) refetch();
    }, [user, refetch])
  );

  const handleShare = async () => {
    try { await Share.share({ message: `Check out my profile on Nex AI! \n\n ${profile?.full_name}'s networking profile.` }); } catch (e) { }
  };

  const handleMenuOption = async (optionId: string) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    switch (optionId) {
      case 'settings': navigation.navigate('Settings'); break;
      case 'profile_settings': navigation.navigate('ProfileManagement'); break;
      case 'add_event': navigation.navigate('CreateEvent'); break;
      case 'share': handleShare(); break;
      case 'edit': navigation.navigate('ProfileManagement'); break;
      case 'mycard': navigation.navigate('MyCard'); break;
      case 'logout':
        Alert.alert("Sign Out", "Are you sure you want to sign out?", [
          { text: "Cancel", style: "cancel" },
          { text: "Sign Out", style: "destructive", onPress: async () => await signOut() }
        ]);
        break;
    }
  };

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      {/* Top Bar */}
      <View style={[styles.topBar, { marginTop: insets.top }]}>
        <View style={styles.usernameContainer}>
          <ThemedText style={styles.username}>{profile?.username || user?.email?.split('@')[0]}</ThemedText>
        </View>
        <View style={styles.topIcons}>
          <Pressable onPress={() => navigation.navigate("AddWork")} style={styles.iconButton}>
            <PlusSquare size={26} color="#FFF" />
          </Pressable>
          <Pressable onPress={() => setIsMenuVisible(true)} style={styles.iconButton}>
            <Menu size={26} color="#FFF" />
          </Pressable>
        </View>
      </View>

      {/* Profile Info Row */}
      <View style={styles.profileInfoRow}>
        {/* Avatar */}
        <View style={styles.avatarContainer}>
          <Image
            source={{ uri: profile?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(profile?.full_name || 'User')}&background=random` }}
            style={styles.avatar}
          />
          <Pressable style={styles.addStoryBtn}>
            <Plus size={14} color="#FFF" />
          </Pressable>
        </View>

        {/* Stats */}
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <ThemedText style={styles.statNumber}>{profile?.projects?.length || 0}</ThemedText>
            <ThemedText style={styles.statLabel}>Works</ThemedText>
          </View>
          <Pressable style={styles.statItem} onPress={() => navigation.navigate("NetworkTree")}>
            <ThemedText style={styles.statNumber}>{profile?.connectionsCount || 0}</ThemedText>
            <ThemedText style={styles.statLabel}>Network</ThemedText>
          </Pressable>
          <View style={styles.statItem}>
            <ThemedText style={styles.statNumber}>{profile?.viewsCount || 0}</ThemedText>
            <ThemedText style={styles.statLabel}>Views</ThemedText>
          </View>
        </View>
      </View>

      {/* Bio Section */}
      <View style={styles.bioSection}>
        <ThemedText style={styles.fullName}>{profile?.full_name}</ThemedText>
        <ThemedText style={styles.category}>{profile?.job_title || "Digital Creator"}</ThemedText>
        {profile?.bio && <ThemedText style={styles.bioText} numberOfLines={3}>{profile.bio}</ThemedText>}

        {profile?.website_url && (
          <Pressable onPress={() => profile.website_url && Linking.openURL(profile.website_url)} style={styles.linkContainer}>
            <LinkIcon size={14} color="#E0E0E0" style={{ transform: [{ rotate: '-45deg' }] }} />
            <ThemedText style={styles.linkText} numberOfLines={1}>{profile.website_url.replace(/^https?:\/\//, '')}</ThemedText>
          </Pressable>
        )}
      </View>

      {/* Action Buttons */}
      <View style={styles.actionButtonsRow}>
        <Pressable style={styles.actionButton} onPress={() => navigation.navigate("ProfileManagement")}>
          <ThemedText style={styles.actionButtonText}>Edit profile</ThemedText>
        </Pressable>
        <Pressable style={styles.actionButton} onPress={handleShare}>
          <ThemedText style={styles.actionButtonText}>Share profile</ThemedText>
        </Pressable>
        <Pressable style={styles.iconActionButton} onPress={() => navigation.navigate("MyCard")}>
          <Grid size={20} color="#FFF" />
          {/* Using Grid icon as placeholder for suggestion/mycard */}
        </Pressable>
      </View>

      {/* Highlights / Stories Placeholders (Optional aesthetic touch) */}
      <View style={styles.highlightsContainer}>
        <View style={styles.highlightItem}>
          <View style={styles.highlightBubble}>
            <Pressable onPress={() => navigation.navigate("AddWork")}>
              <Plus size={24} color="#FFF" />
            </Pressable>
          </View>
          <ThemedText style={styles.highlightText}>New</ThemedText>
        </View>
        {/* Add more highlights dynamically later */}
      </View>

      {/* Tab Bar */}
      <View style={styles.tabBar}>
        <View style={styles.activeTab}>
          <Grid size={24} color="#FFF" />
        </View>
        {/* Future tabs: Tagged, Saved, etc. */}
      </View>
    </View>
  );

  const renderWorkItem = ({ item }: { item: any }) => (
    <Pressable
      style={styles.gridItem}
      onPress={() => navigation.navigate("WorkDetail", { item })}
    >
      {item.image_url ? (
        <Image source={{ uri: item.image_url }} style={styles.gridImage} />
      ) : (
        <View style={[styles.gridImage, styles.gridPlaceholder]}>
          <Briefcase size={24} color="#666" />
        </View>
      )}
    </Pressable>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconContainer}>
        <Briefcase size={48} color="#FFF" />
      </View>
      <ThemedText style={styles.emptyTitle}>Share your first work</ThemedText>
      <ThemedText style={styles.emptySubtitle}>Showcase your projects to your network.</ThemedText>
      <Pressable style={styles.createFirstBtn} onPress={() => navigation.navigate("AddWork")}>
        <ThemedText style={styles.createFirstBtnText}>Create work</ThemedText>
      </Pressable>
    </View>
  );

  if (isLoading) {
    return (
      <View style={styles.container}>
        <View style={{ marginTop: 60, padding: 20 }}>
          <Skeleton width={80} height={80} borderRadius={40} />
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
        contentContainerStyle={{ paddingBottom: 100 }}
        ListEmptyComponent={renderEmptyState}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#FFF" />}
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
    backgroundColor: '#000', // Pitch black for OLED look (Insta dark mode)
  },
  headerContainer: {
    paddingBottom: 0,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 44,
  },
  usernameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  username: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFF',
  },
  topIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
  },
  iconButton: {
    padding: 2,
  },

  // Profile Row
  profileInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 12,
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 40, // Space between avatar and stats
  },
  avatar: {
    width: 86,
    height: 86,
    borderRadius: 43,
    borderWidth: 1.5,
    borderColor: '#333', // Subtle border
  },
  addStoryBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#0095F6',
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#000',
  },
  statsContainer: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingRight: 16,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFF',
  },
  statLabel: {
    fontSize: 13,
    color: '#FFF',
    marginTop: 2,
  },

  // Bio
  bioSection: {
    paddingHorizontal: 16,
    marginTop: 12,
  },
  fullName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFF',
  },
  category: {
    fontSize: 14,
    color: '#A8A8A8', // Grey for category
    marginVertical: 2,
  },
  bioText: {
    fontSize: 14,
    color: '#FFF',
    lineHeight: 18,
  },
  linkContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  linkText: {
    color: '#E0E1DD',
    fontSize: 14,
    marginLeft: 4,
    fontWeight: '500',
  },

  // Buttons
  actionButtonsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 16,
    gap: 8,
  },
  actionButton: {
    flex: 1,
    backgroundColor: '#1E1E1E', // Dark grey button background (Insta style)
    paddingVertical: 8, // Thinner button
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 14,
  },
  iconActionButton: {
    width: 34,
    backgroundColor: '#1E1E1E',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Highlights
  highlightsContainer: {
    marginTop: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
  },
  highlightItem: {
    alignItems: 'center',
    marginRight: 16,
  },
  highlightBubble: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: '#333',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  highlightText: {
    color: '#FFF',
    fontSize: 12,
  },

  // Tab Bar (Icon Grid)
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1, // Optional: border above tabs
    borderTopColor: '#000', // blended or subtle line
    marginTop: 16,
    height: 48,
  },
  activeTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#FFF',
  },

  // Grid
  gridItem: {
    width: IMAGE_SIZE,
    height: IMAGE_SIZE,
    borderWidth: 1,
    borderColor: '#000', // Hairline spacing
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  gridPlaceholder: {
    backgroundColor: '#1E1E1E',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyIconContainer: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 2,
    borderColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#0095F6',
    marginBottom: 20,
  },
  createFirstBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  createFirstBtnText: {
    color: '#0095F6',
    fontSize: 15,
    fontWeight: '600',
  },
});
