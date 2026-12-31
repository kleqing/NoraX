import { useEffect } from 'react';

import { queryClient } from '..';
import { getDataUpdateInvalidations } from '../queries/dataUpdateInvalidations';
import { homeQuery } from '../queries/home';
import { songQuery } from '../queries/songs';
import { getPlayer } from './useAudioPlayer';

/**
 * Hook for synchronizing data updates from the main process and audio playback events.
 *
 * Listens to IPC data update events from the main process and audio player playback transitions,
 * invalidating relevant React Query caches to keep the UI in sync.
 *
 * Handles the following data types:
 *
 * - Songs (new, updated, deleted, artworks, palette, likes)
 * - Artists (new, updated, deleted, artworks, likes)
 * - Albums (new, updated, deleted)
 * - Playlists (new, updated, deleted, songs added/removed)
 * - Genres (new, updated, deleted)
 * - Settings (preferences, window state, etc.; theme changes are applied optimistically separately)
 * - History & Recently played songs (play events, skips, playback transitions)
 *
 * This hook automatically sets up listeners and cleanup.
 */
export function useDataSync(): void {
  useEffect(() => {
    const player = getPlayer();
    const handleSongChange = () => {
      queryClient.invalidateQueries({ queryKey: homeQuery.recentlyPlayedSongs.queryKey });
      queryClient.invalidateQueries({ queryKey: songQuery.history._def });
    };

    player.on('songLoaded', handleSongChange);
    return () => {
      player.off('songLoaded', handleSongChange);
    };
  }, []);

  useEffect(() => {
    const noticeDataUpdateEvents = (_: unknown, dataEvents: DataUpdateEvent[]) => {
      for (const queryKey of getDataUpdateInvalidations(dataEvents)) {
        void queryClient.invalidateQueries({ queryKey });
      }
    };

    window.api.dataUpdates.dataUpdateEvent(noticeDataUpdateEvents);

    return () => {
      window.api.dataUpdates.removeDataUpdateEventListeners();
    };
  }, []);
}
