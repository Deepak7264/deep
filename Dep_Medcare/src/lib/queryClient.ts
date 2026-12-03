import { QueryClient } from '@tanstack/react-query';

// Reads are cached for 30 s. Retries are off here: callApi already retries 503 for GET requests.
// Writes (POST) are never retried, because a retry can create a duplicate record.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: false,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
});
