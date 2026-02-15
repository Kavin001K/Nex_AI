import { QueryClient } from "@tanstack/react-query";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { persistQueryClient } from "@tanstack/react-query-persist-client";
import AsyncStorage from "@react-native-async-storage/async-storage";

// 1. Create Client with "Offline First" settings
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 1000 * 60 * 60 * 24, // Keep unused data for 24 hours
      staleTime: 1000 * 60 * 5,    // Data is "fresh" for 5 minutes
      retry: 2,
      networkMode: 'offlineFirst', // CRITICAL: Returns cache if no internet
    },
    mutations: {
      networkMode: 'offlineFirst',
    },
  },
});

// 2. Persister to save cache to phone storage
const asyncPersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  throttleTime: 3000, // Save to disk max once every 3 seconds
});

// 3. Activate Persistence
persistQueryClient({
  queryClient,
  persister: asyncPersister,
  maxAge: 1000 * 60 * 60 * 24, // Persist cache for 24 hours
});
