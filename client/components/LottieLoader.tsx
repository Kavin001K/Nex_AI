import React, { useEffect, useRef, useState } from "react";
import { View, StyleSheet, ActivityIndicator, Animated, Easing } from "react-native";
import LottieView from "lottie-react-native";
import { ThemedText } from "./ThemedText";

interface LottieLoaderProps {
    size?: "small" | "medium" | "large";
    message?: string;
    color?: string;
}

/**
 * Premium Lottie-based loading component
 * Falls back to ActivityIndicator if Lottie fails to load
 */
export function LottieLoader({
    size = "medium",
    message,
    color = "#6366f1",
}: LottieLoaderProps) {
    const dimensions = {
        small: 60,
        medium: 120,
        large: 180,
    };

    const dim = dimensions[size];
    const [useFallback, setUseFallback] = useState(false);

    if (useFallback) {
        return (
            <View style={styles.container}>
                <ActivityIndicator
                    size={size === "small" ? "small" : "large"}
                    color={color}
                />
                {message && (
                    <ThemedText style={styles.message}>{message}</ThemedText>
                )}
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <LottieView
                source={require("@/assets/animations/loading.json")}
                autoPlay
                loop
                style={{ width: dim, height: dim }}
                onAnimationFailure={() => setUseFallback(true)}
            />
            {message && (
                <ThemedText style={styles.message}>{message}</ThemedText>
            )}
        </View>
    );
}

/**
 * Shimmer-based skeleton loader for premium feel
 */
export function SkeletonLoader({
    width: skeletonWidth = 100,
    height = 20
}: {
    width?: number;
    height?: number
}) {
    const shimmerAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const shimmer = Animated.loop(
            Animated.timing(shimmerAnim, {
                toValue: 1,
                duration: 1500,
                easing: Easing.linear,
                useNativeDriver: true,
            })
        );
        shimmer.start();
        return () => shimmer.stop();
    }, [shimmerAnim]);

    const translateX = shimmerAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [-200, 200],
    });

    return (
        <View style={[styles.skeleton, { width: skeletonWidth, height, borderRadius: height / 2 }]}>
            <Animated.View
                style={[
                    styles.shimmer,
                    { transform: [{ translateX }] },
                ]}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
    },
    message: {
        marginTop: 16,
        fontSize: 14,
        color: "#9ca3af",
        textAlign: "center",
    },
    skeleton: {
        backgroundColor: "#1E1E1E",
        overflow: "hidden",
    },
    shimmer: {
        width: "100%",
        height: "100%",
        backgroundColor: "rgba(255, 255, 255, 0.1)",
    },
});
