import { useLocation } from '@tanstack/react-router';
import { useCallback, useRef } from 'react';

import { useSongsScrollRestoration } from './useSongsScrollRestoration';

export function useVirtualPageScrollRef(
  enabled: boolean,
  externalRef?: React.Ref<HTMLElement | Window>,
  grid = false
) {
  const pathname = useLocation({ select: (location) => location.pathname });
  // Keep the outgoing scroller associated with its own page during navigation.
  const pageKey = useRef(pathname);
  const { scrollerRef } = useSongsScrollRestoration(pageKey.current, enabled, grid);
  const combinedRef = useCallback(
    (element: HTMLElement | Window | null) => {
      scrollerRef(element);
      if (typeof externalRef === 'function') externalRef(element);
      else if (externalRef) externalRef.current = element;
    },
    [externalRef, scrollerRef]
  );
  return { scrollerRef: combinedRef };
}
