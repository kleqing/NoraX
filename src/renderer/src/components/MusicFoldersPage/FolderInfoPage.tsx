import Button from '@renderer/components/Button';
import DetailSongRows from '@renderer/components/DetailSongRows';
import Dropdown from '@renderer/components/Dropdown';
import MainContainer from '@renderer/components/MainContainer';
import Song from '@renderer/components/SongsPage/Song';
import { songFilterOptions, songSortOptions } from '@renderer/components/SongsPage/SongOptions';
import { AppUpdateContext } from '@renderer/contexts/AppUpdateContext';
import usePageEntrance from '@renderer/hooks/usePageEntrance';
import useSelectAllHandler from '@renderer/hooks/useSelectAllHandler';
import { useFilteringState, useSortingState, useUiPreferences } from '@renderer/hooks/useSettings';
import { folderQuery } from '@renderer/queries/folders';
import { store } from '@renderer/store/store';
import { isSongPlayableInQueue } from '@renderer/utils/isSongPlayableInQueue';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, useNavigate, useLocation } from '@tanstack/react-router';
import { useSelector } from '@tanstack/react-store';
import { useCallback, useContext, useEffect, useMemo, useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';

const routeApi = getRouteApi('/main-player/folders/$folderPath');

export default function MusicFolderInfoPage() {
  const isMultipleSelectionEnabled = useSelector(
    store,
    (state) => state.multipleSelectionsData.isEnabled
  );
  const multipleSelectionsData = useSelector(store, (state) => state.multipleSelectionsData);
  const { preferences } = useUiPreferences();
  const { createQueue, toggleMultipleSelections, updateContextMenuData, playSong } =
    useContext(AppUpdateContext);
  const { t } = useTranslation();
  const navigate = useNavigate({ from: '/main-player/folders/$folderPath' });
  const { folderPath } = routeApi.useParams();
  const [folderSortingState, setFolderSortingState] = useSortingState(
    'folderDetailPage',
    'aToZ',
    `folder:${folderPath}`
  );
  const [folderFilteringState, setFolderFilteringState] = useFilteringState(
    'folderDetailPage',
    'notSelected',
    `folder:${folderPath}`
  );
  const { filteringOrder = folderFilteringState, sortingOrder = folderSortingState } =
    routeApi.useSearch();

  useEffect(() => {
    if (sortingOrder !== folderSortingState) {
      setFolderSortingState(sortingOrder);
    }
  }, [sortingOrder, folderSortingState, setFolderSortingState]);

  useEffect(() => {
    if (filteringOrder !== folderFilteringState) {
      setFolderFilteringState(filteringOrder);
    }
  }, [filteringOrder, folderFilteringState, setFolderFilteringState]);

  const {
    data: { folder: folderInfo, songs: folderSongs }
  } = useSuspenseQuery(
    folderQuery.detail({
      folderPath,
      sortType: sortingOrder,
      filterType: filteringOrder
    })
  );
  const pageRef = useRef<HTMLDivElement>(null);
  const currentPath = useLocation({ select: (location) => location.pathname });
  const scrollPath = useRef(currentPath).current;
  const [rowsReady, setRowsReady] = useState(false);
  usePageEntrance(pageRef, rowsReady);

  const selectAllHandler = useSelectAllHandler(folderSongs, 'songs', 'songId');

  const handleSongPlayBtnClick = useCallback(
    (currSongId?: number, shuffleQueue = false, startPlaying = false) => {
      const queueSongIds = folderSongs.filter(isSongPlayableInQueue).map((song) => song.songId);
      createQueue(queueSongIds, 'folder', shuffleQueue, folderInfo?.path, startPlaying);

      if (currSongId) playSong(currSongId, true);
    },
    [createQueue, folderInfo?.path, folderSongs, playSong]
  );

  const { folderName } = useMemo(() => {
    if (folderInfo) {
      const { path } = folderInfo;
      const name = path.split('\\').pop() || path;

      return { folderPath: path, folderName: name };
    }
    return { folderPath, folderName: folderPath.split(/[\\/]/).pop() };
  }, [folderInfo, folderPath]);

  const otherOptions = useMemo(
    () => [
      {
        label: t('settingsPage.resyncLibrary'),
        iconName: 'sync',
        handlerFunction: () => window.api.audioLibraryControls.resyncSongsLibrary()
      }
    ],
    [t]
  );

  return (
    <MainContainer
      ref={pageRef}
      style={rowsReady ? undefined : { opacity: 0 }}
      className="h-full! min-h-0 overflow-hidden pb-0!"
      focusable
      onKeyDown={(e) => {
        if (e.ctrlKey && e.key === 'a') {
          e.stopPropagation();
          selectAllHandler();
        }
      }}
    >
      <>
        <div className="title-container text-font-color-highlight dark:text-dark-font-color-highlight mt-2 mb-8 flex items-center justify-between pr-4 text-3xl font-medium">
          <div className="container flex">
            '{folderName}' {t('common.folder_one')}
            <div className="other-stats-container text-font-color-black dark:text-font-color-white ml-12 flex items-center text-xs">
              {isMultipleSelectionEnabled ? (
                <div className="text-font-color-highlight dark:text-dark-font-color-highlight text-sm">
                  {t('common.selectionWithCount', {
                    count: multipleSelectionsData.multipleSelections.length
                  })}
                </div>
              ) : (
                folderSongs &&
                folderSongs.length > 0 && (
                  <span className="no-of-songs">
                    {t('common.songWithCount', { count: folderSongs.length })}
                  </span>
                )
              )}
            </div>
          </div>
          {folderInfo && (
            <div className="buttons-container flex text-sm">
              <Button
                key={0}
                className="more-options-btn text-sm md:text-lg md:[&>.button-label-text]:hidden md:[&>.icon]:mr-0"
                iconName="more_horiz"
                clickHandler={(e) => {
                  e.stopPropagation();
                  const button = e.currentTarget;
                  const { x, y } = button.getBoundingClientRect();
                  updateContextMenuData(true, otherOptions, x + 10, y + 50);
                }}
                tooltipLabel={t('common.moreOptions')}
                onContextMenu={(e) => {
                  e.preventDefault();
                  updateContextMenuData(true, otherOptions, e.pageX, e.pageY);
                }}
              />
              <Button
                key={1}
                className="select-btn text-sm md:text-lg md:[&>.button-label-text]:hidden md:[&>.icon]:mr-0"
                iconName={isMultipleSelectionEnabled ? 'remove_done' : 'checklist'}
                clickHandler={() => toggleMultipleSelections(!isMultipleSelectionEnabled, 'songs')}
                tooltipLabel={t(`common.${isMultipleSelectionEnabled ? 'unselectAll' : 'select'}`)}
              />
              <Button
                key={2}
                tooltipLabel={t('common.playAll')}
                className="play-all-btn text-sm md:text-lg md:[&>.button-label-text]:hidden md:[&>.icon]:mr-0"
                iconName="play_arrow"
                clickHandler={() => handleSongPlayBtnClick(undefined, false, true)}
              />
              <Button
                key={3}
                tooltipLabel={t('common.shuffleAndPlay')}
                className="shuffle-and-play-all-btn text-sm md:text-lg md:[&>.button-label-text]:hidden md:[&>.icon]:mr-0"
                iconName="shuffle"
                clickHandler={() => handleSongPlayBtnClick(undefined, true, true)}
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
                name="musicFolderSortDropdown"
                type={`${t('common.sortBy')} :`}
                value={sortingOrder ?? ''}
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
          )}
        </div>
        <div className="songs-container flex min-h-0 flex-1 pb-2">
          <DetailSongRows
            path={scrollPath}
            data={folderSongs}
            header={null}
            onReady={setRowsReady}
            className="folder-song-scroller"
            renderSong={(index, song) => (
              <Song
                index={index}
                isIndexingSongs={preferences.isSongIndexingEnabled}
                onPlayClick={handleSongPlayBtnClick}
                selectAllHandler={selectAllHandler}
                {...song}
              />
            )}
          />
        </div>
      </>
    </MainContainer>
  );
}
