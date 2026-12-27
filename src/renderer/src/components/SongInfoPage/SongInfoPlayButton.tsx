import Button from '@renderer/components/Button';
import { AppUpdateContext } from '@renderer/contexts/AppUpdateContext';
import { store } from '@renderer/store/store';
import { useSelector } from '@tanstack/react-store';
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';

type Props = {
  songId: number;
  className?: string;
};

const SongInfoPlayButton = (props: Props) => {
  const { songId, className } = props;

  const { playSong, toggleSongPlayback } = useContext(AppUpdateContext);
  const { t } = useTranslation();

  const currentSongId = useSelector(store, (state) => state.currentSongData.songId);
  const isCurrentSongPlaying = useSelector(store, (state) => state.player.isCurrentSongPlaying);

  const isThisSongCurrent = currentSongId === songId;
  const isThisSongPlaying = isThisSongCurrent && isCurrentSongPlaying;

  const label = t(isThisSongPlaying ? 'common.pause' : 'common.play');

  const handlePlayButtonClick = () => {
    if (isThisSongCurrent) {
      toggleSongPlayback();
      return;
    }
    playSong(songId, true);
  };

  return (
    <Button
      className={`song-play-btn text-font-color-white! dark:text-font-color-white! m-0! h-fit! w-fit! cursor-pointer rounded-none! border-0! bg-transparent! p-0! outline-offset-1 transition-colors! hover:bg-transparent! focus-visible:outline! dark:bg-transparent! dark:hover:bg-transparent! ${className ?? ''}`}
      iconName={isThisSongPlaying ? 'pause_circle' : 'play_circle'}
      iconClassName="text-font-color-white/0 text-5xl! leading-none! transition-colors! duration-200 group-focus-within:text-font-color-white/100 group-hover:text-font-color-white/100 motion-reduce:transition-none"
      tooltipLabel={label}
      ariaLabel={label}
      clickHandler={handlePlayButtonClick}
    />
  );
};

export default SongInfoPlayButton;
