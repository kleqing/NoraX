import {
  getScrollEntryKey,
  isScrollRestorationInteraction,
  shouldRestoreScroll
} from '@renderer/utils/scrollNavigation';
import { getScrollPositionStore } from '@renderer/utils/scrollPositionStore';
import { useCallback, useRef } from 'react';

const positions = getScrollPositionStore('plain');

export function usePlainPageScroll(
  key: string,
  externalRef?: React.RefObject<HTMLDivElement | null>,
  ready = true
) {
  const cleanup = useRef<(() => void) | undefined>(undefined);
  const entryKey = useRef(getScrollEntryKey(key));
  const currentTop = useRef<number | undefined>(undefined);
  if (currentTop.current === undefined)
    currentTop.current = shouldRestoreScroll() ? (positions.get(entryKey.current) ?? 0) : 0;
  return useCallback(
    (element: HTMLDivElement | null) => {
      cleanup.current?.();
      cleanup.current = undefined;
      if (externalRef) externalRef.current = element;
      if (!element) return;
      const target = currentTop.current ?? 0;
      let pending = target > 0;
      let observer: MutationObserver | undefined;
      let resize: ResizeObserver | undefined;
      const stopObserving = () => {
        observer?.disconnect();
        resize?.disconnect();
      };
      const restore = () => {
        if (!pending || !ready) return;
        element.scrollTo({ top: target, behavior: 'instant' });
        if (Math.abs(element.scrollTop - target) <= 1) {
          pending = false;
          stopObserving();
        }
      };
      const save = () => {
        if (
          (currentTop.current ?? 0) > 0 &&
          element.scrollTop === 0 &&
          element.scrollHeight <= element.clientHeight
        )
          return;
        if (ready && !pending && element.isConnected && element.getClientRects().length > 0) {
          currentTop.current = element.scrollTop;
          positions.set(entryKey.current, element.scrollTop);
        }
      };
      const cancel = (event: Event) => {
        if (!isScrollRestorationInteraction(event)) return;
        pending = false;
        stopObserving();
      };
      restore();
      if (pending) {
        observer = new MutationObserver(restore);
        observer.observe(element, { childList: true, subtree: true });
        resize = new ResizeObserver(restore);
        resize.observe(element);
      }
      element.addEventListener('scroll', save, { passive: true });
      element.addEventListener('wheel', cancel, { passive: true });
      element.addEventListener('pointerdown', cancel);
      element.addEventListener('keydown', cancel);
      cleanup.current = () => {
        save();
        stopObserving();
        element.removeEventListener('scroll', save);
        element.removeEventListener('wheel', cancel);
        element.removeEventListener('pointerdown', cancel);
        element.removeEventListener('keydown', cancel);
      };
    },
    [externalRef, ready]
  );
}
