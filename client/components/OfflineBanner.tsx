/**
 * Offline Banner Component
 * 
 * Shows a subtle banner when the device loses network connectivity.
 * Uses @react-native-community/netinfo for real-time detection.
 */

import React, { useState, useEffect } from "react";
import { StyleSheet, View, Platform } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import Animated, {
    FadeIn,
    FadeOut,
    SlideInUp,
    SlideOutUp,
} from "react-native-reanimated";
import { WifiOff, RefreshCw } from "lucide-react-native";
import { ThemedText } from "./ThemedText";

interface OfflineBannerProps {
    /** Show in compact mode (just icon) */
    compact?: boolean;
}

export function OfflineBanner({ compact = false }: OfflineBannerProps) {
    const [isOffline, setIsOffline] = useState(false);
    const [isReconnecting, setIsReconnecting] = useState(false);

    useEffect(() => {
        // Subscribe to network state updates
        const unsubscribe = NetInfo.addEventListener((state) => {
            const offline = !state.isConnected || !state.isInternetReachable;

            // If we were offline and now coming back online
            if (isOffline && !offline) {
                setIsReconnecting(true);
                setTimeout(() => {
                    setIsReconnecting(false);
                    setIsOffline(false);
                }, 1500);
            } else {
                setIsOffline(offline);
            }
        });

        return () => unsubscribe();
    }, [isOffline]);

    if (!isOffline && !isReconnecting) return null;

    if (compact) {
        return (
            <Animated.View
                entering={FadeIn.duration(300)}
                exiting={FadeOut.duration(300)}
                style={styles.compactContainer}
            >
                {isReconnecting ? (
                    <RefreshCw size={16} color="#22c55e" />
                ) : (
                    <WifiOff size={16} color="#ef4444" />
                )}
            </Animated.View>
        );
    }

    return (
        <Animated.View
            entering={SlideInUp.duration(300)}
            exiting={SlideOutUp.duration(300)}
            style={[
                styles.container,
                isReconnecting && styles.containerReconnecting,
            ]}
        >
            <View style={styles.content}>
                {isReconnecting ? (
                    <>
                        <RefreshCw size={16} color="#22c55e" />
                        <ThemedText style={styles.textReconnecting}>
                            Back online!
                        </ThemedText>
                    </>
                ) : (
                    <>
                        <WifiOff size={16} color="#FFFFFF" />
                        <ThemedText style={styles.text}>
                            No internet connection
                        </ThemedText>
                    </>
                )}
            </View>
        </Animated.View>
    );
}

/**
 * Hook to get current network status
 */
export function useNetworkStatus() {
    const [isConnected, setIsConnected] = useState(true);
    const [connectionType, setConnectionType] = useState<string | null>(null);

    useEffect(() => {
        const unsubscribe = NetInfo.addEventListener((state) => {
            setIsConnected(state.isConnected ?? true);
            setConnectionType(state.type);
        });

        return () => unsubscribe();
    }, []);

    return { isConnected, connectionType };
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: "rgba(239, 68, 68, 0.95)",
        paddingVertical: 8,
        paddingHorizontal: 16,
        alignItems: "center",
        justifyContent: "center",
    },
    containerReconnecting: {
        backgroundColor: "rgba(34, 197, 94, 0.95)",
    },
    content: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    text: {
        color: "#FFFFFF",
        fontSize: 13,
        fontWeight: "600",
    },
    textReconnecting: {
        color: "#FFFFFF",
        fontSize: 13,
        fontWeight: "600",
    },
    compactContainer: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: "rgba(30, 30, 30, 0.9)",
        alignItems: "center",
        justifyContent: "center",
    },
});
