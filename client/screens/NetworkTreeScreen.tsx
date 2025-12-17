import React, { useState, useEffect, useCallback, useRef } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    Dimensions,
    Platform,
    Image,
    ScrollView,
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
    FadeIn,
    FadeInDown,
    ZoomIn,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Users,
    GitBranch,
    Circle,
    Zap,
    Target,
    Layers,
    Info,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Svg, { Line, Circle as SvgCircle, G, Defs, RadialGradient, Stop } from "react-native-svg";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width, height } = Dimensions.get("window");
const CENTER_X = width / 2;
const CENTER_Y = (height - 200) / 2;

interface NetworkTreeScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface NetworkNode {
    id: string;
    full_name: string;
    avatar_url: string | null;
    professional_category: string;
    relationship_strength: number;
    depth: number; // 1 = direct connection, 2 = 2nd degree, 3 = 3rd degree
    angle: number;
    x: number;
    y: number;
}

interface NetworkStats {
    totalConnections: number;
    firstDegree: number;
    secondDegree: number;
    thirdDegree: number;
    strongConnections: number;
    recentConnections: number;
}

export default function NetworkTreeScreen({
    navigation,
}: NetworkTreeScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();

    const [nodes, setNodes] = useState<NetworkNode[]>([]);
    const [stats, setStats] = useState<NetworkStats>({
        totalConnections: 0,
        firstDegree: 0,
        secondDegree: 0,
        thirdDegree: 0,
        strongConnections: 0,
        recentConnections: 0,
    });
    const [selectedNode, setSelectedNode] = useState<NetworkNode | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [viewMode, setViewMode] = useState<"radial" | "tree">("radial");
    const [myProfile, setMyProfile] = useState<any>(null);

    const pulseAnimation = useSharedValue(1);

    useEffect(() => {
        fetchNetworkData();
        fetchMyProfile();

        // Subscribe to real-time connection changes
        const channel = supabase
            .channel('network-changes')
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'connections',
                    filter: `user_id=eq.${user?.id}`,
                },
                () => {
                    // Refresh network when connections change
                    fetchNetworkData();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [user?.id]);

    // Optimized pulse animation using withRepeat (runs on UI thread, no memory leak)
    useEffect(() => {
        pulseAnimation.value = withRepeat(
            withSequence(
                withSpring(1.1, { damping: 3 }),
                withSpring(1.0, { damping: 3 })
            ),
            -1, // Infinite repeat
            true // Reverse
        );
    }, []);

    const fetchMyProfile = async () => {
        if (!user) return;
        const { data } = await supabase
            .from("profiles")
            .select("full_name, avatar_url")
            .eq("id", user.id)
            .single();
        if (data) setMyProfile(data);
    };

    const fetchNetworkData = async () => {
        if (!user) return;

        try {
            // Fetch first-degree connections
            const { data: connections, error } = await supabase
                .from("connections")
                .select("id, connected_user_id, relationship_strength")
                .eq("user_id", user.id);

            if (error) throw error;

            if (!connections || connections.length === 0) {
                setNodes([]);
                setStats({
                    totalConnections: 0,
                    firstDegree: 0,
                    secondDegree: 0,
                    thirdDegree: 0,
                    strongConnections: 0,
                    recentConnections: 0,
                });
                setIsLoading(false);
                return;
            }

            // Get all connected user IDs
            const connectedUserIds = connections.map(c => c.connected_user_id);

            // Fetch profiles for all connected users
            const { data: profiles } = await supabase
                .from("profiles")
                .select("id, full_name, avatar_url, professional_category")
                .in("id", connectedUserIds);

            // Create a map for quick lookup
            const profileMap = new Map();
            (profiles || []).forEach(p => profileMap.set(p.id, p));

            // Position first-degree connections in a circle (star system)
            const firstDegreeNodes: NetworkNode[] = [];
            const numConnections = connections.length;

            connections.forEach((conn: any, index: number) => {
                const profile = profileMap.get(conn.connected_user_id);
                if (!profile) return;

                // Distribute evenly around the center like a star system
                const angle = (2 * Math.PI * index) / numConnections - Math.PI / 2; // Start from top
                const radius = 120; // Distance from center

                firstDegreeNodes.push({
                    id: profile.id,
                    full_name: profile.full_name || "Unknown",
                    avatar_url: profile.avatar_url,
                    professional_category: profile.professional_category || "other",
                    relationship_strength: conn.relationship_strength || 50,
                    depth: 1,
                    angle,
                    x: CENTER_X + radius * Math.cos(angle),
                    y: CENTER_Y + radius * Math.sin(angle),
                });
            });

            // Fetch second-degree connections (connections of connections)
            const secondDegreeNodes: NetworkNode[] = [];

            if (connectedUserIds.length > 0) {
                const { data: secondDegree } = await supabase
                    .from("connections")
                    .select("connected_user_id, user_id, relationship_strength")
                    .in("user_id", connectedUserIds.slice(0, 10)) // Limit for performance
                    .neq("connected_user_id", user.id)
                    .limit(30);

                // Get unique second-degree IDs
                const existingIds = new Set([user.id, ...firstDegreeNodes.map(n => n.id)]);
                const secondDegreeIds = [...new Set(
                    (secondDegree || [])
                        .map(c => c.connected_user_id)
                        .filter(id => !existingIds.has(id))
                )];

                if (secondDegreeIds.length > 0) {
                    const { data: secondProfiles } = await supabase
                        .from("profiles")
                        .select("id, full_name, avatar_url, professional_category")
                        .in("id", secondDegreeIds);

                    const secondProfileMap = new Map();
                    (secondProfiles || []).forEach(p => secondProfileMap.set(p.id, p));

                    (secondDegree || []).forEach((conn: any, index: number) => {
                        if (existingIds.has(conn.connected_user_id)) return;

                        const profile = secondProfileMap.get(conn.connected_user_id);
                        if (!profile) return;

                        // Find parent node
                        const parentNode = firstDegreeNodes.find(n => n.id === conn.user_id);
                        if (!parentNode) return;

                        const baseAngle = parentNode.angle;
                        const spread = 0.4;
                        const angle = baseAngle + (Math.random() - 0.5) * spread;
                        const radius = 200; // Outer orbit

                        secondDegreeNodes.push({
                            id: profile.id,
                            full_name: profile.full_name || "Unknown",
                            avatar_url: profile.avatar_url,
                            professional_category: profile.professional_category || "other",
                            relationship_strength: conn.relationship_strength || 30,
                            depth: 2,
                            angle,
                            x: CENTER_X + radius * Math.cos(angle),
                            y: CENTER_Y + radius * Math.sin(angle),
                        });

                        existingIds.add(profile.id);
                    });
                }
            }

            const allNodes = [...firstDegreeNodes, ...secondDegreeNodes];
            setNodes(allNodes);

            // Calculate stats
            const strong = firstDegreeNodes.filter(n => n.relationship_strength >= 70).length;
            setStats({
                totalConnections: allNodes.length,
                firstDegree: firstDegreeNodes.length,
                secondDegree: secondDegreeNodes.length,
                thirdDegree: 0,
                strongConnections: strong,
                recentConnections: Math.min(5, firstDegreeNodes.length),
            });

        } catch (e) {
            console.log("Error fetching network:", e);
        } finally {
            setIsLoading(false);
        }
    };

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const handleNodePress = (node: NetworkNode) => {
        triggerHaptic();
        setSelectedNode(node);
    };

    const getNodeColor = (node: NetworkNode) => {
        if (node.depth === 1) {
            if (node.relationship_strength >= 70) return "#22c55e";
            if (node.relationship_strength >= 40) return "#6366f1";
            return "#f59e0b";
        }
        return "#757575";
    };

    const getNodeSize = (depth: number) => {
        switch (depth) {
            case 1: return 40;
            case 2: return 28;
            case 3: return 20;
            default: return 20;
        }
    };

    const centerPulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: pulseAnimation.value }],
    }));

    const renderStats = () => (
        <Animated.View entering={FadeInDown.delay(200)} style={styles.statsContainer}>
            <BlurView intensity={30} tint="dark" style={styles.statsBlur}>
                <View style={styles.statsGrid}>
                    <View style={styles.statItem}>
                        <View style={[styles.statIcon, { backgroundColor: "rgba(99, 102, 241, 0.15)" }]}>
                            <Users size={16} color="#6366f1" />
                        </View>
                        <ThemedText style={styles.statValue}>{stats.firstDegree}</ThemedText>
                        <ThemedText style={styles.statLabel}>Direct</ThemedText>
                    </View>

                    <View style={styles.statItem}>
                        <View style={[styles.statIcon, { backgroundColor: "rgba(168, 85, 247, 0.15)" }]}>
                            <GitBranch size={16} color="#a855f7" />
                        </View>
                        <ThemedText style={styles.statValue}>{stats.secondDegree}</ThemedText>
                        <ThemedText style={styles.statLabel}>Extended</ThemedText>
                    </View>

                    <View style={styles.statItem}>
                        <View style={[styles.statIcon, { backgroundColor: "rgba(34, 197, 94, 0.15)" }]}>
                            <Zap size={16} color="#22c55e" />
                        </View>
                        <ThemedText style={styles.statValue}>{stats.strongConnections}</ThemedText>
                        <ThemedText style={styles.statLabel}>Strong</ThemedText>
                    </View>

                    <View style={styles.statItem}>
                        <View style={[styles.statIcon, { backgroundColor: "rgba(245, 158, 11, 0.15)" }]}>
                            <Target size={16} color="#f59e0b" />
                        </View>
                        <ThemedText style={styles.statValue}>{stats.totalConnections}</ThemedText>
                        <ThemedText style={styles.statLabel}>Total</ThemedText>
                    </View>
                </View>
            </BlurView>
        </Animated.View>
    );

    const renderLegend = () => (
        <View style={styles.legend}>
            <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: "#22c55e" }]} />
                <ThemedText style={styles.legendText}>Strong (70%+)</ThemedText>
            </View>
            <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: "#6366f1" }]} />
                <ThemedText style={styles.legendText}>Connected (40%+)</ThemedText>
            </View>
            <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: "#f59e0b" }]} />
                <ThemedText style={styles.legendText}>New (&lt;40%)</ThemedText>
            </View>
            <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: "#757575" }]} />
                <ThemedText style={styles.legendText}>Extended</ThemedText>
            </View>
        </View>
    );

    const renderNetworkGraph = () => (
        <View style={styles.graphContainer}>
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                showsHorizontalScrollIndicator={false}
                maximumZoomScale={2.5}
                minimumZoomScale={0.8}
                bouncesZoom={true}
                centerContent={true}
            >
                {/* Background orbits */}
                <Svg width={width} height={height - 300} style={StyleSheet.absoluteFill}>
                    <Defs>
                        <RadialGradient id="centerGlow" cx="50%" cy="50%" r="50%">
                            <Stop offset="0%" stopColor="#6366f1" stopOpacity="0.3" />
                            <Stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
                        </RadialGradient>
                    </Defs>

                    {/* Orbit rings */}
                    <SvgCircle
                        cx={CENTER_X}
                        cy={CENTER_Y}
                        r={100}
                        stroke="rgba(99, 102, 241, 0.2)"
                        strokeWidth={1}
                        fill="none"
                        strokeDasharray="5,5"
                    />
                    <SvgCircle
                        cx={CENTER_X}
                        cy={CENTER_Y}
                        r={180}
                        stroke="rgba(168, 85, 247, 0.1)"
                        strokeWidth={1}
                        fill="none"
                        strokeDasharray="5,5"
                    />

                    {/* Connection lines */}
                    {nodes.map((node) => (
                        <Line
                            key={`line-${node.id}`}
                            x1={CENTER_X}
                            y1={CENTER_Y}
                            x2={node.x}
                            y2={node.y}
                            stroke={getNodeColor(node)}
                            strokeWidth={node.depth === 1 ? 2 : 1}
                            strokeOpacity={node.depth === 1 ? 0.6 : 0.3}
                        />
                    ))}

                    {/* Center glow */}
                    <SvgCircle
                        cx={CENTER_X}
                        cy={CENTER_Y}
                        r={60}
                        fill="url(#centerGlow)"
                    />
                </Svg>

                {/* Center node (You) */}
                <Animated.View
                    style={[
                        styles.centerNode,
                        { left: CENTER_X - 35, top: CENTER_Y - 35 },
                        centerPulseStyle,
                    ]}
                >
                    {myProfile?.avatar_url ? (
                        <Image
                            source={{ uri: myProfile.avatar_url }}
                            style={styles.centerNodeAvatar}
                        />
                    ) : (
                        <LinearGradient
                            colors={["#6366f1", "#a855f7"]}
                            style={styles.centerNodeGradient}
                        >
                            <ThemedText style={styles.centerNodeText}>
                                {myProfile?.full_name?.charAt(0) || "You"}
                            </ThemedText>
                        </LinearGradient>
                    )}
                </Animated.View>

                {/* Network nodes */}
                {nodes.map((node, index) => (
                    <Animated.View
                        key={node.id}
                        entering={ZoomIn.delay(100 + index * 30)}
                        style={[
                            styles.networkNode,
                            {
                                left: node.x - getNodeSize(node.depth) / 2,
                                top: node.y - getNodeSize(node.depth) / 2,
                                width: getNodeSize(node.depth),
                                height: getNodeSize(node.depth),
                                borderRadius: getNodeSize(node.depth) / 2,
                                borderColor: getNodeColor(node),
                            },
                        ]}
                    >
                        <Pressable
                            onPress={() => handleNodePress(node)}
                            style={styles.nodeButton}
                        >
                            {node.avatar_url ? (
                                <Image
                                    source={{ uri: node.avatar_url }}
                                    style={[
                                        styles.nodeAvatar,
                                        {
                                            width: getNodeSize(node.depth) - 4,
                                            height: getNodeSize(node.depth) - 4,
                                            borderRadius: (getNodeSize(node.depth) - 4) / 2,
                                        },
                                    ]}
                                />
                            ) : (
                                <View
                                    style={[
                                        styles.nodeAvatarPlaceholder,
                                        {
                                            width: getNodeSize(node.depth) - 4,
                                            height: getNodeSize(node.depth) - 4,
                                            borderRadius: (getNodeSize(node.depth) - 4) / 2,
                                            backgroundColor: getNodeColor(node),
                                        },
                                    ]}
                                >
                                    <ThemedText
                                        style={[
                                            styles.nodeInitial,
                                            { fontSize: node.depth === 1 ? 14 : 10 },
                                        ]}
                                    >
                                        {node.full_name.charAt(0)}
                                    </ThemedText>
                                </View>
                            )}
                        </Pressable>
                    </Animated.View>
                ))}
        </View>
    );

    const renderSelectedNode = () => {
        if (!selectedNode) return null;

        return (
            <Animated.View entering={FadeIn} style={styles.selectedNodeContainer}>
                <BlurView intensity={40} tint="dark" style={styles.selectedNodeCard}>
                    <Pressable
                        style={styles.selectedNodeClose}
                        onPress={() => setSelectedNode(null)}
                    >
                        <ThemedText style={styles.selectedNodeCloseText}>×</ThemedText>
                    </Pressable>

                    {selectedNode.avatar_url ? (
                        <Image
                            source={{ uri: selectedNode.avatar_url }}
                            style={styles.selectedNodeAvatar}
                        />
                    ) : (
                        <View
                            style={[
                                styles.selectedNodeAvatarPlaceholder,
                                { backgroundColor: getNodeColor(selectedNode) },
                            ]}
                        >
                            <ThemedText style={styles.selectedNodeInitial}>
                                {selectedNode.full_name.charAt(0)}
                            </ThemedText>
                        </View>
                    )}

                    <ThemedText style={styles.selectedNodeName}>
                        {selectedNode.full_name}
                    </ThemedText>

                    <View style={styles.selectedNodeMeta}>
                        <View style={styles.selectedNodeTag}>
                            <ThemedText style={styles.selectedNodeTagText}>
                                {selectedNode.depth === 1 ? "Direct" : "Extended"}
                            </ThemedText>
                        </View>
                        <View
                            style={[
                                styles.selectedNodeStrength,
                                { backgroundColor: getNodeColor(selectedNode) + "20" },
                            ]}
                        >
                            <ThemedText
                                style={[
                                    styles.selectedNodeStrengthText,
                                    { color: getNodeColor(selectedNode) },
                                ]}
                            >
                                {selectedNode.relationship_strength}%
                            </ThemedText>
                        </View>
                    </View>

                    <Pressable
                        style={styles.viewProfileButton}
                        onPress={() => {
                            setSelectedNode(null);
                            navigation.navigate("ConnectionDetail", { id: selectedNode.id });
                        }}
                    >
                        <LinearGradient
                            colors={["#6366f1", "#a855f7"]}
                            style={styles.viewProfileGradient}
                        >
                            <ThemedText style={styles.viewProfileText}>View Profile</ThemedText>
                        </LinearGradient>
                    </Pressable>
                </BlurView>
            </Animated.View>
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
                <ThemedText style={styles.headerTitle}>Network Map</ThemedText>
                <Pressable style={styles.infoButton}>
                    <Info size={24} color="#757575" />
                </Pressable>
            </Animated.View>

            {/* Stats */}
            {renderStats()}

            {/* Network Graph */}
            {renderNetworkGraph()}

            {/* Legend */}
            {renderLegend()}

            {/* Selected Node Modal */}
            {renderSelectedNode()}

            {/* Empty State */}
            {!isLoading && nodes.length === 0 && (
                <View style={styles.emptyContainer}>
                    <GitBranch size={64} color="#757575" />
                    <ThemedText style={styles.emptyTitle}>No Network Yet</ThemedText>
                    <ThemedText style={styles.emptyText}>
                        Scan QR codes to grow your network
                    </ThemedText>
                    <Pressable
                        onPress={() => navigation.navigate("Scanner")}
                        style={styles.scanButton}
                    >
                        <LinearGradient
                            colors={["#6366f1", "#a855f7"]}
                            style={styles.scanButtonGradient}
                        >
                            <ThemedText style={styles.scanButtonText}>Start Scanning</ThemedText>
                        </LinearGradient>
                    </Pressable>
                </View>
            )}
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
        zIndex: 10,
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
    infoButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "#1E1E1E",
        alignItems: "center",
        justifyContent: "center",
    },
    statsContainer: {
        paddingHorizontal: 16,
        marginBottom: 16,
    },
    statsBlur: {
        borderRadius: 16,
        overflow: "hidden",
        backgroundColor: "rgba(25, 25, 25, 0.8)",
    },
    statsGrid: {
        flexDirection: "row",
        padding: 16,
    },
    statItem: {
        flex: 1,
        alignItems: "center",
    },
    statIcon: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 8,
    },
    statValue: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    statLabel: {
        fontSize: 11,
        color: "#757575",
        marginTop: 2,
    },
    graphContainer: {
        flex: 1,
        position: "relative",
    },
    centerNode: {
        position: "absolute",
        width: 70,
        height: 70,
        zIndex: 10,
    },
    centerNodeGradient: {
        width: "100%",
        height: "100%",
        borderRadius: 30,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 20,
        elevation: 10,
    },
    centerNodeText: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    centerNodeAvatar: {
        width: 70,
        height: 70,
        borderRadius: 35,
        borderWidth: 3,
        borderColor: "#6366f1",
    },
    networkNode: {
        position: "absolute",
        borderWidth: 2,
        backgroundColor: "#121212",
        overflow: "hidden",
        zIndex: 5,
    },
    nodeButton: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    nodeAvatar: {
        resizeMode: "cover",
    },
    nodeAvatarPlaceholder: {
        alignItems: "center",
        justifyContent: "center",
    },
    nodeInitial: {
        fontWeight: "700",
        color: "#FFFFFF",
    },
    legend: {
        flexDirection: "row",
        justifyContent: "center",
        flexWrap: "wrap",
        paddingHorizontal: 16,
        paddingBottom: 24,
        gap: 16,
    },
    legendItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    legendDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
    },
    legendText: {
        fontSize: 12,
        color: "#757575",
    },
    selectedNodeContainer: {
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        padding: 16,
        zIndex: 20,
    },
    selectedNodeCard: {
        padding: 20,
        borderRadius: 20,
        backgroundColor: "rgba(25, 25, 25, 0.95)",
        alignItems: "center",
    },
    selectedNodeClose: {
        position: "absolute",
        top: 12,
        right: 16,
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: "#252525",
        alignItems: "center",
        justifyContent: "center",
    },
    selectedNodeCloseText: {
        fontSize: 20,
        color: "#757575",
    },
    selectedNodeAvatar: {
        width: 64,
        height: 64,
        borderRadius: 32,
        borderWidth: 3,
        borderColor: "#6366f1",
    },
    selectedNodeAvatarPlaceholder: {
        width: 64,
        height: 64,
        borderRadius: 32,
        alignItems: "center",
        justifyContent: "center",
    },
    selectedNodeInitial: {
        fontSize: 24,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    selectedNodeName: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
        marginTop: 12,
    },
    selectedNodeMeta: {
        flexDirection: "row",
        marginTop: 8,
        gap: 8,
    },
    selectedNodeTag: {
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 8,
    },
    selectedNodeTagText: {
        fontSize: 12,
        color: "#6366f1",
        fontWeight: "500",
    },
    selectedNodeStrength: {
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 8,
    },
    selectedNodeStrengthText: {
        fontSize: 12,
        fontWeight: "600",
    },
    viewProfileButton: {
        marginTop: 16,
        borderRadius: 12,
        overflow: "hidden",
    },
    viewProfileGradient: {
        paddingVertical: 12,
        paddingHorizontal: 32,
    },
    viewProfileText: {
        fontSize: 14,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    emptyContainer: {
        ...StyleSheet.absoluteFillObject,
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
    scanButton: {
        marginTop: 24,
        borderRadius: 16,
        overflow: "hidden",
    },
    scanButtonGradient: {
        paddingVertical: 16,
        paddingHorizontal: 32,
    },
    scanButtonText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
});
