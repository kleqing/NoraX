import { router } from '@renderer/index';
import { getScrollEntryKey, shouldRestoreScroll } from '@renderer/utils/scrollNavigation';
import { getScrollPositionStore } from '@renderer/utils/scrollPositionStore';
import { useLayoutEffect, useRef, type RefObject } from 'react';

const positions = getScrollPositionStore('home');

export function useHomeScrollRestoration(
  scroller: RefObject<HTMLDivElement | null>,
  measuredWidth: number
) {
  const target = useRef<number | null>(null);
  const entryKey = useRef(getScrollEntryKey('home'));
  if (target.current === null)
    target.current = shouldRestoreScroll() ? (positions.get(entryKey.current) ?? 0) : 0;
  const restoring = useRef(true);
  const leaving = useRef(false);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    restoring.current = true;
    leaving.current = false;
    const save = () => {
      if (
        !restoring.current &&
        !leaving.current &&
        element.isConnected &&
        element.getClientRects().length > 0
      ) {
        target.current = element.scrollTop;
        positions.set(entryKey.current, element.scrollTop);
      }
    };
    const unsubscribe = router.subscribe('onBeforeNavigate', ({ fromLocation, toLocation }) => {
      if (
        fromLocation?.pathname.replace(/\/$/, '') !== '/main-player/home' ||
        toLocation.pathname.replace(/\/$/, '') === '/main-player/home'
      )
        return;
      save();
      // Ignore scroll events from the outgoing page as React hides or removes it.
      leaving.current = true;
    });
    element.addEventListener('scroll', save, { passive: true });
    return () => {
      save();
      unsubscribe();
      element.removeEventListener('scroll', save);
    };
  }, [scroller]);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || measuredWidth <= 0 || !restoring.current) return;
    // Width determines the number of cards and the final scrollable height.
    // Restoring in the ref callback would use the temporary fallback layout.
    element.scrollTo({ top: target.current ?? 0, behavior: 'instant' });
    restoring.current = false;
    positions.set(entryKey.current, element.scrollTop);
  }, [scroller, measuredWidth]);
}
