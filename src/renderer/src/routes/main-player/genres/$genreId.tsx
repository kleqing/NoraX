import { GenreInfoPage } from '@renderer/components/GenreInfoPage/GenreInfoPage';
import { queryClient } from '@renderer/index';
import { genreQuery } from '@renderer/queries/genres';
import { settingsQuery } from '@renderer/queries/settings';
import { songQuery } from '@renderer/queries/songs';
import { songSearchSchema } from '@renderer/utils/zod/songSchema';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/main-player/genres/$genreId')({
  validateSearch: songSearchSchema,
  loaderDeps: ({ search }) => ({
    sortingOrder: search.sortingOrder,
    filteringOrder: search.filteringOrder
  }),
  component: GenreInfoPage,
  remountDeps: ({ params }) => params.genreId,
  loader: async ({ params, deps }) => {
    const genreId = Number(params.genreId);
    const [result, settings] = await Promise.all([
      queryClient.ensureQueryData(genreQuery.single({ genreId })),
      queryClient.ensureQueryData({ ...settingsQuery.all, staleTime: Infinity })
    ]);
    const sortingOrder =
      deps.sortingOrder ??
      settings.sortingStates?.perItem?.[`genre:${genreId}`] ??
      settings.sortingStates?.genreDetailPage ??
      'aToZ';
    const filteringOrder =
      deps.filteringOrder ??
      settings.filteringStates?.perItem?.[`genre:${genreId}`] ??
      settings.filteringStates?.genreDetailPage ??
      'notSelected';
    const songIds = result.data[0]?.songs.map((song) => song.songId) ?? [];
    const initialSongs = songIds.length
      ? await queryClient.fetchQuery(
          songQuery.allSongInfo({
            songIds,
            sortType: sortingOrder,
            filterType: filteringOrder
          })
        )
      : [];
    return { initialSongs, sortingOrder, filteringOrder };
  }
});
