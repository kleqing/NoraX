import { promises as fs } from 'fs';
import path from 'path';

import { DB_PATH } from '@main/db/db';
import { app } from 'electron';

import logger from '../logger';
import getDirSize from '../utils/getDirSize';
import getRootSize from '../utils/getRootSize';

const getAppDataStorageMetrics = async (): Promise<AppDataStorageMetrics> => {
  const appDataPath = app.getPath('userData');

  // Walk each top-level subtree once, reusing its total for the breakdown.
  const sizes = new Map<string, number>();
  const entries = await fs.readdir(appDataPath, { withFileTypes: true });
  for (const entry of entries) {
    const entryPath = path.join(appDataPath, entry.name);
    const size = entry.isDirectory()
      ? await getDirSize(entryPath)
      : entry.isFile()
        ? await fs
            .stat(entryPath)
            .then((stat) => stat.size)
            .catch(() => 0)
        : 0;
    sizes.set(path.resolve(entryPath), size);
  }
  const appDataSize = [...sizes.values()].reduce((total, size) => total + size, 0);
  const artworkCacheSize = sizes.get(path.resolve(appDataPath, 'song_covers')) ?? 0;
  const tempArtworkCacheSize = sizes.get(path.resolve(appDataPath, 'temp_artworks')) ?? 0;
  const totalArtworkCacheSize = artworkCacheSize + tempArtworkCacheSize;
  const logSize = sizes.get(path.resolve(appDataPath, 'logs')) ?? 0;
  const databaseSize = sizes.get(path.resolve(DB_PATH)) ?? 0;

  const totalKnownItemsSize = databaseSize + totalArtworkCacheSize + logSize;

  const otherSize = appDataSize - totalKnownItemsSize;

  return {
    appDataSize,
    artworkCacheSize,
    tempArtworkCacheSize,
    totalArtworkCacheSize,
    logSize,
    databaseSize,
    totalKnownItemsSize,
    otherSize
  };
};

const generateStorageUsage = async () => {
  try {
    const appPath = app.getAppPath();
    // In dev appPath is the project directory; its parent may contain unrelated
    // projects. Packaged apps use resources/app.asar inside their installation.
    const appFolderPath = app.isPackaged ? path.dirname(appPath) : appPath;
    const appDataPath = app.getPath('userData');

    logger.debug(`appPath to generate storage usage`, { appPath });

    const appRootSize = await getRootSize(appPath);
    const dataRootSize =
      path.parse(appPath).root === path.parse(appDataPath).root
        ? appRootSize
        : await getRootSize(appDataPath);

    const rootSizes: Omit<typeof appRootSize, 'rootDir'> =
      appRootSize.rootDir === dataRootSize.rootDir
        ? appRootSize
        : {
            size: appRootSize.size + dataRootSize.size,
            freeSpace: appRootSize.freeSpace + dataRootSize.freeSpace
          };

    const appFolderSize = await getDirSize(appFolderPath);

    const remainingSize = rootSizes.size - appFolderSize;

    const appDataSizes = await getAppDataStorageMetrics();

    const totalSize = appDataSizes.appDataSize + appFolderSize;

    const storageMetrics: StorageMetrics = {
      rootSizes,
      remainingSize,
      appFolderSize,
      appDataSizes,
      totalSize,
      generatedDate: new Date().toISOString()
    };

    return storageMetrics;
  } catch (error) {
    logger.error('Failed to generate storage usage.', { error });
    return undefined;
  }
};

let inFlight: ReturnType<typeof generateStorageUsage> | undefined;
let cachedMetrics: StorageMetrics | undefined;
let attempted = false;
// Cache in the main process for this app session, including across renderer reloads
// and windows. A failed automatic attempt also waits for an explicit retry.
const getStorageUsage = (forceRefresh = false) => {
  if (inFlight) return inFlight;
  if (!forceRefresh && attempted) return Promise.resolve(cachedMetrics);
  attempted = true;
  inFlight = generateStorageUsage()
    .then((metrics) => {
      if (metrics) cachedMetrics = metrics;
      return metrics;
    })
    .finally(() => {
      inFlight = undefined;
    });
  return inFlight;
};

export default getStorageUsage;
