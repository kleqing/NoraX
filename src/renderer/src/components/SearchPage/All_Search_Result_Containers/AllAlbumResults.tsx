import useSelectAllHandler from '../../../hooks/useSelectAllHandler';
import { Album } from '../../AlbumsPage/Album';
import SecondaryContainer from '../../SecondaryContainer';
import VirtualizedGrid from '../../VirtualizedGrid';

type Props = { albumData: Album[] };

const MIN_ITEM_WIDTH = 220;
const MIN_ITEM_HEIGHT = 280;

const AllAlbumResults = (prop: Props) => {
  const { albumData } = prop;

  const selectAllHandler = useSelectAllHandler(albumData, 'album', 'albumId');

  return (
    <SecondaryContainer className="albums-container h-full w-full grow">
      {albumData && albumData.length > 0 && (
        <VirtualizedGrid
          restoreScroll
          data={albumData}
          fixedItemWidth={MIN_ITEM_WIDTH}
          fixedItemHeight={MIN_ITEM_HEIGHT}
          itemContent={(index, item) => {
            return (
              <Album
                index={index}
                key={`${item.albumId}-${item.title}`}
                selectAllHandler={selectAllHandler}
                {...item}
              />
            );
          }}
        />
      )}
    </SecondaryContainer>
  );
};

export default AllAlbumResults;
