import { DEFAULT_UI_PREFERENCES } from '@common/userSettingsDefaults';
import SearchPage from '@renderer/components/SearchPage/SearchPage';
import { queryClient } from '@renderer/index';
import { searchQuery } from '@renderer/queries/search';
import { settingsQuery } from '@renderer/queries/settings';
import { searchPageSchema } from '@renderer/utils/zod/searchPageSchema';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/main-player/search/')({
  validateSearch: searchPageSchema,
  loaderDeps: ({ search }) => ({ search }),
  component: SearchPage,
  loader: async ({ deps: { search } }) => {
    const keyword = search.keyword ?? '';
    if (!keyword.trim()) return undefined;
    const settings = await queryClient.ensureQueryData({
      ...settingsQuery.all,
      staleTime: Infinity
    });
    const isSimilaritySearchEnabled =
      search.isSimilaritySearchEnabled ??
      (settings.uiPreferences ?? DEFAULT_UI_PREFERENCES).isSimilaritySearchEnabled;
    const results = await queryClient.fetchQuery(
      searchQuery.query({
        keyword,
        filter: search.filterBy ?? 'All',
        isSimilaritySearchEnabled
      })
    );
    return { results, keyword, filter: search.filterBy ?? 'All', isSimilaritySearchEnabled };
  }
});
