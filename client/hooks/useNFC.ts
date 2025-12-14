import { useState, useCallback } from "react";
import { Platform, Alert, Linking } from "react-native";
import * as Haptics from "expo-haptics";

// NFC Status types
export type NFCStatus =
    | "idle"
    | "scanning"
    | "writing"
    | "success"
    | "error"
    | "not_supported"
    | "disabled";

// Contact data structure for NFC sharing
export interface NFCContactData {
    type: "nex_connect";
    version: "1.0";
    userId: string;
    fullName: string;
    headline?: string;
    avatarUrl?: string;
    timestamp: number;
    signature?: string;
}

interface UseNFCReturn {
    isSupported: boolean;
    isEnabled: boolean;
    status: NFCStatus;
    error: string | null;
    lastScannedContact: NFCContactData | null;
    startScanning: () => Promise<NFCContactData | null>;
    stopScanning: () => Promise<void>;
    writeContactToTag: (contact: NFCContactData) => Promise<boolean>;
    shareViaBeam: (contact: NFCContactData) => Promise<boolean>;
    checkNFCStatus: () => Promise<void>;
}

/**
 * NFC Hook - Stub version for Expo Go
 * 
 * NFC requires a development build with native modules.
 * This stub provides the interface but shows NFC as unavailable in Expo Go.
 * 
 * To enable NFC:
 * 1. Run: npx expo install react-native-nfc-manager
 * 2. Run: npx eas build --profile development --platform ios/android
 * 3. Install the development build on your device
 */
export function useNFC(): UseNFCReturn {
    const [status] = useState<NFCStatus>("not_supported");
    const [error] = useState<string | null>(null);
    const [lastScannedContact] = useState<NFCContactData | null>(null);

    // Check if device could have NFC hardware
    const deviceHasNFCHardware = Platform.OS === "ios" || Platform.OS === "android";

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        } catch { }
    };

    const showNotAvailableAlert = () => {
        triggerHaptic();
        const platformName = Platform.OS === "ios" ? "iPhone" : "Android device";
        Alert.alert(
            "NFC Requires Development Build",
            `Your ${platformName} supports NFC, but it requires a development build to work.\n\nYou're currently using Expo Go which doesn't include native NFC support.\n\n📱 Use QR code sharing instead - it works great!\n\n🔧 Want NFC? Build with:\neas build --profile development`,
            [
                { text: "Got It", style: "default" },
                {
                    text: "Learn More",
                    onPress: () => Linking.openURL("https://docs.expo.dev/develop/development-builds/introduction/")
                }
            ]
        );
    };

    const checkNFCStatus = useCallback(async () => {
        showNotAvailableAlert();
    }, []);

    const startScanning = useCallback(async (): Promise<NFCContactData | null> => {
        showNotAvailableAlert();
        return null;
    }, []);

    const stopScanning = useCallback(async () => {
        // No-op in stub
    }, []);

    const writeContactToTag = useCallback(async (_contact: NFCContactData): Promise<boolean> => {
        showNotAvailableAlert();
        return false;
    }, []);

    const shareViaBeam = useCallback(async (_contact: NFCContactData): Promise<boolean> => {
        showNotAvailableAlert();
        return false;
    }, []);

    return {
        // Show hardware capability so UI can indicate NFC is possible
        isSupported: deviceHasNFCHardware,
        isEnabled: false,
        status,
        error,
        lastScannedContact,
        startScanning,
        stopScanning,
        writeContactToTag,
        shareViaBeam,
        checkNFCStatus,
    };
}

// Helper function to create contact data
export function createNFCContactData(
    userId: string,
    fullName: string,
    headline?: string,
    avatarUrl?: string
): NFCContactData {
    return {
        type: "nex_connect",
        version: "1.0",
        userId,
        fullName,
        headline,
        avatarUrl,
        timestamp: Date.now(),
    };
}
