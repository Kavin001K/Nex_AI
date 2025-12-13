import React, { useState, useEffect } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    FlatList,
    Dimensions,
    Platform,
    Image,
    RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    FadeIn,
    FadeInDown,
    SlideInRight,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Calendar,
    MapPin,
    Users,
    Clock,
    Plus,
    ChevronRight,
    Video,
    Globe,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");

interface EventsScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface Event {
    id: string;
    title: string;
    description: string;
    cover_image_url: string | null;
    event_type: string;
    category: string;
    start_date: string;
    end_date: string;
    venue_name: string;
    city: string;
    country: string;
    virtual_link: string;
    max_attendees: number;
    current_attendees: number;
    is_public: boolean;
    organizer: {
        id: string;
        full_name: string;
        avatar_url: string | null;
    };
}

export default function EventsScreen({ navigation }: EventsScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const [events, setEvents] = useState<Event[]>([]);
    const [filter, setFilter] = useState<"upcoming" | "registered" | "past">("upcoming");
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);

    useEffect(() => {
        fetchEvents();
    }, [filter]);

    const fetchEvents = async () => {
        if (!user) return;

        try {
            const now = new Date().toISOString();
            let query = supabase
                .from("events")
                .select(`
          id,
          title,
          description,
          cover_image_url,
          event_type,
          category,
          start_date,
          end_date,
          venue_name,
          city,
          country,
          virtual_link,
          max_attendees,
          current_attendees,
          is_public,
          organizer:organizer_id (
            id,
            full_name,
            avatar_url
          )
        `)
                .eq("status", "published")
                .eq("is_public", true);

            if (filter === "upcoming") {
                query = query.gte("start_date", now).order("start_date", { ascending: true });
            } else if (filter === "past") {
                query = query.lt("start_date", now).order("start_date", { ascending: false });
            } else {
                // Registered events
                const { data: registrations } = await supabase
                    .from("event_registrations")
                    .select("event_id")
                    .eq("user_id", user.id);

                const eventIds = registrations?.map((r) => r.event_id) || [];
                if (eventIds.length === 0) {
                    setEvents([]);
                    setIsLoading(false);
                    setIsRefreshing(false);
                    return;
                }
                query = query.in("id", eventIds).order("start_date", { ascending: true });
            }

            const { data, error } = await query.limit(20);

            if (error) throw error;
            setEvents(data || []);
        } catch (e) {
            console.log("Error fetching events:", e);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    };

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const onRefresh = () => {
        setIsRefreshing(true);
        fetchEvents();
    };

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString([], {
            weekday: "short",
            month: "short",
            day: "numeric",
        });
    };

    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    };

    const isEventFull = (event: Event) => {
        return event.max_attendees && event.current_attendees >= event.max_attendees;
    };

    const renderEvent = ({ item, index }: { item: Event; index: number }) => {
        const isFull = isEventFull(item);

        return (
            <Animated.View entering={SlideInRight.delay(index * 50)}>
                <Pressable
                    style={styles.eventCard}
                    onPress={() => {
                        triggerHaptic();
                        // Navigate to event detail
                    }}
                >
                    {/* Cover Image */}
                    {item.cover_image_url ? (
                        <Image
                            source={{ uri: item.cover_image_url }}
                            style={styles.eventCover}
                        />
                    ) : (
                        <LinearGradient
                            colors={["#6366f1", "#a855f7"]}
                            style={styles.eventCoverPlaceholder}
                        >
                            <Calendar size={40} color="#FFFFFF" />
                        </LinearGradient>
                    )}

                    <BlurView intensity={30} tint="dark" style={styles.eventContent}>
                        {/* Event Type Badge */}
                        <View style={styles.eventTypeBadge}>
                            {item.event_type === "virtual" ? (
                                <Video size={12} color="#a855f7" />
                            ) : item.event_type === "hybrid" ? (
                                <Globe size={12} color="#22c55e" />
                            ) : (
                                <MapPin size={12} color="#6366f1" />
                            )}
                            <ThemedText style={styles.eventTypeText}>
                                {item.event_type === "virtual" ? "Virtual" : item.event_type === "hybrid" ? "Hybrid" : "In Person"}
                            </ThemedText>
                        </View>

                        {/* Title */}
                        <ThemedText style={styles.eventTitle} numberOfLines={2}>
                            {item.title}
                        </ThemedText>

                        {/* Date & Time */}
                        <View style={styles.eventMeta}>
                            <View style={styles.eventMetaItem}>
                                <Calendar size={14} color="#6366f1" />
                                <ThemedText style={styles.eventMetaText}>
                                    {formatDate(item.start_date)}
                                </ThemedText>
                            </View>
                            <View style={styles.eventMetaItem}>
                                <Clock size={14} color="#a855f7" />
                                <ThemedText style={styles.eventMetaText}>
                                    {formatTime(item.start_date)}
                                </ThemedText>
                            </View>
                        </View>

                        {/* Location */}
                        {(item.venue_name || item.city) && (
                            <View style={styles.eventLocation}>
                                <MapPin size={14} color="#757575" />
                                <ThemedText style={styles.eventLocationText} numberOfLines={1}>
                                    {item.venue_name || item.city}
                                    {item.city && item.venue_name ? `, ${item.city}` : ""}
                                </ThemedText>
                            </View>
                        )}

                        {/* Footer */}
                        <View style={styles.eventFooter}>
                            {/* Attendees */}
                            <View style={styles.attendeesContainer}>
                                <Users size={14} color="#757575" />
                                <ThemedText style={styles.attendeesText}>
                                    {item.current_attendees || 0}
                                    {item.max_attendees ? ` / ${item.max_attendees}` : ""} attending
                                </ThemedText>
                            </View>

                            {/* Status */}
                            {isFull ? (
                                <View style={styles.fullBadge}>
                                    <ThemedText style={styles.fullText}>Full</ThemedText>
                                </View>
                            ) : (
                                <ChevronRight size={20} color="#6366f1" />
                            )}
                        </View>
                    </BlurView>
                </Pressable>
            </Animated.View>
        );
    };

    const renderEmpty = () => (
        <View style={styles.emptyContainer}>
            <Calendar size={64} color="#757575" />
            <ThemedText style={styles.emptyTitle}>
                {filter === "registered" ? "No Registrations" : "No Events"}
            </ThemedText>
            <ThemedText style={styles.emptyText}>
                {filter === "registered"
                    ? "You haven't registered for any events yet"
                    : "No events found. Check back later!"}
            </ThemedText>
        </View>
    );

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
                <ThemedText style={styles.headerTitle}>Events</ThemedText>
                <Pressable style={styles.addButton}>
                    <Plus size={24} color="#6366f1" />
                </Pressable>
            </Animated.View>

            {/* Filters */}
            <Animated.View entering={FadeInDown.delay(100)} style={styles.filtersContainer}>
                <Pressable
                    onPress={() => {
                        triggerHaptic();
                        setFilter("upcoming");
                    }}
                    style={[styles.filterTab, filter === "upcoming" && styles.filterTabActive]}
                >
                    <ThemedText
                        style={[
                            styles.filterTabText,
                            filter === "upcoming" && styles.filterTabTextActive,
                        ]}
                    >
                        Upcoming
                    </ThemedText>
                </Pressable>
                <Pressable
                    onPress={() => {
                        triggerHaptic();
                        setFilter("registered");
                    }}
                    style={[styles.filterTab, filter === "registered" && styles.filterTabActive]}
                >
                    <ThemedText
                        style={[
                            styles.filterTabText,
                            filter === "registered" && styles.filterTabTextActive,
                        ]}
                    >
                        Registered
                    </ThemedText>
                </Pressable>
                <Pressable
                    onPress={() => {
                        triggerHaptic();
                        setFilter("past");
                    }}
                    style={[styles.filterTab, filter === "past" && styles.filterTabActive]}
                >
                    <ThemedText
                        style={[
                            styles.filterTabText,
                            filter === "past" && styles.filterTabTextActive,
                        ]}
                    >
                        Past
                    </ThemedText>
                </Pressable>
            </Animated.View>

            {/* Events List */}
            <FlatList
                data={events}
                renderItem={renderEvent}
                keyExtractor={(item) => item.id}
                contentContainerStyle={[
                    styles.listContent,
                    events.length === 0 && styles.listContentEmpty,
                ]}
                ListEmptyComponent={!isLoading ? renderEmpty : null}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={onRefresh}
                        tintColor="#6366f1"
                    />
                }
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
    addButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        alignItems: "center",
        justifyContent: "center",
    },
    filtersContainer: {
        flexDirection: "row",
        paddingHorizontal: 16,
        marginBottom: 16,
        gap: 8,
    },
    filterTab: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 12,
        backgroundColor: "#1E1E1E",
        alignItems: "center",
    },
    filterTabActive: {
        backgroundColor: "#6366f1",
    },
    filterTabText: {
        fontSize: 14,
        fontWeight: "500",
        color: "#757575",
    },
    filterTabTextActive: {
        color: "#FFFFFF",
    },
    listContent: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },
    listContentEmpty: {
        flex: 1,
    },
    eventCard: {
        marginBottom: 16,
        borderRadius: 20,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "#252525",
    },
    eventCover: {
        width: "100%",
        height: 140,
    },
    eventCoverPlaceholder: {
        width: "100%",
        height: 140,
        alignItems: "center",
        justifyContent: "center",
    },
    eventContent: {
        padding: 16,
        backgroundColor: "rgba(25, 25, 25, 0.9)",
    },
    eventTypeBadge: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        gap: 4,
        marginBottom: 8,
    },
    eventTypeText: {
        fontSize: 11,
        color: "#6366f1",
        fontWeight: "500",
    },
    eventTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 10,
    },
    eventMeta: {
        flexDirection: "row",
        gap: 16,
        marginBottom: 8,
    },
    eventMetaItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    eventMetaText: {
        fontSize: 13,
        color: "#E0E0E0",
    },
    eventLocation: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        marginBottom: 12,
    },
    eventLocationText: {
        fontSize: 13,
        color: "#757575",
    },
    eventFooter: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: "#252525",
    },
    attendeesContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    attendeesText: {
        fontSize: 13,
        color: "#757575",
    },
    fullBadge: {
        backgroundColor: "rgba(239, 68, 68, 0.15)",
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    fullText: {
        fontSize: 12,
        color: "#ef4444",
        fontWeight: "500",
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
