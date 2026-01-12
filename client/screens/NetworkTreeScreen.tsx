/**
 * NetworkTreeScreen.tsx
 *
 * INFINITE CANVAS NETWORK VISUALIZATION
 * Key Features:
 * - Figma-like pan & zoom (Gesture Handler + Reanimated)
 * - Infinite space feel
 * - Re-center button
 * - Optimized performance (UI thread animations)
 */

import React, { useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  View,
  Pressable,
  Dimensions,
  Platform,
  Image,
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
  ZoomIn,
  SlideInUp,
  interpolate,
  Easing,
  runOnJS,
  cancelAnimation
} from "react-native-reanimated";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowLeft,
  Users,
  GitBranch,
  Zap,
  Target,
  ChevronDown,
  ChevronUp,
  Sparkles,
  X,
  LocateFixed, // Icon for re-center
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

// Infinite Canvas Config
const CANVAS_SIZE = 4000; // Virtual canvas size for SVG background
const INITIAL_SCALE = 0.8;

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

export default function NetworkTreeScreen({
  navigation,
}: NetworkTreeScreenProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  // Data State
  const [nodes, setNodes] = useState<NetworkNode[]>([]);
  const [stats, setStats] = useState<NetworkStats>({
    totalConnections: 0,
    firstDegree: 0,
    secondDegree: 0,
    strongConnections: 0,
    recentConnections: 0,
  });
  const [selectedNode, setSelectedNode] = useState<NetworkNode | null>(null);
  const [myProfile, setMyProfile] = useState<any>(null);
  const [statsExpanded, setStatsExpanded] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [filteredNodes, setFilteredNodes] = useState<NetworkNode[]>([]);

  // Canvas State (Reanimated)
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const scale = useSharedValue(INITIAL_SCALE);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);
  const savedScale = useSharedValue(INITIAL_SCALE);

  // Animations
  const radarRing1 = useSharedValue(0);
  const radarRing2 = useSharedValue(0);
  const radarRing3 = useSharedValue(0);
  const breathingAnim = useSharedValue(1);

  useEffect(() => {
    fetchNetworkData();
    fetchMyProfile();
    startAnimations();
    centerMap(); // Initial centering

    const channel = supabase
      .channel("network-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "connections",
          filter: `user_id=eq.${user?.id}`,
        },
        () => fetchNetworkData(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  useEffect(() => {
    filterNodes();
  }, [nodes, activeFilter]);

  // ---------------------------------------------------------------------------
  // Gestures & Canvas Logic
  // ---------------------------------------------------------------------------

  const panGesture = Gesture.Pan()
    .onUpdate((e) => {
      translateX.value = savedTranslateX.value + e.translationX;
      translateY.value = savedTranslateY.value + e.translationY;
    })
    .onEnd(() => {
      savedTranslateX.value = translateX.value;
      savedTranslateY.value = translateY.value;
    });

  const pinchGesture = Gesture.Pinch()
    .onUpdate((e) => {
      // Simple scaling for robustness
      scale.value = savedScale.value * e.scale;
    })
    .onEnd(() => {
      savedScale.value = scale.value;
    });

  const composedGesture = Gesture.Simultaneous(panGesture, pinchGesture);

  const canvasStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  const centerMap = () => {
    // Reset to center of screen
    translateX.value = withSpring(width / 2, { damping: 15 });
    translateY.value = withSpring(height / 2, { damping: 15 });
    scale.value = withSpring(INITIAL_SCALE);

    // Update saved values
    savedTranslateX.value = width / 2;
    savedTranslateY.value = height / 2;
    savedScale.value = INITIAL_SCALE;

    triggerHaptic("medium");
  };

  // ---------------------------------------------------------------------------
  // Data Fetching & Processing
  // ---------------------------------------------------------------------------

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
        return;
      }

      const connectedUserIds = connections.map((c) => c.connected_user_id);
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url, headline, professional_category")
        .in("id", connectedUserIds);

      const profileMap = new Map();
      (profiles || []).forEach((p) => profileMap.set(p.id, p));

      // Layout Logic: "You" is at (0,0)
      const firstDegreeNodes: NetworkNode[] = [];
      const numConnections = connections.length;

      connections.forEach((conn: any, index: number) => {
        const profile = profileMap.get(conn.connected_user_id);
        if (!profile) return;

        const angle = (2 * Math.PI * index) / numConnections - Math.PI / 2;
        const radius = 160; // Increased spacing for cleaner look

        firstDegreeNodes.push({
          id: profile.id,
          full_name: profile.full_name || "Unknown",
          avatar_url: profile.avatar_url,
          headline: profile.headline,
          professional_category: profile.professional_category || "other",
          relationship_strength: conn.relationship_strength || 50,
          depth: 1,
          angle,
          x: radius * Math.cos(angle), // Relative to center (0,0)
          y: radius * Math.sin(angle),
        });
      });

      // Fetch Second Degree (Simplified for demo/performance)
      // For a real infinite map, you might want to fetch these lazily or in chunks
      // Here we assume a limited set for the "Tree" visualization
      const secondDegreeNodes: NetworkNode[] = [];
      const { data: secondDegree } = await supabase
        .from("connections")
        .select("connected_user_id, user_id, relationship_strength")
        .in("user_id", connectedUserIds.slice(0, 10)) // Limit to top 10 for performance
        .neq("connected_user_id", user.id)
        .limit(50); // Hard limit for demo

      if (secondDegree && secondDegree.length > 0) {
        const { data: secondProfiles } = await supabase
          .from("profiles")
          .select("id, full_name, avatar_url, headline, professional_category")
          .in("id", secondDegree.map((c) => c.connected_user_id));

        const secondProfileMap = new Map();
        (secondProfiles || []).forEach((p) => secondProfileMap.set(p.id, p));

        const existingIds = new Set([user.id, ...firstDegreeNodes.map(n => n.id)]);

        secondDegree.forEach((conn: any) => {
          if (existingIds.has(conn.connected_user_id)) return;

          const profile = secondProfileMap.get(conn.connected_user_id);
          if (!profile) return;

          const parentNode = firstDegreeNodes.find(n => n.id === conn.user_id);
          if (!parentNode) return;

          const spread = 0.5;
          const angle = parentNode.angle + (Math.random() - 0.5) * spread;
          const radius = 280; // Second degree radius

          secondDegreeNodes.push({
            id: profile.id,
            full_name: profile.full_name || "Unknown",
            avatar_url: profile.avatar_url,
            headline: profile.headline,
            professional_category: profile.professional_category || "other",
            relationship_strength: conn.relationship_strength || 30,
            depth: 2,
            angle,
            x: radius * Math.cos(angle),
            y: radius * Math.sin(angle),
            parentId: parentNode.id
          });
          existingIds.add(profile.id);
        });
      }

      const allNodes = [...firstDegreeNodes, ...secondDegreeNodes];
      setNodes(allNodes);

      // Update Stats
      const strong = firstDegreeNodes.filter((n) => n.relationship_strength >= 70).length;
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
    }
  };

  const startAnimations = () => {
    radarRing1.value = withRepeat(withTiming(1, { duration: 3000, easing: Easing.out(Easing.ease) }), -1, false);
    setTimeout(() => { radarRing2.value = withRepeat(withTiming(1, { duration: 3000, easing: Easing.out(Easing.ease) }), -1, false); }, 1000);
    setTimeout(() => { radarRing3.value = withRepeat(withTiming(1, { duration: 3000, easing: Easing.out(Easing.ease) }), -1, false); }, 2000);

    breathingAnim.value = withRepeat(withSequence(withTiming(1.1, { duration: 2000 }), withTiming(1, { duration: 2000 })), -1, true);
  };

  const filterNodes = () => {
    switch (activeFilter) {
      case "strong": setFilteredNodes(nodes.filter((n) => n.relationship_strength >= 70)); break;
      case "direct": setFilteredNodes(nodes.filter((n) => n.depth === 1)); break;
      case "recent": setFilteredNodes(nodes.slice(0, 10)); break;
      default: setFilteredNodes(nodes);
    }
  };

  // ---------------------------------------------------------------------------
  // UI Helpers
  // ---------------------------------------------------------------------------

  const triggerHaptic = (type: "light" | "medium" = "light") => {
    if (Platform.OS === "web") return;
    try {
      if (type === "medium") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch { }
  };

  const getNodeRingColor = (node: NetworkNode): string => {
    if (node.depth === 2) return "#6b7280";
    if (node.relationship_strength >= 70) return "#22c55e";
    if (node.relationship_strength >= 40) return "#6366f1";
    return "#f59e0b";
  };

  const getNodeSize = (depth: number) => (depth === 1 ? 50 : 36);

  // Animated Styles
  const radarStyle1 = useAnimatedStyle(() => ({ opacity: interpolate(radarRing1.value, [0, 1], [0.6, 0]), transform: [{ scale: interpolate(radarRing1.value, [0, 1], [1, 2.5]) }] }));
  const radarStyle2 = useAnimatedStyle(() => ({ opacity: interpolate(radarRing2.value, [0, 1], [0.5, 0]), transform: [{ scale: interpolate(radarRing2.value, [0, 1], [1, 2.5]) }] }));
  const radarStyle3 = useAnimatedStyle(() => ({ opacity: interpolate(radarRing3.value, [0, 1], [0.4, 0]), transform: [{ scale: interpolate(radarRing3.value, [0, 1], [1, 2.5]) }] }));
  const breathingStyle = useAnimatedStyle(() => ({ transform: [{ scale: breathingAnim.value }] }));


  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={styles.container}>
        <LinearGradient
          colors={["#050510", "#0a0a1f", "#000000"]}
          style={StyleSheet.absoluteFill}
        />

        {/* --- INFINITE CANVAS --- */}
        <GestureDetector gesture={composedGesture}>
          <Animated.View style={[styles.canvasContainer, canvasStyle]}>

            {/* Background SVG Grid/Lines */}
            <View style={[StyleSheet.absoluteFill, { left: -CANVAS_SIZE / 2, top: -CANVAS_SIZE / 2, width: CANVAS_SIZE, height: CANVAS_SIZE }]}>
              <Svg width={CANVAS_SIZE} height={CANVAS_SIZE} style={StyleSheet.absoluteFill}>
                <Defs>
                  <RadialGradient id="centerGlow" cx="50%" cy="50%" r="50%">
                    <Stop offset="0%" stopColor="#6366f1" stopOpacity="0.3" />
                    <Stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
                  </RadialGradient>
                </Defs>

                {/* Orbit Rings (Fixed at center 0,0 relative to canvas) */}
                <SvgCircle cx={CANVAS_SIZE / 2} cy={CANVAS_SIZE / 2} r={160} stroke="rgba(255,255,255,0.05)" strokeWidth={1} fill="none" strokeDasharray="5,5" />
                <SvgCircle cx={CANVAS_SIZE / 2} cy={CANVAS_SIZE / 2} r={280} stroke="rgba(255,255,255,0.03)" strokeWidth={1} fill="none" />

                {/* Center Glow */}
                <SvgCircle cx={CANVAS_SIZE / 2} cy={CANVAS_SIZE / 2} r={120} fill="url(#centerGlow)" />

                {/* Connection Lines */}
                {filteredNodes.map((node) => (
                  <Line
                    key={`line-${node.id}`}
                    x1={node.parentId ? (filteredNodes.find(n => n.id === node.parentId)?.x || 0) + CANVAS_SIZE / 2 : CANVAS_SIZE / 2}
                    y1={node.parentId ? (filteredNodes.find(n => n.id === node.parentId)?.y || 0) + CANVAS_SIZE / 2 : CANVAS_SIZE / 2}
                    x2={node.x + CANVAS_SIZE / 2}
                    y2={node.y + CANVAS_SIZE / 2}
                    stroke={getNodeRingColor(node)}
                    strokeWidth={node.depth === 1 ? 2 : 1}
                    strokeOpacity={0.4}
                  />
                ))}
              </Svg>
            </View>

            {/* Radar Animation at Center (0,0) */}
            <View style={styles.centerAnchor}>
              <Animated.View style={[styles.radarRing, radarStyle1]} />
              <Animated.View style={[styles.radarRing, radarStyle2]} />
              <Animated.View style={[styles.radarRing, radarStyle3]} />

              {/* YOU Node */}
              <Animated.View style={[styles.centerNode, breathingStyle]}>
                {myProfile?.avatar_url ? (
                  <Image source={{ uri: myProfile.avatar_url }} style={styles.centerAvatar} />
                ) : (
                  <View style={styles.centerAvatarPlaceholder}>
                    <ThemedText style={{ fontWeight: 'bold', color: '#FFF' }}>{myProfile?.full_name?.charAt(0) || "Y"}</ThemedText>
                  </View>
                )}
                <View style={styles.centerLabel}><ThemedText style={styles.centerLabelText}>You</ThemedText></View>
              </Animated.View>
            </View>

            {/* Network Nodes */}
            {filteredNodes.map((node, index) => {
              const size = getNodeSize(node.depth);
              const ringColor = getNodeRingColor(node);

              return (
                <Pressable
                  key={node.id}
                  onPress={() => {
                    triggerHaptic("medium");
                    setSelectedNode(node);
                  }}
                  style={[
                    styles.nodeContainer,
                    {
                      left: node.x, // Relative to center anchor
                      top: node.y,
                      width: size,
                      height: size,
                      marginLeft: -size / 2,
                      marginTop: -size / 2,
                    }
                  ]}
                >
                  <Animated.View entering={ZoomIn.delay(index * 20).springify()}>
                    <View style={[styles.nodeInner, { borderColor: ringColor }]}>
                      {node.avatar_url ? (
                        <Image source={{ uri: node.avatar_url }} style={styles.nodeImage} />
                      ) : (
                        <View style={[styles.nodePlaceholder, { backgroundColor: ringColor }]}>
                          <ThemedText style={styles.nodeInitial}>{node.full_name.charAt(0)}</ThemedText>
                        </View>
                      )}
                    </View>
                    {node.depth === 1 && (
                      <View style={styles.nodeLabelName}>
                        <ThemedText style={styles.nodeLabelText} numberOfLines={1}>{node.full_name}</ThemedText>
                      </View>
                    )}
                  </Animated.View>
                </Pressable>
              );
            })}
          </Animated.View>
        </GestureDetector>

        {/* --- UI OVERLAY --- */}

        {/* Header */}
        <BlurView intensity={20} style={[styles.header, { paddingTop: insets.top }]}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
            <ArrowLeft size={24} color="#FFF" />
          </Pressable>
          <ThemedText style={styles.headerTitle}>Network Map</ThemedText>
          <Pressable onPress={() => setStatsExpanded(!statsExpanded)} style={styles.infoButton}>
            <Sparkles size={20} color="#a855f7" />
          </Pressable>
        </BlurView>

        {/* Filter Pills */}
        <View style={[styles.filterContainer, { top: insets.top + 60 }]}>
          {[{ id: 'all', label: 'All' }, { id: 'strong', label: 'Strong' }, { id: 'direct', label: 'Direct' }].map(f => (
            <Pressable
              key={f.id}
              onPress={() => { triggerHaptic(); setActiveFilter(f.id as FilterType); }}
              style={[styles.pill, activeFilter === f.id && styles.pillActive]}
            >
              <ThemedText style={[styles.pillText, activeFilter === f.id && styles.pillTextActive]}>{f.label}</ThemedText>
            </Pressable>
          ))}
        </View>

        {/* Stats Modal (Bottom Sheet inspired) */}
        {statsExpanded && (
          <Animated.View entering={FadeInDown.springify()} style={[styles.statsSheet, { paddingBottom: insets.bottom + 20 }]}>
            <ThemedText style={styles.statsSheetTitle}>Network Health</ThemedText>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <ThemedText style={styles.statNum}>{stats.totalConnections}</ThemedText>
                <ThemedText style={styles.statLabel}>Total</ThemedText>
              </View>
              <View style={styles.statBox}>
                <ThemedText style={styles.statNum}>{stats.strongConnections}</ThemedText>
                <ThemedText style={styles.statLabel}>Strong</ThemedText>
              </View>
              <View style={styles.statBox}>
                <ThemedText style={styles.statNum}>{stats.recentConnections}</ThemedText>
                <ThemedText style={styles.statLabel}>Recent</ThemedText>
              </View>
            </View>
          </Animated.View>
        )}

        {/* Re-Center Button (FAB) */}
        <Pressable
          onPress={centerMap}
          style={[styles.fab, { bottom: insets.bottom + 30, right: 20 }]}
        >
          <BlurView intensity={30} tint="light" style={styles.fabBlur}>
            <LocateFixed size={24} color="#FFF" />
          </BlurView>
        </Pressable>

        {/* Selected Node Details Modal */}
        <Modal visible={!!selectedNode} transparent animationType="fade" onRequestClose={() => setSelectedNode(null)}>
          <Pressable style={styles.modalOverlay} onPress={() => setSelectedNode(null)}>
            <Animated.View entering={SlideInUp.springify()} style={styles.modalCard}>
              <View style={styles.modalHeader}>
                {selectedNode?.avatar_url ? (
                  <Image source={{ uri: selectedNode.avatar_url }} style={styles.modalAvatar} />
                ) : (
                  <View style={[styles.modalAvatarPlaceholder, { backgroundColor: selectedNode ? getNodeRingColor(selectedNode) : '#555' }]}>
                    <ThemedText style={{ fontSize: 24, fontWeight: 'bold', color: '#FFF' }}>{selectedNode?.full_name.charAt(0)}</ThemedText>
                  </View>
                )}
                <View style={{ marginLeft: 16, flex: 1 }}>
                  <ThemedText style={styles.modalName}>{selectedNode?.full_name}</ThemedText>
                  <ThemedText style={styles.modalRole}>{selectedNode?.headline || selectedNode?.professional_category}</ThemedText>
                </View>
                <Pressable onPress={() => setSelectedNode(null)} style={{ padding: 8 }}><X size={24} color="#FFF" /></Pressable>
              </View>
              <Pressable
                style={styles.modalActionBtn}
                onPress={() => {
                  setSelectedNode(null);
                  if (selectedNode) navigation.navigate("UserProfile", { userId: selectedNode.id });
                }}
              >
                <ThemedText style={styles.modalActionText}>View Profile</ThemedText>
              </Pressable>
            </Animated.View>
          </Pressable>
        </Modal>

      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050505", overflow: "hidden" },
  canvasContainer: { width: 0, height: 0, alignItems: 'center', justifyContent: 'center' }, // Virtual center

  centerAnchor: { position: 'absolute', width: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
  centerNode: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center', zIndex: 10, shadowColor: '#6366f1', shadowOpacity: 0.5, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  centerAvatar: { width: 56, height: 56, borderRadius: 28 },
  centerAvatarPlaceholder: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#6366f1', alignItems: 'center', justifyContent: 'center' },
  centerLabel: { position: 'absolute', bottom: -24, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  centerLabelText: { color: '#FFF', fontSize: 12 },

  radarRing: { position: 'absolute', width: 100, height: 100, borderRadius: 50, borderColor: 'rgba(99, 102, 241, 0.3)', borderWidth: 1 },

  nodeContainer: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  nodeInner: { width: '100%', height: '100%', borderRadius: 999, borderWidth: 2, padding: 2, backgroundColor: '#000' },
  nodeImage: { width: '100%', height: '100%', borderRadius: 999 },
  nodePlaceholder: { width: '100%', height: '100%', borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  nodeInitial: { color: '#FFF', fontWeight: 'bold' },
  nodeLabelName: { position: 'absolute', bottom: -20, backgroundColor: 'rgba(0,0,0,0.7)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },
  nodeLabelText: { color: '#FFF', fontSize: 10, maxWidth: 80 },

  // Header & Overlay
  header: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 16, zIndex: 50 },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFF' },
  backButton: { padding: 8, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 20 },
  infoButton: { padding: 8, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 20 },

  filterContainer: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 10, zIndex: 40 },
  pill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: 'rgba(30, 30, 46, 0.8)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  pillActive: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
  pillText: { color: '#9ca3af', fontSize: 13, fontWeight: '600' },
  pillTextActive: { color: '#FFF' },

  fab: { position: 'absolute', width: 50, height: 50, borderRadius: 25, overflow: 'hidden', zIndex: 50, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 4 },
  fabBlur: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(99, 102, 241, 0.8)' },

  // Stats Sheet
  statsSheet: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#1e1e2e', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, zIndex: 45, shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.3, shadowRadius: 5 },
  statsSheetTitle: { fontSize: 16, fontWeight: 'bold', color: '#FFF', marginBottom: 16 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  statBox: { flex: 1, alignItems: 'center', padding: 12, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12, marginHorizontal: 4 },
  statNum: { fontSize: 20, fontWeight: 'bold', color: '#FFF' },
  statLabel: { fontSize: 12, color: '#9ca3af', marginTop: 4 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#1e1e2e', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  modalAvatar: { width: 60, height: 60, borderRadius: 30 },
  modalAvatarPlaceholder: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  modalName: { fontSize: 20, fontWeight: 'bold', color: '#FFF' },
  modalRole: { fontSize: 14, color: '#9ca3af', marginTop: 2 },
  modalActionBtn: { backgroundColor: '#6366f1', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  modalActionText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
});
