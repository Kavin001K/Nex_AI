/**
 * NetworkTreeScreen.tsx
 * 
 * SCI-FI NETWORK VISUALIZATION V2
 * Premium features:
 * - Neon glow connection lines
 * - Pulsing radar rings around center
 * - Glassmorphism stats (collapsible)
 * - Color-coded node rings (no legend needed)
 * - Interactive nodes with popup tooltips
 * - Filter pills (Strong, Recent, All)
 * - Big Bang entry animation
 * - Breathing idle animations
 * - Path to connect visualization
 */

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    Dimensions,
    Platform,
    Image,
    ScrollView,
    Modal,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming,
    withRepeat,
    withSequence,
    withDelay,
    FadeIn,
    FadeInDown,
    FadeInUp,
    ZoomIn,
    SlideInUp,
    interpolate,
    Easing,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Users,
    GitBranch,
    Zap,
    Target,
    Info,
    MessageSquare,
    UserPlus,
    ChevronDown,
    ChevronUp,
    Filter,
    Sparkles,
    X,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Svg, {
    Line,
    Circle as SvgCircle,
    Defs,
    RadialGradient,
    Stop,
    LinearGradient as SvgLinearGradient,
} from "react-native-svg";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width, height } = Dimensions.get("window");
const CENTER_X = width / 2;
const CENTER_Y = (height - 280) / 2;

interface NetworkTreeScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface NetworkNode {
    id: string;
    full_name: string;
    avatar_url: string | null;
    headline?: string;
    professional_category: string;
    relationship_strength: number;
    depth: number;
    angle: number;
    x: number;
    y: number;
    parentId?: string;
}

interface NetworkStats {
    totalConnections: number;
    firstDegree: number;
    secondDegree: number;
    strongConnections: number;
    recentConnections: number;
}

type FilterType = "all" | "strong" | "recent" | "direct";

export default function NetworkTreeScreen({ navigation }: NetworkTreeScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();

    const [nodes, setNodes] = useState<NetworkNode[]>([]);
    const [stats, setStats] = useState<NetworkStats>({
        totalConnections: 0,
        firstDegree: 0,
        secondDegree: 0,
        strongConnections: 0,
        recentConnections: 0,
    });
    const [selectedNode, setSelectedNode] = useState<NetworkNode | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [myProfile, setMyProfile] = useState<any>(null);
    const [statsExpanded, setStatsExpanded] = useState(false);
    const [activeFilter, setActiveFilter] = useState<FilterType>("all");
    const [filteredNodes, setFilteredNodes] = useState<NetworkNode[]>([]);

    // Animation values
    const radarRing1 = useSharedValue(0);
    const radarRing2 = useSharedValue(0);
    const radarRing3 = useSharedValue(0);
    const breathingAnim = useSharedValue(1);
    const entryProgress = useSharedValue(0);

    useEffect(() => {
        fetchNetworkData();
        fetchMyProfile();
        startAnimations();

        const channel = supabase
            .channel('network-changes')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'connections',
                filter: `user_id=eq.${user?.id}`,
            }, () => fetchNetworkData())
            .subscribe();

        return () => { supabase.removeChannel(channel); };
    }, [user?.id]);

    useEffect(() => {
        filterNodes();
    }, [nodes, activeFilter]);

    const startAnimations = () => {
        // Radar pulse animations (staggered)
        radarRing1.value = withRepeat(
            withTiming(1, { duration: 3000, easing: Easing.out(Easing.ease) }),
            -1, false
        );
        setTimeout(() => {
            radarRing2.value = withRepeat(
                withTiming(1, { duration: 3000, easing: Easing.out(Easing.ease) }),
                -1, false
            );
        }, 1000);
        setTimeout(() => {
            radarRing3.value = withRepeat(
                withTiming(1, { duration: 3000, easing: Easing.out(Easing.ease) }),
                -1, false
            );
        }, 2000);

        // Breathing animation for idle nodes
        breathingAnim.value = withRepeat(
            withSequence(
                withTiming(1.05, { duration: 2000 }),
                withTiming(1, { duration: 2000 })
            ),
            -1, true
        );

        // Big Bang entry animation
        entryProgress.value = withDelay(300, withSpring(1, { damping: 12, stiffness: 80 }));
    };

    const filterNodes = () => {
        switch (activeFilter) {
            case "strong":
                setFilteredNodes(nodes.filter(n => n.relationship_strength >= 70));
                break;
            case "direct":
                setFilteredNodes(nodes.filter(n => n.depth === 1));
                break;
            case "recent":
                setFilteredNodes(nodes.slice(0, 10));
                break;
            default:
                setFilteredNodes(nodes);
        }
    };

    const fetchMyProfile = async () => {
        if (!user) return;
        const { data } = await supabase
            .from("profiles")
            .select("full_name, avatar_url, headline")
            .eq("id", user.id)
            .single();
        if (data) setMyProfile(data);
    };

    const fetchNetworkData = async () => {
        if (!user) return;

        try {
            const { data: connections, error } = await supabase
                .from("connections")
                .select("id, connected_user_id, relationship_strength, created_at")
                .eq("user_id", user.id)
                .order("created_at", { ascending: false });

            if (error) throw error;

            if (!connections || connections.length === 0) {
                setNodes([]);
                setStats({ totalConnections: 0, firstDegree: 0, secondDegree: 0, strongConnections: 0, recentConnections: 0 });
                setIsLoading(false);
                return;
            }

            const connectedUserIds = connections.map(c => c.connected_user_id);
            const { data: profiles } = await supabase
                .from("profiles")
                .select("id, full_name, avatar_url, headline, professional_category")
                .in("id", connectedUserIds);

            const profileMap = new Map();
            (profiles || []).forEach(p => profileMap.set(p.id, p));

            // Position first-degree nodes in expanding circle
            const firstDegreeNodes: NetworkNode[] = [];
            const numConnections = connections.length;

            connections.forEach((conn: any, index: number) => {
                const profile = profileMap.get(conn.connected_user_id);
                if (!profile) return;

                const angle = (2 * Math.PI * index) / numConnections - Math.PI / 2;
                const radius = 110;

                firstDegreeNodes.push({
                    id: profile.id,
                    full_name: profile.full_name || "Unknown",
                    avatar_url: profile.avatar_url,
                    headline: profile.headline,
                    professional_category: profile.professional_category || "other",
                    relationship_strength: conn.relationship_strength || 50,
                    depth: 1,
                    angle,
                    x: CENTER_X + radius * Math.cos(angle),
                    y: CENTER_Y + radius * Math.sin(angle),
                });
            });

            // Fetch second-degree connections
            const secondDegreeNodes: NetworkNode[] = [];
            if (connectedUserIds.length > 0) {
                const { data: secondDegree } = await supabase
                    .from("connections")
                    .select("connected_user_id, user_id, relationship_strength")
                    .in("user_id", connectedUserIds.slice(0, 8))
                    .neq("connected_user_id", user.id)
                    .limit(20);

                const existingIds = new Set([user.id, ...firstDegreeNodes.map(n => n.id)]);
                const secondDegreeIds = [...new Set(
                    (secondDegree || [])
                        .map(c => c.connected_user_id)
                        .filter(id => !existingIds.has(id))
                )];

                if (secondDegreeIds.length > 0) {
                    const { data: secondProfiles } = await supabase
                        .from("profiles")
                        .select("id, full_name, avatar_url, headline, professional_category")
                        .in("id", secondDegreeIds);

                    const secondProfileMap = new Map();
                    (secondProfiles || []).forEach(p => secondProfileMap.set(p.id, p));

                    (secondDegree || []).forEach((conn: any) => {
                        if (existingIds.has(conn.connected_user_id)) return;

                        const profile = secondProfileMap.get(conn.connected_user_id);
                        if (!profile) return;

                        const parentNode = firstDegreeNodes.find(n => n.id === conn.user_id);
                        if (!parentNode) return;

                        const baseAngle = parentNode.angle;
                        const spread = 0.3;
                        const angle = baseAngle + (Math.random() - 0.5) * spread;
                        const radius = 180;

                        secondDegreeNodes.push({
                            id: profile.id,
                            full_name: profile.full_name || "Unknown",
                            avatar_url: profile.avatar_url,
                            headline: profile.headline,
                            professional_category: profile.professional_category || "other",
                            relationship_strength: conn.relationship_strength || 30,
                            depth: 2,
                            angle,
                            x: CENTER_X + radius * Math.cos(angle),
                            y: CENTER_Y + radius * Math.sin(angle),
                            parentId: parentNode.id,
                        });

                        existingIds.add(profile.id);
                    });
                }
            }

            const allNodes = [...firstDegreeNodes, ...secondDegreeNodes];
            setNodes(allNodes);

            const strong = firstDegreeNodes.filter(n => n.relationship_strength >= 70).length;
            const recent = firstDegreeNodes.slice(0, 5).length;
            setStats({
                totalConnections: allNodes.length,
                firstDegree: firstDegreeNodes.length,
                secondDegree: secondDegreeNodes.length,
                strongConnections: strong,
                recentConnections: recent,
            });

        } catch (e) {
            console.log("Error fetching network:", e);
        } finally {
            setIsLoading(false);
        }
    };

    const triggerHaptic = (type: "light" | "medium" = "light") => {
        if (Platform.OS === "web") return;
        try {
            if (type === "medium") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const handleNodePress = (node: NetworkNode) => {
        triggerHaptic("medium");
        setSelectedNode(node);
    };

    // Node ring color based on relationship strength
    const getNodeRingColor = (node: NetworkNode): string => {
        if (node.depth === 2) return "#6b7280"; // Grey for extended
        if (node.relationship_strength >= 70) return "#22c55e"; // Green for strong
        if (node.relationship_strength >= 40) return "#6366f1"; // Purple for connected
        return "#f59e0b"; // Orange for new
    };

    const getNodeGlowColor = (node: NetworkNode): string => {
        const color = getNodeRingColor(node);
        return color + "60"; // Add transparency for glow
    };

    const getNodeSize = (depth: number) => depth === 1 ? 44 : 32;

    // Animated styles
    const radarStyle1 = useAnimatedStyle(() => ({
        opacity: interpolate(radarRing1.value, [0, 1], [0.6, 0]),
        transform: [{ scale: interpolate(radarRing1.value, [0, 1], [1, 2.5]) }],
    }));

    const radarStyle2 = useAnimatedStyle(() => ({
        opacity: interpolate(radarRing2.value, [0, 1], [0.5, 0]),
        transform: [{ scale: interpolate(radarRing2.value, [0, 1], [1, 2.5]) }],
    }));

    const radarStyle3 = useAnimatedStyle(() => ({
        opacity: interpolate(radarRing3.value, [0, 1], [0.4, 0]),
        transform: [{ scale: interpolate(radarRing3.value, [0, 1], [1, 2.5]) }],
    }));

    const breathingStyle = useAnimatedStyle(() => ({
        transform: [{ scale: breathingAnim.value }],
    }));

    const entryStyle = useAnimatedStyle(() => ({
        opacity: entryProgress.value,
        transform: [{ scale: entryProgress.value }],
    }));

    // Filter Pills
    const renderFilters = () => (
        <Animated.View entering={FadeInDown.delay(100)} style={styles.filterContainer}>
            {[
                { key: "all", label: "All", icon: Users },
                { key: "strong", label: "Strong", icon: Zap },
                { key: "direct", label: "Direct", icon: Target },
            ].map(({ key, label, icon: Icon }) => (
                <Pressable
                    key={key}
                    style={[styles.filterPill, activeFilter === key && styles.filterPillActive]}
                    onPress={() => { triggerHaptic(); setActiveFilter(key as FilterType); }}
                >
                    <Icon size={14} color={activeFilter === key ? "#FFFFFF" : "#9ca3af"} />
                    <ThemedText style={[styles.filterPillText, activeFilter === key && styles.filterPillTextActive]}>
                        {label}
                    </ThemedText>
                </Pressable>
            ))}
        </Animated.View>
    );

    // Stats Card (collapsible glassmorphism)
    const renderStats = () => (
        <Animated.View entering={FadeInDown.delay(200)} style={styles.statsContainer}>
            <Pressable onPress={() => setStatsExpanded(!statsExpanded)}>
                <BlurView intensity={40} tint="dark" style={styles.statsBlur}>
                    <View style={styles.statsHeader}>
                        <View style={styles.statsHeaderLeft}>
                            <Sparkles size={18} color="#a855f7" />
                            <ThemedText style={styles.statsTitle}>Network Stats</ThemedText>
                        </View>
                        <View style={styles.statsHeaderRight}>
                            <ThemedText style={styles.statsTotalValue}>{stats.totalConnections}</ThemedText>
                            {statsExpanded ? (
                                <ChevronUp size={20} color="#9ca3af" />
                            ) : (
                                <ChevronDown size={20} color="#9ca3af" />
                            )}
                        </View>
                    </View>

                    {statsExpanded && (
                        <Animated.View entering={FadeIn.duration(200)} style={styles.statsGrid}>
                            <View style={styles.statItem}>
                                <View style={[styles.statIcon, { backgroundColor: "rgba(99, 102, 241, 0.2)" }]}>
                                    <Users size={16} color="#6366f1" />
                                </View>
                                <ThemedText style={styles.statValue}>{stats.firstDegree}</ThemedText>
                                <ThemedText style={styles.statLabel}>Direct</ThemedText>
                            </View>

                            <View style={styles.statItem}>
                                <View style={[styles.statIcon, { backgroundColor: "rgba(168, 85, 247, 0.2)" }]}>
                                    <GitBranch size={16} color="#a855f7" />
                                </View>
                                <ThemedText style={styles.statValue}>{stats.secondDegree}</ThemedText>
                                <ThemedText style={styles.statLabel}>Extended</ThemedText>
                            </View>

                            <View style={styles.statItem}>
                                <View style={[styles.statIcon, { backgroundColor: "rgba(34, 197, 94, 0.2)" }]}>
                                    <Zap size={16} color="#22c55e" />
                                </View>
                                <ThemedText style={styles.statValue}>{stats.strongConnections}</ThemedText>
                                <ThemedText style={styles.statLabel}>Strong</ThemedText>
                            </View>
                        </Animated.View>
                    )}
                </BlurView>
            </Pressable>
        </Animated.View>
    );

    // Network Graph with neon glow
    const renderNetworkGraph = () => (
        <View style={styles.graphContainer}>
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                showsHorizontalScrollIndicator={false}
                maximumZoomScale={2.5}
                minimumZoomScale={0.7}
                bouncesZoom={true}
                centerContent={true}
            >
                {/* SVG Background - Orbit rings and connections */}
                <Svg width={width} height={height - 320} style={StyleSheet.absoluteFill}>
                    <Defs>
                        <RadialGradient id="centerGlow" cx="50%" cy="50%" r="50%">
                            <Stop offset="0%" stopColor="#6366f1" stopOpacity="0.4" />
                            <Stop offset="70%" stopColor="#6366f1" stopOpacity="0.1" />
                            <Stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
                        </RadialGradient>
                        <SvgLinearGradient id="lineGradient" x1="0" y1="0" x2="1" y2="0">
                            <Stop offset="0%" stopColor="#6366f1" stopOpacity="0.8" />
                            <Stop offset="100%" stopColor="#a855f7" stopOpacity="0.4" />
                        </SvgLinearGradient>
                    </Defs>

                    {/* Orbit rings with glow */}
                    <SvgCircle cx={CENTER_X} cy={CENTER_Y} r={90} stroke="rgba(99, 102, 241, 0.15)" strokeWidth={1} fill="none" />
                    <SvgCircle cx={CENTER_X} cy={CENTER_Y} r={160} stroke="rgba(168, 85, 247, 0.1)" strokeWidth={1} fill="none" />

                    {/* Connection lines with neon glow */}
                    {filteredNodes.map((node) => {
                        const color = getNodeRingColor(node);
                        const isFirstDegree = node.depth === 1;
                        return (
                            <Line
                                key={`line-${node.id}`}
                                x1={node.parentId ? filteredNodes.find(n => n.id === node.parentId)?.x || CENTER_X : CENTER_X}
                                y1={node.parentId ? filteredNodes.find(n => n.id === node.parentId)?.y || CENTER_Y : CENTER_Y}
                                x2={node.x}
                                y2={node.y}
                                stroke={color}
                                strokeWidth={isFirstDegree ? 2.5 : 1.5}
                                strokeOpacity={isFirstDegree ? 0.7 : 0.4}
                            />
                        );
                    })}

                    {/* Center glow */}
                    <SvgCircle cx={CENTER_X} cy={CENTER_Y} r={70} fill="url(#centerGlow)" />
                </Svg>

                {/* Radar pulse rings */}
                <View style={[styles.radarCenter, { left: CENTER_X - 40, top: CENTER_Y - 40 }]}>
                    <Animated.View style={[styles.radarRing, radarStyle1]} />
                    <Animated.View style={[styles.radarRing, radarStyle2]} />
                    <Animated.View style={[styles.radarRing, radarStyle3]} />
                </View>

                {/* Center node (You) */}
                <Animated.View
                    style={[
                        styles.centerNode,
                        { left: CENTER_X - 35, top: CENTER_Y - 35 },
                        breathingStyle,
                    ]}
                >
                    <View style={styles.centerNodeGlow} />
                    {myProfile?.avatar_url ? (
                        <Image source={{ uri: myProfile.avatar_url }} style={styles.centerNodeAvatar} />
                    ) : (
                        <LinearGradient colors={["#6366f1", "#a855f7"]} style={styles.centerNodeGradient}>
                            <ThemedText style={styles.centerNodeText}>
                                {myProfile?.full_name?.charAt(0) || "Y"}
                            </ThemedText>
                        </LinearGradient>
                    )}
                    <View style={styles.centerNodeLabel}>
                        <ThemedText style={styles.centerNodeLabelText}>You</ThemedText>
                    </View>
                </Animated.View>

                {/* Network nodes with Big Bang entry */}
                <Animated.View style={entryStyle}>
                    {filteredNodes.map((node, index) => {
                        const size = getNodeSize(node.depth);
                        const ringColor = getNodeRingColor(node);

                        return (
                            <Animated.View
                                key={node.id}
                                entering={ZoomIn.delay(50 + index * 20).duration(300)}
                                style={[
                                    styles.networkNode,
                                    {
                                        left: node.x - size / 2,
                                        top: node.y - size / 2,
                                        width: size,
                                        height: size,
                                        borderRadius: size / 2,
                                        borderColor: ringColor,
                                        shadowColor: ringColor,
                                    },
                                ]}
                            >
                                <Pressable onPress={() => handleNodePress(node)} style={styles.nodeButton}>
                                    {node.avatar_url ? (
                                        <Image
                                            source={{ uri: node.avatar_url }}
                                            style={[styles.nodeAvatar, { width: size - 4, height: size - 4, borderRadius: (size - 4) / 2 }]}
                                        />
                                    ) : (
                                        <View style={[styles.nodeAvatarPlaceholder, { width: size - 4, height: size - 4, borderRadius: (size - 4) / 2, backgroundColor: ringColor }]}>
                                            <ThemedText style={[styles.nodeInitial, { fontSize: node.depth === 1 ? 16 : 12 }]}>
                                                {node.full_name.charAt(0)}
                                            </ThemedText>
                                        </View>
                                    )}
                                </Pressable>
                            </Animated.View>
                        );
                    })}
                </Animated.View>
            </ScrollView>
        </View>
    );

    // Selected Node Popup
    const renderSelectedNode = () => {
        if (!selectedNode) return null;

        const ringColor = getNodeRingColor(selectedNode);

        return (
            <Modal visible={!!selectedNode} transparent animationType="fade" onRequestClose={() => setSelectedNode(null)}>
                <Pressable style={styles.modalOverlay} onPress={() => setSelectedNode(null)}>
                    <Animated.View entering={SlideInUp.duration(300)} style={styles.selectedNodeContainer}>
                        <BlurView intensity={60} tint="dark" style={styles.selectedNodeCard}>
                            <Pressable style={styles.selectedNodeClose} onPress={() => setSelectedNode(null)}>
                                <X size={20} color="#9ca3af" />
                            </Pressable>

                            <View style={[styles.selectedNodeAvatarRing, { borderColor: ringColor }]}>
                                {selectedNode.avatar_url ? (
                                    <Image source={{ uri: selectedNode.avatar_url }} style={styles.selectedNodeAvatar} />
                                ) : (
                                    <View style={[styles.selectedNodeAvatarPlaceholder, { backgroundColor: ringColor }]}>
                                        <ThemedText style={styles.selectedNodeInitial}>{selectedNode.full_name.charAt(0)}</ThemedText>
                                    </View>
                                )}
                            </View>

                            <ThemedText style={styles.selectedNodeName}>{selectedNode.full_name}</ThemedText>
                            {selectedNode.headline && (
                                <ThemedText style={styles.selectedNodeHeadline} numberOfLines={2}>
                                    {selectedNode.headline}
                                </ThemedText>
                            )}

                            <View style={styles.selectedNodeMeta}>
                                <View style={[styles.selectedNodeTag, { backgroundColor: ringColor + "20", borderColor: ringColor }]}>
                                    <ThemedText style={[styles.selectedNodeTagText, { color: ringColor }]}>
                                        {selectedNode.depth === 1 ? "Direct" : "Extended"}
                                    </ThemedText>
                                </View>
                                <View style={[styles.selectedNodeStrength, { backgroundColor: ringColor + "20" }]}>
                                    <Zap size={12} color={ringColor} />
                                    <ThemedText style={[styles.selectedNodeStrengthText, { color: ringColor }]}>
                                        {selectedNode.relationship_strength}%
                                    </ThemedText>
                                </View>
                            </View>

                            <View style={styles.selectedNodeActions}>
                                <Pressable
                                    style={styles.actionButton}
                                    onPress={() => {
                                        triggerHaptic();
                                        setSelectedNode(null);
                                        navigation.navigate("ConnectionDetail", { id: selectedNode.id });
                                    }}
                                >
                                    <LinearGradient colors={["#6366f1", "#8b5cf6"]} style={styles.actionButtonGradient}>
                                        <Users size={18} color="#FFFFFF" />
                                        <ThemedText style={styles.actionButtonText}>View Profile</ThemedText>
                                    </LinearGradient>
                                </Pressable>

                                <Pressable
                                    style={styles.actionButtonSecondary}
                                    onPress={() => {
                                        triggerHaptic();
                                        setSelectedNode(null);
                                        // Navigate to chat - need to find or create chat
                                    }}
                                >
                                    <MessageSquare size={18} color="#6366f1" />
                                    <ThemedText style={styles.actionButtonSecondaryText}>Message</ThemedText>
                                </Pressable>
                            </View>
                        </BlurView>
                    </Animated.View>
                </Pressable>
            </Modal>
        );
    };

    // Empty State
    const renderEmptyState = () => (
        <Animated.View entering={FadeIn.delay(300)} style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
                <GitBranch size={48} color="#6366f1" />
            </View>
            <ThemedText style={styles.emptyTitle}>Build Your Network</ThemedText>
            <ThemedText style={styles.emptyText}>
                Connect with people to see your network grow
            </ThemedText>
            <Pressable onPress={() => navigation.navigate("Scanner")} style={styles.scanButton}>
                <LinearGradient colors={["#6366f1", "#a855f7"]} style={styles.scanButtonGradient}>
                    <ThemedText style={styles.scanButtonText}>Start Scanning</ThemedText>
                </LinearGradient>
            </Pressable>
        </Animated.View>
    );

    return (
        <View style={styles.container}>
            <LinearGradient colors={["#0a0a14", "#050508", "#020204"]} style={StyleSheet.absoluteFill} />

            {/* Header */}
            <Animated.View entering={FadeIn} style={[styles.header, { paddingTop: insets.top + 8 }]}>
                <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
                    <ArrowLeft size={22} color="#FFFFFF" />
                </Pressable>
                <ThemedText style={styles.headerTitle}>Network Map</ThemedText>
                <Pressable style={styles.infoButton}>
                    <Info size={22} color="#9ca3af" />
                </Pressable>
            </Animated.View>

            {/* Filters */}
            {renderFilters()}

            {/* Stats */}
            {renderStats()}

            {/* Network Graph */}
            {!isLoading && nodes.length > 0 ? renderNetworkGraph() : null}

            {/* Empty State */}
            {!isLoading && nodes.length === 0 && renderEmptyState()}

            {/* Selected Node Modal */}
            {renderSelectedNode()}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#020204" },

    // Header
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingBottom: 12,
    },
    backButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: { fontSize: 18, fontWeight: "700", color: "#FFFFFF" },
    infoButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
    },

    // Filters
    filterContainer: {
        flexDirection: "row",
        paddingHorizontal: 16,
        marginBottom: 12,
        gap: 10,
    },
    filterPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: "rgba(255, 255, 255, 0.06)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    filterPillActive: {
        backgroundColor: "rgba(99, 102, 241, 0.2)",
        borderColor: "#6366f1",
    },
    filterPillText: { fontSize: 13, fontWeight: "500", color: "#9ca3af" },
    filterPillTextActive: { color: "#FFFFFF" },

    // Stats
    statsContainer: { paddingHorizontal: 16, marginBottom: 16 },
    statsBlur: {
        borderRadius: 16,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(168, 85, 247, 0.2)",
    },
    statsHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: 14,
    },
    statsHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
    statsTitle: { fontSize: 15, fontWeight: "600", color: "#FFFFFF" },
    statsHeaderRight: { flexDirection: "row", alignItems: "center", gap: 8 },
    statsTotalValue: { fontSize: 20, fontWeight: "700", color: "#a855f7" },
    statsGrid: {
        flexDirection: "row",
        paddingHorizontal: 14,
        paddingBottom: 14,
        borderTopWidth: 1,
        borderTopColor: "rgba(255, 255, 255, 0.06)",
        paddingTop: 14,
    },
    statItem: { flex: 1, alignItems: "center" },
    statIcon: {
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 8,
    },
    statValue: { fontSize: 20, fontWeight: "700", color: "#FFFFFF" },
    statLabel: { fontSize: 11, color: "#6b7280", marginTop: 2 },

    // Graph
    graphContainer: { flex: 1, position: "relative" },
    scrollContent: {
        flexGrow: 1,
        minWidth: width,
        minHeight: height - 320,
    },

    // Radar
    radarCenter: { position: "absolute", width: 80, height: 80, alignItems: "center", justifyContent: "center" },
    radarRing: {
        position: "absolute",
        width: 80,
        height: 80,
        borderRadius: 40,
        borderWidth: 2,
        borderColor: "#6366f1",
    },

    // Center Node
    centerNode: {
        position: "absolute",
        width: 70,
        height: 70,
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10,
    },
    centerNodeGlow: {
        position: "absolute",
        width: 90,
        height: 90,
        borderRadius: 45,
        backgroundColor: "rgba(99, 102, 241, 0.25)",
    },
    centerNodeGradient: {
        width: 70,
        height: 70,
        borderRadius: 35,
        alignItems: "center",
        justifyContent: "center",
    },
    centerNodeText: { fontSize: 24, fontWeight: "700", color: "#FFFFFF" },
    centerNodeAvatar: {
        width: 70,
        height: 70,
        borderRadius: 35,
        borderWidth: 3,
        borderColor: "#6366f1",
    },
    centerNodeLabel: {
        position: "absolute",
        bottom: -20,
        backgroundColor: "rgba(99, 102, 241, 0.8)",
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 10,
    },
    centerNodeLabelText: { fontSize: 10, fontWeight: "600", color: "#FFFFFF" },

    // Network Nodes
    networkNode: {
        position: "absolute",
        borderWidth: 2,
        backgroundColor: "#0a0a14",
        overflow: "hidden",
        zIndex: 5,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.6,
        shadowRadius: 8,
        elevation: 6,
    },
    nodeButton: { flex: 1, alignItems: "center", justifyContent: "center" },
    nodeAvatar: { resizeMode: "cover" },
    nodeAvatarPlaceholder: { alignItems: "center", justifyContent: "center" },
    nodeInitial: { fontWeight: "700", color: "#FFFFFF" },

    // Modal
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.7)",
        justifyContent: "center",
        alignItems: "center",
    },
    selectedNodeContainer: {
        width: width - 48,
        maxWidth: 360,
    },
    selectedNodeCard: {
        borderRadius: 24,
        padding: 24,
        alignItems: "center",
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.3)",
    },
    selectedNodeClose: {
        position: "absolute",
        top: 16,
        right: 16,
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        alignItems: "center",
        justifyContent: "center",
    },
    selectedNodeAvatarRing: {
        width: 88,
        height: 88,
        borderRadius: 44,
        borderWidth: 3,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 16,
    },
    selectedNodeAvatar: { width: 80, height: 80, borderRadius: 40 },
    selectedNodeAvatarPlaceholder: {
        width: 80,
        height: 80,
        borderRadius: 40,
        alignItems: "center",
        justifyContent: "center",
    },
    selectedNodeInitial: { fontSize: 28, fontWeight: "700", color: "#FFFFFF" },
    selectedNodeName: { fontSize: 20, fontWeight: "700", color: "#FFFFFF", textAlign: "center" },
    selectedNodeHeadline: {
        fontSize: 14,
        color: "#9ca3af",
        textAlign: "center",
        marginTop: 6,
        paddingHorizontal: 16,
    },
    selectedNodeMeta: {
        flexDirection: "row",
        gap: 10,
        marginTop: 16,
        marginBottom: 20,
    },
    selectedNodeTag: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        borderWidth: 1,
    },
    selectedNodeTagText: { fontSize: 12, fontWeight: "600" },
    selectedNodeStrength: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
    },
    selectedNodeStrengthText: { fontSize: 12, fontWeight: "700" },
    selectedNodeActions: { flexDirection: "row", gap: 12, width: "100%" },
    actionButton: { flex: 1, borderRadius: 14, overflow: "hidden" },
    actionButtonGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 14,
    },
    actionButtonText: { fontSize: 14, fontWeight: "600", color: "#FFFFFF" },
    actionButtonSecondary: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 14,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.4)",
        backgroundColor: "rgba(99, 102, 241, 0.1)",
    },
    actionButtonSecondaryText: { fontSize: 14, fontWeight: "600", color: "#6366f1" },

    // Empty State
    emptyContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 40,
    },
    emptyIconContainer: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 24,
    },
    emptyTitle: { fontSize: 22, fontWeight: "700", color: "#FFFFFF", marginBottom: 8 },
    emptyText: { fontSize: 15, color: "#6b7280", textAlign: "center", lineHeight: 22 },
    scanButton: { marginTop: 24, borderRadius: 16, overflow: "hidden" },
    scanButtonGradient: { paddingVertical: 16, paddingHorizontal: 40 },
    scanButtonText: { fontSize: 16, fontWeight: "600", color: "#FFFFFF" },
});
