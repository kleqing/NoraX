import { ScrollingTitleAreaContext } from '@renderer/contexts/ScrollingTitleAreaContext';
import { useUiPreferences } from '@renderer/hooks/useSettings';
import { store } from '@renderer/store/store';
import { useSelector } from '@tanstack/react-store';
import {
  useContext,
  type CSSProperties,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore
} from 'react';

const mediaQuery = '(prefers-reduced-motion: reduce)';
const subscribe = (callback: () => void) => {
  const media = window.matchMedia(mediaQuery);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
};
const getMotion = () => window.matchMedia(mediaQuery).matches;

export function ScrollingText({ children, area }: { children: string; area?: ScrollingTitleArea }) {
  const { preferences } = useUiPreferences();
  const battery = useSelector(store, (state) => state.isOnBatteryPower);
  const reduced = useSyncExternalStore(subscribe, getMotion, () => true);
  const enabled =
    (area ? Boolean(preferences.scrollingTitleAreas?.[area]) : preferences.enableScrollingLabels) &&
    !preferences.isReducedMotion &&
    !(battery && preferences.removeAnimationsOnBatteryPower) &&
    !reduced;
  const viewport = useRef<HTMLSpanElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (!enabled || !viewport.current || !text.current) return;
    const measure = () => {
      if (!viewport.current || !text.current) return;
      const size = text.current.scrollWidth;
      setWidth(
        viewport.current.clientWidth > 0 && size > viewport.current.clientWidth + 1 ? size : 0
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport.current);
    observer.observe(text.current);
    return () => observer.disconnect();
  }, [enabled, children]);
  const scrolling = enabled && width > 0;
  return (
    <span ref={viewport} className="block max-w-full min-w-0 overflow-hidden">
      <span
        key={children}
        className={scrolling ? 'inline-flex w-max' : 'block truncate'}
        style={
          scrolling
            ? ({
                '--scroll-distance': `-${width + 48}px`,
                animation: `scrollingTitle ${Math.max(5, (width + 48) / 35)}s linear 1s infinite`
              } as CSSProperties)
            : undefined
        }
      >
        <span
          ref={text}
          className={scrolling ? 'inline-block w-max whitespace-nowrap' : 'block truncate'}
        >
          {children}
        </span>
        {scrolling && (
          <span aria-hidden="true" className="ml-12 inline-block w-max whitespace-nowrap">
            {children}
          </span>
        )}
      </span>
    </span>
  );
}

// Only mount the measuring and animated label for the card being interacted with.
export function HoverScrollingText({
  children,
  area
}: {
  children: string;
  area?: ScrollingTitleArea;
}) {
  const contextArea = useContext(ScrollingTitleAreaContext);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <span
      className="block w-full min-w-0 overflow-hidden"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {hovered || focused ? (
        <ScrollingText area={contextArea ?? area}>{children}</ScrollingText>
      ) : (
        <span className="block truncate">{children}</span>
      )}
    </span>
  );
}
