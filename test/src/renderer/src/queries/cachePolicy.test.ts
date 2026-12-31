import { configureQueryCache } from '@renderer/queries/cachePolicy';
import { getDataUpdateInvalidations } from '@renderer/queries/dataUpdateInvalidations';
import { fetchStorageMetrics } from '@renderer/queries/settings';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';

const clients: QueryClient[] = [];
function createClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: 300_000, retry: false } }
  });
  configureQueryCache(client);
  clients.push(client);
  return client;
}
afterEach(() => {
  clients.forEach((client) => client.clear());
  clients.length = 0;
});

describe('local query retention and freshness', () => {
  it('does not preload and reuses a list on a second visit', async () => {
    const client = createClient();
    const queryFn = vi.fn(async () => ['first']);
    const options = { queryKey: ['songs', 'all', 'sortType=aToZ'], queryFn };
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    expect(await client.query(options)).toEqual(['first']);
    expect(await client.query(options)).toEqual(['first']);
    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  it('does not refetch settings as another section mounts', async () => {
    const client = createClient();
    const queryFn = vi.fn(async () => ({ language: 'en' }));
    const options = { queryKey: ['settings', 'all'], queryFn };
    await client.query(options);
    const observer = new QueryObserver(client, options);
    const unsubscribe = observer.subscribe(() => {});
    await Promise.resolve();
    unsubscribe();
    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  it('keeps online queries immediately stale', () => {
    const client = createClient();
    expect(
      client.defaultQueryOptions({ queryKey: ['albums', 'fetchOnlineInfo', 1] }).staleTime ?? 0
    ).toBe(0);
    expect(
      client.defaultQueryOptions({ queryKey: ['songs', 'fetchSimilarTracks', 1] }).staleTime ?? 0
    ).toBe(0);
  });
});

describe('IPC invalidation with retained data', () => {
  it('retains metrics after days without a timer-based refresh or eviction', async () => {
    vi.useFakeTimers();
    const client = createClient();
    const queryFn = vi.fn(async () => ({ generatedDate: 'session scan' }));
    const options = { queryKey: ['settings', 'storageMetrics'], queryFn };
    try {
      await client.query(options);
      await vi.advanceTimersByTimeAsync(2 * 24 * 60 * 60_000);
      expect(client.getQueryData(options.queryKey)).toEqual({ generatedDate: 'session scan' });
      expect(await client.query(options)).toEqual({ generatedDate: 'session scan' });
      expect(queryFn).toHaveBeenCalledTimes(1);
    } finally {
      client.clear();
      vi.useRealTimers();
    }
  });

  it('only marks an explicit metrics refresh as forced in the IPC request', async () => {
    const getStorageUsage = vi.fn(async () => ({ generatedDate: 'scan' }));
    vi.stubGlobal('window', { api: { storageData: { getStorageUsage } } });
    try {
      await fetchStorageMetrics();
      expect(getStorageUsage).toHaveBeenLastCalledWith(false);
      await fetchStorageMetrics(true);
      expect(getStorageUsage).toHaveBeenLastCalledWith(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('loads metrics on viewport entry and reuses them on a fresh revisit', async () => {
    const client = createClient();
    const queryFn = vi.fn(async () => ({ generatedDate: 'first scan' }));
    const options = { queryKey: ['settings', 'storageMetrics'], queryFn };
    const observer = new QueryObserver(client, { ...options, enabled: false });
    const unsubscribe = observer.subscribe(() => {});
    expect(queryFn).not.toHaveBeenCalled();
    observer.setOptions({ ...options, enabled: true });
    await vi.waitFor(() =>
      expect(observer.getCurrentResult().data).toEqual({ generatedDate: 'first scan' })
    );
    unsubscribe();
    const revisit = new QueryObserver(client, options);
    const stop = revisit.subscribe(() => {});
    const invalidations = getDataUpdateInvalidations([
      { dataType: 'settings/preferences', eventData: [] }
    ]);
    await Promise.all(invalidations.map((key) => client.invalidateQueries({ queryKey: key })));
    expect(queryFn).toHaveBeenCalledTimes(1);
    expect(revisit.getCurrentResult().data).toEqual({ generatedDate: 'first scan' });
    stop();
  });

  it.each([
    ['songs/updatedSong', ['songs', 'all']],
    ['songs/updatedSong', ['folders', 'detail', 'example', 'aToZ', 'notSelected']],
    ['songs/deletedSong', ['folders', 'detail', 'example', 'aToZ', 'notSelected']],
    ['userData/musicFolder', ['folders', 'detail', 'example', 'aToZ', 'notSelected']],
    ['songs/deletedSong', ['albums', 'single', 1]],
    ['blacklist/songBlacklist', ['songs', 'all']],
    ['userData/musicFolder', ['search', 'query', 'title']],
    ['songs/likes', ['playlists', 'single', 1]],
    ['songs/listeningData/listens', ['listens', 'single', 1]],
    ['songs/listeningData/skips', ['songs', 'all', 'sortType=mostSkipped']],
    ['settings/preferences', ['settings', 'all']],
    ['genres/backgroundColor', ['genres', 'single', 1]]
  ] as const)('refreshes cached data after %s', async (dataType, queryKey) => {
    const client = createClient();
    let data = 'before';
    const queryFn = vi.fn(async () => data);
    await client.query({ queryKey, queryFn });
    data = 'after';
    const invalidations = getDataUpdateInvalidations([{ dataType, eventData: [] }]);
    await Promise.all(invalidations.map((key) => client.invalidateQueries({ queryKey: key })));
    expect(await client.query({ queryKey, queryFn })).toBe('after');
    expect(queryFn).toHaveBeenCalledTimes(2);
  });

  it('coalesces duplicate and overlapping families in a batch', () => {
    const keys = getDataUpdateInvalidations([
      { dataType: 'songs/newSong', eventData: [] },
      { dataType: 'songs/newSong', eventData: [] },
      { dataType: 'playlists/history', eventData: [] }
    ]);
    expect(new Set(keys.map((key) => JSON.stringify(key))).size).toBe(keys.length);
    expect(keys).toContainEqual(['home']);
    expect(keys).not.toContainEqual(['home', 'recentlyPlayedSongs']);
  });
});
