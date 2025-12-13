import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withSpring,
    withSequence,
    withTiming,
    interpolate,
    Easing,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

interface AnimatedRefreshIndicatorProps {
    refreshing: boolean;
    progress?: number;
}

export function AnimatedRefreshIndicator({
    refreshing,
    progress = 0,
}: AnimatedRefreshIndicatorProps) {
    const rotation = useSharedValue(0);
    const scale = useSharedValue(0.8);
    const opacity = useSharedValue(0);
    const dotScale1 = useSharedValue(1);
    const dotScale2 = useSharedValue(1);
    const dotScale3 = useSharedValue(1);

    useEffect(() => {
        if (refreshing) {
            opacity.value = withTiming(1, { duration: 200 });
            scale.value = withSpring(1, { damping: 12 });
            rotation.value = withRepeat(
                withTiming(360, { duration: 1000, easing: Easing.linear }),
                -1,
                false
            );

            // Dot pulse animation
            dotScale1.value = withRepeat(
                withSequence(
                    withTiming(1.4, { duration: 300 }),
                    withTiming(1, { duration: 300 })
                ),
                -1,
                false
            );
            dotScale2.value = withRepeat(
                withSequence(
                    withTiming(1, { duration: 100 }),
                    withTiming(1.4, { duration: 300 }),
                    withTiming(1, { duration: 300 })
                ),
                -1,
                false
            );
            dotScale3.value = withRepeat(
                withSequence(
                    withTiming(1, { duration: 200 }),
                    withTiming(1.4, { duration: 300 }),
                    withTiming(1, { duration: 300 })
                ),
                -1,
                false
            );
        } else {
            opacity.value = withTiming(0, { duration: 200 });
            scale.value = withTiming(0.8, { duration: 200 });
            rotation.value = 0;
            dotScale1.value = 1;
            dotScale2.value = 1;
            dotScale3.value = 1;
        }
    }, [refreshing]);

    // Non-refreshing progress
    useEffect(() => {
        if (!refreshing && progress > 0) {
            opacity.value = withTiming(interpolate(progress, [0, 1], [0, 0.8]), {
                duration: 100,
            });
            scale.value = interpolate(progress, [0, 1], [0.5, 1]);
            rotation.value = interpolate(progress, [0, 1], [0, 180]);
        }
    }, [progress, refreshing]);

    const containerStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ scale: scale.value }, { rotate: `${rotation.value}deg` }],
    }));

    const dot1Style = useAnimatedStyle(() => ({
        transform: [{ scale: dotScale1.value }],
    }));

    const dot2Style = useAnimatedStyle(() => ({
        transform: [{ scale: dotScale2.value }],
    }));

    const dot3Style = useAnimatedStyle(() => ({
        transform: [{ scale: dotScale3.value }],
    }));

    return (
        <View style={styles.container}>
            <Animated.View style={[styles.spinner, containerStyle]}>
                <LinearGradient
                    colors={["#6366f1", "#a855f7", "#6366f1"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.gradientRing}
                />
                <View style={styles.innerCircle} />
            </Animated.View>

            {/* Animated dots */}
            {refreshing && (
                <View style={styles.dotsContainer}>
                    <Animated.View style={[styles.dot, dot1Style]} />
                    <Animated.View style={[styles.dot, dot2Style]} />
                    <Animated.View style={[styles.dot, dot3Style]} />
                </View>
            )}
        </View>
    );
}

// Custom Skeleton Loading Component
interface SkeletonProps {
    width: number | string;
    height: number;
    borderRadius?: number;
    style?: any;
}

export function Skeleton({ width, height, borderRadius = 8, style }: SkeletonProps) {
    const shimmerPosition = useSharedValue(-1);

    useEffect(() => {
        shimmerPosition.value = withRepeat(
            withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
            -1,
            false
        );
    }, []);

    const shimmerStyle = useAnimatedStyle(() => ({
        transform: [
            {
                translateX: interpolate(
                    shimmerPosition.value,
                    [-1, 1],
                    [-100, 100]
                ),
            },
        ],
    }));

    return (
        <View
            style={[
                styles.skeleton,
                {
                    width,
                    height,
                    borderRadius,
                },
                style,
            ]}
        >
            <Animated.View style={[styles.shimmer, shimmerStyle]}>
                <LinearGradient
                    colors={[
                        "transparent",
                        "rgba(255, 255, 255, 0.1)",
                        "transparent",
                    ]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={StyleSheet.absoluteFill}
                />
            </Animated.View>
        </View>
    );
}

// Card Skeleton for loading states
export function CardSkeleton() {
    return (
        <View style={styles.cardSkeleton}>
            <View style={styles.cardSkeletonRow}>
                <Skeleton width={48} height={48} borderRadius={24} />
                <View style={styles.cardSkeletonContent}>
                    <Skeleton width="70%" height={16} />
                    <Skeleton width="50%" height={12} style={{ marginTop: 8 }} />
                </View>
            </View>
        </View>
    );
}

// List Skeleton
export function ListSkeleton({ count = 5 }: { count?: number }) {
    return (
        <View style={styles.listSkeleton}>
            {[...Array(count)].map((_, i) => (
                <CardSkeleton key={i} />
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: "center",
        justifyContent: "center",
        height: 60,
    },
    spinner: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
    },
    gradientRing: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
    },
    innerCircle: {
        position: "absolute",
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: "#050505",
    },
    dotsContainer: {
        flexDirection: "row",
        marginTop: 12,
        gap: 6,
    },
    dot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: "#6366f1",
    },
    skeleton: {
        backgroundColor: "#1a1a1a",
        overflow: "hidden",
    },
    shimmer: {
        ...StyleSheet.absoluteFillObject,
        width: 100,
    },
    cardSkeleton: {
        backgroundColor: "#121212",
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
    },
    cardSkeletonRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    cardSkeletonContent: {
        flex: 1,
        marginLeft: 12,
    },
    listSkeleton: {
        paddingHorizontal: 16,
    },
});

export default AnimatedRefreshIndicator;
