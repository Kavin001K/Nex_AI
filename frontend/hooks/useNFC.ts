import { useState, useCallback, useEffect } from "react";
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
  writeUrlToTag: (url: string) => Promise<boolean>;
  shareViaBeam: (contact: NFCContactData) => Promise<boolean>;
  checkNFCStatus: () => Promise<void>;
}

// Dynamic import for NFC manager - only available in development builds
let NfcManager: any = null;
let Ndef: any = null;
let NfcTech: any = null;

// Try to import NFC manager (will fail in Expo Go, succeed in dev builds)
try {
  const nfcModule = require("react-native-nfc-manager");
  NfcManager = nfcModule.default;
  Ndef = nfcModule.Ndef;
  NfcTech = nfcModule.NfcTech;
} catch (e) {
  // NFC manager not available (Expo Go environment)
  console.log("[NFC] react-native-nfc-manager not available - using stub");
}

/**
 * NFC Hook - Real implementation with react-native-nfc-manager
 *
 * Falls back to stub behavior when running in Expo Go.
 * Full NFC functionality requires a development/production build.
 */
export function useNFC(): UseNFCReturn {
  console.log("[useNFC] Hook initialized");
  const [status, setStatus] = useState<NFCStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [lastScannedContact, setLastScannedContact] =
    useState<NFCContactData | null>(null);
  const [isSupported, setIsSupported] = useState(false);
  const [isEnabled, setIsEnabled] = useState(false);

  // Check if device could have NFC hardware
  const deviceHasNFCHardware =
    Platform.OS === "ios" || Platform.OS === "android";

  // Initialize NFC on mount
  useEffect(() => {
    const initNFC = async () => {
      if (!NfcManager || Platform.OS === "web") {
        setIsSupported(deviceHasNFCHardware); // Hardware might support it
        setIsEnabled(false);
        return;
      }

      try {
        const supported = await NfcManager.isSupported();
        setIsSupported(supported);

        if (supported) {
          await NfcManager.start();
          const enabled = await NfcManager.isEnabled();
          setIsEnabled(enabled);
        }
      } catch (e) {
        console.log("[NFC] Init error:", e);
        setIsSupported(deviceHasNFCHardware);
        setIsEnabled(false);
      }
    };

    initNFC();

    return () => {
      if (NfcManager) {
        try {
          NfcManager.cancelTechnologyRequest().catch(() => { });
        } catch (e) {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  const triggerHaptic = async (
    type: "success" | "error" | "warning" = "warning",
  ) => {
    if (Platform.OS === "web") return;
    try {
      if (type === "success") {
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        );
      } else if (type === "error") {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } else {
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Warning,
        );
      }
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
          onPress: () =>
            Linking.openURL(
              "https://docs.expo.dev/develop/development-builds/introduction/",
            ),
        },
      ],
    );
  };

  const checkNFCStatus = useCallback(async () => {
    if (!NfcManager) {
      showNotAvailableAlert();
      return;
    }

    try {
      const enabled = await NfcManager.isEnabled();
      setIsEnabled(enabled);

      if (!enabled) {
        Alert.alert(
          "NFC Disabled",
          "Please enable NFC in your device settings to use this feature.",
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Open Settings",
              onPress: () => NfcManager.goToNfcSetting(),
            },
          ],
        );
      }
    } catch (e) {
      console.log("[NFC] Status check error:", e);
    }
  }, []);

  const startScanning =
    useCallback(async (): Promise<NFCContactData | null> => {
      if (Platform.OS === "web") return null;

      // If NFC manager not available, show stub alert
      if (!NfcManager || !Ndef || !NfcTech) {
        showNotAvailableAlert();
        return null;
      }

      try {
        setStatus("scanning");
        setError(null);

        await NfcManager.requestTechnology(NfcTech.Ndef);
        const tag = await NfcManager.getTag();

        if (tag && tag.ndefMessage && tag.ndefMessage.length > 0) {
          const payload = tag.ndefMessage[0].payload;
          // Decode payload (skipping first byte for language code if text record)
          const text = Ndef.text.decodePayload(payload);

          try {
            const data = JSON.parse(text) as NFCContactData;

            // Validate the data structure
            if (data.type === "nex_connect" && data.userId) {
              setLastScannedContact(data);
              setStatus("success");
              await triggerHaptic("success");
              return data;
            } else {
              setError("Invalid NEX contact data");
              setStatus("error");
              await triggerHaptic("error");
            }
          } catch (parseError) {
            console.error("[NFC] Parse Error:", parseError);
            setError("Could not parse NFC data");
            setStatus("error");
            await triggerHaptic("error");
          }
        } else {
          setError("No data found on tag");
          setStatus("error");
        }
      } catch (ex: any) {
        console.warn("[NFC] Scan Error:", ex);
        // Don't set error for user cancellation
        if (
          ex?.message?.includes("cancelled") ||
          ex?.message?.includes("canceled")
        ) {
          setStatus("idle");
        } else {
          setError(ex?.message || "Failed to read NFC tag");
          setStatus("error");
        }
      } finally {
        try {
          await NfcManager.cancelTechnologyRequest();
        } catch (e) {
          // Ignore cleanup errors
        }
        // Reset status after short delay
        setTimeout(() => setStatus("idle"), 2000);
      }
      return null;
    }, []);

  const stopScanning = useCallback(async () => {
    if (!NfcManager) return;

    try {
      await NfcManager.cancelTechnologyRequest();
      setStatus("idle");
    } catch (e) {
      // Ignore errors during cancellation
    }
  }, []);

  const writeContactToTag = useCallback(
    async (contact: NFCContactData): Promise<boolean> => {
      if (Platform.OS === "web") return false;

      // If NFC manager not available, show stub alert
      if (!NfcManager || !Ndef || !NfcTech) {
        showNotAvailableAlert();
        return false;
      }

      try {
        setStatus("writing");
        setError(null);

        await NfcManager.requestTechnology(NfcTech.Ndef);

        const bytes = Ndef.encodeMessage([
          Ndef.textRecord(JSON.stringify(contact)),
        ]);

        if (bytes) {
          await NfcManager.ndefHandler.writeNdefMessage(bytes);
          setStatus("success");
          await triggerHaptic("success");
          return true;
        } else {
          setError("Failed to encode message");
          setStatus("error");
        }
      } catch (ex: any) {
        console.warn("[NFC] Write Error:", ex);
        setError(ex?.message || "Failed to write to NFC tag");
        setStatus("error");
        await triggerHaptic("error");
      } finally {
        try {
          await NfcManager.cancelTechnologyRequest();
        } catch (e) {
          // Ignore cleanup errors
        }
        setTimeout(() => setStatus("idle"), 2000);
      }
      return false;
    },
    [],
  );

  const shareViaBeam = useCallback(
    async (contact: NFCContactData): Promise<boolean> => {
      if (Platform.OS === "web") return false;

      // If NFC manager not available, show stub alert
      if (!NfcManager) {
        showNotAvailableAlert();
        return false;
      }

      // Android Beam was deprecated in Android 10, show message
      if (Platform.OS === "android") {
        Alert.alert(
          "Android Beam Deprecated",
          "Android Beam is no longer supported on modern Android devices. Please use the 'Write to Tag' feature to share your contact via NFC tag, or use QR code sharing.",
          [{ text: "OK" }],
        );
        return false;
      }

      // iOS doesn't support peer-to-peer NFC
      if (Platform.OS === "ios") {
        Alert.alert(
          "Not Supported",
          "iOS doesn't support peer-to-peer NFC sharing. Please use the 'Write to Tag' feature or QR code sharing.",
          [{ text: "OK" }],
        );
        return false;
      }

      return false;
    },
    [],
  );

  const writeUrlToTag = useCallback(
    async (url: string): Promise<boolean> => {
      if (Platform.OS === "web") return false;

      if (!NfcManager) {
        showNotAvailableAlert();
        return false;
      }

      try {
        setStatus("writing");
        setError(null);

        await NfcManager.requestTechnology(NfcTech.Ndef);

        // Encode URL record
        const bytes = Ndef.encodeMessage([Ndef.uriRecord(url)]);

        if (bytes) {
          await NfcManager.ndefHandler.writeNdefMessage(bytes);
          setStatus("success");
          await triggerHaptic("success");
          return true;
        } else {
          setError("Failed to encode URL");
          setStatus("error");
        }
      } catch (ex: any) {
        console.warn("[NFC] Write URL Error:", ex);
        setError(ex?.message || "Failed to write URL to NFC tag");
        setStatus("error");
        await triggerHaptic("error");
      } finally {
        try {
          await NfcManager.cancelTechnologyRequest();
        } catch (e) { }
        setTimeout(() => setStatus("idle"), 2000);
      }
      return false;
    },
    []
  );

  return {
    isSupported,
    isEnabled,
    status,
    error,
    lastScannedContact,
    startScanning,
    stopScanning,
    writeContactToTag,
    writeUrlToTag,
    shareViaBeam,
    checkNFCStatus,
  };
}

// Helper function to create contact data
export function createNFCContactData(
  userId: string,
  fullName: string,
  headline?: string,
  avatarUrl?: string,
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
