import React, { useState } from "react";
import {
  StyleSheet,
  View,
  Pressable,
  Dimensions,
  Image,
  ScrollView,
  Share,
  FlatList,
  StatusBar,
} from "react-native";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowLeft,
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  MoreVertical,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RouteProp } from "@react-navigation/native";

import { ThemedText } from "@/components/ThemedText";
import { useAuth } from "@/hooks/useAuth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface WorkDetailScreenProps {
  navigation: NativeStackNavigationProp<any>;
  route: RouteProp<any>;
}

interface PortfolioItem {
  id: string;
  title: string;
  description?: string;
  image_url?: string;
  additional_images?: string[];
  link_url?: string;
  created_at?: string;
  content_type?: string;
  tags?: string[];
  user_id: string;
}

export default function WorkDetailScreen({
  navigation,
  route,
}: WorkDetailScreenProps) {
  const insets = useSafeAreaInsets();
  const { item } = route.params as { item: PortfolioItem };
  const { user } = useAuth();

  // Fetch author profile
  const { data: author } = useQuery({
    queryKey: ["profile", item.user_id],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", item.user_id)
        .single();
      return data;
    },
    enabled: !!item.user_id,
  });

  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const likeScale = useSharedValue(1);
  const saveScale = useSharedValue(1);

  // Combine images
  const allImages = [item.image_url, ...(item.additional_images || [])].filter(Boolean) as string[];

  const handleLike = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsLiked(!isLiked);
    likeScale.value = withSpring(1.2, {}, () => {
      likeScale.value = withSpring(1);
    });
  };

  const handleSave = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setIsSaved(!isSaved);
    saveScale.value = withSpring(1.2, {}, () => {
      saveScale.value = withSpring(1);
    });
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Check out this project: ${item.title}\n${item.link_url || ''}`,
      });
    } catch (e) { }
  };

  const likeAnimStyle = useAnimatedStyle(() => ({ transform: [{ scale: likeScale.value }] }));
  const saveAnimStyle = useAnimatedStyle(() => ({ transform: [{ scale: saveScale.value }] }));

  const timeAgo = (dateStr?: string) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    const now = new Date();
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (seconds < 60) return "Just now";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  const renderImageItem = ({ item }: { item: string }) => (
    <View style={styles.imageContainer}>
      <Image source={{ uri: item }} style={styles.postImage} resizeMode="cover" />
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerLeft}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
            <ArrowLeft size={24} color="#FFF" />
          </Pressable>
          <ThemedText style={styles.headerTitle}>Posts</ThemedText>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* User Row */}
        <View style={styles.userRow}>
          <View style={styles.userInfo}>
            <Image
              source={{ uri: author?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(author?.full_name || 'User')}&background=random` }}
              style={styles.avatar}
            />
            <ThemedText style={styles.username}>{author?.username || author?.full_name || 'User'}</ThemedText>
          </View>
          <MoreVertical size={20} color="#FFF" />
        </View>

        {/* Image Carousel */}
        <View style={styles.carouselContainer}>
          <FlatList
            data={allImages.length > 0 ? allImages : ["https://via.placeholder.com/400"]}
            renderItem={({ item }) => renderImageItem({ item })}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => {
              const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
              setCurrentImageIndex(index);
            }}
            keyExtractor={(item, index) => index.toString()}
          />
          {allImages.length > 1 && (
            <View style={styles.paginationBadge}>
              <ThemedText style={styles.paginationText}>{currentImageIndex + 1}/{allImages.length}</ThemedText>
            </View>
          )}
        </View>

        {/* Action Bar */}
        <View style={styles.actionBar}>
          <View style={styles.leftActions}>
            <Pressable onPress={handleLike}>
              <Animated.View style={likeAnimStyle}>
                <Heart size={24} color={isLiked ? "#FF3040" : "#FFF"} fill={isLiked ? "#FF3040" : "transparent"} />
              </Animated.View>
            </Pressable>
            <Pressable>
              <MessageCircle size={24} color="#FFF" style={{ transform: [{ rotate: '-90deg' }] }} />
            </Pressable>
            <Pressable onPress={handleShare}>
              <Send size={24} color="#FFF" />
            </Pressable>
          </View>
          <Pressable onPress={handleSave}>
            <Animated.View style={saveAnimStyle}>
              <Bookmark size={24} color={isSaved ? "#FFF" : "#FFF"} fill={isSaved ? "#FFF" : "transparent"} />
            </Animated.View>
          </Pressable>
        </View>

        {/* Likes Count */}
        <View style={styles.likesContainer}>
          <ThemedText style={styles.likesText}>{isLiked ? '1 like' : '0 likes'}</ThemedText>
        </View>

        {/* Caption */}
        <View style={styles.captionContainer}>
          <ThemedText style={styles.captionText}>
            <ThemedText style={styles.captionUsername}>{author?.username || author?.full_name || 'User'} </ThemedText>
            {item.title} — {item.description}
          </ThemedText>
          {item.tags && item.tags.length > 0 && (
            <ThemedText style={styles.hashtags}>
              {item.tags.map((tag: string) => `#${tag}`).join(" ")}
            </ThemedText>
          )}
        </View>

        {/* Timestamp */}
        <ThemedText style={styles.timestamp}>{timeAgo(item.created_at)}</ThemedText>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: "#262626",
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    color: "#FFF",
    fontSize: 20,
    fontWeight: "700",
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 10,
  },
  userInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  username: {
    color: "#FFF",
    fontWeight: "600",
    fontSize: 14,
  },
  carouselContainer: {
    width: SCREEN_WIDTH,
    height: SCREEN_WIDTH, // Square aspect ratio
    position: "relative",
  },
  imageContainer: {
    width: SCREEN_WIDTH,
    height: SCREEN_WIDTH,
  },
  postImage: {
    width: "100%",
    height: "100%",
  },
  paginationBadge: {
    position: "absolute",
    top: 12,
    right: 12,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  paginationText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "600",
  },
  actionBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  leftActions: {
    flexDirection: "row",
    gap: 20,
  },
  likesContainer: {
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  likesText: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 14,
  },
  captionContainer: {
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  captionText: {
    color: "#FFF",
    fontSize: 14,
    lineHeight: 18,
  },
  captionUsername: {
    fontWeight: "700",
  },
  hashtags: {
    color: "#0095f6",
    fontSize: 14,
    marginTop: 4,
  },
  timestamp: {
    color: "#A8A8A8",
    fontSize: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
});
