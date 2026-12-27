import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import os from 'os';
import path from 'path';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { handleFileProtocol } from '../../../src/main/handleFileProtocol';

vi.mock('../../../src/main/logger', () => ({
  default: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    silly: vi.fn()
  }
}));

const toNoraUrl = (filePath: string) => {
  const normalized = filePath.replace(/\\/g, '/');
  return normalized.startsWith('/')
    ? `nora://localfiles${normalized}`
    : `nora://localfiles/${normalized}`;
};

describe('handleFileProtocol', () => {
  let tempDir: string;
  let sampleFile: string;
  let imageFile: string;

  beforeAll(() => {
    tempDir = mkdtempSync(path.join(os.tmpdir(), 'nora-protocol-test-'));
    sampleFile = path.join(tempDir, 'sample.mp3');
    writeFileSync(sampleFile, '0123456789abcdef');
    imageFile = path.join(tempDir, 'cover.webp');
    writeFileSync(imageFile, Buffer.from('RIFF-webp-test-bytes'));
  });

  afterAll(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('returns 404 when the target file does not exist', async () => {
    const missingFile = path.join(tempDir, 'does-not-exist.mp3');
    const req = new Request(toNoraUrl(missingFile));
    const res = await handleFileProtocol(req);
    expect(res.status).toBe(404);
  });

  it('returns 206 with requested byte range for valid Range header', async () => {
    const req = new Request(toNoraUrl(sampleFile), {
      headers: { range: 'bytes=0-4' }
    });
    const res = await handleFileProtocol(req);

    expect(res.status).toBe(206);
    expect(res.headers.get('Content-Range')).toBe('bytes 0-4/16');
    expect(res.headers.get('Content-Length')).toBe('5');
    expect(await res.text()).toBe('01234');
  });

  it('returns 416 for out-of-bounds Range header', async () => {
    const req = new Request(toNoraUrl(sampleFile), {
      headers: { range: 'bytes=20-30' }
    });
    const res = await handleFileProtocol(req);

    expect(res.status).toBe(416);
    expect(res.headers.get('Content-Range')).toBe('bytes */16');
  });

  it('returns 416 for NaN / suffix / malformed Range headers instead of 500', async () => {
    for (const range of ['bytes=-5', 'bytes=abc-def']) {
      const req = new Request(toNoraUrl(sampleFile), {
        headers: { range }
      });
      const res = await handleFileProtocol(req);

      expect(res.status).toBe(416);
      expect(res.headers.get('Content-Range')).toBe('bytes */16');
    }
  });

  it('handles stream cancellation cleanly without throwing', async () => {
    const req = new Request(toNoraUrl(sampleFile), {
      headers: { range: 'bytes=0-15' }
    });
    const res = await handleFileProtocol(req);

    expect(res.status).toBe(206);
    await expect(res.body?.cancel()).resolves.toBeUndefined();
  });

  it('returns immutable cache headers and a buffered body for image requests', async () => {
    const req = new Request(`${toNoraUrl(imageFile)}?ts=1234`);
    const res = await handleFileProtocol(req);

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/webp');
    expect(res.headers.get('Content-Length')).toBe('20');
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
    expect(Buffer.from(await res.arrayBuffer()).toString()).toBe('RIFF-webp-test-bytes');
  });

  it('does not cache non-image responses and still serves them without a Range header', async () => {
    const req = new Request(toNoraUrl(sampleFile));
    const res = await handleFileProtocol(req);

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('audio/mpeg');
    expect(res.headers.get('Content-Length')).toBe('16');
    expect(res.headers.get('Cache-Control')).toBe('no-cache');
    expect(await res.text()).toBe('0123456789abcdef');
  });

  it('keeps range responses uncached for audio files', async () => {
    const req = new Request(toNoraUrl(sampleFile), {
      headers: { range: 'bytes=0-4' }
    });
    const res = await handleFileProtocol(req);

    expect(res.status).toBe(206);
    expect(res.headers.get('Cache-Control')).toBe('no-cache');
  });
});
