import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    Dimensions,
    Platform,
    Alert,
    Text,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withSequence,
    withTiming,
    withRepeat,
    withDelay,
    FadeIn,
    FadeInDown,
    interpolate,
    Extrapolation,
    Easing,
    runOnJS,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import {
    ArrowLeft,
    Camera,
    Flashlight,
    FlashlightOff,
    Users,
    CheckCircle,
    XCircle,
    QrCode,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CameraView, useCameraPermissions } from "expo-camera";
import Svg, { Path } from "react-native-svg";

import { ThemedText } from "@/components/ThemedText";
import ConnectionSuccessModal from "@/components/ConnectionSuccessModal";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import NetworkService from "@/lib/NetworkService";

const { width, height } = Dimensions.get("window");
const SCAN_SIZE = width * 0.7;
const CORNER_LENGTH = 40;
const CORNER_THICKNESS = 4;

// --- PARTICLE SYSTEM ---
const NUM_PARTICLES = 25;

const Particle = ({ active }: { active: boolean }) => {
    // Random position within the scan box (PERCENTAGE 0-100)
    const randomX = useMemo(() => Math.random() * 100, []);
    const randomY = useMemo(() => Math.random() * 100, []);
    const delay = useMemo(() => Math.random() * 2000, []);

    // Animation value (0 = invisible, 1 = fully visible)
    const opacity = useSharedValue(0);

    useEffect(() => {
        if (active) {
            opacity.value = withDelay(
                delay,
                withRepeat(
                    withSequence(
                        withTiming(1, { duration: 300 }), // Fade in
                        withTiming(1, { duration: 200 }), // Stay
                        withTiming(0, { duration: 300 }), // Fade out
                        withTiming(0, { duration: Math.random() * 1000 + 500 }) // Wait before next loop
                    ),
                    -1,
                    false
                )
            );
        } else {
            opacity.value = withTiming(0);
        }
    }, [active]);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ scale: interpolate(opacity.value, [0, 1], [0.5, 1.2]) }],
    }));

    return (
        <Animated.View
            style={[
                styles.particle,
                {
                    left: `${randomX}%`,
                    top: `${randomY}%`,
                },
                animatedStyle,
            ]}
        />
    );
};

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
    const [isCameraActive, setIsCameraActive] = useState(true);

    // Corner Glow Animation
    const cornerGlow = useSharedValue(0.8);

    useEffect(() => {
        cornerGlow.value = withRepeat(
            withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
            -1,
            true
        );
    }, []);

    useFocusEffect(
        useCallback(() => {
            setIsCameraActive(true);
            return () => {
                setIsCameraActive(false);
                setFlashOn(false);
            };
        }, [])
    );

    const cornerAnimatedStyle = useAnimatedStyle(() => ({
        opacity: cornerGlow.value,
        shadowOpacity: interpolate(cornerGlow.value, [0.8, 1], [0.3, 0.8]),
    }));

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
        triggerHaptic("success"); // Stronger haptic on scan
        setFlashOn(false); // Turn off flash

        console.log("Scanned QR data:", data);

        try {
            // Try to parse as JSON first
            let parsed: any;

            try {
                parsed = JSON.parse(data);
            } catch {
                // Not JSON - check if it's a NEX deep link URL
                if (data.startsWith("nex://connect/")) {
                    const userId = data.replace("nex://connect/", "");
                    if (userId && userId.length > 10) {
                        parsed = { type: "nex_connect", userId };
                    }
                }
            }

            if (parsed && parsed.type === "nex_connect" && parsed.userId) {
                // NEX Connect QR
                setScanResult({
                    type: parsed.type,
                    userId: parsed.userId,
                    name: parsed.name || "Unknown"
                });
                // Slight delay to let the user see the "Scanned" state
                setTimeout(() => handleConnect(parsed.userId), 500);
            } else if (parsed && parsed.type === "nex_event_pass" && parsed.code) {
                // Event entry pass QR - redirect to event scanner info
                Alert.alert(
                    "Event Entry Pass",
                    `This is an event entry pass.\n\nPass Code: ${parsed.code}${parsed.event ? `\nEvent: ${parsed.event}` : ""}\n\nUse the Event Scanner in your dashboard to check in attendees.`,
                    [
                        { text: "OK", onPress: () => { setHasScanned(false); } }
                    ]
                );
            } else if (parsed && parsed.userId) {
                // Generic NEX QR with userId
                setScanResult({
                    type: "nex_connect",
                    userId: parsed.userId,
                    name: parsed.name || "Unknown"
                });
                setTimeout(() => handleConnect(parsed.userId), 500);
            } else {
                // Unknown QR format
                Alert.alert(
                    "Invalid QR Code",
                    "This QR code is not a NEX networking card. Make sure you're scanning a NEX user's QR code.",
                    [{ text: "Try Again", onPress: () => setHasScanned(false) }]
                );
            }
        } catch (e: any) {
            console.log("QR Scan error:", e);
            Alert.alert("Scan Error", "Could not process this QR code.", [{ text: "OK", onPress: () => setHasScanned(false) }]);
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
                .or(`and(user_id.eq.${user.id},connected_user_id.eq.${targetUserId}),and(user_id.eq.${targetUserId},connected_user_id.eq.${user.id})`)
                .limit(1)
                .maybeSingle();

            if (existingConnection) {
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

            // Fetch profiles
            const [targetProfileResult, myProfileResult] = await Promise.all([
                supabase.from("profiles").select("full_name, avatar_url").eq("id", targetUserId).single(),
                supabase.from("profiles").select("full_name, avatar_url").eq("id", user.id).single()
            ]);

            if (targetProfileResult.data) setConnectedProfile(targetProfileResult.data);
            if (myProfileResult.data) setMyProfile(myProfileResult.data);

            // Instant connect
            const connectResult = await NetworkService.instantConnect(targetUserId, "qr");
            if (!connectResult.success) throw new Error(connectResult.message || "Connection failed");

            // Update scan count
            try {
                await supabase.rpc('increment_scan_count', { row_id: targetUserId });
            } catch (e) { console.log(e) }

            triggerHaptic("success");
            setConnectionStatus("success");
            setShowCelebration(true);
        } catch (e: any) {
            console.log("Connection error:", e);
            triggerHaptic("error");
            setConnectionStatus("error");
            Alert.alert("Connection Failed", e.message || "Could not connect.");
            setTimeout(() => {
                setHasScanned(false);
                setScanResult(null);
                setConnectionStatus(null);
            }, 2000);
        } finally {
            setIsConnecting(false);
        }
    };

    // Permission Handling
    if (!permission?.granted) {
        return (
            <View style={styles.permissionContainer}>
                <LinearGradient colors={["#0f172a", "#050505"]} style={StyleSheet.absoluteFill} />
                <Camera size={64} color="#6366f1" />
                <ThemedText style={styles.permissionTitle}>Camera Access Required</ThemedText>
                <ThemedText style={styles.permissionText}>We need camera access to scan QR codes and connect with other users.</ThemedText>
                <Pressable onPress={requestPermission} style={styles.permissionButton}>
                    <Text style={styles.permissionButtonText}>Grant Access</Text>
                </Pressable>
                <Pressable onPress={() => navigation.goBack()} style={styles.cancelButton}>
                    <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            {/* Camera Preview */}
            {isCameraActive && (
                <CameraView
                    style={StyleSheet.absoluteFill}
                    facing="back"
                    enableTorch={flashOn}
                    barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                    onBarcodeScanned={hasScanned ? undefined : handleBarCodeScanned}
                />
            )}

            {/* Dark Overlay with Transparent Cutout */}
            <View style={styles.overlayContainer}>
                <View style={[styles.overlaySide, { height: (height - SCAN_SIZE) / 2 }]} />
                <View style={styles.overlayCenterRow}>
                    <View style={styles.overlaySide} />
                    <View style={styles.scanWindow}>
                        {/* SCI-FI PARTICLES */}
                        {!hasScanned && (
                            <View style={StyleSheet.absoluteFill}>
                                {Array.from({ length: NUM_PARTICLES }).map((_, i) => (
                                    <Particle key={i} active={!hasScanned} />
                                ))}
                            </View>
                        )}

                        {/* Neon Corner Brackets */}
                        <Animated.View style={[StyleSheet.absoluteFill, cornerAnimatedStyle]}>
                            {/* Top Left */}
                            <Svg style={styles.cornerTopLeft} width={CORNER_LENGTH} height={CORNER_LENGTH}>
                                <Path d={`M0,${CORNER_LENGTH} L0,0 L${CORNER_LENGTH},0`} stroke="#22d3ee" strokeWidth={CORNER_THICKNESS} fill="none" />
                            </Svg>
                            {/* Top Right */}
                            <Svg style={styles.cornerTopRight} width={CORNER_LENGTH} height={CORNER_LENGTH}>
                                <Path d={`M0,0 L${CORNER_LENGTH},0 L${CORNER_LENGTH},${CORNER_LENGTH}`} stroke="#22d3ee" strokeWidth={CORNER_THICKNESS} fill="none" />
                            </Svg>
                            {/* Bottom Left */}
                            <Svg style={styles.cornerBottomLeft} width={CORNER_LENGTH} height={CORNER_LENGTH}>
                                <Path d={`M0,0 L0,${CORNER_LENGTH} L${CORNER_LENGTH},${CORNER_LENGTH}`} stroke="#22d3ee" strokeWidth={CORNER_THICKNESS} fill="none" />
                            </Svg>
                            {/* Bottom Right */}
                            <Svg style={styles.cornerBottomRight} width={CORNER_LENGTH} height={CORNER_LENGTH}>
                                <Path d={`M0,${CORNER_LENGTH} L${CORNER_LENGTH},${CORNER_LENGTH} L${CORNER_LENGTH},0`} stroke="#22d3ee" strokeWidth={CORNER_THICKNESS} fill="none" />
                            </Svg>
                        </Animated.View>

                        {/* Status Overlay */}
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
                    <View style={styles.overlaySide} />
                </View>
                <View style={[styles.overlaySide, { flex: 1 }]} />
            </View>

            {/* UI Controls - Top */}
            <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
                <Pressable onPress={() => navigation.goBack()} style={styles.iconButton}>
                    <ArrowLeft size={24} color="#FFF" />
                </Pressable>
                <View style={styles.titleContainer}>
                    <QrCode size={16} color="#22d3ee" />
                    <ThemedText style={styles.headerTitle}>SCANNER</ThemedText>
                </View>
                <Pressable onPress={() => { triggerHaptic(); setFlashOn(!flashOn); }} style={styles.iconButton}>
                    {flashOn ? <Flashlight size={24} color="#f59e0b" /> : <FlashlightOff size={24} color="#FFF" />}
                </Pressable>
            </View>

            {/* Instructions - Bottom */}
            <View style={[styles.bottomContainer, { paddingBottom: insets.bottom + 32 }]}>
                <BlurView intensity={30} tint="dark" style={styles.instructionsParams}>
                    <ThemedText style={styles.instructionsText}>
                        {hasScanned && scanResult
                            ? `Processing: ${scanResult.name}...`
                            : "Align QR code within the frame"}
                    </ThemedText>
                </BlurView>
            </View>

            {/* Connection Success Animation Modal */}
            <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
                <ConnectionSuccessModal
                    visible={showCelebration}
                    currentUserAvatar={myProfile?.avatar_url}
                    currentUserName={myProfile?.full_name || "You"}
                    connectedUserAvatar={connectedProfile?.avatar_url}
                    connectedUserName={connectedProfile?.full_name || scanResult?.name || "New Connection"}
                    onDismiss={() => {
                        setShowCelebration(false);
                        if (scanResult) navigation.replace("ConnectionDetail", { id: scanResult.userId });
                    }}
                    autoDismissMs={3500}
                />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#000" },
    permissionContainer: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
    // Overlay Grid Construction
    overlayContainer: { ...StyleSheet.absoluteFillObject },
    overlaySide: { backgroundColor: "rgba(0,0,0,0.7)", flex: 1 }, // 70% opacity black
    overlayCenterRow: { flexDirection: "row", height: SCAN_SIZE },

    // The main window
    scanWindow: { width: SCAN_SIZE, height: SCAN_SIZE, position: "relative" },

    // Particles
    particle: {
        position: 'absolute',
        width: 4,
        height: 4,
        borderRadius: 2,
        backgroundColor: '#22d3ee', // Neon Blue
        shadowColor: '#22d3ee',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 4,
    },

    // UI Styles
    header: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 24,
    },
    titleContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: 'rgba(0,0,0,0.5)',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(34, 211, 238, 0.3)', // Subtle cyan border
    },
    headerTitle: {
        color: '#22d3ee',
        fontWeight: '900',
        fontSize: 14,
        letterSpacing: 2,
    },
    iconButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(255,255,255,0.15)',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
    },
    bottomContainer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        alignItems: 'center',
    },
    instructionsParams: {
        paddingHorizontal: 24,
        paddingVertical: 12,
        borderRadius: 100,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        backgroundColor: 'rgba(0,0,0,0.3)',
    },
    instructionsText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '500',
        letterSpacing: 0.5,
    },

    // Corners
    cornerTopLeft: { position: 'absolute', top: 0, left: 0 },
    cornerTopRight: { position: 'absolute', top: 0, right: 0 },
    cornerBottomLeft: { position: 'absolute', bottom: 0, left: 0 },
    cornerBottomRight: { position: 'absolute', bottom: 0, right: 0 },

    // Status
    statusOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.85)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    statusText: {
        color: '#fff',
        fontSize: 22,
        fontWeight: 'bold',
        marginTop: 16,
    },

    // Permissions
    permissionTitle: { fontSize: 24, fontWeight: "700", color: "#FFFFFF", marginTop: 24, textAlign: "center" },
    permissionText: { fontSize: 16, color: "#9ca3af", marginTop: 12, textAlign: "center", lineHeight: 24 },
    permissionButton: { marginTop: 32, paddingVertical: 14, paddingHorizontal: 32, backgroundColor: '#6366f1', borderRadius: 12 },
    permissionButtonText: { color: "white", fontSize: 16, fontWeight: "bold" },
    cancelButton: { marginTop: 16, padding: 12 },
    cancelText: { color: "#9ca3af", fontSize: 16 },
});
