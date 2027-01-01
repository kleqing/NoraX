import Button from '@renderer/components/Button';
import MainContainer from '@renderer/components/MainContainer';
import NoSearchResultsContainer from '@renderer/components/SearchPage/NoSearchResultsContainer';
import AlbumSearchResultsContainer from '@renderer/components/SearchPage/Result_Containers/AlbumSearchResultsContainer';
import ArtistsSearchResultsContainer from '@renderer/components/SearchPage/Result_Containers/ArtistsSearchResultsContainer';
import GenreSearchResultsContainer from '@renderer/components/SearchPage/Result_Containers/GenreSearchResultsContainer';
import MostRelevantSearchResultsContainer from '@renderer/components/SearchPage/Result_Containers/MostRelevantSearchResultsContainer';
import PlaylistSearchResultsContainer from '@renderer/components/SearchPage/Result_Containers/PlaylistSearchResultsContainer';
import SongSearchResultsContainer from '@renderer/components/SearchPage/Result_Containers/SongSearchResultsContainer';
import { searchFilter } from '@renderer/components/SearchPage/SearchOptions';
import SearchResultsFilter from '@renderer/components/SearchPage/SearchResultsFilter';
import SearchStartPlaceholder from '@renderer/components/SearchPage/SearchStartPlaceholder';
import { ScrollingTitleAreaContext } from '@renderer/contexts/ScrollingTitleAreaContext';
import useResizeObserver from '@renderer/hooks/useResizeObserver';
import { useUiPreferences } from '@renderer/hooks/useSettings';
import { searchQuery } from '@renderer/queries/search';
import { shouldRestoreScroll } from '@renderer/utils/scrollNavigation';
import { tooltipProps } from '@renderer/utils/tooltip';
import { useThrottledCallback } from '@tanstack/react-pacer';
import { useQuery } from '@tanstack/react-query';
import { getRouteApi, useNavigate } from '@tanstack/react-router';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const routeApi = getRouteApi('/main-player/search/');

const ARTIST_WIDTH = 175;
const ALBUM_WIDTH = 210;
const PLAYLIST_WIDTH = 160;
const GENRE_WIDTH = 300;

/**
 * Render the main-player search page with input controls, filters, and result sections.
 *
 * The component displays a search input with a toggle for similarity/predictive search, a set of
 * result filters, and conditionally renders various search result containers (songs, artists,
 * albums, playlists, genres, most relevant) or placeholders based on the current search state.
 *
 * @returns The React element tree for the search page, including controls, filters, and conditional
 *   result containers.
 */
export default function SearchPage() {
  const initialSearch = routeApi.useLoaderData();
  const entranceRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    const page = entranceRef.current;
    if (
      !page ||
      page.closest('.reduced-motion') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;

    // Start after the restored scroller and responsive result sections have
    // completed their initial layout, as on the Songs page.
    page.style.opacity = '0';
    page.style.transform = 'translateY(2rem)';
    let animation: Animation | undefined;
    const frame = requestAnimationFrame(() => {
      animation = page.animate(
        [
          { opacity: 0, transform: 'translateY(2rem)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: 250, easing: 'ease' }
      );
      page.style.removeProperty('opacity');
      page.style.removeProperty('transform');
    });
    return () => {
      cancelAnimationFrame(frame);
      animation?.cancel();
      page.style.removeProperty('opacity');
      page.style.removeProperty('transform');
    };
  }, []);
  useLayoutEffect(() => {
    if (!shouldRestoreScroll()) inputRef.current?.focus({ preventScroll: true });
  }, []);
  const {
    preferences: { isSimilaritySearchEnabled: isSimilaritySearchEnabledInSettings },
    setPreference
  } = useUiPreferences();

  const { t } = useTranslation();
  const navigate = useNavigate({ from: '/main-player/search/' });
  const {
    keyword,
    isSimilaritySearchEnabled = isSimilaritySearchEnabledInSettings,
    filterBy
  } = routeApi.useSearch();

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchScrollRef = usePlainPageScroll('search', searchContainerRef);
  const { width } = useResizeObserver(searchContainerRef);
  const [searchText, setSearchText] = useState(keyword);

  const { data: searchResults } = useQuery({
    ...searchQuery.query({
      keyword: keyword ?? '',
      filter: filterBy ?? 'All',
      isSimilaritySearchEnabled
    }),
    enabled: (keyword ?? '').trim().length > 0,
    initialData:
      initialSearch?.keyword === keyword &&
      initialSearch?.filter === (filterBy ?? 'All') &&
      initialSearch?.isSimilaritySearchEnabled === isSimilaritySearchEnabled
        ? initialSearch.results
        : undefined,
    refetchOnMount: false
  });

  const throttledSetSearch = useThrottledCallback(
    (value) => {
      navigate({ search: (prev) => ({ ...prev, keyword: value }), replace: true });
    },
    {
      wait: 1000
    }
  );

  const updateSearchInput = (input: string) => {
    const value = input ?? '';
    setSearchText(value);

    throttledSetSearch(value);
  };

  const { noOfArtists, noOfPlaylists, noOfAlbums, noOfGenres } = useMemo(() => {
    return {
      noOfPlaylists: Math.floor(width / PLAYLIST_WIDTH) || 4,
      noOfArtists: Math.floor(width / ARTIST_WIDTH) || 5,
      noOfAlbums: Math.floor(width / ALBUM_WIDTH) || 4,
      noOfGenres: Math.floor(width / GENRE_WIDTH) || 3
    };
  }, [width]);

  const filters = useMemo(
    () =>
      searchFilter.map((filter) => {
        return (
          <SearchResultsFilter
            key={filter.value}
            label={filter.label}
            icon={filter.icon}
            value={filter.value}
            isCurrentActiveFilter={filter.value === filterBy}
            changeActiveFilter={(filterType) =>
              navigate({ search: (prev) => ({ ...prev, filterBy: filterType }) })
            }
          />
        );
      }),
    [filterBy, navigate]
  );

  return (
    <ScrollingTitleAreaContext.Provider value="search">
      <div ref={entranceRef} className="search-page-entrance h-full min-h-0 w-full overflow-hidden">
        <MainContainer
          className="h-full! [scrollbar-gutter:stable] overflow-y-auto pb-0!"
          ref={searchScrollRef}
        >
          <div className="search-controls-container">
            <div className="search-input-container appear-from-bottom mb-4 flex items-center">
              <div className="search-bar-container bg-background-color-2 dark:bg-dark-background-color-2 flex w-1/2 max-w-xl min-w-[25rem] items-center rounded-3xl px-2 py-1">
                <Button
                  className={`my-1! mr-2! ml-1! rounded-3xl! border-none px-4! py-2! shadow-sm outline-offset-1 focus-visible:outline! ${
                    isSimilaritySearchEnabled
                      ? 'bg-background-color-3 dark:bg-dark-background-color-3 text-black!'
                      : 'bg-background-color-1/50 text-font-color-highlight! hover:bg-background-color-1 focus-visible:bg-background-color-1 dark:bg-dark-background-color-1/50 dark:text-dark-font-color-highlight! dark:hover:bg-dark-background-color-1 dark:focus-visible:bg-dark-background-color-1'
                  }`}
                  iconName={isSimilaritySearchEnabled ? 'auto_fix' : 'auto_fix_off'}
                  tooltipLabel={t(
                    `searchPage.${
                      isSimilaritySearchEnabled
                        ? 'disablePredictiveSearch'
                        : 'enablePredictiveSearch'
                    }`
                  )}
                  iconClassName="material-icons-round-outlined"
                  clickHandler={() => {
                    setPreference('isSimilaritySearchEnabled', !isSimilaritySearchEnabled);
                    navigate({
                      search: (prev) => ({
                        ...prev,
                        isSimilaritySearchEnabled: !isSimilaritySearchEnabled
                      })
                    });
                  }}
                />
                {/* SEARCH INPUT */}
                <input
                  ref={inputRef}
                  type="search"
                  name="search"
                  id="searchBar"
                  className="text-font-color-black placeholder:text-font-color-highlight dark:text-font-color-white dark:placeholder:text-dark-font-color-highlight h-full w-full border-2 border-[transparent] bg-[transparent] outline-hidden"
                  aria-label="Search"
                  placeholder={t('searchPage.searchForAnything')}
                  value={searchText}
                  onChange={(e) => updateSearchInput(e.currentTarget.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                />
              </div>
              <span
                className="material-icons-round-outlined text-font-color-highlight dark:text-dark-font-color-highlight ml-4 cursor-help text-2xl"
                {...tooltipProps(t('searchPage.separateKeywords'))}
              >
                help
              </span>
            </div>
            {/* SEARCH FILTERS */}
            <div className="search-filters-container mb-6">
              <ul className="flex items-center">{filters}</ul>
            </div>
          </div>
          <div className="search-results-container relative h-full!">
            {searchResults && (
              <>
                {/* MOST RELEVANT SEARCH RESULTS */}
                <MostRelevantSearchResultsContainer searchResults={searchResults} />
                {/* SONG SEARCH RESULTS */}
                <SongSearchResultsContainer
                  songs={searchResults.songs}
                  searchInput={keyword}
                  isSimilaritySearchEnabled={isSimilaritySearchEnabled}
                />
                {/* ARTIST SEARCH RESULTS */}
                <ArtistsSearchResultsContainer
                  artists={searchResults.artists}
                  searchInput={keyword}
                  noOfVisibleArtists={noOfArtists}
                  isSimilaritySearchEnabled={isSimilaritySearchEnabled}
                />
                {/* ALBUM SEARCH RESULTS */}
                <AlbumSearchResultsContainer
                  albums={searchResults.albums}
                  searchInput={keyword}
                  noOfVisibleAlbums={noOfAlbums}
                  isSimilaritySearchEnabled={isSimilaritySearchEnabled}
                />
                {/* PLAYLIST SEARCH RESULTS */}
                <PlaylistSearchResultsContainer
                  playlists={searchResults.playlists}
                  searchInput={keyword}
                  noOfVisiblePlaylists={noOfPlaylists}
                  isSimilaritySearchEnabled={isSimilaritySearchEnabled}
                />
                {/* GENRE SEARCH RESULTS */}
                <GenreSearchResultsContainer
                  genres={searchResults.genres}
                  searchInput={keyword}
                  noOfVisibleGenres={noOfGenres}
                  isSimilaritySearchEnabled={isSimilaritySearchEnabled}
                />
                {/* NO SEARCH RESULTS PLACEHOLDER */}
                <NoSearchResultsContainer
                  searchInput={keyword}
                  searchResults={searchResults}
                  updateSearchInput={updateSearchInput}
                />
              </>
            )}
            {/* SEARCH START PLACEHOLDER */}
            <SearchStartPlaceholder
              searchResults={searchResults}
              searchInput={keyword}
              updateSearchInput={updateSearchInput}
            />
          </div>
        </MainContainer>
      </div>
    </ScrollingTitleAreaContext.Provider>
  );
}
import { usePlainPageScroll } from '@renderer/hooks/usePlainPageScroll';
