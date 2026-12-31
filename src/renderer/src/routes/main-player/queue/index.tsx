import QueuePage from '@renderer/components/QueuePage/QueuePage';
import { queryClient } from '@renderer/index';
import { songQuery } from '@renderer/queries/songs';
import { store } from '@renderer/store/store';
import { baseInfoPageSearchParamsSchema } from '@renderer/utils/zod/baseInfoPageSearchParamsSchema';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/main-player/queue/')({
  component: QueuePage,
  loader: async () => {
    const songIds = [...store.state.queue.songIds];
    const initialSongs = songIds.length
      ? await queryClient.fetchQuery(songQuery.queue(songIds))
      : [];
    return { songIds, initialSongs };
  },
  validateSearch: baseInfoPageSearchParamsSchema
});
