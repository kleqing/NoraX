import { promises as fs } from 'fs';
import path from 'path';

import { app } from 'electron';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@main/db/db', () => ({ DB_PATH: path.join(process.cwd(), '.test-data', 'database') }));
vi.mock('@main/logger', () => ({ default: { error: vi.fn(), debug: vi.fn() } }));
vi.mock('@main/utils/getDirSize', () => ({ default: vi.fn(async () => 10) }));
vi.mock('@main/utils/getRootSize', () => ({
  default: vi.fn(async () => ({ size: 1000, freeSpace: 500, rootDir: 'test' }))
}));

import getDirSize from '@main/utils/getDirSize';
import getRootSize from '@main/utils/getRootSize';

let getStorageUsage: typeof import('@main/core/getStorageUsage').default;
beforeEach(async () => {
  vi.clearAllMocks();
  vi.resetModules();
  getStorageUsage = (await import('@main/core/getStorageUsage')).default;
  Object.assign(app, {
    getAppPath: () => process.cwd(),
    getPath: (name: string) =>
      name === 'userData' ? path.join(process.cwd(), '.test-data') : process.cwd()
  });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('storage generation', () => {
  it('uses the project root in dev and walks each data subtree once', async () => {
    const entries = ['song_covers', 'temp_artworks', 'logs', 'database'].map((name) => ({
      name,
      isDirectory: () => true,
      isFile: () => false
    }));
    const read = vi.spyOn(fs, 'readdir').mockResolvedValue(entries as never);
    try {
      const result = await getStorageUsage();
      expect(result?.appDataSizes.appDataSize).toBe(40);
      expect(result?.appDataSizes.databaseSize).toBe(10);
      expect(getDirSize).toHaveBeenCalledWith(process.cwd());
      expect(getDirSize).not.toHaveBeenCalledWith(path.dirname(process.cwd()));
      expect(getDirSize).toHaveBeenCalledTimes(5);
      expect(getRootSize).toHaveBeenCalledTimes(1);
    } finally {
      read.mockRestore();
    }
  });

  it('shares concurrent requests and allows an explicit refresh afterward', async () => {
    const read = vi.spyOn(fs, 'readdir').mockResolvedValue([]);
    try {
      const first = getStorageUsage();
      const second = getStorageUsage();
      expect(first).toBe(second);
      await Promise.all([first, second]);
      expect(getRootSize).toHaveBeenCalledTimes(1);
      await getStorageUsage();
      expect(getRootSize).toHaveBeenCalledTimes(1);
      await getStorageUsage(true);
      expect(getRootSize).toHaveBeenCalledTimes(2);
    } finally {
      read.mockRestore();
    }
  });

  it('keeps one scan for the session regardless of elapsed time', async () => {
    const read = vi.spyOn(fs, 'readdir').mockResolvedValue([]);
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const first = await getStorageUsage();
      vi.setSystemTime(Date.now() + 2 * 24 * 60 * 60_000);
      expect(await getStorageUsage()).toBe(first);
      expect(getRootSize).toHaveBeenCalledTimes(1);
      const refreshed = await getStorageUsage(true);
      expect(refreshed).not.toBe(first);
      expect(await getStorageUsage()).toBe(refreshed);
      expect(getRootSize).toHaveBeenCalledTimes(2);
    } finally {
      read.mockRestore();
    }
  });

  it('starts a new automatic scan in a new main-process session', async () => {
    const read = vi.spyOn(fs, 'readdir').mockResolvedValue([]);
    try {
      await getStorageUsage();
      vi.resetModules();
      const restarted = (await import('@main/core/getStorageUsage')).default;
      await restarted();
      expect(getRootSize).toHaveBeenCalledTimes(2);
    } finally {
      read.mockRestore();
    }
  });

  it('does not automatically retry a failed scan, but accepts explicit retry', async () => {
    const read = vi.spyOn(fs, 'readdir').mockResolvedValue([]);
    vi.mocked(getRootSize).mockRejectedValueOnce(new Error('disk unavailable'));
    try {
      expect(await getStorageUsage()).toBeUndefined();
      expect(await getStorageUsage()).toBeUndefined();
      expect(getRootSize).toHaveBeenCalledTimes(1);
      expect(await getStorageUsage(true)).toBeDefined();
      expect(getRootSize).toHaveBeenCalledTimes(2);
    } finally {
      read.mockRestore();
    }
  });

  it('retains the last successful result when a manual refresh fails', async () => {
    const read = vi.spyOn(fs, 'readdir').mockResolvedValue([]);
    try {
      const first = await getStorageUsage();
      vi.mocked(getRootSize).mockRejectedValueOnce(new Error('disk unavailable'));
      expect(await getStorageUsage(true)).toBeUndefined();
      expect(await getStorageUsage()).toBe(first);
      expect(getRootSize).toHaveBeenCalledTimes(2);
    } finally {
      read.mockRestore();
    }
  });
});
