/**
 * Minimal static file server for local previews of the production build.
 * Sends the same cross-origin isolation headers as the container image, which
 * the multi-threaded WebAssembly codecs need.
 *
 * Usage: node lib/dev-server.mjs [dir] (PORT and HOST via environment)
 */
import { createServer } from 'http';
import { createReadStream, promises as fsp } from 'fs';
import path from 'path';
import mimeTypes from 'mime-types';

const root = path.resolve(process.argv[2] || 'build');
const port = Number(process.env.PORT || 5000);
const host = process.env.HOST || '127.0.0.1';

async function resolveFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const candidate = path.join(root, path.normalize('/' + decoded));
  if (candidate !== root && !candidate.startsWith(root + path.sep)) return null;
  for (const file of [candidate, path.join(candidate, 'index.html')]) {
    const stat = await fsp.stat(file).catch(() => null);
    if (stat && stat.isFile()) return file;
  }
  return null;
}

createServer(async (req, res) => {
  let file = null;
  try {
    file = await resolveFile(req.url || '/');
  } catch {
    // Malformed URL encoding: fall through to 404.
  }
  if (!file) {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    return;
  }
  res.writeHead(200, {
    'Content-Type':
      mimeTypes.contentType(path.basename(file)) || 'application/octet-stream',
    'Cache-Control': 'no-cache',
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'X-Content-Type-Options': 'nosniff',
  });
  createReadStream(file).pipe(res);
}).listen(port, host, () => {
  console.log(`Serving ${root} on http://${host}:${port}`);
});
