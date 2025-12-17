import React, { useState, useEffect, useRef } from "react";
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
import LottieView from "lottie-react-native";
import Animated, {
    FadeIn,
    FadeInDown,
    ZoomIn,
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withSequence,
    withRepeat,
    withTiming,
    runOnJS,
    Easing,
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
    Sparkles,
    PartyPopper,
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
    const lottieRef = useRef<LottieView>(null);

    const [scanMode, setScanMode] = useState<ScanMode>(mode === "exit" ? "attendance" : "entry");
    const [isScanning, setIsScanning] = useState(true);
    const [showResult, setShowResult] = useState(false);
    const [scanResult, setScanResult] = useState<ScanResult | null>(null);
    const [eventTitle, setEventTitle] = useState("");
    const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);
    const [scanCount, setScanCount] = useState({ entry: 0, exit: 0, attendance: 0 });
    const [exitPassRequired, setExitPassRequired] = useState(false);
    const [showCelebration, setShowCelebration] = useState(false);

    // Animation values
    const pulseScale = useSharedValue(1);
    const resultScale = useSharedValue(0);
    const confettiOpacity = useSharedValue(0);
    const scanLinePosition = useSharedValue(0);

    // Animated scan line
    useEffect(() => {
        scanLinePosition.value = withRepeat(
            withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
            -1,
            true
        );
    }, []);

    const scanLineStyle = useAnimatedStyle(() => ({
        top: `${scanLinePosition.value * 100}%`,
    }));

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
                // Extra celebration haptics
                setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), 100);
                setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 200);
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
                setShowCelebration(true);
                resultScale.value = withSpring(1, { damping: 10 });
                confettiOpacity.value = withTiming(1, { duration: 300 });

                // Play Lottie animation
                setTimeout(() => {
                    lottieRef.current?.play();
                }, 100);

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
        setShowCelebration(false);
        setScanResult(null);
        setLastScannedCode(null);
        resultScale.value = 0;
        confettiOpacity.value = 0;
        setTimeout(() => setIsScanning(true), 500);
    };

    // Auto-dismiss celebration after 4 seconds for seamless scanning flow
    useEffect(() => {
        if (showCelebration && scanResult?.success) {
            const timer = setTimeout(() => {
                resetScanner();
            }, 4000); // 4 seconds auto-dismiss
            return () => clearTimeout(timer);
        }
    }, [showCelebration, scanResult?.success]);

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

    const getGreetingMessage = () => {
        const attendeeName = scanResult?.attendee?.name?.split(' ')[0] || 'Guest';

        if (scanResult?.action === "exit") {
            const exitGreetings = [
                `Goodbye, ${attendeeName}! 👋`,
                `See you next time, ${attendeeName}! 🌟`,
                `Thanks for coming, ${attendeeName}! ✨`,
                `Take care, ${attendeeName}! 🎉`,
                `Until next time, ${attendeeName}! 💫`,
            ];
            return exitGreetings[Math.floor(Math.random() * exitGreetings.length)];
        } else if (scanResult?.action === "attendance") {
            const attendanceGreetings = [
                `Marked present, ${attendeeName}! ✅`,
                `Got it, ${attendeeName}! 📝`,
                `${attendeeName} is here! 🎯`,
            ];
            return attendanceGreetings[Math.floor(Math.random() * attendanceGreetings.length)];
        }

        // Entry greetings
        const greetings = [
            `Welcome, ${attendeeName}! 🎉`,
            `Hey ${attendeeName}! Great to see you! ✨`,
            `${attendeeName}, you made it! 🌟`,
            `Awesome! ${attendeeName} is here! 🎊`,
            `Let's go, ${attendeeName}! 🚀`,
        ];
        return greetings[Math.floor(Math.random() * greetings.length)];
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
                            {scanMode === "entry" ? "Entry Scanner" : scanMode === "exit" ? "Exit Scanner" : "Attendance"}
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
                        onPress={() => setScanMode("exit")}
                        style={[styles.modeButton, scanMode === "exit" && styles.modeButtonActiveExit]}
                    >
                        <LogOut size={18} color={scanMode === "exit" ? "#FFFFFF" : "#9ca3af"} />
                        <ThemedText style={[
                            styles.modeButtonText,
                            scanMode === "exit" && styles.modeButtonTextActive
                        ]}>Exit</ThemedText>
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

                        {/* Animated Scan Line */}
                        <Animated.View style={[styles.scanLine, scanLineStyle]}>
                            <LinearGradient
                                colors={["transparent", "#6366f1", "transparent"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={styles.scanLineGradient}
                            />
                        </Animated.View>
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

            {/* Celebration Result Modal */}
            <Modal
                visible={showResult}
                transparent
                animationType="fade"
                onRequestClose={resetScanner}
            >
                <View style={styles.resultModal}>
                    {/* Celebration Animation - only for success */}
                    {showCelebration && scanResult?.success && (
                        <View style={styles.celebrationContainer}>
                            <LottieView
                                ref={lottieRef}
                                source={require("@/assets/animations/celebration.json")}
                                style={styles.celebrationLottie}
                                autoPlay
                                loop={false}
                            />
                        </View>
                    )}

                    <Animated.View
                        entering={ZoomIn.springify().damping(12)}
                        style={styles.resultCard}
                    >
                        <LinearGradient
                            colors={scanResult?.success
                                ? ["rgba(34, 197, 94, 0.25)", "rgba(34, 197, 94, 0.05)", "#1a1a2e"]
                                : ["rgba(239, 68, 68, 0.25)", "rgba(239, 68, 68, 0.05)", "#1a1a2e"]
                            }
                            style={styles.resultGradient}
                        >
                            {/* Sparkle decorations for success */}
                            {scanResult?.success && (
                                <>
                                    <Animated.View
                                        entering={FadeIn.delay(200)}
                                        style={[styles.sparkle, { top: 20, left: 30 }]}
                                    >
                                        <Sparkles size={20} color="#fbbf24" />
                                    </Animated.View>
                                    <Animated.View
                                        entering={FadeIn.delay(400)}
                                        style={[styles.sparkle, { top: 40, right: 40 }]}
                                    >
                                        <Sparkles size={16} color="#a855f7" />
                                    </Animated.View>
                                    <Animated.View
                                        entering={FadeIn.delay(300)}
                                        style={[styles.sparkle, { bottom: 100, left: 50 }]}
                                    >
                                        <Sparkles size={14} color="#22c55e" />
                                    </Animated.View>
                                </>
                            )}

                            {/* Icon */}
                            <Animated.View
                                entering={ZoomIn.delay(100).springify()}
                                style={[
                                    styles.resultIconContainer,
                                    { backgroundColor: scanResult?.success ? "rgba(34, 197, 94, 0.25)" : "rgba(239, 68, 68, 0.25)" }
                                ]}
                            >
                                {scanResult?.success ? (
                                    scanResult.action === "exit" ? (
                                        <LogOut size={44} color="#f59e0b" />
                                    ) : scanResult.action === "attendance" ? (
                                        <ClipboardCheck size={44} color="#6366f1" />
                                    ) : (
                                        <CheckCircle size={44} color="#22c55e" />
                                    )
                                ) : (
                                    <XCircle size={44} color="#ef4444" />
                                )}
                            </Animated.View>

                            {/* Welcome/Greeting Message for Success */}
                            {scanResult?.success && scanResult?.attendee && (
                                <Animated.View
                                    entering={FadeInDown.delay(200).springify()}
                                    style={styles.greetingContainer}
                                >
                                    <PartyPopper size={24} color="#fbbf24" />
                                    <ThemedText style={styles.greetingText}>
                                        {getGreetingMessage()}
                                    </ThemedText>
                                </Animated.View>
                            )}

                            {/* Attendee Info */}
                            {scanResult?.attendee && (
                                <Animated.View
                                    entering={FadeInDown.delay(300).springify()}
                                    style={styles.attendeeInfo}
                                >
                                    {scanResult.attendee.avatar ? (
                                        <Image
                                            source={{ uri: scanResult.attendee.avatar }}
                                            style={styles.attendeeAvatar}
                                        />
                                    ) : (
                                        <LinearGradient
                                            colors={["#6366f1", "#a855f7"]}
                                            style={styles.attendeeAvatarPlaceholder}
                                        >
                                            <ThemedText style={styles.attendeeInitial}>
                                                {scanResult.attendee.name.charAt(0)}
                                            </ThemedText>
                                        </LinearGradient>
                                    )}
                                    <ThemedText style={styles.attendeeName}>
                                        {scanResult.attendee.name}
                                    </ThemedText>
                                    {scanResult.attendee.title && (
                                        <ThemedText style={styles.attendeeTitle}>
                                            {scanResult.attendee.title}
                                        </ThemedText>
                                    )}
                                </Animated.View>
                            )}

                            {/* Status Message */}
                            <Animated.View entering={FadeInDown.delay(400)}>
                                <ThemedText style={[
                                    styles.resultMessage,
                                    { color: scanResult?.success ? "#22c55e" : "#ef4444" }
                                ]}>
                                    {scanResult?.success ? scanResult?.message : (scanResult?.error || scanResult?.message)}
                                </ThemedText>
                            </Animated.View>

                            {/* Action Label */}
                            {scanResult?.action && (
                                <Animated.View
                                    entering={FadeInDown.delay(500)}
                                    style={[
                                        styles.actionBadge,
                                        {
                                            backgroundColor:
                                                scanResult.action === "entry" ? "rgba(34, 197, 94, 0.2)" :
                                                    scanResult.action === "exit" ? "rgba(245, 158, 11, 0.2)" :
                                                        "rgba(99, 102, 241, 0.2)"
                                        }
                                    ]}
                                >
                                    <ThemedText style={[
                                        styles.actionBadgeText,
                                        {
                                            color:
                                                scanResult.action === "entry" ? "#22c55e" :
                                                    scanResult.action === "exit" ? "#f59e0b" :
                                                        "#6366f1"
                                        }
                                    ]}>
                                        {scanResult.action === "entry" ? "✓ CHECKED IN" :
                                            scanResult.action === "exit" ? "✓ CHECKED OUT" :
                                                "✓ MARKED PRESENT"}
                                    </ThemedText>
                                </Animated.View>
                            )}

                            {/* Continue Button */}
                            <Animated.View entering={FadeInDown.delay(600)}>
                                <Pressable onPress={resetScanner} style={styles.continueButton}>
                                    <LinearGradient
                                        colors={["#6366f1", "#a855f7"]}
                                        style={styles.continueButtonGradient}
                                    >
                                        <RefreshCw size={18} color="#FFFFFF" />
                                        <ThemedText style={styles.continueButtonText}>
                                            Scan Next
                                        </ThemedText>
                                    </LinearGradient>
                                </Pressable>
                            </Animated.View>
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
    modeButtonActiveExit: {
        backgroundColor: "#f59e0b",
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
        overflow: "hidden",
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
        left: 10,
        right: 10,
        height: 3,
    },
    scanLineGradient: {
        height: 3,
        borderRadius: 2,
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
        backgroundColor: "rgba(0, 0, 0, 0.85)",
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    celebrationContainer: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        justifyContent: "center",
        alignItems: "center",
        zIndex: 0,
    },
    celebrationLottie: {
        width: width,
        height: height,
        position: "absolute",
    },
    resultCard: {
        width: "100%",
        maxWidth: 340,
        borderRadius: 28,
        overflow: "hidden",
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
        elevation: 15,
    },
    resultGradient: {
        padding: 32,
        alignItems: "center",
    },
    sparkle: {
        position: "absolute",
    },
    resultIconContainer: {
        width: 90,
        height: 90,
        borderRadius: 45,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 20,
    },
    greetingContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginBottom: 16,
        paddingHorizontal: 20,
        paddingVertical: 10,
        backgroundColor: "rgba(251, 191, 36, 0.15)",
        borderRadius: 20,
    },
    greetingText: {
        fontSize: 16,
        fontWeight: "700",
        color: "#fbbf24",
    },
    attendeeInfo: {
        alignItems: "center",
        marginBottom: 16,
    },
    attendeeAvatar: {
        width: 80,
        height: 80,
        borderRadius: 40,
        marginBottom: 12,
        borderWidth: 3,
        borderColor: "#6366f1",
    },
    attendeeAvatarPlaceholder: {
        width: 80,
        height: 80,
        borderRadius: 40,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 12,
    },
    attendeeInitial: {
        fontSize: 32,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    attendeeName: {
        fontSize: 22,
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
        paddingHorizontal: 20,
        paddingVertical: 8,
        borderRadius: 20,
        marginBottom: 24,
    },
    actionBadgeText: {
        fontSize: 13,
        fontWeight: "700",
        letterSpacing: 1,
    },
    continueButton: {
        borderRadius: 16,
        overflow: "hidden",
    },
    continueButtonGradient: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 32,
        paddingVertical: 16,
    },
    continueButtonText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
});
