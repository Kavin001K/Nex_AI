import {
    useMutation,
    UseMutationOptions,
    UseMutationResult,
    useQueryClient,
} from "@tanstack/react-query";
import NetInfo from "@react-native-community/netinfo";
import { enqueueMutation } from "@/lib/ghost-queue";
import { Alert } from "react-native";
import * as Haptics from "expo-haptics";

interface OfflineMutationOptions<TData, TError, TVariables, TContext>
    extends Omit<UseMutationOptions<TData, TError, TVariables, TContext>, 'onSuccess' | 'onError' | 'onSettled'> {
    ghostType: string;
    meta?: Record<string, any>;
    onSuccess?: (data: TData, variables: TVariables, context: TContext | undefined) => unknown;
    onError?: (error: TError, variables: TVariables, context: TContext | undefined) => unknown;
}

export function useOfflineMutation<
    TData = unknown,
    TError = unknown,
    TVariables = void,
    TContext = unknown,
>(
    mutationFn: (variables: TVariables) => Promise<TData>,
    options: OfflineMutationOptions<TData, TError, TVariables, TContext>
): UseMutationResult<TData | { queued: boolean }, TError, TVariables, TContext> {
    const queryClient = useQueryClient();

    return useMutation({
        ...options,
        mutationFn: async (variables: TVariables) => {
            // 1. Check Network Status
            const netInfo = await NetInfo.fetch();

            // 2. If Offline, Enqueue to Ghost Queue
            if (!netInfo.isConnected) {
                console.log(`[OfflineMutation] Offline. Enqueuing ${options.ghostType}`);

                await enqueueMutation(options.ghostType, variables);

                // Provide immediate feedback
                if (Platform.OS !== "web") {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                }

                // Return a "Queued" object that satisfies TData roughly or handled in onSuccess
                return { queued: true } as any;
            }

            // 3. If Online, execute normally
            return await mutationFn(variables);
        },
        onSuccess: (data, variables, context) => {
            // If we queued it, we might want to show a specific toast
            if ((data as any)?.queued) {
                // Optimistic success, maybe toast "Saved offline"
            } else if (options.onSuccess) {
                options.onSuccess(data, variables, context);
            }
        },
        onError: (error, variables, context) => {
            // If real error (online), bubble up
            if (options.onError) {
                options.onError(error, variables, context);
            }
        }
    });
}

import { Platform } from "react-native";
