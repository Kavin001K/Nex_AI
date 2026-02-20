/**
 * NetworkTreeScreen.tsx
 *
 * Algorithm-inspired network map:
 * - Infinite pan/zoom canvas
 * - Deterministic node placement for stable layout
 * - Signal-strength visual language
 * - Lightweight render path (memoized lookup maps)
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  StyleSheet,
  View,
  Pressable,
  Platform,
  Image,
  Modal,
  useWindowDimensions,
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
  FadeInDown,
  ZoomIn,
  SlideInUp,
  interpolate,
  Easing,
  cancelAnimation,
} from "react-native-reanimated";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArrowLeft,
  Sparkles,
  X,
  LocateFixed,
  Binary,
  Orbit,
  Activity,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Svg, {
  Line,
  Circle as SvgCircle,
  Defs,
  RadialGradient,
  Stop,
} from "react-native-svg";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const CANVAS_SIZE = 4200;
const INITIAL_SCALE = 0.82;
const GRID_STEP = 160;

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

type MiniProfile = {
  full_name?: string | null;
  avatar_url?: string | null;
  headline?: string | null;
};

const hashToUnit = (value: string) => {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash +=
      (hash << 1) +
      (hash << 4) +
      (hash << 7) +
      (hash << 8) +
      (hash << 24);
  }
  return (hash >>> 0) / 4294967295;
};

export default function NetworkTreeScreen({
  navigation,
}: NetworkTreeScreenProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { width, height } = useWindowDimensions();

  const [nodes, setNodes] = useState<NetworkNode[]>([]);
  const [stats, setStats] = useState<NetworkStats>({
    totalConnections: 0,
    firstDegree: 0,
    secondDegree: 0,
    strongConnections: 0,
    recentConnections: 0,
  });
  const [selectedNode, setSelectedNode] = useState<NetworkNode | null>(null);
  const [myProfile, setMyProfile] = useState<MiniProfile | null>(null);
  const [statsExpanded, setStatsExpanded] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const scale = useSharedValue(INITIAL_SCALE);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);
  const savedScale = useSharedValue(INITIAL_SCALE);

  const radarRing1 = useSharedValue(0);
  const radarRing2 = useSharedValue(0);
  const radarRing3 = useSharedValue(0);
  const breathingAnim = useSharedValue(1);
  const animationTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const triggerHaptic = useCallback((type: "light" | "medium" = "light") => {
    if (Platform.OS === "web") return;
    try {
      if (type === "medium") {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }
    } catch {
      // no-op
    }
  }, []);

  const centerMap = useCallback(() => {
    const centerX = width / 2;
    const centerY = height / 2;

    translateX.value = withSpring(centerX, { damping: 15, stiffness: 120 });
    translateY.value = withSpring(centerY, { damping: 15, stiffness: 120 });
    scale.value = withSpring(INITIAL_SCALE, { damping: 15, stiffness: 120 });

    savedTranslateX.value = centerX;
    savedTranslateY.value = centerY;
    savedScale.value = INITIAL_SCALE;

    triggerHaptic("medium");
  }, [height, savedScale, savedTranslateX, savedTranslateY, scale, translateX, translateY, triggerHaptic, width]);

  const stopAnimations = useCallback(() => {
    animationTimersRef.current.forEach((timer) => clearTimeout(timer));
    animationTimersRef.current = [];

    cancelAnimation(radarRing1);
    cancelAnimation(radarRing2);
    cancelAnimation(radarRing3);
    cancelAnimation(breathingAnim);
  }, [breathingAnim, radarRing1, radarRing2, radarRing3]);

  const startAnimations = useCallback(() => {
    stopAnimations();

    radarRing1.value = withRepeat(
      withTiming(1, { duration: 3600, easing: Easing.out(Easing.ease) }),
      -1,
      false,
    );

    animationTimersRef.current.push(
      setTimeout(() => {
        radarRing2.value = withRepeat(
          withTiming(1, { duration: 3600, easing: Easing.out(Easing.ease) }),
          -1,
          false,
        );
      }, 900),
    );

    animationTimersRef.current.push(
      setTimeout(() => {
        radarRing3.value = withRepeat(
          withTiming(1, { duration: 3600, easing: Easing.out(Easing.ease) }),
          -1,
          false,
        );
      }, 1800),
    );

    breathingAnim.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
  }, [breathingAnim, radarRing1, radarRing2, radarRing3, stopAnimations]);

  const fetchMyProfile = useCallback(async () => {
    if (!user) return;

    const { data } = await supabase
      .from("profiles")
      .select("full_name, avatar_url, headline")
      .eq("id", user.id)
      .single();

    if (data) setMyProfile(data as MiniProfile);
  }, [user]);

  const fetchNetworkData = useCallback(async () => {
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
        setStats({
          totalConnections: 0,
          firstDegree: 0,
          secondDegree: 0,
          strongConnections: 0,
          recentConnections: 0,
        });
        return;
      }

      const connectedUserIds = connections.map((item: any) => item.connected_user_id);
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url, headline, professional_category")
        .in("id", connectedUserIds);

      const profileMap = new Map<string, any>();
      (profiles || []).forEach((item: any) => profileMap.set(item.id, item));

      const firstDegreeNodes: NetworkNode[] = [];
      const numConnections = connections.length;

      connections.forEach((conn: any, index: number) => {
        const profile = profileMap.get(conn.connected_user_id);
        if (!profile) return;

        const angle = (2 * Math.PI * index) / numConnections - Math.PI / 2;
        const radius = 168;

        firstDegreeNodes.push({
          id: profile.id,
          full_name: profile.full_name || "Unknown",
          avatar_url: profile.avatar_url,
          headline: profile.headline,
          professional_category: profile.professional_category || "other",
          relationship_strength: conn.relationship_strength || 50,
          depth: 1,
          angle,
          x: radius * Math.cos(angle),
          y: radius * Math.sin(angle),
        });
      });

      const secondDegreeNodes: NetworkNode[] = [];
      const { data: secondDegree } = await supabase
        .from("connections")
        .select("connected_user_id, user_id, relationship_strength")
        .in("user_id", connectedUserIds.slice(0, 10))
        .neq("connected_user_id", user.id)
        .limit(80);

      if (secondDegree && secondDegree.length > 0) {
        const { data: secondProfiles } = await supabase
          .from("profiles")
          .select("id, full_name, avatar_url, headline, professional_category")
          .in(
            "id",
            secondDegree.map((item: any) => item.connected_user_id),
          );

        const secondProfileMap = new Map<string, any>();
        (secondProfiles || []).forEach((item: any) => secondProfileMap.set(item.id, item));

        const existingIds = new Set([user.id, ...firstDegreeNodes.map((node) => node.id)]);

        secondDegree.forEach((conn: any) => {
          if (existingIds.has(conn.connected_user_id)) return;

          const profile = secondProfileMap.get(conn.connected_user_id);
          if (!profile) return;

          const parentNode = firstDegreeNodes.find((node) => node.id === conn.user_id);
          if (!parentNode) return;

          const spreadUnit = hashToUnit(`${profile.id}:angle`);
          const radiusUnit = hashToUnit(`${profile.id}:radius`);

          const angle = parentNode.angle + (spreadUnit - 0.5) * 0.92;
          const radius = 262 + radiusUnit * 84;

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
            parentId: parentNode.id,
          });

          existingIds.add(profile.id);
        });
      }

      const allNodes = [...firstDegreeNodes, ...secondDegreeNodes];
      setNodes(allNodes);

      const strong = firstDegreeNodes.filter((node) => node.relationship_strength >= 70).length;
      setStats({
        totalConnections: allNodes.length,
        firstDegree: firstDegreeNodes.length,
        secondDegree: secondDegreeNodes.length,
        strongConnections: strong,
        recentConnections: Math.min(firstDegreeNodes.length, 5),
      });
    } catch (error) {
      console.log("Error fetching network:", error);
    }
  }, [user]);

  useEffect(() => {
    if (!user?.id) return;

    fetchNetworkData();
    fetchMyProfile();
    centerMap();
    startAnimations();

    const channel = supabase
      .channel("network-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "connections",
          filter: `user_id=eq.${user.id}`,
        },
        () => fetchNetworkData(),
      )
      .subscribe();

    return () => {
      stopAnimations();
      supabase.removeChannel(channel);
    };
  }, [centerMap, fetchMyProfile, fetchNetworkData, startAnimations, stopAnimations, user?.id]);

  useEffect(() => {
    centerMap();
  }, [centerMap]);

  const filteredNodes = useMemo(() => {
    switch (activeFilter) {
      case "strong":
        return nodes.filter((node) => node.relationship_strength >= 70);
      case "direct":
        return nodes.filter((node) => node.depth === 1);
      case "recent":
        return nodes.slice(0, 10);
      default:
        return nodes;
    }
  }, [activeFilter, nodes]);

  const nodeLookup = useMemo(() => {
    const next = new Map<string, NetworkNode>();
    filteredNodes.forEach((node) => next.set(node.id, node));
    return next;
  }, [filteredNodes]);

  const gridLines = useMemo(() => {
    const lines: number[] = [];
    for (let point = 0; point <= CANVAS_SIZE; point += GRID_STEP) {
      lines.push(point);
    }
    return lines;
  }, []);

  const panGesture = Gesture.Pan()
    .onUpdate((event) => {
      translateX.value = savedTranslateX.value + event.translationX;
      translateY.value = savedTranslateY.value + event.translationY;
    })
    .onEnd(() => {
      savedTranslateX.value = translateX.value;
      savedTranslateY.value = translateY.value;
    });

  const pinchGesture = Gesture.Pinch()
    .onUpdate((event) => {
      const nextScale = Math.max(0.45, Math.min(2.2, savedScale.value * event.scale));
      scale.value = nextScale;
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

  const radarStyle1 = useAnimatedStyle(() => ({
    opacity: interpolate(radarRing1.value, [0, 1], [0.52, 0]),
    transform: [{ scale: interpolate(radarRing1.value, [0, 1], [1, 2.55]) }],
  }));
  const radarStyle2 = useAnimatedStyle(() => ({
    opacity: interpolate(radarRing2.value, [0, 1], [0.42, 0]),
    transform: [{ scale: interpolate(radarRing2.value, [0, 1], [1, 2.55]) }],
  }));
  const radarStyle3 = useAnimatedStyle(() => ({
    opacity: interpolate(radarRing3.value, [0, 1], [0.34, 0]),
    transform: [{ scale: interpolate(radarRing3.value, [0, 1], [1, 2.55]) }],
  }));
  const breathingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breathingAnim.value }],
  }));

  const getNodeRingColor = (node: NetworkNode): string => {
    if (node.depth === 2) return "#67D3FF";
    if (node.relationship_strength >= 70) return "#39D98A";
    if (node.relationship_strength >= 40) return "#5CA8FF";
    return "#F7BE5C";
  };

  const getNodeSize = (depth: number) => (depth === 1 ? 52 : 38);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={styles.container}>
        <LinearGradient
          colors={["#051124", "#07172F", "#030813"]}
          style={StyleSheet.absoluteFill}
        />

        <GestureDetector gesture={composedGesture}>
          <Animated.View style={[styles.canvasContainer, canvasStyle]}>
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  left: -CANVAS_SIZE / 2,
                  top: -CANVAS_SIZE / 2,
                  width: CANVAS_SIZE,
                  height: CANVAS_SIZE,
                },
              ]}
            >
              <Svg width={CANVAS_SIZE} height={CANVAS_SIZE} style={StyleSheet.absoluteFill}>
                <Defs>
                  <RadialGradient id="centerGlow" cx="50%" cy="50%" r="50%">
                    <Stop offset="0%" stopColor="#39D98A" stopOpacity="0.25" />
                    <Stop offset="40%" stopColor="#5CA8FF" stopOpacity="0.12" />
                    <Stop offset="100%" stopColor="#5CA8FF" stopOpacity="0" />
                  </RadialGradient>
                </Defs>

                {gridLines.map((point) => (
                  <Line
                    key={`v-${point}`}
                    x1={point}
                    y1={0}
                    x2={point}
                    y2={CANVAS_SIZE}
                    stroke="rgba(154,198,244,0.07)"
                    strokeWidth={point % (GRID_STEP * 4) === 0 ? 1.2 : 0.6}
                  />
                ))}

                {gridLines.map((point) => (
                  <Line
                    key={`h-${point}`}
                    x1={0}
                    y1={point}
                    x2={CANVAS_SIZE}
                    y2={point}
                    stroke="rgba(154,198,244,0.07)"
                    strokeWidth={point % (GRID_STEP * 4) === 0 ? 1.2 : 0.6}
                  />
                ))}

                <SvgCircle
                  cx={CANVAS_SIZE / 2}
                  cy={CANVAS_SIZE / 2}
                  r={168}
                  stroke="rgba(113, 185, 255, 0.24)"
                  strokeWidth={1.1}
                  fill="none"
                  strokeDasharray="7,10"
                />
                <SvgCircle
                  cx={CANVAS_SIZE / 2}
                  cy={CANVAS_SIZE / 2}
                  r={286}
                  stroke="rgba(113, 185, 255, 0.16)"
                  strokeWidth={1}
                  fill="none"
                  strokeDasharray="5,12"
                />

                <SvgCircle
                  cx={CANVAS_SIZE / 2}
                  cy={CANVAS_SIZE / 2}
                  r={130}
                  fill="url(#centerGlow)"
                />

                {filteredNodes.map((node) => {
                  const parentNode = node.parentId ? nodeLookup.get(node.parentId) : undefined;

                  const x1 = (parentNode?.x || 0) + CANVAS_SIZE / 2;
                  const y1 = (parentNode?.y || 0) + CANVAS_SIZE / 2;

                  return (
                    <Line
                      key={`line-${node.id}`}
                      x1={x1}
                      y1={y1}
                      x2={node.x + CANVAS_SIZE / 2}
                      y2={node.y + CANVAS_SIZE / 2}
                      stroke={getNodeRingColor(node)}
                      strokeWidth={node.depth === 1 ? 1.8 : 1.1}
                      strokeOpacity={node.depth === 1 ? 0.42 : 0.28}
                      strokeDasharray={node.depth === 2 ? "3,7" : undefined}
                    />
                  );
                })}
              </Svg>
            </View>

            <View style={styles.centerAnchor}>
              <Animated.View style={[styles.radarRing, radarStyle1]} />
              <Animated.View style={[styles.radarRing, radarStyle2]} />
              <Animated.View style={[styles.radarRing, radarStyle3]} />

              <Animated.View style={[styles.centerNode, breathingStyle]}>
                {myProfile?.avatar_url ? (
                  <Image source={{ uri: myProfile.avatar_url }} style={styles.centerAvatar} />
                ) : (
                  <View style={styles.centerAvatarPlaceholder}>
                    <ThemedText style={styles.centerInitial}>
                      {myProfile?.full_name?.charAt(0) || "Y"}
                    </ThemedText>
                  </View>
                )}
                <View style={styles.centerLabel}>
                  <Binary size={11} color="#A7E6FF" />
                  <ThemedText style={styles.centerLabelText}>Core</ThemedText>
                </View>
              </Animated.View>
            </View>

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
                      left: node.x,
                      top: node.y,
                      width: size,
                      height: size,
                      marginLeft: -size / 2,
                      marginTop: -size / 2,
                    },
                  ]}
                >
                  <Animated.View entering={ZoomIn.delay(index * 16).springify()}>
                    <View style={[styles.nodeInner, { borderColor: ringColor }]}> 
                      {node.avatar_url ? (
                        <Image source={{ uri: node.avatar_url }} style={styles.nodeImage} />
                      ) : (
                        <View style={[styles.nodePlaceholder, { backgroundColor: ringColor }]}> 
                          <ThemedText style={styles.nodeInitial}>{node.full_name.charAt(0)}</ThemedText>
                        </View>
                      )}
                    </View>
                    {node.depth === 1 ? <View style={[styles.nodeSignalDot, { backgroundColor: ringColor }]} /> : null}
                    {node.depth === 1 ? (
                      <View style={styles.nodeLabelName}>
                        <ThemedText style={styles.nodeLabelText} numberOfLines={1}>
                          {node.full_name}
                        </ThemedText>
                      </View>
                    ) : null}
                  </Animated.View>
                </Pressable>
              );
            })}
          </Animated.View>
        </GestureDetector>

        <BlurView intensity={18} style={[styles.header, { paddingTop: insets.top }]}> 
          <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
            <ArrowLeft size={20} color="#EAF4FF" />
          </Pressable>
          <ThemedText style={styles.headerTitle}>Algorithmic Network</ThemedText>
          <Pressable onPress={() => setStatsExpanded((prev) => !prev)} style={styles.infoButton}>
            <Sparkles size={18} color="#8DE2FF" />
          </Pressable>
        </BlurView>

        <View style={[styles.filterContainer, { top: insets.top + 58 }]}> 
          {[
            { id: "all", label: "All" },
            { id: "strong", label: "Strong" },
            { id: "direct", label: "Direct" },
            { id: "recent", label: "Recent" },
          ].map((filter) => (
            <Pressable
              key={filter.id}
              onPress={() => {
                triggerHaptic();
                setActiveFilter(filter.id as FilterType);
              }}
              style={[styles.pill, activeFilter === filter.id && styles.pillActive]}
            >
              <ThemedText style={[styles.pillText, activeFilter === filter.id && styles.pillTextActive]}>
                {filter.label}
              </ThemedText>
            </Pressable>
          ))}
        </View>

        {statsExpanded ? (
          <Animated.View
            entering={FadeInDown.springify()}
            style={[styles.statsSheet, { paddingBottom: insets.bottom + 18 }]}
          >
            <View style={styles.statsHeaderRow}>
              <ThemedText style={styles.statsSheetTitle}>Signal Overview</ThemedText>
              <Orbit size={16} color="#8EDCFF" />
            </View>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Activity size={14} color="#7EE6FF" />
                <ThemedText style={styles.statNum}>{stats.totalConnections}</ThemedText>
                <ThemedText style={styles.statLabel}>Total</ThemedText>
              </View>
              <View style={styles.statBox}>
                <Sparkles size={14} color="#98F5BE" />
                <ThemedText style={styles.statNum}>{stats.strongConnections}</ThemedText>
                <ThemedText style={styles.statLabel}>Strong</ThemedText>
              </View>
              <View style={styles.statBox}>
                <Binary size={14} color="#8DC2FF" />
                <ThemedText style={styles.statNum}>{stats.firstDegree}</ThemedText>
                <ThemedText style={styles.statLabel}>Direct</ThemedText>
              </View>
              <View style={styles.statBox}>
                <Orbit size={14} color="#B8C6FF" />
                <ThemedText style={styles.statNum}>{stats.secondDegree}</ThemedText>
                <ThemedText style={styles.statLabel}>Extended</ThemedText>
              </View>
            </View>
          </Animated.View>
        ) : null}

        <Pressable
          onPress={centerMap}
          style={[styles.fab, { bottom: insets.bottom + 28, right: 18 }]}
        >
          <BlurView intensity={28} tint="light" style={styles.fabBlur}>
            <LocateFixed size={20} color="#EAF6FF" />
          </BlurView>
        </Pressable>

        <Modal
          visible={!!selectedNode}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedNode(null)}
        >
          <Pressable style={styles.modalOverlay} onPress={() => setSelectedNode(null)}>
            <Animated.View entering={SlideInUp.springify()} style={styles.modalCard}>
              <View style={styles.modalHeader}>
                {selectedNode?.avatar_url ? (
                  <Image source={{ uri: selectedNode.avatar_url }} style={styles.modalAvatar} />
                ) : (
                  <View
                    style={[
                      styles.modalAvatarPlaceholder,
                      { backgroundColor: selectedNode ? getNodeRingColor(selectedNode) : "#555" },
                    ]}
                  >
                    <ThemedText style={styles.modalInitial}>
                      {selectedNode?.full_name.charAt(0)}
                    </ThemedText>
                  </View>
                )}

                <View style={styles.modalIdentity}>
                  <ThemedText style={styles.modalName}>{selectedNode?.full_name}</ThemedText>
                  <ThemedText style={styles.modalRole} numberOfLines={2}>
                    {selectedNode?.headline || selectedNode?.professional_category}
                  </ThemedText>
                </View>

                <Pressable onPress={() => setSelectedNode(null)} style={styles.closeBtn}>
                  <X size={20} color="#EAF4FF" />
                </Pressable>
              </View>

              <Pressable
                style={styles.modalActionBtn}
                onPress={() => {
                  setSelectedNode(null);
                  if (selectedNode) {
                    navigation.navigate("UserProfile", { userId: selectedNode.id });
                  }
                }}
              >
                <ThemedText style={styles.modalActionText}>Open Profile</ThemedText>
              </Pressable>
            </Animated.View>
          </Pressable>
        </Modal>
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#030813",
    overflow: "hidden",
  },
  canvasContainer: {
    width: 0,
    height: 0,
    alignItems: "center",
    justifyContent: "center",
  },

  centerAnchor: {
    position: "absolute",
    width: 0,
    height: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  centerNode: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
    shadowColor: "#4cd2ff",
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },
  centerAvatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
  },
  centerAvatarPlaceholder: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#2E91FF",
    alignItems: "center",
    justifyContent: "center",
  },
  centerInitial: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 18,
  },
  centerLabel: {
    position: "absolute",
    bottom: -26,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(2,12,24,0.78)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(146,216,255,0.3)",
  },
  centerLabelText: {
    color: "#DAF4FF",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },

  radarRing: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    borderColor: "rgba(87, 182, 255, 0.36)",
    borderWidth: 1,
  },

  nodeContainer: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  nodeInner: {
    width: "100%",
    height: "100%",
    borderRadius: 999,
    borderWidth: 2,
    padding: 2,
    backgroundColor: "#02060F",
    shadowColor: "#62C7FF",
    shadowOpacity: 0.18,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 0 },
  },
  nodeImage: {
    width: "100%",
    height: "100%",
    borderRadius: 999,
  },
  nodePlaceholder: {
    width: "100%",
    height: "100%",
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeInitial: {
    color: "#FFF",
    fontWeight: "800",
  },
  nodeSignalDot: {
    position: "absolute",
    right: -1,
    top: -1,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 1,
    borderColor: "#02060F",
  },
  nodeLabelName: {
    position: "absolute",
    bottom: -22,
    backgroundColor: "rgba(2,12,24,0.82)",
    borderWidth: 1,
    borderColor: "rgba(146,216,255,0.24)",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  nodeLabelText: {
    color: "#D7EDFF",
    fontSize: 10,
    maxWidth: 94,
    fontWeight: "600",
  },

  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 14,
    zIndex: 50,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#EAF4FF",
  },
  backButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  infoButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },

  filterContainer: {
    position: "absolute",
    left: 12,
    right: 12,
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 8,
    zIndex: 40,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(9,24,45,0.86)",
    borderWidth: 1,
    borderColor: "rgba(141, 193, 255, 0.2)",
  },
  pillActive: {
    backgroundColor: "rgba(61, 146, 224, 0.3)",
    borderColor: "rgba(149, 222, 255, 0.65)",
  },
  pillText: {
    color: "#9DB7D8",
    fontSize: 12,
    fontWeight: "700",
  },
  pillTextActive: {
    color: "#EAF6FF",
  },

  fab: {
    position: "absolute",
    width: 50,
    height: 50,
    borderRadius: 25,
    overflow: "hidden",
    zIndex: 50,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 5,
  },
  fabBlur: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(50, 140, 217, 0.76)",
  },

  statsSheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#081526",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    zIndex: 45,
    borderTopWidth: 1,
    borderColor: "rgba(124, 189, 255, 0.22)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  statsHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  statsSheetTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#EAF6FF",
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  statBox: {
    width: "48%",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 8,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(153, 199, 255, 0.16)",
    gap: 4,
  },
  statNum: {
    fontSize: 19,
    fontWeight: "800",
    color: "#F1F8FF",
  },
  statLabel: {
    fontSize: 11,
    color: "#A9C3E0",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.58)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#091628",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 22,
    paddingBottom: 34,
    borderTopWidth: 1,
    borderColor: "rgba(132, 199, 255, 0.25)",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },
  modalAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  modalAvatarPlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  modalInitial: {
    fontSize: 23,
    fontWeight: "800",
    color: "#FFF",
  },
  modalIdentity: {
    marginLeft: 14,
    flex: 1,
  },
  modalName: {
    fontSize: 19,
    fontWeight: "800",
    color: "#F2F8FF",
  },
  modalRole: {
    fontSize: 13,
    color: "#9FC0DF",
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  modalActionBtn: {
    backgroundColor: "#2E91FF",
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  modalActionText: {
    color: "#F5FBFF",
    fontSize: 15,
    fontWeight: "800",
  },
});
