import React, { useState, useEffect } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    FlatList,
    TextInput,
    Dimensions,
    Platform,
    Image,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
    SlideInUp,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Search as SearchIcon,
    X,
    Users,
    SlidersHorizontal,
    MapPin,
    Briefcase,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");

interface SearchScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface SearchResult {
    id: string;
    full_name: string;
    headline: string;
    avatar_url: string | null;
    job_title: string;
    company_name: string;
    city: string;
    country: string;
    professional_category: string;
}

const CATEGORIES = [
    { id: "all", label: "All" },
    { id: "founder", label: "Founders" },
    { id: "investor", label: "Investors" },
    { id: "employee", label: "Employees" },
    { id: "student", label: "Students" },
    { id: "freelancer", label: "Freelancers" },
];

export default function SearchScreen({ navigation }: SearchScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const [searchQuery, setSearchQuery] = useState("");
    const [results, setResults] = useState<SearchResult[]>([]);
    const [selectedCategory, setSelectedCategory] = useState("all");
    const [isSearching, setIsSearching] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);

    useEffect(() => {
        const debounce = setTimeout(() => {
            if (searchQuery.trim() || selectedCategory !== "all") {
                performSearch();
            } else {
                setResults([]);
                setHasSearched(false);
            }
        }, 300);

        return () => clearTimeout(debounce);
    }, [searchQuery, selectedCategory]);

    const performSearch = async () => {
        if (!user) return;
        setIsSearching(true);
        setHasSearched(true);

        try {
            let query = supabase
                .from("profiles")
                .select("id, full_name, headline, avatar_url, job_title, company_name, city, country, professional_category")
                .neq("id", user.id)
                .eq("is_public", true)
                .order("full_name");

            if (searchQuery.trim()) {
                query = query.or(
                    `full_name.ilike.%${searchQuery}%,headline.ilike.%${searchQuery}%,company_name.ilike.%${searchQuery}%`
                );
            }

            if (selectedCategory !== "all") {
                query = query.eq("professional_category", selectedCategory);
            }

            const { data, error } = await query.limit(30);

            if (error) throw error;
            setResults(data || []);
        } catch (e) {
            console.log("Search error:", e);
        } finally {
            setIsSearching(false);
        }
    };

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const renderResult = ({ item, index }: { item: SearchResult; index: number }) => (
        <Animated.View entering={SlideInUp.delay(index * 30)}>
            <Pressable
                style={styles.resultCard}
                onPress={() => {
                    triggerHaptic();
                    navigation.navigate("ConnectionDetail", { id: item.id });
                }}
            >
                <BlurView intensity={20} tint="dark" style={styles.resultContent}>
                    {item.avatar_url ? (
                        <Image
                            source={{ uri: item.avatar_url }}
                            style={styles.avatar}
                            resizeMode="cover"
                        />
                    ) : (
                        <View style={styles.avatarPlaceholder}>
                            <ThemedText style={styles.avatarText}>
                                {item.full_name?.charAt(0) || "?"}
                            </ThemedText>
                        </View>
                    )}

                    <View style={styles.resultInfo}>
                        <ThemedText style={styles.resultName} numberOfLines={1}>
                            {item.full_name}
                        </ThemedText>
                        <ThemedText style={styles.resultHeadline} numberOfLines={1}>
                            {item.headline || item.job_title || "No headline"}
                        </ThemedText>
                        {(item.company_name || item.city) && (
                            <View style={styles.resultMeta}>
                                {item.company_name && (
                                    <View style={styles.metaItem}>
                                        <Briefcase size={12} color="#757575" />
                                        <ThemedText style={styles.metaText}>
                                            {item.company_name}
                                        </ThemedText>
                                    </View>
                                )}
                                {item.city && (
                                    <View style={styles.metaItem}>
                                        <MapPin size={12} color="#757575" />
                                        <ThemedText style={styles.metaText}>{item.city}</ThemedText>
                                    </View>
                                )}
                            </View>
                        )}
                    </View>

                    {item.professional_category && (
                        <View style={styles.categoryBadge}>
                            <ThemedText style={styles.categoryBadgeText}>
                                {item.professional_category}
                            </ThemedText>
                        </View>
                    )}
                </BlurView>
            </Pressable>
        </Animated.View>
    );

    const renderEmpty = () => {
        if (!hasSearched) {
            return (
                <View style={styles.emptyContainer}>
                    <SearchIcon size={64} color="#757575" />
                    <ThemedText style={styles.emptyTitle}>Discover People</ThemedText>
                    <ThemedText style={styles.emptyText}>
                        Search by name, company, or role to find professionals
                    </ThemedText>
                </View>
            );
        }

        return (
            <View style={styles.emptyContainer}>
                <Users size={64} color="#757575" />
                <ThemedText style={styles.emptyTitle}>No Results Found</ThemedText>
                <ThemedText style={styles.emptyText}>
                    Try adjusting your search or filters
                </ThemedText>
            </View>
        );
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#0f172a", "#050505", "#050505"]}
                style={StyleSheet.absoluteFill}
            />

            {/* Header */}
            <Animated.View
                entering={FadeIn}
                style={[styles.header, { paddingTop: insets.top + 8 }]}
            >
                <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
                    <ArrowLeft size={24} color="#FFFFFF" />
                </Pressable>
                <ThemedText style={styles.headerTitle}>Search</ThemedText>
                <View style={styles.headerRight} />
            </Animated.View>

            {/* Search Bar */}
            <Animated.View entering={FadeInDown.delay(100)} style={styles.searchContainer}>
                <View style={styles.searchBar}>
                    <SearchIcon size={20} color="#757575" />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search by name, company, role..."
                        placeholderTextColor="#757575"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        autoFocus
                    />
                    {searchQuery.length > 0 && (
                        <Pressable onPress={() => setSearchQuery("")}>
                            <X size={20} color="#757575" />
                        </Pressable>
                    )}
                </View>

                {/* Category Filters */}
                <FlatList
                    data={CATEGORIES}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.categoriesContainer}
                    keyExtractor={(item) => item.id}
                    renderItem={({ item }) => (
                        <Pressable
                            onPress={() => {
                                triggerHaptic();
                                setSelectedCategory(item.id);
                            }}
                            style={[
                                styles.categoryChip,
                                selectedCategory === item.id && styles.categoryChipActive,
                            ]}
                        >
                            <ThemedText
                                style={[
                                    styles.categoryChipText,
                                    selectedCategory === item.id && styles.categoryChipTextActive,
                                ]}
                            >
                                {item.label}
                            </ThemedText>
                        </Pressable>
                    )}
                />
            </Animated.View>

            {/* Results */}
            <FlatList
                data={results}
                renderItem={renderResult}
                keyExtractor={(item) => item.id}
                contentContainerStyle={[
                    styles.listContent,
                    results.length === 0 && styles.listContentEmpty,
                ]}
                ListEmptyComponent={!isSearching ? renderEmpty : null}
                showsVerticalScrollIndicator={false}
                // Performance optimizations
                removeClippedSubviews={Platform.OS === 'android'}
                maxToRenderPerBatch={10}
                windowSize={11}
                initialNumToRender={10}
                keyboardShouldPersistTaps="handled"
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050505",
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingBottom: 16,
    },
    backButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "#1E1E1E",
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    headerRight: {
        width: 48,
    },
    searchContainer: {
        paddingHorizontal: 16,
        marginBottom: 16,
    },
    searchBar: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#1E1E1E",
        borderRadius: 16,
        paddingHorizontal: 16,
        height: 52,
        marginBottom: 12,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        color: "#FFFFFF",
        marginLeft: 12,
    },
    categoriesContainer: {
        gap: 8,
    },
    categoryChip: {
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: 20,
        backgroundColor: "#1E1E1E",
    },
    categoryChipActive: {
        backgroundColor: "#6366f1",
    },
    categoryChipText: {
        fontSize: 14,
        color: "#757575",
        fontWeight: "500",
    },
    categoryChipTextActive: {
        color: "#FFFFFF",
    },
    listContent: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },
    listContentEmpty: {
        flex: 1,
    },
    resultCard: {
        marginBottom: 12,
        borderRadius: 16,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "#252525",
    },
    resultContent: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        backgroundColor: "rgba(25, 25, 25, 0.8)",
    },
    avatar: {
        width: 52,
        height: 52,
        borderRadius: 26,
        borderWidth: 2,
        borderColor: "#6366f1",
    },
    avatarPlaceholder: {
        width: 52,
        height: 52,
        borderRadius: 26,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
    },
    avatarText: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    resultInfo: {
        flex: 1,
        marginLeft: 12,
    },
    resultName: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    resultHeadline: {
        fontSize: 13,
        color: "#E0E0E0",
        marginTop: 2,
    },
    resultMeta: {
        flexDirection: "row",
        marginTop: 6,
        gap: 12,
    },
    metaItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    metaText: {
        fontSize: 12,
        color: "#757575",
    },
    categoryBadge: {
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    categoryBadgeText: {
        fontSize: 11,
        color: "#6366f1",
        fontWeight: "500",
        textTransform: "capitalize",
    },
    emptyContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 32,
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
        marginTop: 24,
    },
    emptyText: {
        fontSize: 14,
        color: "#757575",
        marginTop: 8,
        textAlign: "center",
    },
});
