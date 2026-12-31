import { createQueryKeys } from '@lukemorales/query-key-factory';

export const folderQuery = createQueryKeys('folders', {
  detail: (options: {
    folderPath: string;
    sortType: SongSortTypes;
    filterType: SongFilterTypes;
  }) => ({
    queryKey: [options.folderPath, options.sortType, options.filterType],
    queryFn: async () => {
      const folder = (await window.api.folderData.getFolderData([options.folderPath]))?.[0] ?? null;
      const songs = folder?.songIds.length
        ? ((await window.api.audioLibraryControls.getSongInfo(
            folder.songIds,
            options.sortType,
            options.filterType
          )) ?? [])
        : [];
      return { folder, songs };
    }
  })
});

export function getFolderDetailOptions(
  folderPath: string,
  search: {
    sortingOrder?: SongSortTypes;
    filteringOrder?: SongFilterTypes;
  },
  settings: UserSettings
) {
  const itemKey = `folder:${folderPath}`;
  return {
    folderPath,
    sortType:
      search.sortingOrder ??
      settings.sortingStates?.perItem?.[itemKey] ??
      settings.sortingStates?.folderDetailPage ??
      'aToZ',
    filterType:
      search.filteringOrder ??
      settings.filteringStates?.perItem?.[itemKey] ??
      settings.filteringStates?.folderDetailPage ??
      'notSelected'
  };
}
