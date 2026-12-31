import fs from 'fs/promises';
import { setImmediate } from 'node:timers/promises';
import path from 'path';

import logger from '../logger';
import { isAnErrorWithCode } from './isAnErrorWithCode';

// Bound filesystem work even for large dependency/artwork directories. Do not
// follow junctions/symlinks into other trees or back into a parent directory.
const STAT_CONCURRENCY = 16;

const getDirSize = async (dir: string): Promise<number> => {
  const pending = [dir];
  let size = 0;
  while (pending.length) {
    const current = pending.pop()!;
    try {
      const files = await fs.readdir(current, { withFileTypes: true });
      for (let start = 0; start < files.length; start += STAT_CONCURRENCY) {
        const sizes = await Promise.all(
          files.slice(start, start + STAT_CONCURRENCY).map(async (file) => {
            const filepath = path.join(current, file.name);
            if (file.isDirectory()) pending.push(filepath);
            if (!file.isFile()) return 0;
            try {
              return (await fs.stat(filepath)).size;
            } catch {
              // Files can disappear while a cache or log is being cleaned.
              return 0;
            }
          })
        );
        size += sizes.reduce((total, item) => total + item, 0);
        await setImmediate();
      }
    } catch (error) {
      if (!isAnErrorWithCode(error) || error.code !== 'ENOENT') {
        logger.error('Failed to calculate directory size.', { dir: current, error });
      }
    }
  }
  return size;
};

export default getDirSize;
