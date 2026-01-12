import React, { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";
import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

export function RealtimeManager() {
    const { user } = useAuth();
    const queryClient = useQueryClient();

    useEffect(() => {
        if (!user) return;

        console.log("[RealtimeManager] Initializing Global Listeners...");

        // 1. Channel for User-Specific Data (Connections, Notifications, Profile, Events)
        const userChannel = supabase
            .channel(`global-user-${user.id}`)

            // --- CONNECTIONS ---
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "connections", filter: `user_id=eq.${user.id}` },
                () => {
                    console.log("[Realtime] My connection list changed");
                    queryClient.invalidateQueries({ queryKey: ["connections"] });
                    queryClient.invalidateQueries({ queryKey: ["profile-dashboard"] });
                    queryClient.invalidateQueries({ queryKey: ["my-profile"] }); // Updates stats
                    triggerNotificationHaptic();
                }
            )
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "connections", filter: `connected_user_id=eq.${user.id}` },
                () => {
                    console.log("[Realtime] Incoming connection changed");
                    queryClient.invalidateQueries({ queryKey: ["connections"] });
                    queryClient.invalidateQueries({ queryKey: ["profile-dashboard"] });
                    queryClient.invalidateQueries({ queryKey: ["my-profile"] });
                    triggerNotificationHaptic();
                }
            )

            // --- PROFILE UPDATES (Self) ---
            .on(
                "postgres_changes",
                { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${user.id}` },
                () => {
                    console.log("[Realtime] My profile updated");
                    queryClient.invalidateQueries({ queryKey: ["my-profile"] });
                    queryClient.invalidateQueries({ queryKey: ["profile-dashboard"] });
                }
            )

            // --- EVENTS (Registrations) ---
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "event_registrations", filter: `user_id=eq.${user.id}` },
                () => {
                    console.log("[Realtime] Event registration changed");
                    queryClient.invalidateQueries({ queryKey: ["my-tickets"] });
                    queryClient.invalidateQueries({ queryKey: ["my-profile"] }); // Updates Event Count
                    triggerNotificationHaptic();
                }
            )

            // --- NOTIFICATIONS ---
            .on(
                "postgres_changes",
                { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
                () => {
                    console.log("[Realtime] New notification");
                    queryClient.invalidateQueries({ queryKey: ["notifications"] });
                    queryClient.invalidateQueries({ queryKey: ["unread-count"] });
                    triggerNotificationHaptic();
                }
            )
            .subscribe();

        // 2. Channel for Chats
        const chatChannel = supabase
            .channel(`global-chats-${user.id}`)
            .on(
                "postgres_changes",
                { event: "UPDATE", schema: "public", table: "chats", filter: `user1_id=eq.${user.id}` },
                () => {
                    queryClient.invalidateQueries({ queryKey: ["chats-list"] });
                }
            )
            .on(
                "postgres_changes",
                { event: "UPDATE", schema: "public", table: "chats", filter: `user2_id=eq.${user.id}` },
                () => {
                    queryClient.invalidateQueries({ queryKey: ["chats-list"] });
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(userChannel);
            supabase.removeChannel(chatChannel);
        };
    }, [user, queryClient]);

    const triggerNotificationHaptic = async () => {
        if (Platform.OS !== "web") {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
    };

    return null;
}
