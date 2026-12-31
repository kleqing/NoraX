import { router } from '@renderer/index';
import {
  getScrollEntryKey,
  isScrollRestorationInteraction,
  shouldRestoreScroll
} from '@renderer/utils/scrollNavigation';
import { getScrollPositionStore } from '@renderer/utils/scrollPositionStore';
import { useCallback, useRef } from 'react';

// Each visited history entry keeps its own position for the renderer session.
const positions = getScrollPositionStore('virtual');
export function useSongsScrollRestoration(
  key = '/main-player/songs',
  enabled = true,
  grid = false
) {
  const cleanup = useRef<(() => void) | undefined>(undefined);
  const entryKey = useRef(getScrollEntryKey(key));
  const currentTop = useRef<number | undefined>(undefined);
  if (currentTop.current === undefined)
    currentTop.current = shouldRestoreScroll() ? (positions.get(entryKey.current) ?? 0) : 0;

  const scrollerRef = useCallback(
    (element: HTMLElement | Window | null) => {
      cleanup.current?.();
      cleanup.current = undefined;
      if (!enabled || !(element instanceof HTMLElement)) return;

      const target = currentTop.current ?? 0;
      let frame = 0;
      let restoring = target > 0;
      let leaving = false;
      let attempts = 0;
      let stableFrames = 0;
      let resize: ResizeObserver | undefined;
      let mutations: MutationObserver | undefined;
      const stopObserving = () => {
        resize?.disconnect();
        mutations?.disconnect();
      };
      const save = () => {
        if (!restoring && !leaving && element.isConnected && element.getClientRects().length > 0) {
          currentTop.current = element.scrollTop;
          positions.set(entryKey.current, element.scrollTop);
        }
      };
      const cancelRestore = (event: Event) => {
        if (!isScrollRestorationInteraction(event)) return;
        restoring = false;
        cancelAnimationFrame(frame);
        stopObserving();
      };
      const restore = () => {
        if (!element.isConnected || !restoring) return;
        // Let VirtuosoGrid measure its cards and viewport before scrolling.
        // Changing visibility or scrolling during its first ref callback can
        // interfere with the initial grid measurement.
        if (
          grid &&
          (element.clientHeight === 0 || element.scrollHeight < target + element.clientHeight) &&
          attempts < 60
        ) {
          attempts++;
          frame = requestAnimationFrame(restore);
          return;
        }
        element.scrollTo({ top: target, behavior: 'instant' });
        stableFrames = Math.abs(element.scrollTop - target) <= 1 ? stableFrames + 1 : 0;
        // Virtuoso may not have measured the full scrollable height yet.
        if (
          (grid ? stableFrames < 2 : Math.abs(element.scrollTop - target) > 1) &&
          ++attempts < 60
        ) {
          frame = requestAnimationFrame(restore);
        } else if (Math.abs(element.scrollTop - target) <= 1) {
          restoring = false;
          stopObserving();
        }
      };

      const unsubscribe = router.subscribe('onBeforeNavigate', ({ fromLocation, toLocation }) => {
        if (fromLocation?.pathname !== key || fromLocation.href === toLocation.href) return;
        save();
        leaving = true;
        stopObserving();
        cancelAnimationFrame(frame);
      });
      element.addEventListener('scroll', save, { passive: true });
      element.addEventListener('wheel', cancelRestore, { passive: true });
      element.addEventListener('pointerdown', cancelRestore);
      element.addEventListener('keydown', cancelRestore);
      if (restoring) {
        // Frame retries only cover the initial measurement. If cold data
        // arrives later, keep the target until content becomes measurable.
        const retry = () => {
          if (!restoring || leaving) return;
          cancelAnimationFrame(frame);
          attempts = 0;
          if (element.isConnected && !grid) restore();
          else frame = requestAnimationFrame(restore);
        };
        resize = new ResizeObserver(retry);
        resize.observe(element);
        mutations = new MutationObserver(retry);
        mutations.observe(element, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['style']
        });
        // Restore before paint when the scroller is already mounted.
        if (element.isConnected && !grid) restore();
        else frame = requestAnimationFrame(restore);
      }
      cleanup.current = () => {
        save();
        unsubscribe();
        stopObserving();
        cancelAnimationFrame(frame);
        element.removeEventListener('scroll', save);
        element.removeEventListener('wheel', cancelRestore);
        element.removeEventListener('pointerdown', cancelRestore);
        element.removeEventListener('keydown', cancelRestore);
      };
    },
    [enabled, key, grid]
  );

  return { scrollerRef };
}
