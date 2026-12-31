import { getScrollEntryKey, shouldRestoreScroll } from '@renderer/utils/scrollNavigation';
import { getScrollPositionStore } from '@renderer/utils/scrollPositionStore';
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';

const OVERSCAN_ROWS = 2;

type Props<T> = {
  pageKey: string;
  positionStoreName: string;
  data: T[];
  cardWidth: number;
  rowHeight: number;
  renderCard: (index: number, item: T) => ReactNode;
};

export default function WindowedCardRows<T>({
  data,
  cardWidth,
  rowHeight,
  renderCard,
  pageKey,
  positionStoreName
}: Props<T>) {
  const positions = getScrollPositionStore(positionStoreName);
  const scroller = useRef<HTMLDivElement>(null);
  const entryKey = useRef(getScrollEntryKey(pageKey));
  const [initialTop] = useState(() =>
    shouldRestoreScroll() ? (positions.get(entryKey.current) ?? 0) : 0
  );
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [firstRow, setFirstRow] = useState(() => Math.floor(initialTop / rowHeight));
  const initialized = useRef(false);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const positionKey = entryKey.current;
    const measure = () => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      setViewport((previous) =>
        previous.width === width && previous.height === height ? previous : { width, height }
      );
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
  }, [positions]);

  const columns = Math.max(1, Math.floor(viewport.width / cardWidth));
  const rowCount = Math.ceil(data.length / columns);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (
      !element ||
      !element.getClientRects().length ||
      !viewport.width ||
      !viewport.height ||
      initialized.current
    )
      return;
    // The spacer and the visible rows are already in the DOM before this runs.
    element.scrollTo({ top: positions.get(entryKey.current) ?? initialTop, behavior: 'instant' });
    initialized.current = true;
    const row = Math.floor(element.scrollTop / rowHeight);
    setFirstRow(row);
    positions.set(entryKey.current, element.scrollTop);
  }, [initialTop, rowHeight, viewport, positions]);

  const start = Math.max(0, Math.min(firstRow, Math.max(0, rowCount - 1)) - OVERSCAN_ROWS);
  const end = Math.min(
    rowCount,
    firstRow + Math.ceil(viewport.height / rowHeight) + OVERSCAN_ROWS + 1
  );
  const visibleRows = useMemo(() => {
    const result: { row: number; items: T[] }[] = [];
    for (let row = start; row < end; row++) {
      result.push({ row, items: data.slice(row * columns, (row + 1) * columns) });
    }
    return result;
  }, [data, columns, start, end]);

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
        const top = event.currentTarget.scrollTop;
        positions.set(entryKey.current, top);
        setFirstRow(Math.floor(top / rowHeight));
      }}
    >
      <div style={{ height: rowCount * rowHeight, position: 'relative' }}>
        {viewport.width > 0 &&
          viewport.height > 0 &&
          visibleRows.map(({ row, items }) => (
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
              {items.map((item, column) => renderCard(row * columns + column, item))}
            </div>
          ))}
      </div>
    </div>
  );
}
