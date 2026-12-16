/**
 * Anonymous usage statistics (see README, "Statistik").
 *
 * The app reports what it did, never what it worked on: no file names, no
 * pictures. Events go to the own server only, and only if it collects them;
 * otherwise the first answer switches this off.
 */

export type UsageEvent =
  | { k: 'visit'; lang: string }
  | {
      k: 'image';
      mode: 'editor' | 'bulk';
      in: string;
      out: string;
      inBytes: number;
      outBytes: number;
      w: number;
      h: number;
      ms?: number;
      rs?: boolean;
      rot?: boolean;
      kept?: boolean;
    }
  | {
      k: 'error';
      mode: 'editor' | 'bulk' | 'app';
      step: 'decode' | 'process' | 'encode' | 'zip' | 'app';
      in?: string;
      inBytes?: number;
      msg: string;
    };

const endpoint = '/api/event';
const offKey = 'knautsch-stats-off';
const maxBatch = 100;

let queue: UsageEvent[] = [];
let timer = 0;
let off = false;
try {
  off = sessionStorage.getItem(offKey) === '1';
} catch {
  // Storage may be blocked; then every page load asks once.
}

function disable(): void {
  off = true;
  queue = [];
  try {
    sessionStorage.setItem(offKey, '1');
  } catch {}
}

function flush(): void {
  window.clearTimeout(timer);
  timer = 0;
  if (off || queue.length === 0) return;
  const batch = queue.splice(0, maxBatch);
  // keepalive lets the request finish when the page is being closed.
  fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(batch),
    keepalive: true,
    credentials: 'omit',
  }).then(
    (response) => {
      // A server without statistics answers 404 (or 405 on a static host).
      if (response.status === 404 || response.status === 405) disable();
      else if (queue.length) flush();
    },
    () => {
      // Offline. Statistics aren't worth retrying.
    },
  );
}

export function track(event: UsageEvent): void {
  if (off) return;
  queue.push(event);
  if (queue.length >= maxBatch) flush();
  else if (!timer) timer = window.setTimeout(flush, 3000);
}

function describe(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const cause = (err as { cause?: unknown }).cause;
  return cause ? `${err.message} (${describe(cause)})` : err.message;
}

/** Reports an error with whatever message it carries. */
export function trackError(
  mode: 'editor' | 'bulk' | 'app',
  step: 'decode' | 'process' | 'encode' | 'zip' | 'app',
  err: unknown,
  source?: { in: string; inBytes: number },
): void {
  track({
    k: 'error',
    mode,
    step,
    msg: describe(err),
    ...source,
  });
}

addEventListener('pagehide', flush);
