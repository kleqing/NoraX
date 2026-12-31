import type { ReactNode } from 'react';

import WindowedCardRows from '../WindowedCardRows';

type Props<T> = {
  data: T[];
  cardWidth: number;
  rowHeight: number;
  renderCard: (index: number, item: T) => ReactNode;
};
export default function ArtistRows<T>(props: Props<T>) {
  return <WindowedCardRows {...props} pageKey="artists" positionStoreName="artist-rows" />;
}
