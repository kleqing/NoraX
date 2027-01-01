import QueuePage from '@renderer/components/QueuePage/QueuePage';
import { queryClient } from '@renderer/index';
import { queueQuery } from '@renderer/queries/queue';
import { songQuery } from '@renderer/queries/songs';
import { store } from '@renderer/store/store';
import { baseInfoPageSearchParamsSchema } from '@renderer/utils/zod/baseInfoPageSearchParamsSchema';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/main-player/queue/')({
  component: QueuePage,
  loader: async () => {
    const songIds = [...store.state.queue.songIds];
    const metadata = store.state.queue.metadata;
    const [initialSongs] = await Promise.all([
      songIds.length ? queryClient.fetchQuery(songQuery.queue(songIds)) : Promise.resolve([]),
      queryClient.fetchQuery(
        queueQuery.info({ queueType: metadata?.queueType ?? 'songs', id: metadata?.queueId ?? '' })
      )
    ]);
    return { songIds, initialSongs };
  },
  validateSearch: baseInfoPageSearchParamsSchema
});
