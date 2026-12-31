import type { QueryClient } from '@tanstack/react-query';

// Keep inactive data for Back/Forward without preloading the library at startup.
// Online queries keep their own freshness rules (the global default is still 0).
export function configureQueryCache(client: QueryClient) {
  const localQueries = [
    ['songs', 'all'],
    ['songs', 'allSongInfo'],
    ['songs', 'singleSongInfo'],
    ['songs', 'queue'],
    ['songs', 'favorites'],
    ['songs', 'history'],
    ['artists', 'all'],
    ['artists', 'single'],
    ['albums', 'all'],
    ['albums', 'single'],
    ['genres'],
    ['folders'],
    ['playlists'],
    ['home'],
    ['search'],
    ['listens'],
    ['userPreferences'],
    ['other', 'databaseMetrics']
  ];
  for (const queryKey of localQueries) {
    client.setQueryDefaults(queryKey, { staleTime: 30_000 });
  }
  // Every settings observer uses the same policy; IPC events invalidate edits.
  client.setQueryDefaults(['settings', 'all'], { staleTime: Infinity });
  client.setQueryDefaults(['settings', 'storageMetrics'], {
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    retryOnMount: false
  });
}
