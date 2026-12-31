import { configureQueryCache } from '@renderer/queries/cachePolicy';
import { folderQuery, getFolderDetailOptions } from '@renderer/queries/folders';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

describe('folder detail data', () => {
  it('prepares both folder and sorted songs before entry, and reuses them on Back', async () => {
    const folder = { path: 'D:\\Music\\example', songIds: [7, 9] };
    const songs = [{ songId: 9 }, { songId: 7 }];
    const getFolderData = vi.fn(async () => [folder]);
    const getSongInfo = vi.fn(async () => songs);
    vi.stubGlobal('window', {
      api: { folderData: { getFolderData }, audioLibraryControls: { getSongInfo } }
    });
    const client = new QueryClient();
    configureQueryCache(client);
    const query = folderQuery.detail({
      folderPath: folder.path,
      sortType: 'zToA',
      filterType: 'notSelected'
    });
    try {
      expect(await client.ensureQueryData(query)).toEqual({ folder, songs });
      expect(await client.query(query)).toEqual({ folder, songs });
      expect(getFolderData).toHaveBeenCalledTimes(1);
      expect(getSongInfo).toHaveBeenCalledExactlyOnceWith([7, 9], 'zToA', 'notSelected');
    } finally {
      client.clear();
    }
  });

  it.each([{ folders: [] }, { folders: [{ path: 'empty', songIds: [] }] }])(
    'handles missing or empty folders without requesting songs',
    async ({ folders }) => {
      const getSongInfo = vi.fn();
      vi.stubGlobal('window', {
        api: {
          folderData: { getFolderData: vi.fn(async () => folders) },
          audioLibraryControls: { getSongInfo }
        }
      });
      const query = folderQuery.detail({
        folderPath: 'empty',
        sortType: 'aToZ',
        filterType: 'notSelected'
      });
      const result = await query.queryFn();
      expect(result).toEqual({ folder: folders[0] ?? null, songs: [] });
      expect(getSongInfo).not.toHaveBeenCalled();
    }
  );

  it('returns an empty result when filtering excludes every song', async () => {
    const folder = { path: 'filtered', songIds: [1] };
    vi.stubGlobal('window', {
      api: {
        folderData: { getFolderData: vi.fn(async () => [folder]) },
        audioLibraryControls: { getSongInfo: vi.fn(async () => []) }
      }
    });
    expect(
      await folderQuery
        .detail({ folderPath: folder.path, sortType: 'aToZ', filterType: 'notSelected' })
        .queryFn()
    ).toEqual({ folder, songs: [] });
  });

  it('uses explicit search orders before per-folder preferences and page defaults', () => {
    const path = 'D:\\Music\\example';
    const settings = {
      sortingStates: { folderDetailPage: 'aToZ', perItem: { [`folder:${path}`]: 'zToA' } }
    } as UserSettings;
    expect(getFolderDetailOptions(path, {}, settings).sortType).toBe('zToA');
    expect(getFolderDetailOptions(path, { sortingOrder: 'aToZ' }, settings).sortType).toBe('aToZ');
    expect(getFolderDetailOptions('other', {}, settings)).toEqual({
      folderPath: 'other',
      sortType: 'aToZ',
      filterType: 'notSelected'
    });
  });
});
