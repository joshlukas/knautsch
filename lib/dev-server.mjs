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
import stats from '../docker/knautsch-stats.mjs';

const root = path.resolve(process.argv[2] || 'build');
const port = Number(process.env.PORT || 5000);
const host = process.env.HOST || '127.0.0.1';
// Optional folder served as /theme/ instead of the built-in theme, like a
// volume mounted into the container.
const themeDir = process.env.THEME_DIR && path.resolve(process.env.THEME_DIR);

// Keep in sync with docker/nginx.conf.
// ISOLATION=off leaves out cross-origin isolation, which makes browsers behave
// like on a plain http:// deployment: the single-threaded codecs are used.
const isolated = process.env.ISOLATION !== 'off';
const isolationHeaders = {
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

const securityHeaders = {
  'Cache-Control': 'no-cache',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self' data:",
    "connect-src 'self' blob: data:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
};

async function resolveFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const normalized = path.normalize('/' + decoded);
  const inTheme = themeDir && normalized.startsWith('/theme/');
  const base = inTheme ? themeDir : root;
  const candidate = path.join(
    base,
    inTheme ? normalized.slice('/theme'.length) : normalized,
  );
  if (candidate !== base && !candidate.startsWith(base + path.sep)) return null;
  for (const file of [candidate, path.join(candidate, 'index.html')]) {
    const stat = await fsp.stat(file).catch(() => null);
    if (stat && stat.isFile()) return file;
  }
  return null;
}

/**
 * The usage statistics run in nginx (njs) in the container. Here the same
 * module gets a stand-in for the njs request object. Enable with
 * KNAUTSCH_STATS=on and point KNAUTSCH_STATS_DIR at a folder.
 */
async function serveStats(req, res, pathname) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 65536) break;
  }
  const headersOut = {};
  const r = {
    requestText: body,
    headersIn: { 'User-Agent': req.headers['user-agent'] },
    headersOut,
    args: Object.fromEntries(new URL(req.url, 'http://x').searchParams),
    return(status, text) {
      res.writeHead(status, { ...headersOut, ...securityHeaders }).end(text);
    },
  };
  if (pathname === '/api/event') {
    if (req.method !== 'POST') return r.return(403, '');
    return stats.event(r);
  }
  return stats.data(r);
}

createServer(async (req, res) => {
  let file = null;
  try {
    file = await resolveFile(req.url || '/');
  } catch {
    // Malformed URL encoding: fall through to 404.
  }
  // Same as in production: deep links to app views lead to the start page.
  const pathname = (req.url || '/').split('?')[0];
  if (pathname === '/api/event' || pathname === '/api/stats') {
    await serveStats(req, res, pathname);
    return;
  }
  if (pathname === '/editor' || pathname === '/bulk') {
    res.writeHead(301, { Location: '/' }).end();
    return;
  }
  if (!file) {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    return;
  }
  res.writeHead(200, {
    'Content-Type':
      mimeTypes.contentType(path.basename(file)) || 'application/octet-stream',
    ...securityHeaders,
    ...(isolated ? isolationHeaders : {}),
  });
  createReadStream(file).pipe(res);
}).listen(port, host, () => {
  console.log(`Serving ${root} on http://${host}:${port}`);
});
