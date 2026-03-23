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

import { BlurView } from "expo-blur";

export function OfflineBanner({ compact = false }: OfflineBannerProps) {
  const [isOffline, setIsOffline] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const offline = !state.isConnected || (state.isInternetReachable === false);
      
      if (isOffline && !offline) {
        setIsReconnecting(true);
        setTimeout(() => {
          setIsReconnecting(false);
          setIsOffline(false);
        }, 3000);
      } else if (offline !== isOffline) {
        setIsOffline(offline);
      }
    });
    return () => unsubscribe();
  }, [isOffline]);

  if (!isOffline && !isReconnecting) return null;

  return (
    <Animated.View
      entering={SlideInUp.springify().damping(15)}
      exiting={SlideOutUp.springify().damping(15)}
      style={[
        styles.container,
        isReconnecting ? styles.containerReconnecting : styles.containerOffline
      ]}
    >
      <BlurView intensity={25} style={StyleSheet.absoluteFill} tint="dark" />
      <View style={styles.content}>
        {isReconnecting ? (
          <>
            <View style={styles.glowGreen} />
            <RefreshCw size={14} color="#4ade80" />
            <ThemedText style={styles.textReconnecting}>System Online</ThemedText>
          </>
        ) : (
          <>
            <View style={styles.glowRed} />
            <WifiOff size={14} color="#f87171" />
            <ThemedText style={styles.textOffline}>Offline Mode</ThemedText>
          </>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 44,
    width: '100%',
    alignItems: "center",
    justifyContent: "center",
    overflow: 'hidden',
    borderBottomWidth: 1,
  },
  containerOffline: {
    backgroundColor: "rgba(239, 68, 68, 0.15)",
    borderBottomColor: "rgba(239, 68, 68, 0.3)",
  },
  containerReconnecting: {
    backgroundColor: "rgba(34, 197, 94, 0.15)",
    borderBottomColor: "rgba(34, 197, 94, 0.3)",
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    zIndex: 1,
  },
  textOffline: {
    color: "#fca5a5",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  textReconnecting: {
    color: "#86efac",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  glowRed: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#ef4444',
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 6,
  },
  glowGreen: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#22c55e',
    shadowColor: '#22c55e',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 6,
  },
});
