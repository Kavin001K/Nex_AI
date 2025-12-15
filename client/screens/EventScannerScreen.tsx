import React, { useState, useEffect } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    Dimensions,
    Platform,
    Alert,
    Modal,
    Image,
    Vibration,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { CameraView, useCameraPermissions } from "expo-camera";
import Animated, {
    FadeIn,
    FadeInDown,
    ZoomIn,
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withSequence,
    runOnJS,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    QrCode,
    Users,
    CheckCircle,
    XCircle,
    AlertCircle,
    LogIn,
    LogOut,
    ClipboardCheck,
    Scan,
    RefreshCw,
} from "lucide-react-native";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width, height } = Dimensions.get("window");
const SCAN_AREA_SIZE = width * 0.7;

type ScanMode = "entry" | "exit" | "attendance";

interface ScanResult {
    success: boolean;
    action?: "entry" | "exit" | "attendance";
    message: string;
    attendee?: {
        id: string;
        name: string;
        avatar: string | null;
        title: string;
    };
    error?: string;
}

export default function EventScannerScreen({ navigation, route }: { navigation: any; route: any }) {
    const { eventId, mode = "entry" } = route.params;
    const insets = useSafeAreaInsets();
    const { user } = useAuth();
    const [permission, requestPermission] = useCameraPermissions();

    const [scanMode, setScanMode] = useState<ScanMode>(mode === "exit" ? "attendance" : "entry");
    const [isScanning, setIsScanning] = useState(true);
    const [showResult, setShowResult] = useState(false);
    const [scanResult, setScanResult] = useState<ScanResult | null>(null);
    const [eventTitle, setEventTitle] = useState("");
    const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);
    const [scanCount, setScanCount] = useState({ entry: 0, exit: 0, attendance: 0 });
    const [exitPassRequired, setExitPassRequired] = useState(false);

    // Animation values
    const pulseScale = useSharedValue(1);
    const resultScale = useSharedValue(0);

    useEffect(() => {
        fetchEventInfo();
    }, [eventId]);

    const fetchEventInfo = async () => {
        const { data } = await supabase
            .from("events")
            .select("title, exit_pass_required")
            .eq("id", eventId)
            .single();
        if (data) {
            setEventTitle(data.title);
            setExitPassRequired(data.exit_pass_required || false);
        }
    };

    const triggerHaptic = async (type: "success" | "error" | "light" = "light") => {
        if (Platform.OS === "web") return;
        try {
            if (type === "success") {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } else if (type === "error") {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                Vibration.vibrate(200);
            } else {
                await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            }
        } catch { }
    };

    const pulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: pulseScale.value }],
    }));

    const handleBarCodeScanned = async ({ data }: { data: string }) => {
        if (!isScanning || data === lastScannedCode) return;

        setIsScanning(false);
        setLastScannedCode(data);
        triggerHaptic("light");

        try {
            // Parse QR data
            let passCode: string | null = null;

            try {
                const parsed = JSON.parse(data);
                if (parsed.type === "nex_event_pass" && parsed.code) {
                    passCode = parsed.code;
                }
            } catch {
                // Might be a plain pass code
                if (data.startsWith("NEX-")) {
                    passCode = data;
                }
            }

            if (!passCode) {
                throw new Error("Invalid QR code format");
            }

            // Call scan function
            const { data: result, error } = await supabase.rpc("scan_event_qr", {
                p_event_id: eventId,
                p_entry_pass_code: passCode,
                p_scan_type: scanMode,
            });

            if (error) throw error;

            setScanResult(result);
            setShowResult(true);

            if (result.success) {
                triggerHaptic("success");
                resultScale.value = withSpring(1, { damping: 10 });

                // Update count
                if (result.action === "entry") {
                    setScanCount(prev => ({ ...prev, entry: prev.entry + 1 }));
                } else if (result.action === "exit") {
                    setScanCount(prev => ({ ...prev, exit: prev.exit + 1 }));
                } else if (result.action === "attendance") {
                    setScanCount(prev => ({ ...prev, attendance: prev.attendance + 1 }));
                }
            } else {
                triggerHaptic("error");
            }

        } catch (e: any) {
            triggerHaptic("error");
            setScanResult({
                success: false,
                message: "Scan Failed",
                error: e.message || "Invalid QR code",
            });
            setShowResult(true);
        }
    };

    const resetScanner = () => {
        setShowResult(false);
        setScanResult(null);
        setLastScannedCode(null);
        resultScale.value = 0;
        setTimeout(() => setIsScanning(true), 500);
    };

    const toggleScanMode = () => {
        triggerHaptic("light");
        setScanMode(prev => {
            if (prev === "entry") {
                return exitPassRequired ? "exit" : "attendance";
            } else if (prev === "exit") {
                return "attendance";
            }
            return "entry";
        });
    };

    const getModeLabel = () => {
        switch (scanMode) {
            case "entry": return "Entry Pass";
            case "exit": return "Exit Pass";
            case "attendance": return "Attendance";
        }
    };

    const getModeColor = () => {
        switch (scanMode) {
            case "entry": return "#22c55e";
            case "exit": return "#f59e0b";
            case "attendance": return "#6366f1";
        }
    };

    if (!permission?.granted) {
        return (
            <View style={[styles.container, styles.centered]}>
                <LinearGradient
                    colors={["#0f172a", "#050505"]}
                    style={StyleSheet.absoluteFill}
                />
                <QrCode size={60} color="#6366f1" />
                <ThemedText style={styles.permissionTitle}>Camera Permission Needed</ThemedText>
                <ThemedText style={styles.permissionText}>
                    We need camera access to scan entry passes
                </ThemedText>
                <Pressable onPress={requestPermission} style={styles.permissionButton}>
                    <LinearGradient
                        colors={["#6366f1", "#a855f7"]}
                        style={styles.permissionButtonGradient}
                    >
                        <ThemedText style={styles.permissionButtonText}>Grant Access</ThemedText>
                    </LinearGradient>
                </Pressable>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            {/* Camera */}
            <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                onBarcodeScanned={isScanning ? handleBarCodeScanned : undefined}
                barcodeScannerSettings={{
                    barcodeTypes: ["qr"],
                }}
            />

            {/* Overlay */}
            <View style={styles.overlay}>
                {/* Header */}
                <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
                    <Pressable onPress={() => navigation.goBack()} style={styles.headerButton}>
                        <ArrowLeft size={24} color="#FFFFFF" />
                    </Pressable>
                    <View style={styles.headerCenter}>
                        <ThemedText style={styles.headerTitle}>
                            {scanMode === "entry" ? "Entry Scanner" : "Attendance"}
                        </ThemedText>
                        <ThemedText style={styles.headerSubtitle} numberOfLines={1}>
                            {eventTitle}
                        </ThemedText>
                    </View>
                    <Pressable
                        onPress={() => navigation.navigate("EventAttendees", { eventId })}
                        style={styles.headerButton}
                    >
                        <Users size={24} color="#FFFFFF" />
                    </Pressable>
                </View>

                {/* Mode Toggle */}
                <Animated.View entering={FadeInDown.delay(100)} style={styles.modeToggle}>
                    <Pressable
                        onPress={() => setScanMode("entry")}
                        style={[styles.modeButton, scanMode === "entry" && styles.modeButtonActive]}
                    >
                        <LogIn size={18} color={scanMode === "entry" ? "#FFFFFF" : "#9ca3af"} />
                        <ThemedText style={[
                            styles.modeButtonText,
                            scanMode === "entry" && styles.modeButtonTextActive
                        ]}>Entry</ThemedText>
                    </Pressable>
                    <Pressable
                        onPress={() => setScanMode("attendance")}
                        style={[styles.modeButton, scanMode === "attendance" && styles.modeButtonActive]}
                    >
                        <ClipboardCheck size={18} color={scanMode === "attendance" ? "#FFFFFF" : "#9ca3af"} />
                        <ThemedText style={[
                            styles.modeButtonText,
                            scanMode === "attendance" && styles.modeButtonTextActive
                        ]}>Attendance</ThemedText>
                    </Pressable>
                </Animated.View>

                {/* Scan Area */}
                <View style={styles.scanAreaContainer}>
                    <Animated.View style={[styles.scanArea, pulseStyle]}>
                        <View style={[styles.corner, styles.cornerTL]} />
                        <View style={[styles.corner, styles.cornerTR]} />
                        <View style={[styles.corner, styles.cornerBL]} />
                        <View style={[styles.corner, styles.cornerBR]} />

                        <View style={styles.scanLine}>
                            <LinearGradient
                                colors={["transparent", "#6366f1", "transparent"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={styles.scanLineGradient}
                            />
                        </View>
                    </Animated.View>

                    <ThemedText style={styles.scanInstruction}>
                        {isScanning ? "Point at QR code to scan" : "Processing..."}
                    </ThemedText>
                </View>

                {/* Stats */}
                <Animated.View entering={FadeIn.delay(200)} style={[styles.statsContainer, { paddingBottom: insets.bottom + 16 }]}>
                    <BlurView intensity={60} tint="dark" style={styles.statsBlur}>
                        <View style={styles.statsRow}>
                            <View style={styles.statItem}>
                                <LogIn size={18} color="#22c55e" />
                                <ThemedText style={styles.statValue}>{scanCount.entry}</ThemedText>
                                <ThemedText style={styles.statLabel}>Entries</ThemedText>
                            </View>
                            <View style={styles.statDivider} />
                            <View style={styles.statItem}>
                                <LogOut size={18} color="#f59e0b" />
                                <ThemedText style={styles.statValue}>{scanCount.exit}</ThemedText>
                                <ThemedText style={styles.statLabel}>Exits</ThemedText>
                            </View>
                            <View style={styles.statDivider} />
                            <View style={styles.statItem}>
                                <ClipboardCheck size={18} color="#6366f1" />
                                <ThemedText style={styles.statValue}>{scanCount.attendance}</ThemedText>
                                <ThemedText style={styles.statLabel}>Attendance</ThemedText>
                            </View>
                        </View>
                    </BlurView>
                </Animated.View>
            </View>

            {/* Result Modal */}
            <Modal
                visible={showResult}
                transparent
                animationType="fade"
                onRequestClose={resetScanner}
            >
                <View style={styles.resultModal}>
                    <Animated.View
                        entering={ZoomIn}
                        style={styles.resultCard}
                    >
                        <LinearGradient
                            colors={scanResult?.success
                                ? ["rgba(34, 197, 94, 0.2)", "rgba(34, 197, 94, 0.05)"]
                                : ["rgba(239, 68, 68, 0.2)", "rgba(239, 68, 68, 0.05)"]
                            }
                            style={styles.resultGradient}
                        >
                            {/* Icon */}
                            <View style={[
                                styles.resultIconContainer,
                                { backgroundColor: scanResult?.success ? "rgba(34, 197, 94, 0.2)" : "rgba(239, 68, 68, 0.2)" }
                            ]}>
                                {scanResult?.success ? (
                                    scanResult.action === "exit" ? (
                                        <LogOut size={40} color="#f59e0b" />
                                    ) : scanResult.action === "attendance" ? (
                                        <ClipboardCheck size={40} color="#6366f1" />
                                    ) : (
                                        <CheckCircle size={40} color="#22c55e" />
                                    )
                                ) : (
                                    <XCircle size={40} color="#ef4444" />
                                )}
                            </View>

                            {/* Attendee Info */}
                            {scanResult?.attendee && (
                                <View style={styles.attendeeInfo}>
                                    {scanResult.attendee.avatar ? (
                                        <Image
                                            source={{ uri: scanResult.attendee.avatar }}
                                            style={styles.attendeeAvatar}
                                        />
                                    ) : (
                                        <View style={styles.attendeeAvatarPlaceholder}>
                                            <ThemedText style={styles.attendeeInitial}>
                                                {scanResult.attendee.name.charAt(0)}
                                            </ThemedText>
                                        </View>
                                    )}
                                    <ThemedText style={styles.attendeeName}>
                                        {scanResult.attendee.name}
                                    </ThemedText>
                                    {scanResult.attendee.title && (
                                        <ThemedText style={styles.attendeeTitle}>
                                            {scanResult.attendee.title}
                                        </ThemedText>
                                    )}
                                </View>
                            )}

                            {/* Message */}
                            <ThemedText style={[
                                styles.resultMessage,
                                { color: scanResult?.success ? "#22c55e" : "#ef4444" }
                            ]}>
                                {scanResult?.message || scanResult?.error}
                            </ThemedText>

                            {/* Action Label */}
                            {scanResult?.action && (
                                <View style={[
                                    styles.actionBadge,
                                    {
                                        backgroundColor:
                                            scanResult.action === "entry" ? "rgba(34, 197, 94, 0.2)" :
                                                scanResult.action === "exit" ? "rgba(245, 158, 11, 0.2)" :
                                                    "rgba(99, 102, 241, 0.2)"
                                    }
                                ]}>
                                    <ThemedText style={[
                                        styles.actionBadgeText,
                                        {
                                            color:
                                                scanResult.action === "entry" ? "#22c55e" :
                                                    scanResult.action === "exit" ? "#f59e0b" :
                                                        "#6366f1"
                                        }
                                    ]}>
                                        {scanResult.action.toUpperCase()}
                                    </ThemedText>
                                </View>
                            )}

                            {/* Continue Button */}
                            <Pressable onPress={resetScanner} style={styles.continueButton}>
                                <RefreshCw size={18} color="#FFFFFF" />
                                <ThemedText style={styles.continueButtonText}>Scan Next</ThemedText>
                            </Pressable>
                        </LinearGradient>
                    </Animated.View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#000",
    },
    centered: {
        justifyContent: "center",
        alignItems: "center",
        padding: 40,
    },
    permissionTitle: {
        fontSize: 22,
        fontWeight: "700",
        color: "#FFFFFF",
        marginTop: 20,
    },
    permissionText: {
        fontSize: 15,
        color: "#9ca3af",
        textAlign: "center",
        marginTop: 8,
    },
    permissionButton: {
        marginTop: 30,
        borderRadius: 14,
        overflow: "hidden",
    },
    permissionButtonGradient: {
        paddingHorizontal: 40,
        paddingVertical: 16,
    },
    permissionButtonText: {
        fontSize: 16,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    overlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: "space-between",
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingBottom: 16,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
    },
    headerButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255, 255, 255, 0.2)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerCenter: {
        flex: 1,
        alignItems: "center",
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    headerSubtitle: {
        fontSize: 13,
        color: "#9ca3af",
        marginTop: 2,
    },
    modeToggle: {
        flexDirection: "row",
        justifyContent: "center",
        gap: 12,
        paddingHorizontal: 20,
    },
    modeButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 25,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
    },
    modeButtonActive: {
        backgroundColor: "#6366f1",
    },
    modeButtonText: {
        fontSize: 14,
        color: "#9ca3af",
        fontWeight: "600",
    },
    modeButtonTextActive: {
        color: "#FFFFFF",
    },
    scanAreaContainer: {
        alignItems: "center",
    },
    scanArea: {
        width: SCAN_AREA_SIZE,
        height: SCAN_AREA_SIZE,
        position: "relative",
    },
    corner: {
        position: "absolute",
        width: 30,
        height: 30,
        borderColor: "#6366f1",
    },
    cornerTL: {
        top: 0,
        left: 0,
        borderTopWidth: 4,
        borderLeftWidth: 4,
        borderTopLeftRadius: 12,
    },
    cornerTR: {
        top: 0,
        right: 0,
        borderTopWidth: 4,
        borderRightWidth: 4,
        borderTopRightRadius: 12,
    },
    cornerBL: {
        bottom: 0,
        left: 0,
        borderBottomWidth: 4,
        borderLeftWidth: 4,
        borderBottomLeftRadius: 12,
    },
    cornerBR: {
        bottom: 0,
        right: 0,
        borderBottomWidth: 4,
        borderRightWidth: 4,
        borderBottomRightRadius: 12,
    },
    scanLine: {
        position: "absolute",
        top: "50%",
        left: 10,
        right: 10,
        height: 2,
    },
    scanLineGradient: {
        height: 2,
    },
    scanInstruction: {
        marginTop: 20,
        fontSize: 15,
        color: "#9ca3af",
    },
    statsContainer: {
        paddingHorizontal: 20,
    },
    statsBlur: {
        borderRadius: 20,
        overflow: "hidden",
    },
    statsRow: {
        flexDirection: "row",
        padding: 16,
    },
    statItem: {
        flex: 1,
        alignItems: "center",
        gap: 4,
    },
    statValue: {
        fontSize: 24,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    statLabel: {
        fontSize: 12,
        color: "#6b7280",
    },
    statDivider: {
        width: 1,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        marginVertical: 8,
    },
    resultModal: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.8)",
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    resultCard: {
        width: "100%",
        maxWidth: 320,
        borderRadius: 24,
        overflow: "hidden",
    },
    resultGradient: {
        padding: 30,
        alignItems: "center",
        backgroundColor: "#1a1a2e",
    },
    resultIconContainer: {
        width: 80,
        height: 80,
        borderRadius: 40,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 20,
    },
    attendeeInfo: {
        alignItems: "center",
        marginBottom: 16,
    },
    attendeeAvatar: {
        width: 70,
        height: 70,
        borderRadius: 35,
        marginBottom: 12,
    },
    attendeeAvatarPlaceholder: {
        width: 70,
        height: 70,
        borderRadius: 35,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 12,
    },
    attendeeInitial: {
        fontSize: 28,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    attendeeName: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    attendeeTitle: {
        fontSize: 14,
        color: "#9ca3af",
        marginTop: 4,
    },
    resultMessage: {
        fontSize: 16,
        fontWeight: "600",
        textAlign: "center",
        marginBottom: 16,
    },
    actionBadge: {
        paddingHorizontal: 16,
        paddingVertical: 6,
        borderRadius: 20,
        marginBottom: 24,
    },
    actionBadgeText: {
        fontSize: 12,
        fontWeight: "700",
        letterSpacing: 1,
    },
    continueButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: "#6366f1",
        paddingHorizontal: 30,
        paddingVertical: 14,
        borderRadius: 14,
    },
    continueButtonText: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },
});
