import { getScrollEntryKey, shouldRestoreScroll } from '@renderer/utils/scrollNavigation';
import { getScrollPositionStore } from '@renderer/utils/scrollPositionStore';
import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const positions = getScrollPositionStore('playlist-rows');

type Props<T> = {
  data: T[];
  cardWidth: number;
  rowHeight: number;
  header: ReactNode;
  renderCard: (index: number, item: T) => ReactNode;
};

export default function PlaylistRows<T>({
  data,
  cardWidth,
  rowHeight,
  header,
  renderCard
}: Props<T>) {
  const scroller = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const entryKey = useRef(getScrollEntryKey('playlists'));
  const [initialTop] = useState(() =>
    shouldRestoreScroll() ? (positions.get(entryKey.current) ?? 0) : 0
  );
  const [size, setSize] = useState({ width: 0, height: 0, header: 0 });
  const [top, setTop] = useState(initialTop);
  const initialized = useRef(false);

  useLayoutEffect(() => {
    const element = scroller.current;
    const headerElement = headerRef.current;
    if (!element || !headerElement) return;
    const positionKey = entryKey.current;
    const measure = () => {
      const next = {
        width: element.clientWidth,
        height: element.clientHeight,
        header: headerElement.offsetHeight
      };
      setSize((old) =>
        old.width === next.width && old.height === next.height && old.header === next.header
          ? old
          : next
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(headerElement);
    return () => {
      if (initialized.current && element.isConnected && element.getClientRects().length > 0)
        positions.set(positionKey, element.scrollTop);
      initialized.current = false;
      observer.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    if (
      !size.width ||
      !size.height ||
      initialized.current ||
      !scroller.current ||
      !scroller.current.getClientRects().length
    )
      return;
    scroller.current.scrollTop = positions.get(entryKey.current) ?? initialTop;
    const restored = scroller.current.scrollTop;
    initialized.current = true;
    positions.set(entryKey.current, restored);
    setTop(restored);
  }, [size, initialTop]);

  const columns = Math.max(1, Math.floor(size.width / cardWidth));
  const rowCount = Math.ceil(data.length / columns);
  const first = Math.max(0, Math.floor((top - size.header) / rowHeight) - 5);
  const last = Math.min(rowCount, Math.ceil((top + size.height - size.header) / rowHeight) + 6);
  const rows: ReactNode[] = [];
  for (let row = first; row < last; row++) {
    rows.push(
      <div
        key={row}
        style={{
          position: 'absolute',
          top: row * rowHeight,
          width: '100%',
          height: rowHeight,
          display: 'grid',
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          justifyItems: 'center',
          alignItems: 'center'
        }}
      >
        {data.slice(row * columns, (row + 1) * columns).map((item, column) => (
          <Fragment key={row * columns + column}>
            {renderCard(row * columns + column, item)}
          </Fragment>
        ))}
      </div>
    );
  }
  return (
    <div
      ref={scroller}
      style={{
        width: '100%',
        minWidth: 0,
        height: '100%',
        overflowY: 'scroll',
        overflowX: 'hidden',
        scrollbarGutter: 'stable',
        overflowAnchor: 'none'
      }}
      onScroll={(event) => {
        if (!initialized.current || event.currentTarget.getClientRects().length === 0) return;
        const savedTop = event.currentTarget.scrollTop;
        positions.set(entryKey.current, savedTop);
        setTop((previous) =>
          Math.floor(previous / rowHeight) === Math.floor(savedTop / rowHeight)
            ? previous
            : savedTop
        );
      }}
    >
      <div ref={headerRef}>{header}</div>
      <div style={{ height: rowCount * rowHeight, position: 'relative' }}>{rows}</div>
    </div>
  );
}
