import { getScrollEntryKey, shouldRestoreScroll } from '@renderer/utils/scrollNavigation';
import { getScrollPositionStore } from '@renderer/utils/scrollPositionStore';
import { memo, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const ROW_HEIGHT = 60;
const BUFFER = 4;

type Props = {
  path: string;
  scroller: HTMLDivElement | null;
  data: SongData[];
  renderSong: (index: number, song: SongData) => ReactNode;
  onReady: (ready: boolean) => void;
};

/** Window just the songs section; albums and online sections keep their own layout. */
function ArtistSongRows({ path, scroller, data, renderSong, onReady }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const lastScroller = useRef<HTMLDivElement | null>(null);
  const entryKey = useRef(getScrollEntryKey(path));
  const [initialTop] = useState(() =>
    shouldRestoreScroll() ? (getScrollPositionStore('detail').get(getScrollEntryKey(path)) ?? 0) : 0
  );
  const [range, setRange] = useState({ first: 0, count: 0 });

  useLayoutEffect(() => {
    const element = scroller;
    const rows = list.current;
    if (!element || !rows) return;
    const update = (top = element.scrollTop) => {
      const viewport = element.clientHeight;
      if (!viewport) return;
      const offset =
        rows.getBoundingClientRect().top -
        element.getBoundingClientRect().top -
        element.clientTop +
        element.scrollTop;
      const first = Math.floor(Math.max(0, top - offset) / ROW_HEIGHT);
      const count = Math.ceil(viewport / ROW_HEIGHT);
      setRange((previous) =>
        previous.first === first && previous.count === count ? previous : { first, count }
      );
    };
    // Use the history target before the parent restores its native scroller.
    update(
      lastScroller.current === element
        ? element.scrollTop
        : (getScrollPositionStore('detail').get(entryKey.current) ?? initialTop)
    );
    lastScroller.current = element;
    const onScroll = () => update();
    element.addEventListener('scroll', onScroll, { passive: true });
    const observer = new ResizeObserver(onScroll);
    observer.observe(element);
    // Header/albums and expansion changes can move this section without a scroll.
    for (const child of element.children) observer.observe(child);
    return () => {
      observer.disconnect();
      element.removeEventListener('scroll', onScroll);
    };
  }, [scroller, initialTop, data.length]);

  useLayoutEffect(() => {
    if (range.count > 0) onReady(true);
  }, [range.count, onReady]);

  const start = Math.max(0, Math.min(data.length, range.first) - BUFFER);
  const end = Math.min(data.length, range.first + range.count + BUFFER + 1);
  const rows: ReactNode[] = [];
  for (let index = start; range.count > 0 && index < end; index++) {
    rows.push(
      <div
        key={data[index].songId}
        style={{ position: 'absolute', top: index * ROW_HEIGHT, height: ROW_HEIGHT, width: '100%' }}
      >
        {renderSong(index, data[index])}
      </div>
    );
  }
  return (
    <div
      ref={list}
      className="songs-container relative"
      style={{ height: data.length * ROW_HEIGHT }}
    >
      {rows}
    </div>
  );
}

export default memo(ArtistSongRows);
