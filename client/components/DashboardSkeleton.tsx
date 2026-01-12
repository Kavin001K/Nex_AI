import React from "react";
import { View, StyleSheet, Dimensions } from "react-native";
import { SkeletonLoader } from "./LottieLoader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";

const { width } = Dimensions.get("window");

export function DashboardSkeleton() {
    const insets = useSafeAreaInsets();

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#020205", "#0a0a1a", "#051015"]}
                style={StyleSheet.absoluteFill}
            />

            <View style={[styles.content, { paddingTop: insets.top + 20 }]}>
                {/* Header Skeleton */}
                <View style={styles.header}>
                    <View>
                        <SkeletonLoader width={100} height={16} />
                        <View style={{ marginTop: 8 }}>
                            <SkeletonLoader width={150} height={28} />
                        </View>
                    </View>
                    <View style={styles.notifPlaceholder} />
                </View>

                {/* Card Skeleton */}
                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <View style={styles.avatarPlaceholder} />
                        <View style={styles.cardInfo}>
                            <SkeletonLoader width={120} height={20} />
                            <View style={{ marginTop: 8 }}>
                                <SkeletonLoader width={80} height={14} />
                            </View>
                        </View>
                    </View>
                    <View style={styles.statsRow}>
                        <SkeletonLoader width={width * 0.3} height={40} />
                        <SkeletonLoader width={width * 0.3} height={40} />
                    </View>
                    <View style={{ marginTop: 16 }}>
                        <SkeletonLoader width={width - 80} height={48} />
                    </View>
                </View>

                {/* Quick Actions Skeleton */}
                <View style={{ marginTop: 32 }}>
                    <SkeletonLoader width={120} height={24} />
                    <View style={styles.actionsGrid}>
                        {[1, 2, 3, 4].map((i) => (
                            <View key={i} style={styles.actionPlaceholder} />
                        ))}
                    </View>
                </View>

                {/* Recent Connections Skeleton */}
                <View style={{ marginTop: 32 }}>
                    <SkeletonLoader width={160} height={24} />
                    <View style={styles.connectionsRow}>
                        {[1, 2, 3].map((i) => (
                            <View key={i} style={styles.connectionPlaceholder} />
                        ))}
                    </View>
                </View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#020205",
    },
    content: {
        paddingHorizontal: 20,
    },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 24,
    },
    notifPlaceholder: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255,255,255,0.05)",
    },
    card: {
        padding: 24,
        borderRadius: 24,
        backgroundColor: "rgba(255,255,255,0.03)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.1)",
    },
    cardHeader: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 24,
    },
    avatarPlaceholder: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: "rgba(255,255,255,0.05)",
        marginRight: 16,
    },
    cardInfo: {
        flex: 1,
    },
    statsRow: {
        flexDirection: "row",
        justifyContent: "space-around",
        backgroundColor: "rgba(0,0,0,0.2)",
        borderRadius: 16,
        padding: 16,
    },
    actionsGrid: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 16,
    },
    actionPlaceholder: {
        width: (width - 40 - 36) / 4,
        aspectRatio: 1,
        borderRadius: 20,
        backgroundColor: "rgba(255,255,255,0.05)",
    },
    connectionsRow: {
        flexDirection: "row",
        marginTop: 16,
        gap: 12,
    },
    connectionPlaceholder: {
        width: 110,
        height: 140,
        borderRadius: 20,
        backgroundColor: "rgba(255,255,255,0.05)",
    },
});
