/**
 * WorkDetailScreen.tsx
 * 
 * PREMIUM PORTFOLIO ITEM VIEWER
 * Beautiful full-screen view for portfolio/work items with:
 * - Image gallery with swipe navigation
 * - Elegant animations and transitions
 * - Share functionality
 * - External link support
 */

import React, { useState, useRef } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    Dimensions,
    Platform,
    Image,
    ScrollView,
    Linking,
    Share,
    Modal,
    FlatList,
    StatusBar,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
    FadeInUp,
    SlideInUp,
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    interpolate,
    Extrapolation,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    ExternalLink,
    Share2,
    Heart,
    MoreVertical,
    X,
    ChevronLeft,
    ChevronRight,
    Calendar,
    Tag,
    Globe,
    Briefcase,
    Maximize2,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RouteProp } from "@react-navigation/native";

import { ThemedText } from "@/components/ThemedText";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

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
    category?: string;
    created_at?: string;
    user?: {
        full_name: string;
        avatar_url?: string;
    };
}

export default function WorkDetailScreen({ navigation, route }: WorkDetailScreenProps) {
    const insets = useSafeAreaInsets();
    const { item } = route.params as { item: PortfolioItem };

    const [currentImageIndex, setCurrentImageIndex] = useState(0);
    const [showFullscreen, setShowFullscreen] = useState(false);
    const [isLiked, setIsLiked] = useState(false);

    const flatListRef = useRef<FlatList>(null);
    const likeScale = useSharedValue(1);

    // Combine main image with additional images
    const allImages = [
        item.image_url,
        ...(item.additional_images || [])
    ].filter(Boolean) as string[];

    const triggerHaptic = (type: "light" | "medium" | "success" = "light") => {
        if (Platform.OS === 'web') return;
        try {
            if (type === "success") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            else if (type === "medium") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const handleShare = async () => {
        triggerHaptic();
        try {
            await Share.share({
                message: `Check out "${item.title}" on NEX!\n\n${item.description || ""}\n\n${item.link_url || ""}`.trim(),
                title: item.title,
            });
        } catch (e) {
            console.log("Share error:", e);
        }
    };

    const handleOpenLink = () => {
        if (!item.link_url) return;
        triggerHaptic();
        const url = item.link_url.startsWith("http") ? item.link_url : `https://${item.link_url}`;
        Linking.openURL(url);
    };

    const handleLike = () => {
        triggerHaptic("success");
        setIsLiked(!isLiked);
        likeScale.value = withSpring(1.3, {}, () => {
            likeScale.value = withSpring(1);
        });
    };

    const handlePrevImage = () => {
        if (currentImageIndex > 0) {
            triggerHaptic();
            const newIndex = currentImageIndex - 1;
            setCurrentImageIndex(newIndex);
            flatListRef.current?.scrollToIndex({ index: newIndex, animated: true });
        }
    };

    const handleNextImage = () => {
        if (currentImageIndex < allImages.length - 1) {
            triggerHaptic();
            const newIndex = currentImageIndex + 1;
            setCurrentImageIndex(newIndex);
            flatListRef.current?.scrollToIndex({ index: newIndex, animated: true });
        }
    };

    const formatDate = (dateStr?: string) => {
        if (!dateStr) return "";
        const date = new Date(dateStr);
        return date.toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    };

    const likeAnimStyle = useAnimatedStyle(() => ({
        transform: [{ scale: likeScale.value }],
    }));

    const renderImageItem = ({ item: imageUrl, index }: { item: string; index: number }) => (
        <Pressable
            onPress={() => {
                triggerHaptic();
                setShowFullscreen(true);
            }}
            style={styles.imageSlide}
        >
            <Image
                source={{ uri: imageUrl }}
                style={styles.galleryImage}
                resizeMode="cover"
            />
            {/* Fullscreen hint */}
            <View style={styles.fullscreenHint}>
                <Maximize2 size={16} color="#FFFFFF" />
            </View>
        </Pressable>
    );

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" />
            <LinearGradient
                colors={["#0f172a", "#1e1b4b", "#0f172a"]}
                style={StyleSheet.absoluteFill}
            />

            {/* Header */}
            <Animated.View
                entering={FadeIn}
                style={[styles.header, { paddingTop: insets.top }]}
            >
                <Pressable onPress={() => navigation.goBack()} style={styles.headerButton}>
                    <ArrowLeft size={24} color="#FFFFFF" />
                </Pressable>

                <ThemedText style={styles.headerTitle} numberOfLines={1}>
                    {item.title || "Work"}
                </ThemedText>

                <View style={styles.headerActions}>
                    <Pressable onPress={handleShare} style={styles.headerButton}>
                        <Share2 size={22} color="#FFFFFF" />
                    </Pressable>
                </View>
            </Animated.View>

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Image Gallery */}
                {allImages.length > 0 && (
                    <Animated.View entering={FadeInDown.delay(100)} style={styles.galleryContainer}>
                        <FlatList
                            ref={flatListRef}
                            data={allImages}
                            renderItem={renderImageItem}
                            keyExtractor={(item, index) => `image-${index}`}
                            horizontal
                            pagingEnabled
                            showsHorizontalScrollIndicator={false}
                            onMomentumScrollEnd={(e) => {
                                const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
                                setCurrentImageIndex(index);
                            }}
                        />

                        {/* Navigation Arrows */}
                        {allImages.length > 1 && (
                            <>
                                {currentImageIndex > 0 && (
                                    <Pressable
                                        style={[styles.navArrow, styles.navArrowLeft]}
                                        onPress={handlePrevImage}
                                    >
                                        <ChevronLeft size={28} color="#FFFFFF" />
                                    </Pressable>
                                )}
                                {currentImageIndex < allImages.length - 1 && (
                                    <Pressable
                                        style={[styles.navArrow, styles.navArrowRight]}
                                        onPress={handleNextImage}
                                    >
                                        <ChevronRight size={28} color="#FFFFFF" />
                                    </Pressable>
                                )}
                            </>
                        )}

                        {/* Dots Indicator */}
                        {allImages.length > 1 && (
                            <View style={styles.dotsContainer}>
                                {allImages.map((_, index) => (
                                    <View
                                        key={index}
                                        style={[
                                            styles.dot,
                                            index === currentImageIndex && styles.dotActive
                                        ]}
                                    />
                                ))}
                            </View>
                        )}

                        {/* Image Counter */}
                        {allImages.length > 1 && (
                            <View style={styles.imageCounter}>
                                <ThemedText style={styles.imageCounterText}>
                                    {currentImageIndex + 1} / {allImages.length}
                                </ThemedText>
                            </View>
                        )}
                    </Animated.View>
                )}

                {/* No Image Placeholder */}
                {allImages.length === 0 && (
                    <Animated.View entering={FadeInDown.delay(100)} style={styles.noImageContainer}>
                        <LinearGradient
                            colors={["rgba(99, 102, 241, 0.2)", "rgba(139, 92, 246, 0.1)"]}
                            style={styles.noImageGradient}
                        >
                            <Briefcase size={64} color="#6366f1" />
                            <ThemedText style={styles.noImageText}>No Preview Available</ThemedText>
                        </LinearGradient>
                    </Animated.View>
                )}

                {/* Content */}
                <Animated.View entering={FadeInUp.delay(200)} style={styles.content}>
                    {/* Title & Actions */}
                    <View style={styles.titleRow}>
                        <ThemedText style={styles.title}>{item.title || "Untitled"}</ThemedText>
                        <Animated.View style={likeAnimStyle}>
                            <Pressable onPress={handleLike} style={styles.likeButton}>
                                <Heart
                                    size={24}
                                    color={isLiked ? "#ef4444" : "#9ca3af"}
                                    fill={isLiked ? "#ef4444" : "transparent"}
                                />
                            </Pressable>
                        </Animated.View>
                    </View>

                    {/* Meta Info */}
                    <View style={styles.metaContainer}>
                        {item.category && (
                            <View style={styles.metaItem}>
                                <Tag size={14} color="#6366f1" />
                                <ThemedText style={styles.metaText}>{item.category}</ThemedText>
                            </View>
                        )}
                        {item.created_at && (
                            <View style={styles.metaItem}>
                                <Calendar size={14} color="#a855f7" />
                                <ThemedText style={styles.metaText}>{formatDate(item.created_at)}</ThemedText>
                            </View>
                        )}
                    </View>

                    {/* Description */}
                    {item.description && (
                        <View style={styles.descriptionSection}>
                            <ThemedText style={styles.sectionTitle}>Description</ThemedText>
                            <ThemedText style={styles.description}>{item.description}</ThemedText>
                        </View>
                    )}

                    {/* External Link */}
                    {item.link_url && (
                        <Pressable onPress={handleOpenLink} style={styles.linkCard}>
                            <LinearGradient
                                colors={["rgba(99, 102, 241, 0.15)", "rgba(139, 92, 246, 0.1)"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={styles.linkCardGradient}
                            >
                                <View style={styles.linkIconContainer}>
                                    <Globe size={22} color="#6366f1" />
                                </View>
                                <View style={styles.linkContent}>
                                    <ThemedText style={styles.linkTitle}>View Project</ThemedText>
                                    <ThemedText style={styles.linkUrl} numberOfLines={1}>
                                        {item.link_url}
                                    </ThemedText>
                                </View>
                                <ExternalLink size={20} color="#6366f1" />
                            </LinearGradient>
                        </Pressable>
                    )}
                </Animated.View>
            </ScrollView>

            {/* Bottom Action Bar */}
            {item.link_url && (
                <Animated.View
                    entering={SlideInUp.delay(300)}
                    style={[styles.bottomBar, { paddingBottom: insets.bottom + 16 }]}
                >
                    <Pressable onPress={handleOpenLink} style={styles.openButton}>
                        <LinearGradient
                            colors={["#6366f1", "#8b5cf6"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.openButtonGradient}
                        >
                            <ExternalLink size={20} color="#FFFFFF" />
                            <ThemedText style={styles.openButtonText}>Open Project</ThemedText>
                        </LinearGradient>
                    </Pressable>
                </Animated.View>
            )}

            {/* Fullscreen Image Modal */}
            <Modal
                visible={showFullscreen}
                transparent
                animationType="fade"
                onRequestClose={() => setShowFullscreen(false)}
            >
                <View style={styles.fullscreenContainer}>
                    <Pressable
                        style={styles.fullscreenClose}
                        onPress={() => setShowFullscreen(false)}
                    >
                        <X size={28} color="#FFFFFF" />
                    </Pressable>

                    <FlatList
                        data={allImages}
                        renderItem={({ item: imageUrl }) => (
                            <View style={styles.fullscreenImageContainer}>
                                <Image
                                    source={{ uri: imageUrl }}
                                    style={styles.fullscreenImage}
                                    resizeMode="contain"
                                />
                            </View>
                        )}
                        keyExtractor={(item, index) => `fullscreen-${index}`}
                        horizontal
                        pagingEnabled
                        initialScrollIndex={currentImageIndex}
                        getItemLayout={(data, index) => ({
                            length: SCREEN_WIDTH,
                            offset: SCREEN_WIDTH * index,
                            index,
                        })}
                        showsHorizontalScrollIndicator={false}
                    />

                    {/* Fullscreen Dots */}
                    {allImages.length > 1 && (
                        <View style={styles.fullscreenDots}>
                            {allImages.map((_, index) => (
                                <View
                                    key={index}
                                    style={[
                                        styles.dot,
                                        index === currentImageIndex && styles.dotActive
                                    ]}
                                />
                            ))}
                        </View>
                    )}
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#0f172a",
    },

    // Header
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingBottom: 12,
        zIndex: 10,
    },
    headerButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: {
        flex: 1,
        fontSize: 18,
        fontWeight: "600",
        color: "#FFFFFF",
        textAlign: "center",
        marginHorizontal: 12,
    },
    headerActions: {
        flexDirection: "row",
        gap: 8,
    },

    // ScrollView
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingBottom: 120,
    },

    // Gallery
    galleryContainer: {
        position: "relative",
    },
    imageSlide: {
        width: SCREEN_WIDTH,
        height: SCREEN_WIDTH * 0.85,
    },
    galleryImage: {
        width: "100%",
        height: "100%",
    },
    fullscreenHint: {
        position: "absolute",
        bottom: 16,
        right: 16,
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        alignItems: "center",
        justifyContent: "center",
    },
    navArrow: {
        position: "absolute",
        top: "50%",
        marginTop: -24,
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "rgba(0, 0, 0, 0.4)",
        alignItems: "center",
        justifyContent: "center",
    },
    navArrowLeft: {
        left: 12,
    },
    navArrowRight: {
        right: 12,
    },
    dotsContainer: {
        position: "absolute",
        bottom: 16,
        left: 0,
        right: 0,
        flexDirection: "row",
        justifyContent: "center",
        gap: 8,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: "rgba(255, 255, 255, 0.4)",
    },
    dotActive: {
        backgroundColor: "#FFFFFF",
        width: 24,
    },
    imageCounter: {
        position: "absolute",
        top: 16,
        right: 16,
        backgroundColor: "rgba(0, 0, 0, 0.6)",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
    },
    imageCounterText: {
        fontSize: 12,
        fontWeight: "600",
        color: "#FFFFFF",
    },

    // No Image
    noImageContainer: {
        height: SCREEN_WIDTH * 0.7,
        marginHorizontal: 20,
        borderRadius: 24,
        overflow: "hidden",
    },
    noImageGradient: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    noImageText: {
        fontSize: 16,
        color: "#9ca3af",
        marginTop: 16,
    },

    // Content
    content: {
        padding: 20,
    },
    titleRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        marginBottom: 12,
    },
    title: {
        flex: 1,
        fontSize: 26,
        fontWeight: "800",
        color: "#FFFFFF",
        lineHeight: 32,
    },
    likeButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
        marginLeft: 12,
    },

    // Meta
    metaContainer: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 16,
        marginBottom: 24,
    },
    metaItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    metaText: {
        fontSize: 14,
        color: "#9ca3af",
    },

    // Description
    descriptionSection: {
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 10,
    },
    description: {
        fontSize: 15,
        color: "#cbd5e1",
        lineHeight: 24,
    },

    // Link Card
    linkCard: {
        borderRadius: 16,
        overflow: "hidden",
        marginBottom: 20,
    },
    linkCardGradient: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.3)",
        borderRadius: 16,
    },
    linkIconContainer: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(99, 102, 241, 0.2)",
        alignItems: "center",
        justifyContent: "center",
    },
    linkContent: {
        flex: 1,
        marginHorizontal: 12,
    },
    linkTitle: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    linkUrl: {
        fontSize: 13,
        color: "#6366f1",
        marginTop: 2,
    },

    // Bottom Bar
    bottomBar: {
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        padding: 20,
        paddingTop: 16,
        backgroundColor: "rgba(15, 23, 42, 0.95)",
        borderTopWidth: 1,
        borderTopColor: "rgba(255, 255, 255, 0.08)",
    },
    openButton: {
        borderRadius: 16,
        overflow: "hidden",
    },
    openButtonGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        paddingVertical: 16,
    },
    openButtonText: {
        fontSize: 17,
        fontWeight: "600",
        color: "#FFFFFF",
    },

    // Fullscreen Modal
    fullscreenContainer: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.95)",
    },
    fullscreenClose: {
        position: "absolute",
        top: 60,
        right: 20,
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10,
    },
    fullscreenImageContainer: {
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
        alignItems: "center",
        justifyContent: "center",
    },
    fullscreenImage: {
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT * 0.8,
    },
    fullscreenDots: {
        position: "absolute",
        bottom: 50,
        left: 0,
        right: 0,
        flexDirection: "row",
        justifyContent: "center",
        gap: 8,
    },
});
