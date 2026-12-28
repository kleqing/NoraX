import { shouldRestoreScroll } from '@renderer/utils/scrollNavigation';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const ROW_HEIGHT = 60;
const BUFFER = 12;
let savedTop = 0;

type Props<T> = {
  data: T[];
  renderSong: (index: number, song: T) => ReactNode;
};

export default function SongRows<T>({ data, renderSong }: Props<T>) {
  const scroller = useRef<HTMLDivElement>(null);
  const [initialTop] = useState(() => (shouldRestoreScroll() ? savedTop : 0));
  const [height, setHeight] = useState(0);
  const [firstRow, setFirstRow] = useState(() => Math.floor(initialTop / ROW_HEIGHT));
  const initialized = useRef(false);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const measure = () => setHeight(element.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element || height === 0 || initialized.current) return;
    element.scrollTop = initialTop;
    initialized.current = true;
    savedTop = element.scrollTop;
    setFirstRow(Math.floor(element.scrollTop / ROW_HEIGHT));
  }, [height, initialTop]);

  const start = Math.max(0, firstRow - BUFFER);
  const end = Math.min(data.length, firstRow + Math.ceil(height / ROW_HEIGHT) + BUFFER + 1);
  const rows: ReactNode[] = [];
  for (let index = start; index < end; index++) {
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
        overflowAnchor: 'none'
      }}
      onScroll={(event) => {
        if (!initialized.current) return;
        savedTop = event.currentTarget.scrollTop;
        setFirstRow(Math.floor(savedTop / ROW_HEIGHT));
      }}
    >
      <div style={{ position: 'relative', height: data.length * ROW_HEIGHT }}>{rows}</div>
    </div>
  );
}
