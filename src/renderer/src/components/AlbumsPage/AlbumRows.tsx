import { getScrollEntryKey, shouldRestoreScroll } from '@renderer/utils/scrollNavigation';
import { getScrollPositionStore } from '@renderer/utils/scrollPositionStore';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const positions = getScrollPositionStore('album-rows');

type Props<T> = {
  data: T[];
  cardWidth: number;
  rowHeight: number;
  renderCard: (index: number, item: T) => ReactNode;
};

// CSS owns the column count so a transient zero-sized viewport cannot hide albums.
export default function AlbumRows<T>({ data, cardWidth, rowHeight, renderCard }: Props<T>) {
  const scroller = useRef<HTMLDivElement>(null);
  const entryKey = useRef(getScrollEntryKey('albums'));
  const [initialTop] = useState(() =>
    shouldRestoreScroll() ? (positions.get(entryKey.current) ?? 0) : 0
  );

  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const positionKey = entryKey.current;
    element.scrollTo({ top: positions.get(entryKey.current) ?? initialTop, behavior: 'instant' });
    positions.set(entryKey.current, element.scrollTop);
    return () => {
      if (element.isConnected && element.getClientRects().length > 0)
        positions.set(positionKey, element.scrollTop);
    };
  }, [initialTop]);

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
        if (event.currentTarget.getClientRects().length === 0) return;
        const albumsScrollTop = event.currentTarget.scrollTop;
        positions.set(entryKey.current, albumsScrollTop);
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${cardWidth}px), 1fr))`,
          gridAutoRows: `${rowHeight}px`,
          alignItems: 'center',
          justifyItems: 'center'
        }}
      >
        {data.map((item, index) => (
          <div
            key={index}
            style={{
              contentVisibility: 'auto',
              containIntrinsicSize: `${cardWidth}px ${rowHeight}px`
            }}
          >
            {renderCard(index, item)}
          </div>
        ))}
      </div>
    </div>
  );
}
