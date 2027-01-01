import { Draggable, Droppable, DragDropContext, type DropResult } from '@hello-pangea/dnd';
import Button from '@renderer/components/Button';
import EmptyState from '@renderer/components/EmptyState';
import Img from '@renderer/components/Img';
import MainContainer from '@renderer/components/MainContainer';
import Song from '@renderer/components/SongsPage/Song';
import VirtualizedList from '@renderer/components/VirtualizedList';
import { AppUpdateContext } from '@renderer/contexts/AppUpdateContext';
import usePageEntrance from '@renderer/hooks/usePageEntrance';
import useSelectAllHandler from '@renderer/hooks/useSelectAllHandler';
import { useUiPreferences } from '@renderer/hooks/useSettings';
import { queryClient } from '@renderer/index';
import { queueQuery } from '@renderer/queries/queue';
import { songQuery } from '@renderer/queries/songs';
import { store } from '@renderer/store/store';
import calculateTimeFromSeconds from '@renderer/utils/calculateTimeFromSeconds';
import { waitForQueueLayout } from '@renderer/utils/waitForQueueLayout';
import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { useSelector } from '@tanstack/react-store';
import {
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react';
import { useTranslation } from 'react-i18next';
import { type VirtuosoHandle } from 'react-virtuoso';

// Keep the item component type stable when the page reveals or queue metadata
// updates. An inline Item component remounts every visible draggable row.
const queueListComponents = {
  Item: ({ children, ...props }: { children?: ReactNode }) => (
    <div {...props} className="height-preserving-container">
      {children}
    </div>
  )
};

// Virtuoso asks for overlapping rows again as its window advances. Keep the
// draggable subtree and its menu stable until the row's actual inputs change.
const QueueSongRow = memo(function QueueSongRow({
  song,
  index,
  isIndexingSongs,
  selectAllHandler,
  removeLabel,
  onRemove
}: {
  song: SongData;
  index: number;
  isIndexingSongs: boolean;
  selectAllHandler: (upToId?: number) => void;
  removeLabel: string;
  onRemove: (songId: number) => void;
}) {
  const menuItems = useMemo(
    () => [
      {
        label: removeLabel,
        iconName: 'remove_circle_outline',
        handlerFunction: () => onRemove(song.songId)
      }
    ],
    [removeLabel, onRemove, song.songId]
  );
  return (
    <Draggable draggableId={String(song.songId)} index={index}>
      {(provided) => (
        <Song
          provided={provided}
          isDraggable
          index={index}
          ref={provided.innerRef}
          isIndexingSongs={isIndexingSongs}
          {...song}
          trackNo={undefined}
          selectAllHandler={selectAllHandler}
          additionalContextMenuItems={menuItems}
        />
      )}
    </Draggable>
  );
});

/**
 * Render the main-player queue page, including header controls, queue metadata, and a virtualized,
 * draggable list of queued songs with selection and context-menu actions.
 *
 * The component reads queue and selection state from the store, fetches queued song and queue info,
 * supports reordering via drag-and-drop, auto-centers the currently playing song, and exposes
 * controls for shuffle, clear, select/unselect, and additional context actions.
 *
 * @returns The rendered main-player queue page UI as a React element
 */
export default function QueuePage() {
  const { songIds: initialSongIds, initialSongs } =
    getRouteApi('/main-player/queue/').useLoaderData();
  const currentSongData = useSelector(store, (state) => state.currentSongData);
  const isMultipleSelectionEnabled = useSelector(
    store,
    (state) => state.multipleSelectionsData.isEnabled
  );
  const multipleSelectionsData = useSelector(store, (state) => state.multipleSelectionsData);
  const queue = useSelector(store, (state) => state.queue);
  const currentQueue = useSelector(store, (state) => state.queue.songIds);
  const { preferences } = useUiPreferences();

  const { updateQueueData, addNewNotifications, updateContextMenuData, toggleMultipleSelections } =
    useContext(AppUpdateContext);
  const { t } = useTranslation();

  const { data: queuedSongs } = useQuery({
    ...songQuery.queue(currentQueue),
    enabled: currentQueue.length > 0,
    initialData: initialSongIds.join(',') === currentQueue.join(',') ? initialSongs : undefined,
    refetchOnMount: false
  });

  const { data: queueInfo } = useQuery({
    ...queueQuery.info({
      queueType: queue.metadata?.queueType ?? 'songs',
      id: queue.metadata?.queueId ?? ''
    }),
    refetchOnMount: false,
    select: (data): QueueInfo | undefined => {
      if (data) {
        if (queue.metadata?.queueType === 'songs')
          return { artworkPath: currentSongData.artworkPath!, title: 'All Songs' };
        if (queue.metadata?.queueType === 'folder')
          return {
            ...data,
            title: t(data.title ? 'currentQueuePage.folderWithName' : 'common.unknownFolder', {
              name: data.title
            })
          };
        return data;
      }
      return undefined;
    }
  });
  const [isAutoScrolling, setIsAutoScrolling] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const queueScroller = useRef<HTMLElement | null>(null);
  const [rowsReady, setRowsReady] = useState(false);
  usePageEntrance(pageRef, rowsReady);

  const ListRef = useRef<VirtuosoHandle>(null);
  const currentSongIndex =
    queuedSongs?.findIndex((song) => song.songId === currentSongData.songId) ?? -1;
  // Queue opens at the current song on every visit, including Back/Forward.
  // Virtuoso positions its initial window before revealing the list; there is
  // no competing history restoration or delayed jump after the page appears.
  const initialQueueLocation = useRef<{ index: number; align: 'center' } | null>(null);
  if (!initialQueueLocation.current && queuedSongs?.length) {
    initialQueueLocation.current = { index: Math.max(0, currentSongIndex), align: 'center' };
  }
  useLayoutEffect(() => {
    if (rowsReady || !queueInfo || (currentQueue.length && !queuedSongs)) return;
    return waitForQueueLayout(
      () => queueScroller.current,
      queuedSongs?.length ?? 0,
      initialQueueLocation.current?.index ?? 0,
      () => setRowsReady(true)
    );
  }, [rowsReady, queueInfo, queuedSongs, currentQueue.length]);

  const selectAllHandler = useSelectAllHandler(queuedSongs || [], 'songs', 'songId');

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return undefined;

    // Preserve the current song, position and queue metadata. Replacing the
    // queue here resets its position even though the user only moved a row.
    void window.api.playback.reorderQueue(result.source.index, result.destination.index);
    return undefined;
  };

  const centerCurrentlyPlayingSong = useCallback(() => {
    if (currentSongIndex >= 0)
      ListRef.current?.scrollToIndex({ index: currentSongIndex, align: 'center' });
  }, [currentSongIndex]);

  useEffect(() => {
    // Manual scrolling remains untouched unless the user opts into following.
    if (isAutoScrolling) centerCurrentlyPlayingSong();
  }, [centerCurrentlyPlayingSong, isAutoScrolling]);

  const moreOptionsContextMenuItems = useMemo(
    () => [
      {
        label: t('currentQueuePage.scrollToCurrentPlayingSong'),
        iconName: 'vertical_align_center',
        handlerFunction: centerCurrentlyPlayingSong
      }
    ],
    [centerCurrentlyPlayingSong, t]
  );

  const queueDuration = useMemo(
    () =>
      calculateTimeFromSeconds(queuedSongs?.reduce((prev, current) => prev + current.duration, 0))
        .timeString,
    [queuedSongs]
  );

  const completedQueueDuration = useMemo(
    () =>
      calculateTimeFromSeconds(
        queuedSongs
          ?.slice(queue.position ?? 0)
          .reduce((prev, current) => prev + current.duration, 0)
      ).timeString,
    [queue.position, queuedSongs]
  );

  const removeQueueSong = useCallback(
    (songId: number) => {
      const { multipleSelections: songIds } = multipleSelectionsData;
      const removeSelected =
        multipleSelectionsData.selectionType === 'songs' && songIds.length !== 1;
      updateQueueData(
        undefined,
        currentQueue.filter((id) => (removeSelected ? !songIds.includes(id) : id !== songId))
      );
      toggleMultipleSelections(false);
    },
    [multipleSelectionsData, currentQueue, updateQueueData, toggleMultipleSelections]
  );

  const removeLabel = t('common.removeFromQueue');
  const renderQueueSong = useCallback(
    (index: number, song: SongData) => (
      <QueueSongRow
        key={song.songId}
        song={song}
        index={index}
        isIndexingSongs={preferences.isSongIndexingEnabled}
        selectAllHandler={selectAllHandler}
        removeLabel={removeLabel}
        onRemove={removeQueueSong}
      />
    ),
    [preferences.isSongIndexingEnabled, selectAllHandler, removeLabel, removeQueueSong]
  );

  return (
    <MainContainer
      ref={pageRef}
      style={rowsReady ? undefined : { opacity: 0, pointerEvents: 'none' }}
      className="current-queue-container relative h-full! overflow-hidden pb-0!"
      focusable
      onKeyDown={(e) => {
        if (e.ctrlKey && e.key === 'a') {
          e.stopPropagation();
          selectAllHandler();
        }
      }}
    >
      {queueInfo && (
        <>
          <div className="title-container text-font-color-highlight dark:text-dark-font-color-highlight mt-2 mb-4 flex items-center justify-between pr-4 text-3xl font-medium">
            {t('currentQueuePage.queue')}
            <div className="other-controls-container float-right flex">
              <Button
                key={0}
                className="more-options-btn text-sm md:text-lg md:[&>.button-label-text]:hidden md:[&>.icon]:mr-0"
                iconName="more_horiz"
                isDisabled={currentQueue.length > 0 === false}
                clickHandler={(e) => {
                  e.stopPropagation();
                  const button = e.currentTarget;
                  const { x, y } = button.getBoundingClientRect();
                  updateContextMenuData(true, moreOptionsContextMenuItems, x + 10, y + 50);
                }}
                tooltipLabel="More Options"
                onContextMenu={(e) => {
                  e.preventDefault();
                  updateContextMenuData(true, moreOptionsContextMenuItems, e.pageX, e.pageY);
                }}
              />
              <Button
                key={1}
                className="select-btn text-sm md:text-lg md:[&>.button-label-text]:hidden md:[&>.icon]:mr-0"
                iconName={isMultipleSelectionEnabled ? 'remove_done' : 'checklist'}
                clickHandler={() => toggleMultipleSelections(!isMultipleSelectionEnabled, 'songs')}
                isDisabled={currentQueue.length > 0 === false}
                tooltipLabel={t(`common.${isMultipleSelectionEnabled ? 'unselectAll' : 'select'}`)}
              />
              <Button
                key={2}
                className="select-btn text-sm md:text-lg md:[&>.button-label-text]:hidden md:[&>.icon]:mr-0"
                iconName={isAutoScrolling ? 'flash_off' : 'flash_on'}
                clickHandler={() => setIsAutoScrolling((state) => !state)}
                isDisabled={currentQueue.length > 0 === false}
                tooltipLabel={t(
                  `currentQueuePage.${isAutoScrolling ? 'disableAutoScrolling' : 'enableAutoScrolling'}`
                )}
              />
              <Button
                key={3}
                className="shuffle-all-button text-sm"
                iconName="shuffle"
                tooltipLabel={t('currentQueuePage.shuffleQueue')}
                isDisabled={currentQueue.length > 0 === false}
                clickHandler={() => {
                  updateQueueData(undefined, currentQueue, true);
                  queryClient.invalidateQueries(songQuery.queue(currentQueue));

                  addNewNotifications([
                    {
                      id: 'shuffleQueue',
                      duration: 5000,
                      content: t('currentQueuePage.queueShuffleSuccess'),
                      iconName: 'shuffle'
                    }
                  ]);
                }}
              />
              <Button
                key={4}
                label={t('currentQueuePage.clearQueue')}
                className="clear-queue-button text-sm"
                iconName="clear"
                isDisabled={currentQueue.length > 0 === false}
                clickHandler={() => {
                  updateQueueData(undefined, []);
                  addNewNotifications([
                    {
                      id: 'clearQueue',
                      duration: 5000,
                      content: t('currentQueuePage.queueCleared'),
                      iconName: 'check'
                    }
                  ]);
                }}
              />
            </div>
          </div>
          {currentQueue.length > 0 && (
            <div className="queue-info-container text-font-color-black dark:text-font-color-white mb-6 ml-8 flex items-center">
              <div className="cover-img-container mr-8">
                <Img
                  className={`h-20 w-20 rounded-md shadow-lg ${
                    queue.metadata?.queueType === 'artist'
                      ? 'artist-img rounded-full!'
                      : `${queue.metadata?.queueType}-img`
                  }`}
                  src={queueInfo?.onlineArtworkPath}
                  fallbackSrc={queueInfo?.artworkPath}
                  loading="eager"
                  alt="Current Playing Queue Cover"
                />
              </div>
              <div className="queue-info">
                <div className="queue-type text-sm font-semibold uppercase opacity-50 dark:font-medium">
                  {queue.metadata?.queueType}
                </div>
                <div className="queue-title text-3xl">{queueInfo?.title}</div>
                <div className="other-info flex text-sm font-light">
                  <div className="queue-no-of-songs">
                    {t('common.songWithCount', { count: queuedSongs?.length })}
                  </div>
                  <span className="mx-1">&bull;</span>
                  <div className="queue-duration">
                    <span>{queueDuration}</span>{' '}
                    <span>
                      (
                      {t('currentQueuePage.durationRemaining', {
                        duration: completedQueueDuration
                      })}
                      )
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
          <div
            className={`songs-container min-h-0 overflow-hidden ${queuedSongs?.length ? 'flex-1' : 'h-0'}`}
          >
            {queuedSongs && queuedSongs.length > 0 && (
              // $ Enabling StrictMode throws an error in the CurrentQueuePage when using react-beautiful-dnd for drag and drop.

              <DragDropContext onDragEnd={handleDragEnd}>
                <Droppable
                  droppableId="droppable"
                  mode="virtual"
                  renderClone={(provided, _, rubric) => {
                    const data = queuedSongs[rubric.source.index];
                    return (
                      <Song
                        provided={provided}
                        key={data.songId}
                        isDraggable
                        index={rubric.source.index}
                        ref={provided.innerRef}
                        isIndexingSongs={preferences?.isSongIndexingEnabled}
                        title={data.title}
                        songId={data.songId}
                        artists={data.artists}
                        album={data.album}
                        artworkPaths={data.artworkPaths}
                        duration={data.duration}
                        path={data.path}
                        reaction={data.reaction}
                        year={data.year}
                        isBlacklisted={data.isBlacklisted}
                      />
                    );
                  }}
                >
                  {(droppableProvided) => (
                    <VirtualizedList
                      data={queuedSongs}
                      fixedItemHeight={60}
                      initialTopMostItemIndex={initialQueueLocation.current ?? undefined}
                      ref={ListRef}
                      scrollerRef={(element) => {
                        queueScroller.current = element instanceof HTMLElement ? element : null;
                        droppableProvided.innerRef(element instanceof HTMLElement ? element : null);
                      }}
                      components={queueListComponents}
                      itemContent={renderQueueSong}
                    />
                  )}
                </Droppable>
              </DragDropContext>
            )}
          </div>
          {currentQueue.length === 0 && (
            <EmptyState
              iconName="queue_music"
              title={t('currentQueuePage.empty')}
              className="no-songs-container text-2xl text-[#ccc]"
              titleClassName="text-2xl"
            />
          )}
        </>
      )}
    </MainContainer>
  );
}
