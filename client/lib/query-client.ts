import { QueryClient } from "@tanstack/react-query";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { persistQueryClient } from "@tanstack/react-query-persist-client";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Query Client Configuration
 *
 * This app uses Supabase directly from the client (not via an Express proxy).
 * All queries should provide their own `queryFn` that calls Supabase.
 *
 * The QueryClient is configured with:
 * - Offline-first mode (returns cached data when offline)
 * - 24-hour cache persistence via AsyncStorage
 * - 5-minute stale time
 */

// Create the QueryClient with offline-friendly defaults
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // No default queryFn - each query provides its own via Supabase
      gcTime: 1000 * 60 * 60 * 24, // 24 hours
      staleTime: 1000 * 60 * 5, // 5 minutes
      networkMode: "offlineFirst",
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      retry: 2,
    },
    mutations: {
      networkMode: "offlineFirst",
      retry: false,
    },
  },
});

// Create the persister using AsyncStorage
const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
});

// Persist the client to storage
persistQueryClient({
  queryClient,
  persister: asyncStoragePersister,
  maxAge: 1000 * 60 * 60 * 24, // 24 hours
  buster: "v2", // Bumped to invalidate old cache from broken v1 config
});
