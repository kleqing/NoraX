import { router } from '@renderer/index';
import {
  getScrollEntryKey,
  isScrollRestorationInteraction,
  shouldRestoreScroll
} from '@renderer/utils/scrollNavigation';
import { getScrollPositionStore } from '@renderer/utils/scrollPositionStore';
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

// A hot-reloaded hook must reconnect to the existing history snapshots.
const expandedSections = getScrollPositionStore<boolean>('expanded-sections');

export function useDetailPageToggle(path: string, section: string) {
  const key = useRef(`${getScrollEntryKey(path)}|${section}`);
  const [expanded, setExpanded] = useState(() =>
    shouldRestoreScroll() ? (expandedSections.get(key.current) ?? false) : false
  );
  useLayoutEffect(() => {
    expandedSections.set(key.current, expanded);
  }, [expanded]);
  return [expanded, setExpanded] as const;
}

export function useDetailPageScroll(
  path: string,
  scroller: RefObject<HTMLElement | null>,
  ready = true,
  scope = path,
  clampToContent = false,
  storeName = 'detail'
) {
  const positions = getScrollPositionStore(storeName);
  const snapshot = useRef<{ scope: string; key: string; top: number } | null>(null);
  if (!snapshot.current || snapshot.current.scope !== scope) {
    const key = getScrollEntryKey(scope);
    snapshot.current = { scope, key, top: shouldRestoreScroll() ? (positions.get(key) ?? 0) : 0 };
  }
  const [restored, setRestored] = useState(snapshot.current.top === 0);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || !ready) return;
    const currentSnapshot = snapshot.current!;
    const { key, top } = currentSnapshot;
    let restoring = true;
    let leaving = false;
    const finishRestoration = () => {
      restoring = false;
      // These observers only wait for restoration. Keeping the subtree observer
      // alive afterward would collect mutations on every virtualized row change.
      observer.disconnect();
      mutations.disconnect();
      setRestored(true);
    };
    const save = () => {
      // Suspense tears down layout effects while retaining this hook's refs.
      // Keep the latest offset for the next setup, and ignore hidden DOM.
      if (!restoring && !leaving && element.isConnected && element.getClientRects().length > 0) {
        currentSnapshot.top = element.scrollTop;
        positions.set(key, element.scrollTop);
      }
    };
    const restore = () => {
      if (!restoring || leaving) return;
      const destination = clampToContent
        ? Math.min(top, Math.max(0, element.scrollHeight - element.clientHeight))
        : top;
      element.scrollTo({ top: destination, behavior: 'instant' });
      if (Math.abs(element.scrollTop - destination) <= 1) {
        finishRestoration();
      }
    };
    const cancel = (event: Event) => {
      if (!isScrollRestorationInteraction(event)) return;
      if (restoring) finishRestoration();
      save();
    };
    const unsubscribe = router.subscribe('onBeforeNavigate', ({ fromLocation, toLocation }) => {
      if (
        fromLocation?.pathname.replace(/\/$/, '') !== path.replace(/\/$/, '') ||
        toLocation.href === fromLocation.href
      )
        return;
      save();
      leaving = true;
    });
    // A section that arrives later can make a previously unreachable offset valid.
    const observer = new ResizeObserver(restore);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    const mutations = new MutationObserver(restore);
    mutations.observe(element, { childList: true, subtree: true });
    restore();
    element.addEventListener('scroll', save, { passive: true });
    element.addEventListener('wheel', cancel, { passive: true });
    element.addEventListener('pointerdown', cancel);
    element.addEventListener('keydown', cancel);
    return () => {
      save();
      unsubscribe();
      observer.disconnect();
      mutations.disconnect();
      element.removeEventListener('scroll', save);
      element.removeEventListener('wheel', cancel);
      element.removeEventListener('pointerdown', cancel);
      element.removeEventListener('keydown', cancel);
    };
  }, [path, scroller, ready, scope, clampToContent, positions]);
  return restored;
}
