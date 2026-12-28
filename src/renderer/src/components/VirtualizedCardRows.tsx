import { useVirtualPageScrollRef } from '@renderer/hooks/useVirtualPageScrollRef';
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import VirtualizedList from './VirtualizedList';

type Props<T extends object> = {
  data: T[];
  fixedItemWidth: number;
  fixedItemHeight: number;
  restoreScroll?: boolean;
  itemContent: (index: number, item: T) => ReactNode;
};

// Virtualize rows with the same list renderer used by Songs.
export default function VirtualizedCardRows<T extends object>({
  data,
  fixedItemWidth,
  fixedItemHeight,
  restoreScroll = false,
  itemContent
}: Props<T>) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const { scrollerRef } = useVirtualPageScrollRef(restoreScroll);

  useLayoutEffect(() => {
    const element = container.current;
    if (!element) return;
    const measure = () => setWidth(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const columns = Math.max(1, Math.floor(width / fixedItemWidth));
  const rows = useMemo(() => {
    const result: T[][] = [];
    for (let i = 0; i < data.length; i += columns) result.push(data.slice(i, i + columns));
    return result;
  }, [data, columns]);

  return (
    <div ref={container} style={{ width: '100%', height: '100%', minHeight: 0 }}>
      {width > 0 && (
        <VirtualizedList
          data={rows}
          fixedItemHeight={fixedItemHeight}
          scrollerRef={scrollerRef}
          itemContent={(rowIndex, row) => (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                height: fixedItemHeight,
                justifyItems: 'center',
                alignItems: 'center'
              }}
            >
              {row.map((item, column) => itemContent(rowIndex * columns + column, item))}
            </div>
          )}
        />
      )}
    </div>
  );
}
