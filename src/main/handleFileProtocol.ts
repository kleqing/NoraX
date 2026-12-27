import { createReadStream, promises as fsPromises } from 'fs';

import mime from 'mime';

import logger from './logger';

const IMAGE_CACHE_CONTROL = 'public, max-age=31536000, immutable';
const STREAM_CACHE_CONTROL = 'no-cache';
// Read small image files into memory once and return a regular response. This avoids the
// overhead of `net.fetch(file://)` and lets Chromium cache/decode the response directly.
const MAX_BUFFERED_IMAGE_SIZE = 8 * 1024 * 1024;

const createFileWebStream = (filePath: string, start?: number, end?: number) => {
  const fileStream = createReadStream(filePath, {
    ...(typeof start === 'number' ? { start } : {}),
    ...(typeof end === 'number' ? { end } : {})
  });

  return new ReadableStream({
    start(controller) {
      fileStream.on('data', (chunk) => {
        try {
          // Ensure chunk is a Buffer before converting to Uint8Array
          const bufferChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          controller.enqueue(new Uint8Array(bufferChunk));
        } catch (error) {
          // Stream might be closed, ignore the error
          if (controller.desiredSize !== null) {
            controller.error(error);
          } else {
            fileStream.destroy();
          }
        }
      });

      fileStream.on('end', () => {
        try {
          controller.close();
        } catch {
          // Stream might already be closed, ignore the error
        }
      });

      fileStream.on('error', (error) => {
        try {
          controller.error(error);
        } catch {
          // Stream might already be closed, ignore the error
        }
      });
    },

    cancel() {
      fileStream.destroy();
    }
  });
};

export const handleFileProtocol = async (req: GlobalRequest) => {
  try {
    const { pathname } = new URL(req.url);
    const decodedPath = decodeURIComponent(pathname);
    // Only strip leading slashes on Windows where the drive letter path (e.g. "C:/Users/...")
    // must not start with a slash. On Linux/macOS the path is absolute and REQUIRES the
    // leading slash, otherwise it becomes a cwd-relative path and breaks when the app
    // is not launched from the filesystem root.
    const filePath =
      process.platform === 'win32' ? decodedPath.replace(/^[/\\]{1,2}/gm, '') : decodedPath;

    const stat = await fsPromises.stat(filePath).catch(() => null);
    if (!stat || !stat.isFile()) {
      logger.warn('File not found via nora:// protocol', { url: req.url, filePath });
      return new Response('File not found', { status: 404 });
    }

    const mimeType = mime.getType(filePath) || 'application/octet-stream';
    const isImage = mimeType.startsWith('image/');
    const fileSize = stat.size;
    const range = req.headers.get('range');
    logger.silly('Serving file from nora://', { url: req.url, range, filePath, mimeType });

    const headers: Record<string, string> = {
      'Content-Type': mimeType,
      'Accept-Ranges': 'bytes',
      'Cache-Control': isImage ? IMAGE_CACHE_CONTROL : STREAM_CACHE_CONTROL
    };

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

      if (
        Number.isNaN(start) ||
        Number.isNaN(end) ||
        start < 0 ||
        start >= fileSize ||
        end >= fileSize ||
        start > end
      ) {
        return new Response(null, {
          status: 416,
          headers: { ...headers, 'Content-Range': `bytes */${fileSize}` }
        });
      }

      const chunksize = end - start + 1;
      headers['Content-Range'] = `bytes ${start}-${end}/${fileSize}`;
      headers['Content-Length'] = chunksize.toString();

      return new Response(createFileWebStream(filePath, start, end), {
        status: 206,
        headers
      });
    }

    if (isImage && fileSize <= MAX_BUFFERED_IMAGE_SIZE) {
      const buffer = await fsPromises.readFile(filePath);
      headers['Content-Length'] = buffer.byteLength.toString();
      return new Response(buffer, { status: 200, headers });
    }

    headers['Content-Length'] = fileSize.toString();
    return new Response(createFileWebStream(filePath), {
      status: 200,
      headers
    });
  } catch (error) {
    logger.error('Error handling media protocol:', { error }, error);
    return new Response('Internal Server Error', { status: 500 });
  }
};
