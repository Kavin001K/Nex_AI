import { useState, useCallback } from "react";
import { Platform, Alert } from "react-native";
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
 * This stub provides the interface but shows NFC as unavailable.
 * 
 * To enable NFC:
 * 1. Run: npx eas build --profile development --platform ios/android
 * 2. Install react-native-nfc-manager
 * 3. Update this hook to use the native module
 */
export function useNFC(): UseNFCReturn {
    const [status] = useState<NFCStatus>("not_supported");
    const [error] = useState<string | null>(null);
    const [lastScannedContact] = useState<NFCContactData | null>(null);

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        } catch { }
    };

    const showNotAvailableAlert = () => {
        triggerHaptic();
        Alert.alert(
            "NFC Requires Dev Build",
            "NFC is available on your iPhone but requires a development build to work. You're currently using Expo Go which doesn't support native NFC.\n\nPlease use QR code sharing for now, or build the app with:\nnpx eas build --profile development",
            [{ text: "Use QR Code" }]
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
        // No-op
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
        isSupported: false,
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
