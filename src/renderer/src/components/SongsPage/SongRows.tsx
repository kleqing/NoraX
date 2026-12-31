import { getScrollEntryKey, shouldRestoreScroll } from '@renderer/utils/scrollNavigation';
import { getScrollPositionStore } from '@renderer/utils/scrollPositionStore';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const ROW_HEIGHT = 60;
const BUFFER = 4;
const positions = getScrollPositionStore('song-rows');

type Props<T> = {
  data: T[];
  renderSong: (index: number, song: T) => ReactNode;
};

export default function SongRows<T>({ data, renderSong }: Props<T>) {
  const scroller = useRef<HTMLDivElement>(null);
  const entryKey = useRef(getScrollEntryKey('songs'));
  const [initialTop] = useState(() =>
    shouldRestoreScroll() ? (positions.get(entryKey.current) ?? 0) : 0
  );
  const [height, setHeight] = useState(0);
  const [firstRow, setFirstRow] = useState(() => Math.floor(initialTop / ROW_HEIGHT));
  const initialized = useRef(false);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const positionKey = entryKey.current;
    const measure = () => {
      setHeight(element.clientHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      if (initialized.current && element.isConnected && element.getClientRects().length > 0)
        positions.set(positionKey, element.scrollTop);
      initialized.current = false;
      observer.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || !element.getClientRects().length || height === 0 || initialized.current) return;
    element.scrollTo({ top: positions.get(entryKey.current) ?? initialTop, behavior: 'instant' });
    initialized.current = true;
    positions.set(entryKey.current, element.scrollTop);
    setFirstRow(Math.floor(element.scrollTop / ROW_HEIGHT));
  }, [height, initialTop]);

  const start = Math.max(0, firstRow - BUFFER);
  const end = Math.min(data.length, firstRow + Math.ceil(height / ROW_HEIGHT) + BUFFER + 1);
  const rows: ReactNode[] = [];
  // Measure the viewport before mounting Song rows. Rendering the initial
  // zero-height window would mount rows that immediately need a second pass.
  for (let index = start; height > 0 && index < end; index++) {
    rows.push(
      <div
        key={index}
        style={{ position: 'absolute', top: index * ROW_HEIGHT, height: ROW_HEIGHT, width: '100%' }}
      >
        {renderSong(index, data[index])}
      </div>
    );
  }

  return (
    <div
      ref={scroller}
      style={{
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        overflowX: 'hidden',
        scrollbarGutter: 'stable',
        overflowAnchor: 'none'
      }}
      onScroll={(event) => {
        if (!initialized.current || event.currentTarget.getClientRects().length === 0) return;
        const savedTop = event.currentTarget.scrollTop;
        positions.set(entryKey.current, savedTop);
        setFirstRow(Math.floor(savedTop / ROW_HEIGHT));
      }}
    >
      <div style={{ position: 'relative', height: data.length * ROW_HEIGHT }}>{rows}</div>
    </div>
  );
}
