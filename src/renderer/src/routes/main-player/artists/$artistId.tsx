import { ArtistInfoPage } from '@renderer/components/ArtistInfoPage/ArtistInfoPage';
import { queryClient } from '@renderer/index';
import { albumQuery } from '@renderer/queries/albums';
import { artistQuery } from '@renderer/queries/aritsts';
import { settingsQuery } from '@renderer/queries/settings';
import { songQuery } from '@renderer/queries/songs';
import { songSearchSchema } from '@renderer/utils/zod/songSchema';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/main-player/artists/$artistId')({
  validateSearch: songSearchSchema,
  loaderDeps: ({ search }) => ({ sortingOrder: search.sortingOrder }),
  component: ArtistInfoPage,
  remountDeps: ({ params }) => params.artistId,
  loader: async (route) => {
    const artistId = Number(route.params.artistId);

    const [artistResult, settings] = await Promise.all([
      queryClient.ensureQueryData(artistQuery.single({ artistId })),
      queryClient.ensureQueryData({ ...settingsQuery.all, staleTime: Infinity })
    ]);
    const artist = artistResult.data[0];
    const sortingOrder =
      route.deps.sortingOrder ??
      settings.sortingStates?.perItem?.[`artist:${artistId}`] ??
      settings.sortingStates?.artistDetailPage ??
      'aToZ';
    const songIds = artist?.songs.map((song) => song.songId) ?? [];
    const albumIds = artist?.albums?.map((album) => album.albumId) ?? [];
    const [initialSongs, initialAlbums] = await Promise.all([
      songIds.length
        ? queryClient.fetchQuery(
            songQuery.allSongInfo({ songIds, sortType: sortingOrder, filterType: 'notSelected' })
          )
        : Promise.resolve([]),
      albumIds.length
        ? queryClient.fetchQuery(albumQuery.all({ albumIds }))
        : Promise.resolve(undefined)
    ]);
    return { initialSongs, initialAlbums, sortingOrder };
  }
});
