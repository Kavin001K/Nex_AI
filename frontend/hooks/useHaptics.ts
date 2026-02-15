import { useCallback } from "react";
import { Platform } from "react-native";
import * as Haptics from "expo-haptics";
import { useSettings } from "@/context/SettingsContext";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";
import { useEffect, useState } from "react";

// PERSONALIZED ALGORITHM: Focus Mode
// Suppress haptics if the user is in a "high stakes" role (Speaker, Chairman) 
// for an event that is currently happening.

type HapticType = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection';

export function useHaptics() {
    const { settings } = useSettings();
    const { user } = useAuth();
    const [isFocusMode, setIsFocusMode] = useState(false);

    // Check for Focus Mode (Simple Heuristic: Active Role + Ongoing Event)
    useEffect(() => {
        if (!user) return;

        const checkFocusMode = async () => {
            try {
                const { data } = await supabase
                    .from("event_roles")
                    .select("role, event:events(status)")
                    .eq("user_id", user.id)
                    .in("role", ["chairman", "speaker"]) // High stakes roles
                    .eq("event.status", "ongoing") // Only if event is LIVE
                    .limit(1);

                if (data && data.length > 0) {
                    // User is currently a CHAIRMAN or SPEAKER in a LIVE EVENT
                    setIsFocusMode(true);
                } else {
                    setIsFocusMode(false);
                }
            } catch {
                setIsFocusMode(false);
            }
        };

        // Check periodically or on mount
        checkFocusMode();
    }, [user]);

    const trigger = useCallback(
        async (type: HapticType = 'light', force: boolean = false) => {
            if (Platform.OS === "web") return;

            // ALGORITHM: Decision Tree
            // 1. Is it forced? (e.g., toggling the setting itself) -> Yes: Vibrate
            // 2. Is Global Setting OFF? -> Yes: Stop
            // 3. Is Focus Mode ON? -> Yes: Stop (Personalized Silence)

            if (!force) {
                if (!settings.preferences.hapticFeedback) return;
                if (isFocusMode) return;
            }

            try {
                switch (type) {
                    case 'light':
                        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        break;
                    case 'medium':
                        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        break;
                    case 'heavy':
                        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                        break;
                    case 'success':
                        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                        break;
                    case 'warning':
                        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                        break;
                    case 'error':
                        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                        break;
                    case 'selection':
                        await Haptics.selectionAsync();
                        break;
                }
            } catch (error) {
                // Fail silently
            }
        },
        [settings.preferences.hapticFeedback, isFocusMode]
    );

    return { trigger, isFocusMode };
}
