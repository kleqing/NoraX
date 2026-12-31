import AllSearchResultsPage from '@renderer/components/SearchPage/AllSearchResultsPage';
import { queryClient } from '@renderer/index';
import { searchQuery } from '@renderer/queries/search';
import { searchPageSchema } from '@renderer/utils/zod/searchPageSchema';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/main-player/search/all/')({
  validateSearch: searchPageSchema,
  loaderDeps: ({ search }) => ({ search }),
  component: AllSearchResultsPage,
  remountDeps: ({ search }) => [search.keyword, search.filterBy, search.isSimilaritySearchEnabled],
  loader: async ({ deps }) => {
    await queryClient.ensureQueryData(
      searchQuery.query({
        keyword: deps.search.keyword,
        filter: deps.search.filterBy,
        isSimilaritySearchEnabled: deps.search.isSimilaritySearchEnabled,
        updateSearchHistory: true
      })
    );
  }
});
