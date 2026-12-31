import { albumQuery } from './albums';
import { artistQuery } from './aritsts';
import { folderQuery } from './folders';
import { genreQuery } from './genres';
import { homeQuery } from './home';
import { playlistQuery } from './playlists';
import { searchQuery } from './search';
import { settingsQuery } from './settings';
import { songQuery } from './songs';

// Shared by IPC synchronization and cache regression tests.
export function getDataUpdateInvalidations(dataEvents: DataUpdateEvent[]) {
  // A folder import can deliver many events for the same query family.
  // Invalidate each family once per IPC batch to avoid repeated refetches.
  const invalidations = new Map<string, readonly unknown[]>();
  const invalidate = ({ queryKey }: { queryKey: readonly unknown[] }) => {
    invalidations.set(JSON.stringify(queryKey), queryKey);
  };
  for (const dataEvent of dataEvents) {
    // Refresh library lists once a folder import finishes. Individual
    // new-item events can arrive while an earlier query is still in flight.
    if (dataEvent.dataType === 'userData/musicFolder') {
      invalidate({ queryKey: albumQuery._def });
      invalidate({ queryKey: genreQuery._def });
      invalidate({ queryKey: artistQuery._def });
      invalidate({ queryKey: songQuery._def });
      invalidate({ queryKey: folderQuery._def });
      invalidate({ queryKey: homeQuery._def });
      invalidate({ queryKey: searchQuery._def });
      invalidate({ queryKey: playlistQuery._def });
    }
    // Events that should invalidate the songs and home page queries.
    // The home page is co-invalidated with the song list because every
    // song-level change (artwork, palette, like, etc.) is also reflected
    // in home-page views.
    const songAndHomeEvents: DataUpdateEventTypes[] = [
      'songs',
      'songs/newSong',
      'songs/updatedSong',
      'songs/deletedSong',
      'songs/artworks',
      'songs/palette',
      'songs/likes',
      'songs/dislikes',
      'songs/lyrics',
      'blacklist',
      'blacklist/songBlacklist',
      'blacklist/folderBlacklist'
    ];
    if (songAndHomeEvents.includes(dataEvent.dataType)) {
      invalidate({ queryKey: songQuery._def });
      invalidate({ queryKey: folderQuery._def });
      invalidate({ queryKey: searchQuery.query._def });
      invalidate({ queryKey: homeQuery._def });
      invalidate({ queryKey: ['recommendations'] });
      invalidate({ queryKey: ['listens'] });
      invalidate({ queryKey: playlistQuery._def });
    }
    if (
      [
        'songs',
        'songs/newSong',
        'songs/updatedSong',
        'songs/deletedSong',
        'songs/artworks',
        'blacklist',
        'blacklist/songBlacklist',
        'blacklist/folderBlacklist'
      ].includes(dataEvent.dataType)
    ) {
      invalidate({ queryKey: albumQuery._def });
      invalidate({ queryKey: artistQuery._def });
      invalidate({ queryKey: genreQuery._def });
    }

    if (dataEvent.dataType === 'songs/unparsableSongs' || dataEvent.dataType === 'songs/newSong') {
      invalidate({ queryKey: settingsQuery.unparsableSongs.queryKey });
    }

    // History / Recently played events
    const historyEvents: DataUpdateEventTypes[] = [
      'userData/recentlyPlayedSongs',
      'playlists/history',
      'songs/listeningData/listens',
      'songs/listeningData/skips',
      'songs/listeningData',
      'songs/listeningData/fullSongListens'
    ];
    if (historyEvents.includes(dataEvent.dataType)) {
      invalidate({ queryKey: homeQuery._def });
      invalidate({ queryKey: songQuery._def });
      invalidate({ queryKey: folderQuery._def });
      invalidate({ queryKey: ['listens'] });
      invalidate({ queryKey: ['recommendations'] });
      invalidate({ queryKey: playlistQuery._def });
    }

    // Artist events
    const artistEvents: DataUpdateEventTypes[] = [
      'artists',
      'artists/likes',
      'artists/updatedArtist',
      'artists/deletedArtist',
      'artists/newArtist'
    ];
    if (dataEvent.dataType === 'artists/artworks') {
      invalidate({ queryKey: artistQuery.all._def });
      invalidate({ queryKey: artistQuery.single._def });
      invalidate({ queryKey: searchQuery.query._def });
      invalidate({ queryKey: homeQuery._def });
    } else if (artistEvents.includes(dataEvent.dataType)) {
      invalidate({ queryKey: artistQuery._def });
      invalidate({ queryKey: songQuery._def });
      invalidate({ queryKey: folderQuery._def });
      invalidate({ queryKey: searchQuery.query._def });
      invalidate({ queryKey: homeQuery._def });
    }

    // Album events
    const albumEvents: DataUpdateEventTypes[] = [
      'albums',
      'albums/updatedAlbum',
      'albums/deletedAlbum',
      'albums/newAlbum'
    ];
    if (albumEvents.includes(dataEvent.dataType)) {
      invalidate({ queryKey: albumQuery._def });
      invalidate({ queryKey: songQuery._def });
      invalidate({ queryKey: folderQuery._def });
      invalidate({ queryKey: searchQuery.query._def });
    }

    // Playlist events
    const playlistEvents: DataUpdateEventTypes[] = [
      'playlists',
      'playlists/updatedPlaylist',
      'playlists/deletedPlaylist',
      'playlists/newPlaylist',
      'playlists/newSong',
      'playlists/deletedSong',
      'playlists/favorites',
      'songs/listeningData/inNoOfPlaylists'
    ];
    if (playlistEvents.includes(dataEvent.dataType)) {
      invalidate({ queryKey: playlistQuery._def });
      invalidate({ queryKey: searchQuery.query._def });
      invalidate({ queryKey: homeQuery._def });
    }

    // Genre events
    const genreEvents: DataUpdateEventTypes[] = [
      'genres',
      'genres/newGenre',
      'genres/updatedGenre',
      'genres/deletedGenre',
      'genres/backgroundColor'
    ];
    if (genreEvents.includes(dataEvent.dataType)) {
      invalidate({ queryKey: genreQuery._def });
      invalidate({ queryKey: songQuery._def });
      invalidate({ queryKey: folderQuery._def });
      invalidate({ queryKey: searchQuery.query._def });
    }

    if (
      dataEvent.dataType === 'songs/newSong' ||
      dataEvent.dataType === 'songs/deletedSong' ||
      dataEvent.dataType.startsWith('artists/') ||
      dataEvent.dataType.startsWith('albums/') ||
      dataEvent.dataType.startsWith('playlists/') ||
      dataEvent.dataType.startsWith('genres/') ||
      dataEvent.dataType === 'userData/musicFolder'
    ) {
      invalidate({ queryKey: ['other', 'databaseMetrics'] });
    }
    if (dataEvent.dataType === 'userData' || dataEvent.dataType === 'settings/preferences') {
      invalidate({ queryKey: ['userPreferences'] });
    }

    // Settings events. Theme changes are applied optimistically in the renderer
    // and synced through app/systemThemeChange, so they do not invalidate settingsQuery.
    const settingEvents: DataUpdateEventTypes[] = [
      'userData',
      'userData/windowPosition',
      'userData/windowDiamension',
      'userData/recentSearches',
      'userData/sortingStates',
      'settings/preferences'
    ];
    if (settingEvents.includes(dataEvent.dataType)) {
      invalidate({ queryKey: settingsQuery.all.queryKey });

      if (dataEvent.dataType === 'userData/recentSearches') {
        invalidate({ queryKey: searchQuery.recentResults.queryKey });
      }
    }
  }
  // A family invalidation already covers its child keys in this IPC batch.
  const keys = [...invalidations.values()];
  return keys.filter(
    (key) =>
      !keys.some(
        (parent) =>
          parent.length < key.length &&
          parent.every((part, index) => JSON.stringify(part) === JSON.stringify(key[index]))
      )
  );
}
