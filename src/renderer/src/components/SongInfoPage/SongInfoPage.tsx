/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
import Img from '@renderer/components/Img';
import MainContainer from '@renderer/components/MainContainer';
import NavLink from '@renderer/components/NavLink';
import { ScrollingText } from '@renderer/components/ScrollingText';
import SecondaryContainer from '@renderer/components/SecondaryContainer';
import ListeningActivityBarGraph from '@renderer/components/SongInfoPage/ListeningActivityBarGraph';
import SimilarTracksContainer from '@renderer/components/SongInfoPage/SimilarTracksContainer';
import SongAcousticInfoContainer from '@renderer/components/SongInfoPage/SongAcousticInfoContainer';
import SongAdditionalInfoContainer from '@renderer/components/SongInfoPage/SongAdditionalInfoContainer';
import SongInfoPlayButton from '@renderer/components/SongInfoPage/SongInfoPlayButton';
import SongStat from '@renderer/components/SongInfoPage/SongStat';
import SongsWithFeaturingArtistsSuggestion from '@renderer/components/SongInfoPage/SongsWithFeaturingArtistSuggestion';
import SongArtist from '@renderer/components/SongsPage/SongArtist';
import { AppUpdateContext } from '@renderer/contexts/AppUpdateContext';
import { useDetailPageScroll } from '@renderer/hooks/useDetailPageScroll';
import { listenQuery } from '@renderer/queries/listens';
import { songQuery } from '@renderer/queries/songs';
import { store } from '@renderer/store/store';
import calculateTimeFromSeconds from '@renderer/utils/calculateTimeFromSeconds';
import { tooltipProps } from '@renderer/utils/tooltip';
import { valueRounder } from '@renderer/utils/valueRounder';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { useSelector } from '@tanstack/react-store';
import { useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';

const songInfoRouteApi = getRouteApi('/main-player/songs/$songId/');

export function SongInfoPage() {
  const { localSimilarSongs } = songInfoRouteApi.useLoaderData();
  const { songId } = songInfoRouteApi.useParams({
    select: (params) => ({ songId: Number(params.songId) })
  });

  const infoScroller = useRef<HTMLDivElement>(null);
  useDetailPageScroll(`/main-player/songs/${songId}`, infoScroller);

  const bodyBackgroundImage = useSelector(store, (state) => state.bodyBackgroundImage);

  const { updateBodyBackgroundImage, updateContextMenuData, updateSongPosition } =
    useContext(AppUpdateContext);
  const { t } = useTranslation();

  const { data: songInfo } = useSuspenseQuery({
    ...songQuery.singleSongInfo({ songId }),
    select: (data) => (Array.isArray(data) && data.length > 0 ? data[0] : undefined)
  });
  const { data: listeningData } = useSuspenseQuery({
    ...listenQuery.single({ songId }),
    select: (data) => data[0] ?? undefined
  });

  const hasSongInfo = Boolean(songInfo);
  useLayoutEffect(() => {
    if (
      !hasSongInfo ||
      !import.meta.env.DEV ||
      sessionStorage.getItem('traceSongInfoLayout') !== '1'
    )
      return;
    const element = infoScroller.current;
    if (!element) return;
    const start = performance.now();
    const samples: object[] = [];
    let frame = 0;
    let previous = '';
    const sample = () => {
      const sections = Array.from(element.firstElementChild?.children ?? [])
        .map((child) => Math.round(child.getBoundingClientRect().height))
        .join(',');
      const signature = [
        element.clientHeight,
        element.scrollHeight,
        element.scrollTop,
        sections
      ].join('|');
      if (signature !== previous) {
        samples.push({
          ms: Math.round(performance.now() - start),
          clientHeight: element.clientHeight,
          scrollHeight: element.scrollHeight,
          scrollTop: element.scrollTop,
          sectionHeights: sections
        });
        previous = signature;
      }
      if (performance.now() - start < 1000) frame = requestAnimationFrame(sample);
      else console.table(samples);
    };
    frame = requestAnimationFrame(sample);
    return () => cancelAnimationFrame(frame);
  }, [songId, hasSongInfo]);

  const { currentMonth, currentYear } = useMemo(() => {
    const currentDate = new Date();
    return {
      currentDate,
      currentYear: currentDate.getFullYear(),
      currentMonth: currentDate.getMonth(),
      currentDay: currentDate.getDate()
    };
  }, []);

  const songDuration = useMemo(() => {
    const { timeString } = calculateTimeFromSeconds(songInfo?.duration ?? 0);

    return timeString;
  }, [songInfo]);

  const hasTitleDescenders = useMemo(() => {
    const normalizedTitle = (songInfo?.title ?? '').normalize('NFD');
    return /[gjpqy]/i.test(normalizedTitle) || /[\u0323\u0327\u0328\u0331]/.test(normalizedTitle);
  }, [songInfo?.title]);

  useEffect(() => {
    if (songInfo) {
      if (songInfo.isArtworkAvailable) {
        updateBodyBackgroundImage(true, songInfo.artworkPaths?.artworkPath);
      }
    }
  }, [songInfo, updateBodyBackgroundImage]);

  const songArtists = useMemo(() => {
    const artists = songInfo?.artists;
    if (Array.isArray(artists) && artists.length > 0) {
      return artists
        .map((artist, i, artistArr) => {
          const arr = [
            <SongArtist
              key={artist.artistId}
              artistId={artist.artistId}
              name={artist.name}
              className={`ml-1 text-base! first:ml-0! ${bodyBackgroundImage && 'text-white!'}`}
            />
          ];

          if ((artists?.length ?? 1) - 1 !== i)
            arr.push(
              <span className="mr-1" key={`${artistArr[i]}=>${artistArr[i + 1]}`}>
                ,
              </span>
            );

          return arr;
        })
        .flat();
    }
    return <span className="text-xs font-normal">{t('common.unknownArtist')}</span>;
  }, [bodyBackgroundImage, songInfo?.artists, t]);

  const { allTimeListens, thisYearListens, thisMonthListens } = useMemo(() => {
    let allTime = 0;
    let thisYearNoofListens = 0;
    let thisMonthNoOfListens = 0;
    if (listeningData) {
      const { playEvents } = listeningData;

      allTime = playEvents.length;

      thisYearNoofListens = playEvents.filter((pe) => {
        const playEventDate = new Date(pe.createdAt);
        return playEventDate.getFullYear() === currentYear;
      }).length;

      thisMonthNoOfListens = playEvents.filter((pe) => {
        const playEventDate = new Date(pe.createdAt);
        return (
          playEventDate.getFullYear() === currentYear && playEventDate.getMonth() === currentMonth
        );
      }).length;
    }
    return {
      allTimeListens: allTime,
      thisYearListens: thisYearNoofListens,
      thisMonthListens: thisMonthNoOfListens
    };
  }, [currentMonth, currentYear, listeningData]);

  const { totalSongFullListens, totalSongSkips, maxSongSeekPosition, maxSongSeekFrequency } =
    useMemo(() => {
      if (listeningData) {
        const { playEvents, skipEvents, seekEvents } = listeningData;

        const groupedSeeks = Object.groupBy(seekEvents, (seek) =>
          Number.parseFloat(seek.position).toFixed(2)
        );

        let groupWithMostSeeks: { position: string; seeks: typeof seekEvents } | null = null;
        for (const group in groupedSeeks) {
          if (
            groupWithMostSeeks === null ||
            groupedSeeks[group]!.length > groupWithMostSeeks.seeks.length
          ) {
            groupWithMostSeeks = { position: group, seeks: groupedSeeks[group]! };
          }
        }

        const totalFullListens = playEvents.filter((pe) => {
          const playbackPercentage = Number.parseFloat(pe.playbackPercentage);
          return playbackPercentage > 0.99;
        }).length;

        const totalSkips = skipEvents.length;

        if (!groupWithMostSeeks) {
          return {
            totalSongFullListens: valueRounder(totalFullListens),
            totalSongSkips: valueRounder(totalSkips)
          };
        }

        const maxSeekPosition = Number.parseFloat(groupWithMostSeeks.position);
        const maxSeekFrequency = groupWithMostSeeks.seeks.length;

        return {
          totalSongFullListens: valueRounder(totalFullListens),
          totalSongSkips: valueRounder(totalSkips),
          maxSongSeekPosition: maxSeekPosition,
          maxSongSeekFrequency: maxSeekFrequency
        };
      }
      return {
        totalSongFullListens: 0,
        totalSongSkips: 0
      };
    }, [listeningData]);

  return songInfo ? (
    <div key={songId} data-song-id={songId} className="song-info-viewport h-full min-h-0 w-full">
      <MainContainer
        ref={infoScroller}
        noDefaultStyles
        className="song-information-container h-full min-h-0 w-full [scrollbar-gutter:stable] overflow-x-hidden overflow-y-auto pt-8 pb-8 pl-8 [overflow-anchor:none]"
      >
        <div className="song-info-content flex min-w-0 flex-col">
          <div className="container flex">
            <div
              className="song-cover-container group relative mr-8 h-60 w-fit overflow-hidden rounded-md"
              onContextMenu={(e) =>
                !songInfo.artworkPaths.isDefaultArtwork &&
                updateContextMenuData(
                  true,
                  [
                    {
                      label: t('common.saveArtwork'),
                      class: 'edit',
                      iconName: 'image',
                      iconClassName: 'material-icons-round-outlined',
                      handlerFunction: () =>
                        window.api.songUpdates.saveArtworkToSystem(
                          songInfo.artworkPaths.artworkPath,
                          `${songInfo.title} song artwork`.replaceAll(' ', '_')
                        )
                    }
                  ],
                  e.pageX,
                  e.pageY
                )
              }
            >
              <Img
                src={songInfo.artworkPaths?.artworkPath}
                alt={`${songInfo.title} cover`}
                className="h-full object-cover transition-[filter]! delay-0! duration-200! group-focus-within:brightness-50 group-hover:brightness-50 motion-reduce:transition-none"
                loading="eager"
              />
              <div className="song-cover-play-overlay pointer-events-none absolute inset-0 flex items-center justify-center group-focus-within:pointer-events-auto group-hover:pointer-events-auto">
                <SongInfoPlayButton songId={songInfo.songId} />
              </div>
            </div>
            <div
              className={`song-info flex max-w-[70%] flex-col justify-center ${
                bodyBackgroundImage
                  ? 'text-font-color-white! dark:text-font-color-white!'
                  : 'text-font-color-black dark:text-font-color-white'
              }`}
            >
              <div className="font-semibold uppercase opacity-50 dark:font-medium">
                {t('common.song_one')}
              </div>
              <div
                className={`title info-type-1 text-font-color-highlight dark:text-dark-font-color-highlight overflow-hidden text-5xl font-medium text-ellipsis whitespace-nowrap ${
                  hasTitleDescenders ? 'mb-2 pb-1 leading-[1.2]' : 'mb-1 leading-[1.15]'
                } ${bodyBackgroundImage && 'text-dark-font-color-highlight!'}`}
                {...tooltipProps(songInfo.title)}
              >
                <ScrollingText>{songInfo.title}</ScrollingText>
              </div>
              <div className="song-artists info-type-2 mb-1 flex items-center overflow-hidden text-base text-ellipsis whitespace-nowrap">
                {songArtists}
              </div>

              {songInfo.album && (
                <NavLink
                  to="/main-player/albums/$albumId"
                  params={{ albumId: String(songInfo.album.albumId) }}
                  className={`info-type-2 mr-0! mb-5 w-fit! truncate border-0! p-0! ${
                    songInfo.album && 'hover:underline'
                  } ${bodyBackgroundImage && 'text-white!'}`}
                >
                  {songInfo.album ? songInfo.album.name : t('common.unknownAlbum')}
                </NavLink>
              )}

              <div
                className="info-type-3 mb-1 overflow-hidden text-sm text-ellipsis whitespace-nowrap"
                {...tooltipProps(songDuration)}
              >
                {songDuration}
              </div>
              {songInfo && typeof songInfo.sampleRate === 'number' && songInfo.sampleRate > 0 && (
                <div className="info-type-3 mb-1 overflow-hidden text-sm text-ellipsis whitespace-nowrap">
                  {songInfo.sampleRate / 1000} KHZ
                </div>
              )}
              {songInfo && typeof songInfo.bitrate === 'number' && songInfo.bitrate > 0 && (
                <div className="info-type-3 mb-1 overflow-hidden text-sm text-ellipsis whitespace-nowrap">
                  {Math.floor(songInfo.bitrate / 1000)} Kbps
                </div>
              )}
            </div>
          </div>

          <SongsWithFeaturingArtistsSuggestion
            songId={songInfo.songId}
            songTitle={songInfo.title}
            artistNames={songInfo.artists?.map((x) => x.name) || []}
            path={songInfo.path}
            updateSongInfo={() => {}}
          />

          <SecondaryContainer className="secondary-container song-stats-container mt-8 flex h-fit flex-row flex-wrap items-center justify-center rounded-2xl p-2">
            {listeningData && (
              <div className="grid w-full grid-flow-col place-content-center gap-4 py-4 pr-4 xl:grid-flow-row">
                <ListeningActivityBarGraph listeningData={listeningData} className="xl:order-2" />
                <div className="stat-cards grid max-h-full w-fit min-w-lg grid-cols-2 flex-wrap items-center justify-center gap-4 place-self-center xl:order-1 xl:mt-4 xl:flex xl:max-h-none xl:grid-cols-3 xl:grid-rows-2">
                  <SongStat
                    key={0}
                    title={t('songInfoPage.allTimeListens')}
                    value={valueRounder(allTimeListens)}
                  />
                  <SongStat
                    key={1}
                    title={t('songInfoPage.listensThisMonth')}
                    value={valueRounder(thisMonthListens)}
                  />
                  <SongStat
                    key={2}
                    title={t('songInfoPage.listensThisYear')}
                    value={valueRounder(thisYearListens)}
                  />
                  <SongStat
                    key={3}
                    title={t(
                      `songInfoPage.${
                        songInfo.reaction === 'liked'
                          ? 'lovedSong'
                          : songInfo.reaction === 'disliked'
                            ? 'dislikedSong'
                            : 'unlovedSong'
                      }`
                    )}
                    value={
                      <span
                        className={`${
                          songInfo.reaction === 'neutral'
                            ? 'material-icons-round-outlined'
                            : 'material-icons-round'
                        } icon ${
                          songInfo.reaction === 'liked'
                            ? 'liked'
                            : songInfo.reaction === 'disliked'
                              ? 'text-font-color-crimson! dark:text-font-color-crimson!'
                              : ''
                        } text-[3.5rem] font-semibold`}
                      >
                        {songInfo.reaction === 'disliked' ? 'heart_broken' : 'favorite'}
                      </span>
                    }
                  />
                  <SongStat
                    key={4}
                    title={t('songInfoPage.totalSongSkips')}
                    value={totalSongSkips}
                  />
                  <SongStat
                    key={5}
                    title={t('songInfoPage.fullSongListens')}
                    value={totalSongFullListens}
                  />
                  {maxSongSeekPosition !== undefined && (
                    <SongStat
                      key={6}
                      title={t('songInfoPage.mostSoughtPosition')}
                      value={
                        <span
                          className="flex flex-col"
                          onClick={() => updateSongPosition(maxSongSeekPosition)}
                        >
                          <span className="text-2xl">{maxSongSeekPosition.toFixed(1)}</span>
                          <span className="text-xs">
                            {t('time.second', {
                              count: Number.parseFloat(maxSongSeekPosition.toFixed(1))
                            })}
                          </span>
                        </span>
                      }
                    />
                  )}
                  {maxSongSeekFrequency !== undefined && (
                    <SongStat
                      key={7}
                      title={t('songInfoPage.mostSoughtFrequency')}
                      value={maxSongSeekFrequency}
                    />
                  )}
                </div>
              </div>
            )}
            <SongAdditionalInfoContainer songInfo={songInfo} songDurationStr={songDuration} />
            {songId && <SongAcousticInfoContainer songId={songId} />}
            {songId && (
              <SimilarTracksContainer songId={songId} initialLocalSongs={localSimilarSongs} />
            )}
          </SecondaryContainer>
        </div>
      </MainContainer>
    </div>
  ) : null;
}
