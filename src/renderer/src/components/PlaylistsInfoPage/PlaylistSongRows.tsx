import DetailSongRows, { type DetailSongRowsProps } from '@renderer/components/DetailSongRows';

export default function PlaylistSongRows(props: DetailSongRowsProps) {
  return <DetailSongRows {...props} className="playlist-song-scroller" />;
}
