import React, { useState, useEffect } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    Dimensions,
    Platform,
    Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withSequence,
    FadeIn,
    FadeInDown,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Camera,
    Flashlight,
    FlashlightOff,
    Image as ImageIcon,
    Users,
    CheckCircle,
    XCircle,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CameraView, useCameraPermissions } from "expo-camera";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import { ConnectionSuccessAnimation } from "@/components/ConnectionSuccessAnimation";

const { width, height } = Dimensions.get("window");

interface ScannerScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

interface ScanResult {
    type: string;
    userId: string;
    name: string;
}

interface ConnectedProfile {
    full_name: string;
    avatar_url: string | null;
}

export default function ScannerScreen({ navigation }: ScannerScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const [permission, requestPermission] = useCameraPermissions();
    const [hasScanned, setHasScanned] = useState(false);
    const [flashOn, setFlashOn] = useState(false);
    const [scanResult, setScanResult] = useState<ScanResult | null>(null);
    const [isConnecting, setIsConnecting] = useState(false);
    const [connectionStatus, setConnectionStatus] = useState<"success" | "error" | null>(null);
    const [showCelebration, setShowCelebration] = useState(false);
    const [connectedProfile, setConnectedProfile] = useState<ConnectedProfile | null>(null);
    const [myProfile, setMyProfile] = useState<ConnectedProfile | null>(null);

    const scanLinePosition = useSharedValue(0);

    useEffect(() => {
        // Animate scan line
        const animate = () => {
            scanLinePosition.value = withSequence(
                withSpring(200, { damping: 15 }),
                withSpring(0, { damping: 15 })
            );
        };
        const interval = setInterval(animate, 2000);
        return () => clearInterval(interval);
    }, []);

    const triggerHaptic = async (type: "success" | "error" | "light" = "light") => {
        if (Platform.OS === "web") return;
        try {
            if (type === "success") {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } else if (type === "error") {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            } else {
                await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }
        } catch { }
    };

    const handleBarCodeScanned = async ({ type, data }: { type: string; data: string }) => {
        if (hasScanned) return;
        setHasScanned(true);
        triggerHaptic();

        try {
            const parsed = JSON.parse(data);

            if (parsed.type === "nex_connect" && parsed.userId) {
                setScanResult(parsed);
                // Automatically try to connect
                await handleConnect(parsed.userId);
            } else {
                Alert.alert("Invalid QR Code", "This QR code is not a NEX networking card.");
                setHasScanned(false);
            }
        } catch (e) {
            Alert.alert("Invalid QR Code", "Could not read this QR code.");
            setHasScanned(false);
        }
    };

    const handleConnect = async (targetUserId: string) => {
        if (!user) return;
        if (targetUserId === user.id) {
            Alert.alert("Oops!", "You can't connect with yourself.");
            setHasScanned(false);
            setScanResult(null);
            return;
        }

        setIsConnecting(true);

        try {
            // Check if already connected
            const { data: existingConnection } = await supabase
                .from("connections")
                .select("id")
                .eq("user_id", user.id)
                .eq("connected_user_id", targetUserId)
                .single();

            if (existingConnection) {
                // Already connected - navigate to their profile
                triggerHaptic("success");
                Alert.alert(
                    "Already Connected! 🤝",
                    "You're already connected with this person. View their profile?",
                    [
                        {
                            text: "Cancel",
                            style: "cancel",
                            onPress: () => {
                                setHasScanned(false);
                                setScanResult(null);
                            }
                        },
                        {
                            text: "View Profile",
                            onPress: () => {
                                setHasScanned(false);
                                setScanResult(null);
                                navigation.navigate("ConnectionDetail", { id: targetUserId });
                            }
                        }
                    ]
                );
                setIsConnecting(false);
                return;
            }

            // Fetch both profiles for the celebration animation
            const [targetProfileResult, myProfileResult] = await Promise.all([
                supabase
                    .from("profiles")
                    .select("full_name, avatar_url")
                    .eq("id", targetUserId)
                    .single(),
                supabase
                    .from("profiles")
                    .select("full_name, avatar_url")
                    .eq("id", user.id)
                    .single()
            ]);

            if (targetProfileResult.data) {
                setConnectedProfile(targetProfileResult.data);
            }
            if (myProfileResult.data) {
                setMyProfile(myProfileResult.data);
            }

            // Use secure RPC function to create bi-directional connection
            // This handles RLS policies and creates both directions in one transaction
            const { data: rpcResult, error: rpcError } = await supabase.rpc("create_connection", {
                target_user_id: targetUserId,
                connection_method: "qr"
            });

            if (rpcError) {
                // Fallback: try direct insert if RPC doesn't exist
                console.log("RPC failed, trying direct insert:", rpcError);

                // Create connection - only insert our side (RLS will allow this)
                const { error: insertError } = await supabase.from("connections").insert({
                    user_id: user.id,
                    connected_user_id: targetUserId,
                    connected_via: "qr",
                });

                if (insertError) throw insertError;

                // Update connection counts
                try {
                    await supabase.rpc("increment_connection_count", {
                        user_id_1: user.id,
                        user_id_2: targetUserId,
                    });
                } catch {
                    // Manual update - just log, RPC handles counts
                    console.log("increment_connection_count RPC not available");
                }

                // Send notification
                await supabase.from("notifications").insert({
                    user_id: targetUserId,
                    title: "New Connection! 🤝",
                    message: `Someone just connected with you via QR code.`,
                    type: "connection_accepted",
                    related_user_id: user.id,
                });
            } else if (rpcResult && !rpcResult.success) {
                // RPC returned an error
                throw new Error(rpcResult.error || "Connection failed");
            }

            // Update scan count on target's business card
            const { data: card } = await supabase
                .from("business_cards")
                .select("scan_count")
                .eq("user_id", targetUserId)
                .single();

            if (card) {
                await supabase
                    .from("business_cards")
                    .update({ scan_count: (card.scan_count || 0) + 1 })
                    .eq("user_id", targetUserId);
            }

            triggerHaptic("success");
            setConnectionStatus("success");

            // Show celebration animation
            setShowCelebration(true);
        } catch (e: any) {
            console.log("Connection error:", e);
            triggerHaptic("error");
            setConnectionStatus("error");
            Alert.alert("Connection Failed", e.message || "Could not connect. Please try again.");
            setTimeout(() => {
                setHasScanned(false);
                setScanResult(null);
                setConnectionStatus(null);
            }, 2000);
        } finally {
            setIsConnecting(false);
        }
    };

    const scanLineStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: scanLinePosition.value }],
    }));

    // Permission not granted yet
    if (!permission?.granted) {
        return (
            <View style={styles.container}>
                <LinearGradient
                    colors={["#0f172a", "#050505", "#050505"]}
                    style={StyleSheet.absoluteFill}
                />
                <View style={styles.permissionContainer}>
                    <Camera size={64} color="#6366f1" />
                    <ThemedText style={styles.permissionTitle}>
                        Camera Access Required
                    </ThemedText>
                    <ThemedText style={styles.permissionText}>
                        We need camera access to scan QR codes and connect with other users.
                    </ThemedText>
                    <Pressable onPress={requestPermission}>
                        <LinearGradient
                            colors={["#6366f1", "#a855f7"]}
                            style={styles.permissionButton}
                        >
                            <ThemedText style={styles.permissionButtonText}>
                                Grant Access
                            </ThemedText>
                        </LinearGradient>
                    </Pressable>
                    <Pressable
                        onPress={() => navigation.goBack()}
                        style={styles.cancelButton}
                    >
                        <ThemedText style={styles.cancelText}>Cancel</ThemedText>
                    </Pressable>
                </View>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            {/* Camera View */}
            <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                enableTorch={flashOn}
                barcodeScannerSettings={{
                    barcodeTypes: ["qr"],
                }}
                onBarcodeScanned={hasScanned ? undefined : handleBarCodeScanned}
            />

            {/* Overlay */}
            <View style={styles.overlay}>
                {/* Header */}
                <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
                    <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
                        <ArrowLeft size={24} color="#FFFFFF" />
                    </Pressable>
                    <ThemedText style={styles.headerTitle}>Scan to Connect</ThemedText>
                    <Pressable
                        onPress={() => {
                            triggerHaptic();
                            setFlashOn(!flashOn);
                        }}
                        style={styles.flashButton}
                    >
                        {flashOn ? (
                            <Flashlight size={24} color="#f59e0b" />
                        ) : (
                            <FlashlightOff size={24} color="#FFFFFF" />
                        )}
                    </Pressable>
                </View>

                {/* Scan Frame */}
                <View style={styles.scanFrameContainer}>
                    <View style={styles.scanFrame}>
                        {/* Corner decorations */}
                        <View style={[styles.corner, styles.cornerTopLeft]} />
                        <View style={[styles.corner, styles.cornerTopRight]} />
                        <View style={[styles.corner, styles.cornerBottomLeft]} />
                        <View style={[styles.corner, styles.cornerBottomRight]} />

                        {/* Scan line animation */}
                        {!hasScanned && (
                            <Animated.View style={[styles.scanLine, scanLineStyle]}>
                                <LinearGradient
                                    colors={["transparent", "#6366f1", "transparent"]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                    style={styles.scanLineGradient}
                                />
                            </Animated.View>
                        )}

                        {/* Success/Error overlay */}
                        {connectionStatus && (
                            <Animated.View entering={FadeIn} style={styles.statusOverlay}>
                                {connectionStatus === "success" ? (
                                    <>
                                        <CheckCircle size={64} color="#22c55e" />
                                        <ThemedText style={styles.statusText}>Connected!</ThemedText>
                                    </>
                                ) : (
                                    <>
                                        <XCircle size={64} color="#ef4444" />
                                        <ThemedText style={styles.statusText}>Failed</ThemedText>
                                    </>
                                )}
                            </Animated.View>
                        )}
                    </View>
                </View>

                {/* Instructions */}
                <Animated.View
                    entering={FadeInDown.delay(300)}
                    style={[styles.instructions, { paddingBottom: insets.bottom + 32 }]}
                >
                    <BlurView intensity={40} tint="dark" style={styles.instructionsBlur}>
                        <Users size={24} color="#6366f1" />
                        <ThemedText style={styles.instructionsText}>
                            {hasScanned && scanResult
                                ? `Connecting with ${scanResult.name}...`
                                : "Point your camera at someone's NEX QR code"}
                        </ThemedText>
                    </BlurView>
                </Animated.View>
            </View>

            {/* Connection Success Celebration */}
            <ConnectionSuccessAnimation
                visible={showCelebration}
                yourAvatar={myProfile?.avatar_url}
                yourName={myProfile?.full_name || "You"}
                theirAvatar={connectedProfile?.avatar_url}
                theirName={connectedProfile?.full_name || scanResult?.name || "New Connection"}
                onComplete={() => {
                    setShowCelebration(false);
                    if (scanResult) {
                        navigation.replace("ConnectionDetail", { id: scanResult.userId });
                    }
                }}
            />
        </View>
    );
}

const FRAME_SIZE = width * 0.7;

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#000",
    },
    overlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.4)",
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
        backgroundColor: "rgba(30, 30, 30, 0.8)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    flashButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "rgba(30, 30, 30, 0.8)",
        alignItems: "center",
        justifyContent: "center",
    },
    scanFrameContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    scanFrame: {
        width: FRAME_SIZE,
        height: FRAME_SIZE,
        position: "relative",
    },
    corner: {
        position: "absolute",
        width: 32,
        height: 32,
        borderColor: "#6366f1",
        borderWidth: 4,
    },
    cornerTopLeft: {
        top: 0,
        left: 0,
        borderRightWidth: 0,
        borderBottomWidth: 0,
        borderTopLeftRadius: 12,
    },
    cornerTopRight: {
        top: 0,
        right: 0,
        borderLeftWidth: 0,
        borderBottomWidth: 0,
        borderTopRightRadius: 12,
    },
    cornerBottomLeft: {
        bottom: 0,
        left: 0,
        borderRightWidth: 0,
        borderTopWidth: 0,
        borderBottomLeftRadius: 12,
    },
    cornerBottomRight: {
        bottom: 0,
        right: 0,
        borderLeftWidth: 0,
        borderTopWidth: 0,
        borderBottomRightRadius: 12,
    },
    scanLine: {
        position: "absolute",
        left: 16,
        right: 16,
        height: 2,
    },
    scanLineGradient: {
        flex: 1,
        borderRadius: 1,
    },
    statusOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(0, 0, 0, 0.8)",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 12,
    },
    statusText: {
        fontSize: 24,
        fontWeight: "700",
        color: "#FFFFFF",
        marginTop: 16,
    },
    instructions: {
        paddingHorizontal: 24,
    },
    instructionsBlur: {
        flexDirection: "row",
        alignItems: "center",
        padding: 20,
        borderRadius: 16,
        backgroundColor: "rgba(30, 30, 30, 0.8)",
        gap: 12,
    },
    instructionsText: {
        flex: 1,
        fontSize: 16,
        color: "#FFFFFF",
    },
    permissionContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 32,
    },
    permissionTitle: {
        fontSize: 24,
        fontWeight: "700",
        color: "#FFFFFF",
        marginTop: 24,
        textAlign: "center",
    },
    permissionText: {
        fontSize: 16,
        color: "#757575",
        marginTop: 12,
        textAlign: "center",
        lineHeight: 24,
    },
    permissionButton: {
        marginTop: 32,
        paddingVertical: 16,
        paddingHorizontal: 48,
        borderRadius: 16,
    },
    permissionButtonText: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    cancelButton: {
        marginTop: 16,
        padding: 16,
    },
    cancelText: {
        fontSize: 16,
        color: "#757575",
    },
});
