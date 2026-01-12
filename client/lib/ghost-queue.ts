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

// Simple Mutex for Queue Access
let isQueueLocked = false;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function acquireLock() {
    let retries = 0;
    while (isQueueLocked && retries < 20) {
        await wait(50);
        retries++;
    }
    isQueueLocked = true;
}

function releaseLock() {
    isQueueLocked = false;
}

/**
 * Adds a mutation to the persistent offline queue.
 * Protected by a mutex to prevent race conditions.
 */
export async function enqueueMutation(type: string, variables: any) {
    await acquireLock();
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
    } finally {
        releaseLock();
    }
}

/**
 * Removes a mutation from the queue by ID.
 * (Internal helper, usually called within processGhostQueue which handles its own locking/saving)
 */
export async function dequeueMutation(id: string) {
    // Note: We don't acquire lock here assuming this is called strictly from processGhostQueue
    // or contexts where precision is less critical than the bulk process. 
    // Ideally, processGhostQueue handles the bulk save.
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

// Concurrency Guard
let isProcessing = false;

/**
 * Process the queue using a mapper of type -> async function.
 * Should be called on app mount and network restore.
 * Includes Retry Logic and Concurrency Guard.
 */
export async function processGhostQueue(
    mutationMap: Record<string, (vars: any) => Promise<any>>
) {
    if (isProcessing) return; // Prevent double execution
    const netInfo = await NetInfo.fetch();
    if (!netInfo.isConnected) return;

    isProcessing = true;

    try {
        const queue = await getGhostQueue();
        if (queue.length === 0) return;

        console.log(`[GhostQueue] Processing ${queue.length} pending mutations...`);
        let queueChanged = false;

        // Iterate backwards or manage index manually to allow splicing
        for (let i = 0; i < queue.length; i++) {
            const mutation = queue[i];
            const handler = mutationMap[mutation.type];

            if (handler) {
                try {
                    console.log(`[GhostQueue] Replaying: ${mutation.type} (Attempt ${mutation.retryCount + 1})`);
                    await handler(mutation.variables);

                    // Success! Remove from queue
                    queue.splice(i, 1);
                    i--; // Adjust index since we removed an element
                    queueChanged = true;
                } catch (error) {
                    console.error(`[GhostQueue] Failed to replay ${mutation.type}:`, error);

                    // Increment retry count
                    mutation.retryCount = (mutation.retryCount || 0) + 1;

                    // Max Retries Logic (e.g., 3 attempts)
                    if (mutation.retryCount >= 3) {
                        console.warn(`[GhostQueue] Dropping mutation ${mutation.id} after max retries`);
                        queue.splice(i, 1);
                        i--;
                        queueChanged = true;
                    } else {
                        queueChanged = true; // Changed retry count
                    }
                }
            } else {
                console.warn(`[GhostQueue] No handler found for type: ${mutation.type}`);
                // Optional: Drop unknown types to prevent clogging?
                // For now, keep them in case the handler is just missing temporarily.
            }
        }

        if (queueChanged) {
            await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
        }
    } catch (e) {
        console.error("[GhostQueue] Critical error during processing:", e);
    } finally {
        isProcessing = false;
    }
}
