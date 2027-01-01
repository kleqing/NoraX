import { HoverScrollingText } from '@renderer/components/ScrollingText';
import { store } from '@renderer/store/store';
import { isSongPlayableInQueue } from '@renderer/utils/isSongPlayableInQueue';
import { tooltipProps } from '@renderer/utils/tooltip';
import { useNavigate } from '@tanstack/react-router';
import { useSelector } from '@tanstack/react-store';
import { useCallback, useContext, useMemo, memo } from 'react';
import { useTranslation } from 'react-i18next';

import DefaultAlbumCover from '../../assets/images/webp/album_cover_default.webp';
import { AppUpdateContext } from '../../contexts/AppUpdateContext';
import Button from '../Button';
import Img from '../Img';
import MultipleSelectionCheckbox from '../MultipleSelectionCheckbox';
import SongArtist from '../SongsPage/SongArtist';

interface AlbumProp extends Album {
  index: number;
  className?: string;
  selectAllHandler?: (_upToId?: number) => void;
}

const AlbumCard = (props: AlbumProp) => {
  const isMultipleSelectionEnabled = useSelector(
    store,
    (state) => state.multipleSelectionsData.isEnabled
  );

  const {
    createQueue,
    updateContextMenuData,
    updateQueueData,
    addNewNotifications,
    updateMultipleSelections,
    toggleMultipleSelections
  } = useContext(AppUpdateContext);
  const { t } = useTranslation();
  const navigate = useNavigate();

  const playAlbumSongs = useCallback(
    (isShuffle = false) => {
      return window.api.audioLibraryControls
        .getSongInfo(
          props.songs.map((song) => song.songId),
          undefined,
          undefined,
          undefined,
          true
        )
        .then((songs) => {
          if (Array.isArray(songs))
            return createQueue(
              songs.filter(isSongPlayableInQueue).map((song) => song.songId),
              'album',
              isShuffle,
              props.albumId,
              true
            );
          return undefined;
        });
    },
    [createQueue, props.albumId, props.songs]
  );

  const playAlbumSongsForMultipleSelections = useCallback(
    (isShuffle = false) => {
      const { multipleSelections: albumIds } = store.state.multipleSelectionsData;

      window.api.albumsData
        .getAlbumData(albumIds)
        .then((albums) => {
          if (Array.isArray(albums) && albums.length > 0) {
            const albumSongIds = albums
              .map((album) => album.songs.map((song) => song.songId))
              .flat();

            return window.api.audioLibraryControls.getSongInfo(
              albumSongIds,
              undefined,
              undefined,
              undefined,
              true
            );
          }
          return undefined;
        })
        .then((songs) => {
          if (Array.isArray(songs))
            return createQueue(
              songs.filter(isSongPlayableInQueue).map((song) => song.songId),
              'songs',
              isShuffle,
              undefined,
              true
            );
          return undefined;
        })
        .catch((err) => console.error(err));
    },
    [createQueue]
  );

  const addToQueueForMultipleSelections = useCallback(() => {
    const { multipleSelections: albumIds } = store.state.multipleSelectionsData;
    window.api.genresData
      .getGenresData(albumIds)
      .then((albums) => {
        if (Array.isArray(albums) && albums.length > 0) {
          const albumSongIds = albums.map((album) => album.songs.map((song) => song.songId)).flat();

          return window.api.audioLibraryControls.getSongInfo(
            albumSongIds,
            undefined,
            undefined,
            undefined,
            true
          );
        }
        return undefined;
      })
      .then((songs) => {
        if (Array.isArray(songs)) {
          updateQueueData(undefined, [
            ...store.state.queue.songIds,
            ...songs.filter(isSongPlayableInQueue).map((song) => song.songId)
          ]);
          addNewNotifications([
            {
              id: 'newSongsToQueue',
              duration: 5000,
              content: t('notifications.addedToQueue', { count: songs.length })
            }
          ]);
        }
        return undefined;
      })
      .catch((err) => console.error(err));
  }, [addNewNotifications, t, updateQueueData]);

  const showAlbumInfoPage = useCallback(
    () =>
      navigate({
        to: '/main-player/albums/$albumId',
        params: { albumId: String(props.albumId) }
      }),
    [navigate, props.albumId]
  );

  const isTypeSelectionEnabled = useSelector(
    store,
    (state) =>
      state.multipleSelectionsData.isEnabled &&
      state.multipleSelectionsData.selectionType === 'album'
  );
  const isAMultipleSelection = useSelector(
    store,
    (state) =>
      state.multipleSelectionsData.isEnabled &&
      state.multipleSelectionsData.selectionType === 'album' &&
      state.multipleSelectionsData.multipleSelections.includes(props.albumId)
  );

  const albumArtists = useMemo(() => {
    const { artists } = props;
    if (Array.isArray(artists) && artists.length > 0) {
      return artists
        .map((artist, i) => {
          const arr = [
            <SongArtist
              key={artist.artistId}
              artistId={artist.artistId}
              name={artist.name}
              className={
                isAMultipleSelection ? 'text-font-color-black! dark:text-font-color-black!' : ''
              }
            />
          ];

          if ((artists?.length ?? 1) - 1 !== i)
            arr.push(
              <span key={`${artists[i].name},${artists[i + 1].name}`} className="mr-1">
                ,
              </span>
            );

          return arr;
        })
        .flat();
    }
    return <span className="text-xs font-normal">{t('common.unknownArtist')}</span>;
  }, [isAMultipleSelection, props, t]);

  const contextMenuItems: () => ContextMenuItem[] = useCallback(() => {
    const isMultipleSelectionsEnabled =
      store.state.multipleSelectionsData.selectionType === 'album' &&
      store.state.multipleSelectionsData.multipleSelections.length !== 1 &&
      isAMultipleSelection;
    return [
      {
        label: t(`common.${isMultipleSelectionsEnabled ? 'playAll' : 'play'}`),
        iconName: 'play_arrow',
        handlerFunction: () => {
          if (isMultipleSelectionsEnabled) playAlbumSongsForMultipleSelections();
          else playAlbumSongs();
          toggleMultipleSelections(false);
        }
      },
      {
        label: isMultipleSelectionsEnabled
          ? t(`common.shuffleAndPlayAll`)
          : t(`common.shuffleAndPlay`),
        iconName: 'shuffle',
        handlerFunction: () => {
          if (isMultipleSelectionsEnabled) playAlbumSongsForMultipleSelections(true);
          else playAlbumSongs(true);
          toggleMultipleSelections(false);
        }
      },
      {
        label: t(`common.addToQueue`),
        iconName: 'queue',
        handlerFunction: () => {
          if (isMultipleSelectionsEnabled) addToQueueForMultipleSelections();
          else {
            updateQueueData(undefined, [
              ...store.state.queue.songIds,
              ...props.songs.map((song) => song.songId)
            ]);
            addNewNotifications([
              {
                id: 'newSongsToQueue',
                duration: 5000,
                content: t(`notifications.addedToQueue`, {
                  count: props.songs.length
                })
              }
            ]);
          }
          toggleMultipleSelections(false);
        }
      },
      {
        label: 'Hr',
        isContextMenuItemSeperator: true,
        handlerFunction: null
      },
      {
        label: t(`common.info`),
        iconName: 'info',
        handlerFunction: showAlbumInfoPage
      },
      {
        label: t(`common.${isAMultipleSelection ? 'unselect' : 'select'}`),
        iconName: 'checklist',
        handlerFunction: () => {
          if (isMultipleSelectionEnabled) {
            return updateMultipleSelections(
              props.albumId,
              'album',
              isAMultipleSelection ? 'remove' : 'add'
            );
          }
          return toggleMultipleSelections(!isAMultipleSelection, 'album', [props.albumId]);
        }
      }
      // {
      //   label: 'Select/Unselect All',
      //   iconName: 'checklist',
      //   isDisabled: !props.selectAllHandler,
      //   handlerFunction: () =>
      //     props.selectAllHandler && props.selectAllHandler(),
      // },
    ];
  }, [
    addNewNotifications,
    addToQueueForMultipleSelections,
    isAMultipleSelection,
    isMultipleSelectionEnabled,

    playAlbumSongs,
    playAlbumSongsForMultipleSelections,
    props.albumId,
    props.songs,

    showAlbumInfoPage,
    t,
    toggleMultipleSelections,
    updateMultipleSelections,
    updateQueueData
  ]);

  const contextMenuItemData = useCallback(
    (): ContextMenuAdditionalData =>
      isTypeSelectionEnabled && isAMultipleSelection
        ? {
            title: t('album.selectedAlbumCount', {
              count: store.state.multipleSelectionsData.multipleSelections.length
            }),
            artworkPath: DefaultAlbumCover
          }
        : {
            title: props.title,
            artworkPath: props?.artworkPaths?.optimizedArtworkPath,
            subTitle: t('common.songWithCount', { count: props.songs.length }),
            subTitle2:
              props.artists?.map((artist) => artist.name).join(', ') || t('common.unknownArtist')
          },
    [
      isAMultipleSelection,
      isTypeSelectionEnabled,

      props.artists,
      props?.artworkPaths?.optimizedArtworkPath,
      props.songs.length,
      props.title,
      t
    ]
  );

  return (
    <div
      tabIndex={0}
      role="button"

      // style={{ animationDelay: `${50 * (props.index + 1)}ms` }}
      className={`album group mr-6 mb-2 flex h-68 w-48 cursor-pointer flex-col justify-between overflow-hidden rounded-md p-4 outline-offset-1 focus-visible:outline! ${
        props.className ?? ''
      } ${
        isAMultipleSelection
          ? 'bg-background-color-3 text-font-color-black! dark:bg-dark-background-color-3 dark:text-font-color-black!'
          : 'hover:bg-background-color-2/50 dark:hover:bg-dark-background-color-2/50'
      }`}
      onContextMenu={(e) =>
        updateContextMenuData(true, contextMenuItems(), e.pageX, e.pageY, contextMenuItemData())
      }
      onClick={(e) => {
        e.preventDefault();
        if (e.getModifierState('Shift') === true && props.selectAllHandler)
          props.selectAllHandler(props.albumId);
        else if (e.getModifierState('Control') === true && !isMultipleSelectionEnabled)
          toggleMultipleSelections(!isAMultipleSelection, 'album', [props.albumId]);
        else if (isTypeSelectionEnabled)
          updateMultipleSelections(props.albumId, 'album', isAMultipleSelection ? 'remove' : 'add');
        else showAlbumInfoPage();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') showAlbumInfoPage();
      }}
    >
      <div className="album-cover-and-play-btn-container relative h-[70%] cursor-pointer overflow-hidden">
        {isTypeSelectionEnabled ? (
          <MultipleSelectionCheckbox
            id={props.albumId}
            selectionType="album"
            className="absolute right-3 bottom-3 z-10"
          />
        ) : (
          <Button
            className="text-font-color-white! absolute right-[5%] bottom-[5%] z-1 m-0! rounded-none! border-0! bg-transparent p-0! opacity-0 outline-offset-1 transition-opacity group-focus-within:opacity-75 group-hover:opacity-75 hover:bg-transparent hover:opacity-100! focus-visible:opacity-100! focus-visible:outline! dark:bg-transparent dark:hover:bg-transparent"
            iconName="play_circle"
            iconClassName="text-5xl! leading-none!"
            clickHandler={(e) => {
              e.stopPropagation();
              playAlbumSongs();
            }}
          />
        )}
        <div className="album-cover-container relative h-full overflow-hidden rounded-lg before:invisible before:absolute before:h-full before:w-full before:bg-linear-to-b before:from-[hsla(0,0%,0%,0%)] before:to-[hsla(0,0%,0%,50%)] before:opacity-0 before:transition-[visibility,opacity] before:duration-300 before:content-[''] group-focus-within:before:visible group-focus-within:before:opacity-100 group-hover:before:visible group-hover:before:opacity-100">
          <Img
            src={props.artworkPaths.artworkPath}
            fallbackSrc={DefaultAlbumCover}
            loading="lazy"
            alt="Album Cover"
            className="aspect-square h-full max-h-full w-full object-cover object-center"
            enableImgFadeIns={!isMultipleSelectionEnabled}
          />
        </div>
      </div>
      <div
        className={`album-info-container text-font-color-black dark:text-font-color-white mt-2 h-fit w-full pl-2 ${
          isAMultipleSelection && 'text-font-color-black! dark:text-font-color-black!'
        }`}
      >
        <Button
          className={`album-title pointer !m-0 !block w-full truncate !rounded-none !border-0 bg-transparent !p-0 !text-left text-xl outline-offset-1 hover:bg-transparent hover:underline focus-visible:!outline dark:bg-transparent dark:hover:bg-transparent ${
            isAMultipleSelection ? 'text-font-color-black! dark:text-font-color-black!' : ''
          }`}
          label={props.title}
          labelContent={<HoverScrollingText area="album">{props.title}</HoverScrollingText>}
          clickHandler={showAlbumInfoPage}
        />
        {props.artists && (
          <div
            className="album-artists flex w-full truncate text-sm hover:underline"
            {...tooltipProps(props.artists.map((artist) => artist.name).join(', '))}
          >
            {albumArtists}
          </div>
        )}
        <div className="album-no-of-songs w-full overflow-hidden text-xs text-ellipsis whitespace-nowrap">
          {t('common.songWithCount', { count: props.songs.length })}
        </div>
      </div>
    </div>
  );
};

export const Album = memo(AlbumCard);
