import { type MutableRefObject, useLayoutEffect, useRef, useState } from 'react';

import debounce from '../utils/debounce';

export default function useResizeObserver(
  elRef: MutableRefObject<HTMLElement | null | undefined>,
  debounceTimeout?: number
) {
  const [breakSize, setBreakSize] = useState({ width: 0, height: 0 });

  const observer = useRef(
    new ResizeObserver((entries) => {
      // Only care about the first element, we expect one element to be watched
      const { width, height } = entries[0].contentRect;
      if (debounceTimeout === undefined || debounceTimeout === 0) setBreakSize({ width, height });
      else debounce(() => setBreakSize({ width, height }), debounceTimeout);
    })
  );

  useLayoutEffect(() => {
    const currentObserver = observer.current;
    if (elRef && elRef.current) {
      const element = elRef.current;
      // Restore consumers need a usable content size before the first paint,
      // even when ResizeObserver delivery is deferred by the window lifecycle.
      const style = getComputedStyle(element);
      setBreakSize({
        width: Math.max(
          0,
          element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
        ),
        height: Math.max(
          0,
          element.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
        )
      });
      currentObserver.observe(element);
    }

    return () => {
      currentObserver.disconnect();
    };
  }, [elRef, observer]);

  return breakSize;
}
