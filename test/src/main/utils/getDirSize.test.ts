import fs from 'fs/promises';
import os from 'os';
import path from 'path';

import getDirSize from '@main/utils/getDirSize';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@main/logger', () => ({ default: { error: vi.fn() } }));
let directory: string | undefined;
afterEach(async () => {
  vi.restoreAllMocks();
  if (directory) await fs.rm(directory, { recursive: true, force: true });
  directory = undefined;
});

describe('bounded storage directory traversal', () => {
  it('counts nested files and avoids following a junction back to a parent', async () => {
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'norax-dir-size-'));
    const nested = path.join(directory, 'nested');
    await fs.mkdir(nested);
    await fs.writeFile(path.join(directory, 'one'), '123');
    await fs.writeFile(path.join(nested, 'two'), '12345');
    // Model a junction Dirent without requiring Windows symlink privileges.
    const read = fs.readdir.bind(fs);
    vi.spyOn(fs, 'readdir').mockImplementation(async (...args: Parameters<typeof fs.readdir>) => {
      const entries = await read(...args);
      if (args[0] === nested)
        entries.push({
          name: 'loop',
          isDirectory: () => false,
          isFile: () => false,
          isSymbolicLink: () => true
        } as never);
      return entries;
    });
    expect(await getDirSize(directory)).toBe(8);
  });

  it('limits concurrent stat calls for a large directory', async () => {
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'norax-dir-size-'));
    await Promise.all(
      Array.from({ length: 48 }, (_, index) =>
        fs.writeFile(path.join(directory!, String(index)), 'x')
      )
    );
    const stat = fs.stat.bind(fs);
    let active = 0;
    let peak = 0;
    vi.spyOn(fs, 'stat').mockImplementation(async (...args: Parameters<typeof fs.stat>) => {
      active++;
      peak = Math.max(peak, active);
      try {
        return await stat(...args);
      } finally {
        active--;
      }
    });
    expect(await getDirSize(directory)).toBe(48);
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThanOrEqual(16);
  });

  it('tolerates a missing directory', async () => {
    expect(await getDirSize(path.join(os.tmpdir(), 'norax-missing-dir-size-test'))).toBe(0);
  });
});
