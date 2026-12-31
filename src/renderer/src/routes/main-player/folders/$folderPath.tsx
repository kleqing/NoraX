import MusicFolderInfoPage from '@renderer/components/MusicFoldersPage/FolderInfoPage';
import { queryClient } from '@renderer/index';
import { folderQuery, getFolderDetailOptions } from '@renderer/queries/folders';
import { settingsQuery } from '@renderer/queries/settings';
import { songSearchSchema } from '@renderer/utils/zod/songSchema';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/main-player/folders/$folderPath')({
  validateSearch: songSearchSchema,
  component: MusicFolderInfoPage,
  remountDeps: ({ params }) => params.folderPath,
  loaderDeps: ({ search }) => ({
    sortingOrder: search.sortingOrder,
    filteringOrder: search.filteringOrder
  }),
  loader: async ({ params, deps }) => {
    const settings = await queryClient.ensureQueryData(settingsQuery.all);
    await queryClient.ensureQueryData(
      folderQuery.detail(getFolderDetailOptions(params.folderPath, deps, settings))
    );
  }
});
