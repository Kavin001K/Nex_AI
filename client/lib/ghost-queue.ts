import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";

export interface GhostMutation {
    id: string;
    type: string;
    variables: any;
    createdAt: number;
    retryCount: number;
}

const QUEUE_KEY = "nex_ghost_queue_v1";

/**
 * Adds a mutation to the persistent offline queue.
 */
export async function enqueueMutation(type: string, variables: any) {
    try {
        const queueJson = await AsyncStorage.getItem(QUEUE_KEY);
        const queue: GhostMutation[] = queueJson ? JSON.parse(queueJson) : [];

        const newMutation: GhostMutation = {
            id: Math.random().toString(36).substring(7),
            type,
            variables,
            createdAt: Date.now(),
            retryCount: 0,
        };

        queue.push(newMutation);
        await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
        console.log(`[GhostQueue] Enqueued mutation: ${type}`);
        return newMutation;
    } catch (error) {
        console.error("[GhostQueue] Failed to enqueue mutation:", error);
        throw error;
    }
}

/**
 * Removes a mutation from the queue by ID.
 */
export async function dequeueMutation(id: string) {
    try {
        const queueJson = await AsyncStorage.getItem(QUEUE_KEY);
        if (!queueJson) return;

        const queue: GhostMutation[] = JSON.parse(queueJson);
        const newQueue = queue.filter((m) => m.id !== id);
        await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(newQueue));
    } catch (error) {
        console.error("[GhostQueue] Failed to dequeue mutation:", error);
    }
}

/**
 * Gets the current queue.
 */
export async function getGhostQueue(): Promise<GhostMutation[]> {
    try {
        const queueJson = await AsyncStorage.getItem(QUEUE_KEY);
        return queueJson ? JSON.parse(queueJson) : [];
    } catch {
        return [];
    }
}

/**
 * Process the queue using a mapper of type -> async function.
 * Should be called on app mount and network restore.
 */
export async function processGhostQueue(
    mutationMap: Record<string, (vars: any) => Promise<any>>
) {
    const netInfo = await NetInfo.fetch();
    if (!netInfo.isConnected) return;

    const queue = await getGhostQueue();
    if (queue.length === 0) return;

    console.log(`[GhostQueue] Processing ${queue.length} pending mutations...`);

    for (const mutation of queue) {
        const handler = mutationMap[mutation.type];
        if (handler) {
            try {
                console.log(`[GhostQueue] Replaying: ${mutation.type}`);
                await handler(mutation.variables);
                await dequeueMutation(mutation.id); // Success! Remove.
            } catch (error) {
                console.error(`[GhostQueue] Failed to replay ${mutation.type}:`, error);
                // Strategy: Keep in queue? Or increment retry?
                // For now, simpler to keep it.
            }
        } else {
            console.warn(`[GhostQueue] No handler found for type: ${mutation.type}`);
        }
    }
}
