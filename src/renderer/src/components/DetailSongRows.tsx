import { useDetailPageScroll } from '@renderer/hooks/useDetailPageScroll';
import { getScrollEntryKey, shouldRestoreScroll } from '@renderer/utils/scrollNavigation';
import { getScrollPositionStore } from '@renderer/utils/scrollPositionStore';
import { memo, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const ROW_HEIGHT = 60;
const BUFFER = 4;

export type DetailSongRowsProps = {
  path: string;
  data: SongData[];
  header: ReactNode;
  renderSong: (index: number, song: SongData) => ReactNode;
  onReady: (ready: boolean) => void;
  children?: ReactNode;
  className?: string;
};

// Reuse the rendered contents of overlapping rows as the window moves. In
// playlist detail renderSong creates per-song menu arrays; calling it again for
// every retained row would defeat Song's own memoization on every scroll step.
const DetailSongRow = memo(function DetailSongRow({
  index,
  song,
  renderSong
}: {
  index: number;
  song: SongData;
  renderSong: DetailSongRowsProps['renderSong'];
}) {
  return renderSong(index, song);
});

export default function DetailSongRows({
  path,
  data,
  header,
  renderSong,
  onReady,
  children,
  className = ''
}: DetailSongRowsProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  // Keep the existing detail history snapshots when replacing Virtuoso.
  const [initialTop] = useState(() =>
    shouldRestoreScroll()
      ? (getScrollPositionStore('virtual').get(getScrollEntryKey(path)) ?? 0)
      : 0
  );
  const [top, setTop] = useState(initialTop);
  const [size, setSize] = useState({ viewport: 0, header: 0 });

  useLayoutEffect(() => {
    const element = scroller.current;
    const heading = headerRef.current;
    if (!element || !heading) return;
    const measure = () => {
      const viewport = element.clientHeight;
      const headerHeight = heading.offsetHeight;
      setSize((previous) =>
        previous.viewport === viewport && previous.header === headerHeight
          ? previous
          : { viewport, header: headerHeight }
      );
    };
    // Header and total list height must exist before restoring, not after
    // a virtualizer's asynchronous first-item measurement.
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(heading);
    return () => observer.disconnect();
  }, []);

  const measured = size.viewport > 0;
  const restored = useDetailPageScroll(path, scroller, measured, path, true, 'virtual');
  useLayoutEffect(() => {
    if (!measured || !restored) return;
    // Clamping after a filter change can move the window to an earlier row.
    setTop(scroller.current?.scrollTop ?? 0);
    onReady(true);
  }, [measured, restored, onReady, data.length]);

  const firstRow = Math.floor(Math.max(0, top - size.header) / ROW_HEIGHT);
  const start = Math.max(0, Math.min(data.length, firstRow) - BUFFER);
  const end = Math.min(data.length, firstRow + Math.ceil(size.viewport / ROW_HEIGHT) + BUFFER + 1);
  const rows: ReactNode[] = [];
  for (let index = start; measured && index < end; index++) {
    rows.push(
      <div
        key={data[index].songId}
        style={{ position: 'absolute', top: index * ROW_HEIGHT, height: ROW_HEIGHT, width: '100%' }}
      >
        <DetailSongRow index={index} song={data[index]} renderSong={renderSong} />
      </div>
    );
  }

  return (
    <div
      ref={scroller}
      className={`detail-song-scroller min-h-0 flex-1 [scrollbar-gutter:stable] overflow-x-hidden overflow-y-auto [overflow-anchor:none] ${className}`}
      onScroll={(event) => {
        const nextTop = event.currentTarget.scrollTop;
        // Pixel offsets are saved by the hook; rerender only at row boundaries.
        setTop((previous) =>
          Math.floor(Math.max(0, previous - size.header) / ROW_HEIGHT) ===
          Math.floor(Math.max(0, nextTop - size.header) / ROW_HEIGHT)
            ? previous
            : nextTop
        );
      }}
    >
      <div ref={headerRef} className="flow-root w-full">
        {header}
      </div>
      <div style={{ position: 'relative', height: data.length * ROW_HEIGHT }}>{rows}</div>
      {children}
    </div>
  );
}
