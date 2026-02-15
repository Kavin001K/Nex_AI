import React, { useState } from "react";
import {
  StyleSheet,
  View,
  Pressable,
  Dimensions,
  Platform,
  Image,
  RefreshControl,
  Share,
  ScrollView,
  Linking
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  interpolate,
  Extrapolation,
  FadeInDown,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  MoreVertical,
  MapPin,
  Briefcase,
  Linkedin,
  Globe,
  Twitter,
  Instagram,
  Edit,
  QrCode,
  Users,
  Eye,
  Calendar,
  BadgeCheck,
  Github,
  X,
  FolderOpen,
  ExternalLink,
} from "lucide-react-native";
import * as Clipboard from 'expo-clipboard';
import { Alert } from "react-native";
import { ProfileMenuModal } from "@/components/ProfileMenuModal";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");

interface MyProfileScreenProps {
  navigation: NativeStackNavigationProp<any>;
}

export default function MyProfileScreen({ navigation }: MyProfileScreenProps) {
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const scrollY = useSharedValue(0);
  const [activeTab, setActiveTab] = useState('My Works');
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

      const { count: events } = await supabase
        .from("event_registrations")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id);

      // Try to fetch profile views if table exists
      let views = 0;
      try {
        const { count } = await supabase
          .from("profile_views")
          .select("*", { count: "exact", head: true })
          .eq("profile_id", user.id);
        views = count || 0;
      } catch (e) {
        // Table likely doesn't exist yet, ignore
      }

      const { data: projects } = await supabase
        .from("portfolio_projects")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      return {
        ...data,
        connectionsCount: connections || 0,
        eventsCount: events || 0,
        viewsCount: views,
        projects: projects || []
      };
    },
    enabled: !!user
  });

  const scrollHandler = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  const stickyHeaderStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [100, 150], [0, 1], Extrapolation.CLAMP),
  }));

  const socialLinks = [
    { url: profile?.linkedin_url, icon: Linkedin, color: '#0077b5' },
    { url: profile?.website_url, icon: Globe, color: '#10b981' },
    { url: profile?.twitter_url, icon: Twitter, color: '#1DA1F2' },
    { url: profile?.instagram_url, icon: Instagram, color: '#E1306C' },
    { url: profile?.github_url, icon: Github, color: '#FFF' },
  ].filter(l => l.url);

  const openLink = (url: string) => {
    if (url) Linking.openURL(url.startsWith('http') ? url : `https://${url}`);
  };

  const handleShare = async () => {
    try { await Share.share({ message: `Check out my profile on Nex AI! \n\n ${profile?.full_name}'s networking profile.` }); } catch (e) { }
  };

  const handleMenuOption = async (optionId: string) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    switch (optionId) {
      case 'settings':
        navigation.navigate('Settings');
        break;
      case 'profile_settings':
        navigation.navigate('ProfileManagement');
        break;
      case 'add_event':
        navigation.navigate('CreateEvent');
        break;
      case 'share':
        handleShare();
        break;
      case 'copy':
        await Clipboard.setStringAsync(`https://nexai.app/profile/${user?.id}`);
        Alert.alert("Link Copied", "Profile link copied to clipboard!");
        break;
      case 'edit':
        navigation.navigate('ProfileManagement');
        break;
      case 'mycard':
        navigation.navigate('MyCard');
        break;
      case 'help':
        navigation.navigate('HelpCenter');
        break;
      case 'logout':
        Alert.alert("Sign Out", "Are you sure you want to sign out?", [
          { text: "Cancel", style: "cancel" },
          { text: "Sign Out", style: "destructive", onPress: async () => await signOut() }
        ]);
        break;
    }
  };

  return (
    <View style={styles.container}>
      {/* Background Decor */}
      <View style={styles.backdropDecor}>
        <X size={400} color="rgba(99, 102, 241, 0.03)" strokeWidth={0.5} />
      </View>

      {/* Sticky Header */}
      <Animated.View style={[styles.stickyHeader, { paddingTop: insets.top, height: 60 + insets.top }, stickyHeaderStyle]}>
        <View style={styles.stickyContent}>
          <Pressable onPress={() => navigation.goBack()}><ArrowLeft size={24} color="#FFF" /></Pressable>
          <ThemedText style={styles.stickyName}>{profile?.full_name}</ThemedText>
          <Pressable onPress={() => setIsMenuVisible(true)}><MoreVertical size={24} color="#FFF" /></Pressable>
        </View>
      </Animated.View>

      <Animated.ScrollView
        contentContainerStyle={{ paddingBottom: 100 }}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#6366f1" />}
        showsVerticalScrollIndicator={false}
      >
        {/* Cover Image */}
        <View style={styles.coverContainer}>
          <Image
            source={profile?.banner_url ? { uri: profile.banner_url } : require('@/assets/images/default_banner.png')}
            style={styles.coverImage}
            resizeMode="cover"
          />

          {/* Header Actions Overlay */}
          <View style={[styles.headerOverlay, { paddingTop: insets.top + 10 }]}>
            <Pressable style={styles.iconBtn} onPress={() => navigation.goBack()}>
              <BlurView intensity={30} tint="dark" style={styles.blurBtn}>
                <ArrowLeft size={20} color="#FFF" />
              </BlurView>
            </Pressable>
            <Pressable style={styles.iconBtn} onPress={() => setIsMenuVisible(true)}>
              <BlurView intensity={30} tint="dark" style={styles.blurBtn}>
                <MoreVertical size={22} color="#FFF" />
              </BlurView>
            </Pressable>
          </View>
        </View>

        {/* Profile Content */}
        <View style={styles.contentContainer}>

          {/* Header Row: Avatar + Info Side-by-Side */}
          <View style={styles.profileHeaderRow}>
            {/* Avatar */}
            <View style={styles.avatarWrapper}>
              <Image
                source={{ uri: profile?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(profile?.full_name || 'User')}&background=random` }}
                style={styles.avatar}
              />
            </View>

            {/* Info Column */}
            <View style={styles.infoCol}>
              <View style={styles.nameRow}>
                <ThemedText style={styles.fullName} numberOfLines={1}>
                  {profile?.full_name?.toUpperCase() || "USER"}
                </ThemedText>
                <BadgeCheck size={18} color="#2E4A7D" fill="#2E4A7D" style={{ marginLeft: 4 }} />
              </View>

              <ThemedText style={styles.headline} numberOfLines={1}>
                {profile?.intelligence_identity?.short_bio || profile?.headline || "Project Management • Marketing • Community"}
              </ThemedText>

              <View style={styles.metaRow}>
                {profile?.company_name && (
                  <View style={styles.metaItem}>
                    <Briefcase size={12} color="#818cf8" />
                    <ThemedText style={styles.metaText}>{profile.company_name}</ThemedText>
                  </View>
                )}
                {(profile?.city || profile?.country) && (
                  <View style={styles.metaItem}>
                    <MapPin size={12} color="#ec4899" />
                    <ThemedText style={styles.metaText}>
                      {[profile.city, profile.country].filter(Boolean).join(", ")}
                    </ThemedText>
                  </View>
                )}
              </View>

              {/* Social Links inside Info Col */}
              <View style={styles.socialRow}>
                {socialLinks.map((link, idx) => (
                  <Pressable key={idx} onPress={() => openLink(link.url)} style={styles.socialBtn}>
                    <link.icon size={14} color={link.color} />
                  </Pressable>
                ))}
              </View>
            </View>
          </View>

          {/* Stats Cards */}
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <View style={styles.statHeader}>
                <Users size={16} color="#fbbf24" />
                <ThemedText style={styles.statValue}>{profile?.connectionsCount || 0}</ThemedText>
              </View>
              <ThemedText style={styles.statLabel}>Connections</ThemedText>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statHeader}>
                <Eye size={16} color="#818cf8" />
                <ThemedText style={styles.statValue}>{profile?.viewsCount || 0}</ThemedText>
              </View>
              <ThemedText style={styles.statLabel}>Profile Views</ThemedText>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statHeader}>
                <Calendar size={16} color="#f472b6" />
                <ThemedText style={styles.statValue}>{profile?.eventsCount || 0}</ThemedText>
              </View>
              <ThemedText style={styles.statLabel}>Events</ThemedText>
            </View>
          </View>

          {/* About Section */}
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>About</ThemedText>
            <ThemedText style={styles.aboutText}>
              {profile?.bio || "Kavinbalaji S K is an who I'm am persuasive to modern and standardents. Is stmina and technology fund rtuin successful..."}
            </ThemedText>
          </View>

          {/* Tags Section - Hidden as requested */}
          {/* 
<View style={styles.section}>
  <ThemedText style={styles.sectionTitle}>Tags</ThemedText>
  <View style={styles.tagsRow}>
    {(profile?.skills && profile.skills.length > 0 ? profile.skills : ["Project Management", "Marketing", "Community", "Leadership"]).map((skill: string, i: number) => (
      <View key={i} style={styles.tag}>
        <ThemedText style={styles.tagText}>#{skill}</ThemedText>
      </View>
    ))}
  </View>
</View> 
*/}

          {/* Main Action Buttons */}
          <View style={styles.actionRow}>
            <Pressable
              style={[styles.actionBtn, styles.primaryBtn]}
              onPress={() => navigation.navigate("ProfileManagement")}
            >
              <Edit size={18} color="#FFF" style={{ marginRight: 8 }} />
              <ThemedText style={styles.btnText}>Edit Profile</ThemedText>
            </Pressable>

            <Pressable
              style={[styles.actionBtn, styles.secondaryBtn]}
              onPress={() => navigation.navigate("MyCard")}
            >
              <QrCode size={18} color="#a855f7" style={{ marginRight: 8 }} />
              <ThemedText style={styles.btnTextSecondary}>My Card</ThemedText>
            </Pressable>
          </View>

          {/* Tabs */}
          <View style={styles.tabsContainer}>
            {['My Works'].map(tab => (
              <Pressable
                key={tab}
                style={[styles.tabItem, activeTab === tab && styles.activeTab]}
                onPress={() => setActiveTab(tab)}
              >
                <ThemedText style={[styles.tabText, activeTab === tab && styles.activeTabText]}>{tab}</ThemedText>
                {activeTab === tab && <View style={styles.activeLine} />}
              </Pressable>
            ))}
          </View>

          {/* Tab Content */}
          <View style={styles.tabContent}>
            {activeTab === 'My Works' && (
              <View style={styles.worksContainer}>
                {profile?.projects && profile.projects.length > 0 ? (
                  profile.projects.map((project: any, index: number) => (
                    <Animated.View
                      key={project.id || index}
                      entering={FadeInDown.delay(index * 100).duration(400)}
                      style={styles.workCard}
                    >
                      {project.image_url && (
                        <Image source={{ uri: project.image_url }} style={styles.workImage} />
                      )}
                      <View style={styles.workInfo}>
                        <ThemedText style={styles.workTitle}>{project.title}</ThemedText>
                        <ThemedText style={styles.workDesc} numberOfLines={2}>{project.description}</ThemedText>
                        {project.link && (
                          <Pressable onPress={() => openLink(project.link)} style={styles.workLink}>
                            <ThemedText style={styles.workLinkText}>View Project</ThemedText>
                            <ExternalLink size={12} color="#00C2FF" />
                          </Pressable>
                        )}
                      </View>
                    </Animated.View>
                  ))
                ) : (
                  <View style={styles.emptyWorks}>
                    <FolderOpen size={48} color="#3A5A8F" />
                    <ThemedText style={styles.emptyWorksText}>No works added yet.</ThemedText>
                    <Pressable
                      style={styles.addWorkBtn}
                      onPress={() => navigation.navigate("ProfileManagement")}
                    >
                      <ThemedText style={styles.addWorkBtnText}>Add Your First Work</ThemedText>
                    </Pressable>
                  </View>
                )}
              </View>
            )}
          </View>

          <View style={{ height: 100 }} />
        </View>
      </Animated.ScrollView>

      <ProfileMenuModal
        isVisible={isMenuVisible}
        onClose={() => setIsMenuVisible(false)}
        onOptionPress={handleMenuOption}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#071629' },
  backdropDecor: {
    position: 'absolute',
    top: -50,
    right: -100,
    zIndex: 0,
    opacity: 0.5,
    transform: [{ rotate: '15deg' }]
  },
  stickyHeader: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: 'rgba(5, 5, 16, 0.95)', zIndex: 100, borderBottomWidth: 1, borderBottomColor: '#1e1e2e' },
  stickyContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: '100%' },
  stickyName: { fontSize: 16, fontWeight: '700', color: '#FFF' },

  // Cover
  coverContainer: { height: 160, width: '100%', position: 'relative' },
  coverImage: { width: '100%', height: '100%' },
  headerOverlay: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 },
  iconBtn: { overflow: 'hidden', borderRadius: 20 },
  blurBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.3)' },

  // Content
  contentContainer: { paddingHorizontal: 16 },

  // Header Row
  profileHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-end', // Align bottom of avatar with bottom of info
    marginTop: -40, // Pull up into cover
    marginBottom: 24,
  },
  avatarWrapper: {
    marginRight: 16
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: '#FFF' // White Border as per image
  },
  infoCol: {
    flex: 1,
    paddingTop: 45 // Push text down to align nicely beside the bottom half of avatar
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  fullName: { fontSize: 20, fontWeight: '900', color: '#FFF', letterSpacing: 0.5 },
  headline: { fontSize: 14, color: '#a1a1aa', fontStyle: 'italic', marginBottom: 8 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { color: '#d1d5db', fontSize: 12 },

  socialRow: { flexDirection: 'row', gap: 8 },
  socialBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#1e1e2e', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#333' },

  // Stats
  statsContainer: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  statCard: { flex: 1, backgroundColor: '#1e1e2e', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
  statHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  statValue: { fontSize: 16, fontWeight: '700', color: '#FFF' },
  statLabel: { fontSize: 11, color: '#9ca3af' },

  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#FFF', marginBottom: 8 },
  aboutText: { fontSize: 13, color: '#d1d5db', lineHeight: 20 },

  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#1e1e2e', borderWidth: 1, borderColor: '#333' },
  tagText: { fontSize: 12, color: '#C5D0E3' },

  actionRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  actionBtn: { flex: 1, height: 48, borderRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  primaryBtn: { backgroundColor: '#6366f1', shadowColor: '#6366f1', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  secondaryBtn: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#0B1F3B', shadowColor: '#a855f7', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 2 },
  btnText: { color: '#FFF', fontWeight: '800', fontSize: 16, letterSpacing: 0.5 },
  btnTextSecondary: { color: '#a855f7', fontWeight: '800', fontSize: 16, letterSpacing: 0.5 },

  tabsContainer: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#1e1e2e', marginBottom: 16 },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 12, position: 'relative' },
  activeTab: {},
  tabText: { fontSize: 14, color: '#3A5A8F', fontWeight: '600' },
  activeTabText: { color: '#6366f1' },
  activeLine: { position: 'absolute', bottom: -1, height: 2, width: '60%', backgroundColor: '#6366f1' },

  // Tab Content & Works
  tabContent: { marginTop: 16 },
  worksContainer: { gap: 16 },
  workCard: {
    backgroundColor: '#1e1e2e',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  workImage: { width: '100%', height: 160 },
  workInfo: { padding: 16 },
  workTitle: { fontSize: 18, fontWeight: '700', color: '#FFF', marginBottom: 4 },
  workDesc: { fontSize: 14, color: '#9ca3af', lineHeight: 20, marginBottom: 12 },
  workLink: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  workLinkText: { fontSize: 13, color: '#00C2FF', fontWeight: '600' },
  emptyWorks: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40, gap: 12 },
  emptyWorksText: { fontSize: 15, color: '#5A7499', fontWeight: '500' },
  addWorkBtn: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 194, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(0, 194, 255, 0.3)',
  },
  addWorkBtnText: { color: '#00C2FF', fontSize: 14, fontWeight: '600' },
});
