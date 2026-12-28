import { shouldRestoreScroll } from '@renderer/utils/scrollNavigation';
import { useCallback, useRef } from 'react';

// Positions live for the renderer session and are isolated by page path.
const positions = new Map<string, number>();
export function useSongsScrollRestoration(
  key = '/main-player/songs',
  enabled = true,
  grid = false
) {
  const cleanup = useRef<(() => void) | undefined>(undefined);

  const scrollerRef = useCallback(
    (element: HTMLElement | Window | null) => {
      cleanup.current?.();
      cleanup.current = undefined;
      if (!enabled || !(element instanceof HTMLElement)) return;

      const target = shouldRestoreScroll() ? (positions.get(key) ?? 0) : 0;
      let frame = 0;
      let restoring = target > 0;
      let attempts = 0;
      let stableFrames = 0;
      const save = () => {
        if (!restoring) positions.set(key, element.scrollTop);
      };
      const cancelRestore = () => {
        restoring = false;
        cancelAnimationFrame(frame);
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
        element.scrollTop = target;
        stableFrames = Math.abs(element.scrollTop - target) <= 1 ? stableFrames + 1 : 0;
        // Virtuoso may not have measured the full scrollable height yet.
        if (
          (grid ? stableFrames < 2 : Math.abs(element.scrollTop - target) > 1) &&
          ++attempts < 60
        ) {
          frame = requestAnimationFrame(restore);
        } else {
          restoring = false;
        }
      };

      element.addEventListener('scroll', save, { passive: true });
      element.addEventListener('wheel', cancelRestore, { passive: true });
      element.addEventListener('pointerdown', cancelRestore);
      element.addEventListener('keydown', cancelRestore);
      if (restoring) frame = requestAnimationFrame(restore);
      cleanup.current = () => {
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
