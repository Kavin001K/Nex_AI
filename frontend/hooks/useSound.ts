import { useCallback } from "react";
import { useSettings } from "@/context/SettingsContext";
import { useHaptics } from "./useHaptics";

// Map sound types to keys
// In a real app, you would have these files in assets/sounds/
const SOUND_MAP = {
    success: 'success',
    error: 'error',
    tap: 'tap',
    notification: 'notification'
};

type SoundType = keyof typeof SOUND_MAP;

export function useSound() {
    const { settings } = useSettings();
    const { isFocusMode } = useHaptics(); // Reuse focus mode logic

    const playSound = useCallback(async (type: SoundType) => {
        // ALGORITHM: Decision Tree
        // 1. Is Sound Setting Enabled?
        // 2. Is Focus Mode Active? (Silence sounds during important events)
        if (!settings.preferences.soundEffects) return;
        if (isFocusMode) return;

        // In a real implementation with expo-av:
        // const { sound } = await Audio.Sound.createAsync(require('path/to/sound'));
        // await sound.playAsync();

        // For now, we just log the intent to prove the algorithmic logic
        // console.log(`[SmartSound] Playing ${type}`);

    }, [settings.preferences.soundEffects, isFocusMode]);

    return { playSound };
}
