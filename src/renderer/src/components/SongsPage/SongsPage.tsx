import Button from '@renderer/components/Button';
import Dropdown from '@renderer/components/Dropdown';
import EmptyState from '@renderer/components/EmptyState';
import MainContainer from '@renderer/components/MainContainer';
import Song from '@renderer/components/SongsPage/Song';
import { songFilterOptions, songSortOptions } from '@renderer/components/SongsPage/SongOptions';
import SongRows from '@renderer/components/SongsPage/SongRows';
import { AppUpdateContext } from '@renderer/contexts/AppUpdateContext';
import useSelectAllHandler from '@renderer/hooks/useSelectAllHandler';
import { useFilteringState, useSortingState, useUiPreferences } from '@renderer/hooks/useSettings';
import { queryClient } from '@renderer/index';
import { songQuery } from '@renderer/queries/songs';
import { store } from '@renderer/store/store';
import { isSongPlayableInQueue } from '@renderer/utils/isSongPlayableInQueue';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, useNavigate } from '@tanstack/react-router';
import { useSelector } from '@tanstack/react-store';
import { lazy, useCallback, useContext, useEffect, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

const songsRouteApi = getRouteApi('/main-player/songs/');

const AddMusicFoldersPrompt = lazy(
  () => import('@renderer/components/MusicFoldersPage/AddMusicFoldersPrompt')
);

export function SongsPage() {
  const pageRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const page = pageRef.current;
    if (
      !page ||
      page.closest('.reduced-motion') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;

    // Row measurement can trigger a synchronous second render. Start the
    // animation after that layout work, keeping the restored page hidden
    // until the first animation frame.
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
  const [songsPageSortingState, setSongsPageSortingState] = useSortingState('songsPage', 'aToZ');
  const [songsPageFilteringState, setSongsPageFilteringState] = useFilteringState(
    'songsPage',
    'notSelected'
  );
  const {
    preferences: { isSongIndexingEnabled }
  } = useUiPreferences();
  const isMultipleSelectionEnabled = useSelector(
    store,
    (state) => state.multipleSelectionsData.isEnabled
  );
  const multipleSelectionsData = useSelector(store, (state) => state.multipleSelectionsData);

  const {
    createQueue,
    playSong,
    toggleMultipleSelections,
    updateContextMenuData,
    changePromptMenuData
  } = useContext(AppUpdateContext);
  const { t } = useTranslation();
  const {
    sortingOrder = songsPageSortingState || 'aToZ',
    filteringOrder = songsPageFilteringState || 'notSelected'
  } = songsRouteApi.useSearch();
  const navigate = useNavigate({ from: '/main-player/songs/' });

  const {
    data: { data: songData }
  } = useSuspenseQuery(
    songQuery.all({ sortType: sortingOrder, filterType: filteringOrder, start: 0, end: 0 })
  );

  useEffect(() => {
    if (sortingOrder !== songsPageSortingState) {
      setSongsPageSortingState(sortingOrder);
    }
  }, [sortingOrder, songsPageSortingState, setSongsPageSortingState]);

  useEffect(() => {
    if (filteringOrder !== songsPageFilteringState) {
      setSongsPageFilteringState(filteringOrder);
    }
  }, [filteringOrder, songsPageFilteringState, setSongsPageFilteringState]);

  const addNewSongs = useCallback(() => {
    changePromptMenuData(
      true,
      <AddMusicFoldersPrompt
        onSuccess={() => {
          queryClient.invalidateQueries(
            songQuery.all({
              sortType: sortingOrder,
              filterType: filteringOrder,
              start: 0,
              end: 0
            })
          );
        }}
      />
    );
  }, [changePromptMenuData, filteringOrder, sortingOrder]);

  const importAppData = useCallback(
    (
      _: unknown,
      setIsDisabled: (state: boolean) => void,
      setIsPending: (state: boolean) => void
    ) => {
      setIsDisabled(true);
      setIsPending(true);

      return window.api.settingsHelpers
        .importAppData()
        .finally(() => {
          setIsDisabled(false);
          setIsPending(false);
        })
        .catch((err) => console.error(err));
    },
    []
  );

  const selectAllHandler = useSelectAllHandler(songData, 'songs', 'songId');

  const handleSongPlayBtnClick = useCallback(
    (currSongId: number) => {
      const queueSongIds = songData.filter(isSongPlayableInQueue).map((song) => song.songId);
      createQueue(queueSongIds, 'songs', false, undefined, false);
      playSong(currSongId, true);
    },
    [songData, createQueue, playSong]
  );

  return (
    <MainContainer
      ref={pageRef}
      className="songs-list-container h-full! overflow-hidden pb-0!"
      focusable
      onKeyDown={(e) => {
        if (e.ctrlKey && e.key === 'a') {
          e.stopPropagation();
          selectAllHandler();
        }
      }}
    >
      <div className="title-container text-font-color-highlight dark:text-dark-font-color-highlight mt-2 mb-8 flex flex-wrap items-center justify-between gap-y-2 pr-4 text-3xl font-medium">
        <div className="flex items-center">
          {t('common.song_other')}{' '}
          <div className="other-stats-container text-font-color-black dark:text-font-color-white ml-12 flex items-center text-xs">
            {isMultipleSelectionEnabled ? (
              <div className="text-font-color-highlight dark:text-dark-font-color-highlight text-sm">
                {t('common.selectionWithCount', {
                  count: multipleSelectionsData.multipleSelections.length
                })}
              </div>
            ) : (
              songData &&
              songData.length > 0 && (
                <span className="no-of-songs">
                  {t('common.songWithCount', {
                    count: songData.length
                  })}
                </span>
              )
            )}
          </div>
        </div>
        <div className="other-controls-container ml-auto flex flex-wrap items-center">
          <Button
            key={0}
            className="more-options-btn text-sm md:text-lg md:[&>.button-label-text]:hidden md:[&>.icon]:mr-0"
            iconName="more_horiz"
            clickHandler={(e) => {
              e.stopPropagation();
              const button = e.currentTarget;
              const { x, y } = button.getBoundingClientRect();
              updateContextMenuData(
                true,
                [
                  {
                    label: t('settingsPage.resyncLibrary'),
                    iconName: 'sync',
                    handlerFunction: () => window.api.audioLibraryControls.resyncSongsLibrary()
                  }
                ],
                x + 10,
                y + 50
              );
            }}
            tooltipLabel={t('common.moreOptions')}
            onContextMenu={(e) => {
              e.preventDefault();
              updateContextMenuData(
                true,
                [
                  {
                    label: t('settingsPage.resyncLibrary'),
                    iconName: 'sync',
                    handlerFunction: () => window.api.audioLibraryControls.resyncSongsLibrary()
                  }
                ],
                e.pageX,
                e.pageY
              );
            }}
          />
          <Button
            key={1}
            className="select-btn text-sm md:text-lg md:[&>.button-label-text]:hidden md:[&>.icon]:mr-0"
            iconName={isMultipleSelectionEnabled ? 'remove_done' : 'checklist'}
            clickHandler={() => toggleMultipleSelections(!isMultipleSelectionEnabled, 'songs')}
            tooltipLabel={t(
              `common.${
                isMultipleSelectionEnabled && multipleSelectionsData.selectionType === 'songs'
                  ? 'unselectAll'
                  : 'select'
              }`
            )}
          />
          <Button
            key={2}
            tooltipLabel={t('common.playAll')}
            className="play-all-btn text-sm md:text-lg md:[&>.button-label-text]:hidden md:[&>.icon]:mr-0"
            iconName="play_arrow"
            clickHandler={() =>
              createQueue(
                songData.filter(isSongPlayableInQueue).map((song) => song.songId),
                'songs',
                false,
                undefined,
                true
              )
            }
          />
          <Button
            key={3}
            label={t('common.shuffleAndPlay')}
            className="shuffle-and-play-all-btn text-sm md:text-lg md:[&>.button-label-text]:hidden md:[&>.icon]:mr-0"
            iconName="shuffle"
            clickHandler={() =>
              createQueue(
                songData.filter(isSongPlayableInQueue).map((song) => song.songId),
                'songs',
                true,
                undefined,
                true
              )
            }
          />
          <Dropdown
            name="songsPageFilterDropdown"
            type={`${t('common.filterBy')} :`}
            value={filteringOrder}
            options={songFilterOptions}
            onChange={(e) => {
              navigate({
                search: (prev) => ({
                  ...prev,
                  filteringOrder: e.currentTarget.value as SongFilterTypes
                })
              });
            }}
          />
          <Dropdown
            name="songsPageSortDropdown"
            type={`${t('common.sortBy')} :`}
            value={sortingOrder}
            options={songSortOptions}
            onChange={(e) => {
              navigate({
                search: (prev) => ({
                  ...prev,
                  sortingOrder: e.currentTarget.value as SongSortTypes
                })
              });
            }}
          />
        </div>
      </div>
      <div className="songs-container min-h-0 min-w-0 flex-1 overflow-hidden">
        {songData && songData.length > 0 && (
          <SongRows
            data={songData}
            renderSong={(index, song) => {
              if (song)
                return (
                  <Song
                    key={index}
                    index={index}
                    isIndexingSongs={isSongIndexingEnabled}
                    onPlayClick={handleSongPlayBtnClick}
                    selectAllHandler={selectAllHandler}
                    {...song}
                  />
                );
              return <div>Bad Index</div>;
            }}
          />
        )}
      </div>
      {songData === null && (
        <EmptyState
          iconName="music_off"
          title={t('songsPage.empty')}
          className="no-songs-container my-[8%]"
        >
          <div className="flex items-center justify-between">
            <Button
              label={t('foldersPage.addFolder')}
              iconName="create_new_folder"
              iconClassName="material-icons-round-outlined"
              className="bg-background-color-3! text-font-color-black! hover:border-background-color-3 dark:bg-dark-background-color-3! dark:text-font-color-black! dark:hover:border-background-color-3 mt-4 px-8 text-lg"
              clickHandler={addNewSongs}
            />
            <Button
              label={t('settingsPage.importAppData')}
              iconName="upload"
              className="bg-background-color-3! text-font-color-black! hover:border-background-color-3 dark:bg-dark-background-color-3! dark:text-font-color-black! dark:hover:border-background-color-3 mt-4 px-8 text-lg"
              clickHandler={importAppData}
            />
          </div>
        </EmptyState>
      )}
    </MainContainer>
  );
}
