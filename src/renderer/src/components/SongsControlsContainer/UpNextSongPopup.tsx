import { useNavigate } from '@tanstack/react-router';
import { useSelector } from '@tanstack/react-store';
/* eslint-disable jsx-a11y/no-static-element-interactions */
import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AppUpdateContext } from '../../contexts/AppUpdateContext';
import { store } from '../../store/store';
import Button from '../Button';

type Props = {
  onPopupAppears: (isVisible: boolean) => void;
  isSemiTransparent?: boolean;
  className?: string;
};

const POPUP_VISIBLE_MS = 10000;
const POPUP_HIDDEN_MS = 10000;
const FETCH_DELAY_MS = 5000;
const FIRST_SHOW_DELAY_MS = 15000;
const RESUME_SHOW_DELAY_MS = 10000;

const UpNextSongPopup = (props: Props) => {
  const currentSongData = useSelector(store, (state) => state.currentSongData);
  const queue = useSelector(store, (state) => state.queue);

  const { t } = useTranslation();
  const navigate = useNavigate();

  const { onPopupAppears, isSemiTransparent = false, className } = props;
  const { registerUpNextPopupFn } = useContext(AppUpdateContext);

  const [upNextSongData, setUpNextSongData] = useState<SongData>();
  const [isPopupVisible, setIsPopupVisible] = useState(false);
  const upNextSongDataCache = useRef<SongData | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextShowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showPopupRef = useRef<() => void>(() => undefined);
  const isPopupPausedRef = useRef(false);

  useLayoutEffect(() => {
    onPopupAppears(isPopupVisible);
  }, [isPopupVisible, onPopupAppears]);

  const clearPopupTimers = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (nextShowTimerRef.current) {
      clearTimeout(nextShowTimerRef.current);
      nextShowTimerRef.current = null;
    }
  }, []);

  const scheduleNextShow = useCallback((delay: number) => {
    if (nextShowTimerRef.current) clearTimeout(nextShowTimerRef.current);
    nextShowTimerRef.current = setTimeout(() => {
      nextShowTimerRef.current = null;
      if (isPopupPausedRef.current) return;
      showPopupRef.current();
    }, delay);
  }, []);

  const hidePopup = useCallback(() => {
    setIsPopupVisible(false);
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (upNextSongDataCache.current && !isPopupPausedRef.current) {
      scheduleNextShow(POPUP_HIDDEN_MS);
    }
  }, [scheduleNextShow]);

  const showPopup = useCallback(() => {
    const nextSong = upNextSongDataCache.current;
    if (!nextSong || isPopupPausedRef.current) return;
    clearPopupTimers();
    setUpNextSongData(nextSong);
    setIsPopupVisible(true);
    hideTimerRef.current = setTimeout(() => {
      hideTimerRef.current = null;
      hidePopup();
    }, POPUP_VISIBLE_MS);
  }, [clearPopupTimers, hidePopup]);

  useEffect(() => {
    showPopupRef.current = showPopup;
  }, [showPopup]);

  useEffect(() => {
    return () => clearPopupTimers();
  }, [clearPopupTimers]);

  const pausePopupCycle = useCallback(() => {
    isPopupPausedRef.current = true;
    clearPopupTimers();
    setIsPopupVisible(false);
  }, [clearPopupTimers]);

  const resumePopupCycle = useCallback(() => {
    if (document.hidden) return;
    isPopupPausedRef.current = false;
    clearPopupTimers();
    setIsPopupVisible(false);
    if (upNextSongDataCache.current) scheduleNextShow(RESUME_SHOW_DELAY_MS);
  }, [clearPopupTimers, scheduleNextShow]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) pausePopupCycle();
      else resumePopupCycle();
    };
    const handleBlur = () => pausePopupCycle();
    const handleFocus = () => resumePopupCycle();

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
    };
  }, [pausePopupCycle, resumePopupCycle]);

  // Register showPopup so external callers (e.g. hover on Next button) can trigger it.
  useEffect(() => {
    registerUpNextPopupFn(showPopup);
  }, [registerUpNextPopupFn, showPopup]);

  useEffect(() => {
    let ctrlPressed = false;
    let lastCtrlPressTime = 0;
    const abortController = new AbortController();

    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Control') {
          const currentTime = new Date().getTime();
          if (currentTime - lastCtrlPressTime < 300 && ctrlPressed) {
            // Double Ctrl key press detected
            showPopup();

            // Reset flag and time for next detection
            ctrlPressed = false;
            lastCtrlPressTime = 0;
          } else {
            // First Ctrl key press or not in quick succession
            ctrlPressed = true;
            lastCtrlPressTime = currentTime;
          }
        }
      },
      { signal: abortController.signal }
    );

    document.addEventListener(
      'keyup',
      (event) => {
        if (event.key === 'Control') {
          // Reset flag on Ctrl key release
          ctrlPressed = false;
          lastCtrlPressTime = 0;
        }
      },
      { signal: abortController.signal }
    );

    return () => {
      abortController.abort();
    };
  }, [showPopup]);

  useEffect(() => {
    let fetchTimeoutId: ReturnType<typeof setTimeout> | undefined;
    let isCancelled = false;

    clearPopupTimers();
    upNextSongDataCache.current = null;
    setIsPopupVisible(false);

    if (queue.songIds.length > 1 && queue.position !== null) {
      const nextSongIndex = queue.songIds[queue.position + 1];

      if (nextSongIndex) {
        fetchTimeoutId = setTimeout(() => {
          if (isCancelled) return;

          window.api.audioLibraryControls
            .getSongInfo([nextSongIndex])
            .then((res) => {
              if (isCancelled || !res || !res[0]) return undefined;

              upNextSongDataCache.current = res[0];
              if (!isPopupPausedRef.current) scheduleNextShow(FIRST_SHOW_DELAY_MS);

              return undefined;
            })
            .catch((err) => console.error(err));
        }, FETCH_DELAY_MS);
      }
    }

    return () => {
      isCancelled = true;
      if (fetchTimeoutId) clearTimeout(fetchTimeoutId);
      clearPopupTimers();
    };
  }, [queue.position, queue.songIds, clearPopupTimers, scheduleNextShow]);

  const showSongInfoPage = useCallback(
    (songId: number) =>
      currentSongData.isKnownSource
        ? navigate({
            to: '/main-player/songs/$songId',
            params: { songId: String(songId) }
          })
        : undefined,
    [navigate, currentSongData.isKnownSource]
  );

  return (
    <div
      aria-hidden={!isPopupVisible}
      className={`next-song track-info-swap group/nextSong text-font-color-black dark:text-font-color-white relative col-start-1 row-start-1 flex w-fit max-w-full items-center rounded-full px-3 py-1 text-xs ${
        isPopupVisible ? '' : 'pointer-events-none'
      } ${
        isSemiTransparent
          ? 'bg-background-color-2/75 dark:bg-dark-background-color-2/75 backdrop-blur-xs'
          : 'bg-background-color-2 dark:bg-dark-background-color-2'
      } ${className ?? ''}`}
      data-active={isPopupVisible}
    >
      {upNextSongData && (
        <>
          <p className="truncate">
            <span className="text-font-color-highlight dark:text-dark-font-color-highlight font-medium">
              {t('player.upNext')}
            </span>{' '}
            <span
              className="cursor-pointer outline-offset-1 hover:underline focus-visible:outline!"
              onClick={() => showSongInfoPage(upNextSongData.songId)}
              onKeyDown={(e) => e.key === 'Enter' && showSongInfoPage(upNextSongData.songId)}
            >
              {upNextSongData.title}
            </span>
            {upNextSongData.artists && upNextSongData.artists.length > 0 && (
              <>
                {' '}
                <span className="text-font-color-highlight dark:text-dark-font-color-highlight font-medium">
                  {t('player.by')}
                </span>{' '}
                <span
                  className="cursor-pointer outline-offset-1 hover:underline focus-visible:outline!"
                  onClick={() =>
                    upNextSongData?.artists![0] &&
                    navigate({
                      to: '/main-player/artists/$artistId',
                      params: { artistId: String(upNextSongData.artists[0].artistId) }
                    })
                  }
                  onKeyDown={(e) =>
                    e.key === 'Enter' &&
                    upNextSongData?.artists![0] &&
                    navigate({
                      to: '/main-player/artists/$artistId',
                      params: { artistId: String(upNextSongData.artists[0].artistId) }
                    })
                  }
                >
                  {upNextSongData.artists[0].name}
                </span>
                {upNextSongData.artists.length - 1 > 0 && (
                  <span className="opacity-80"> +{upNextSongData.artists.length - 1}</span>
                )}
              </>
            )}
          </p>
          <Button
            iconName="close"
            tooltipLabel={t('player.closeUpNext')}
            className="text-font-color-highlight! dark:text-dark-font-color-highlight! m-0! hidden! border-none! py-0! pr-0! pl-1! text-base! outline-offset-1 group-hover/nextSong:flex! focus-visible:outline!"
            clickHandler={hidePopup}
          />
        </>
      )}
    </div>
  );
};

export default UpNextSongPopup;
