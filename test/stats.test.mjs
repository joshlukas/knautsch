import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import stats from '../docker/knautsch-stats.mjs';

const NOW = Date.UTC(2026, 11, 16, 12) / 1000;
const CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

test('events are reduced to the known fields', () => {
  const event = stats.sanitize(
    {
      k: 'image',
      mode: 'bulk',
      in: 'HEIC',
      out: 'jpeg',
      inBytes: 1234.6,
      outBytes: -5,
      w: 100,
      h: 50,
      ms: 1e12,
      rs: true,
      name: 'customer-photo.heic',
      ip: '10.0.0.1',
    },
    NOW,
    CHROME,
  );
  assert.deepEqual(event, {
    t: NOW,
    k: 'image',
    mode: 'bulk',
    in: 'heic',
    inBytes: 1235,
    out: 'jpeg',
    outBytes: 0,
    w: 100,
    h: 50,
    ms: 36e5,
    rs: 1,
  });
});

test('unknown kinds and junk are dropped, odd values replaced', () => {
  assert.equal(stats.sanitize({ k: 'upload' }, NOW, ''), null);
  assert.equal(stats.sanitize('visit', NOW, ''), null);
  assert.equal(stats.sanitize(null, NOW, ''), null);
  const error = stats.sanitize(
    {
      k: 'error',
      mode: 'x',
      step: 'y',
      in: '../../etc',
      msg: 'a\nb' + 'c'.repeat(500),
    },
    NOW,
    CHROME,
  );
  assert.equal(error.mode, 'app');
  assert.equal(error.step, 'app');
  assert.equal(error.in, 'other');
  assert.equal(error.msg.length, 300);
  assert.ok(!error.msg.includes('\n'));
  assert.equal(error.br, 'Chrome 131 / Windows');
});

test('browsers are named coarsely', () => {
  assert.equal(
    stats.browser(
      'Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0',
    ),
    'Firefox 128 / Linux',
  );
  assert.equal(
    stats.browser(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    ),
    'Safari 18 / iOS',
  );
  assert.equal(stats.browser(CHROME + ' Edg/131.0.0.0'), 'Edge 131 / Windows');
  assert.equal(stats.browser(undefined), 'Other / Other');
});

test('aggregation counts by day in the viewer’s time zone', () => {
  const image = (t, mode, extra) => ({
    t,
    k: 'image',
    mode,
    in: 'heic',
    out: 'jpeg',
    inBytes: 1000,
    outBytes: 400,
    ...extra,
  });
  const events = [
    image(NOW - 200 * 86400, 'editor'),
    image(NOW - 40 * 86400, 'bulk', { in: 'png' }),
    image(NOW - 86400, 'bulk'),
    // 23:30 UTC yesterday is already today in Berlin (UTC+1, offset -60).
    image(NOW - 12.5 * 3600, 'editor'),
    image(NOW, 'bulk', { ms: 500 }),
    { t: NOW, k: 'visit', lang: 'de', br: 'Chrome 131 / Windows' },
    {
      t: NOW,
      k: 'error',
      mode: 'bulk',
      step: 'decode',
      in: 'cr2',
      inBytes: 5,
      msg: 'x',
      br: 'b',
    },
  ];
  const result = stats.aggregate(events, NOW, -60);

  assert.equal(result.days.length, 30);
  assert.equal(result.days[29].d, '2026-12-16');
  assert.deepEqual(result.days[29], {
    d: '2026-12-16',
    visits: 1,
    editor: 1,
    bulk: 1,
    errors: 1,
  });
  assert.equal(result.days[28].bulk, 1);
  assert.equal(result.totals.all.images, 5);
  assert.equal(result.totals.d30.images, 3);
  assert.equal(result.totals.today.images, 2);
  assert.equal(result.totals.d30.inBytes, 3000);
  assert.equal(result.totals.d30.outBytes, 1200);
  assert.equal(result.totals.d30.errors, 1);
  assert.deepEqual(result.formatsIn, [
    ['heic', 3],
    ['png', 1],
  ]);
  assert.deepEqual(result.failedFormats, [['cr2', 1]]);
  assert.deepEqual(result.browsers, [['Chrome', 1]]);
  assert.equal(result.errors.length, 1);
  assert.equal(result.first, NOW - 200 * 86400);

  // In UTC the 23:30 picture belongs to yesterday.
  assert.equal(stats.aggregate(events, NOW, 0).totals.today.images, 1);
});

test('the endpoints store and report, and stay shut when switched off', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'knautsch-stats-'));
  const call = (handler, body) => {
    const r = {
      requestText: body,
      headersIn: { 'User-Agent': CHROME },
      headersOut: {},
      args: {},
      return(status, text) {
        this.status = status;
        this.body = text;
      },
    };
    stats[handler](r);
    return r;
  };
  process.env.KNAUTSCH_STATS_DIR = dir;
  try {
    delete process.env.KNAUTSCH_STATS;
    assert.equal(call('event', '[{"k":"visit"}]').status, 404);
    assert.deepEqual(JSON.parse(call('data').body), { enabled: false });
    assert.deepEqual(fs.readdirSync(dir), []);

    process.env.KNAUTSCH_STATS = 'on';
    assert.equal(call('event', 'not json').status, 400);
    assert.equal(call('event', '{"k":"visit"}').status, 400);
    assert.equal(
      call('event', '[{"k":"visit","lang":"de"},{"k":"nope"}]').status,
      204,
    );
    const result = JSON.parse(call('data').body);
    assert.equal(result.enabled, true);
    assert.equal(result.persistent, true);
    assert.equal(result.totals.all.visits, 1);
    const file = fs.readdirSync(dir).find((name) => name.startsWith('events-'));
    assert.match(file, /^events-\d{4}-\d{2}\.jsonl$/);
    assert.equal(
      fs.readFileSync(path.join(dir, file), 'utf8').trim().split('\n').length,
      1,
    );
  } finally {
    delete process.env.KNAUTSCH_STATS;
    delete process.env.KNAUTSCH_STATS_DIR;
    fs.rmSync(dir, { recursive: true });
  }
});
