import { SongInfoPage } from '@renderer/components/SongInfoPage/SongInfoPage';
import { queryClient } from '@renderer/index';
import { listenQuery } from '@renderer/queries/listens';
import { recommendationQuery } from '@renderer/queries/recommendations';
import { songQuery } from '@renderer/queries/songs';
import { userPreferencesQuery } from '@renderer/queries/userPreferences';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/main-player/songs/$songId/')({
  component: SongInfoPage,
  remountDeps: ({ params }) => params.songId,
  loader: async (route) => {
    const songId = Number(route.params.songId);

    const [, , , localSimilarSongs] = await Promise.all([
      queryClient.ensureQueryData(userPreferencesQuery.ignoredFeaturingArtists),
      queryClient.ensureQueryData(listenQuery.single({ songId })),
      queryClient.ensureQueryData(songQuery.singleSongInfo({ songId })),
      queryClient.fetchQuery(recommendationQuery.similarSongs({ songId, limit: 10 }))
    ]);
    return { localSimilarSongs };
  }
});
