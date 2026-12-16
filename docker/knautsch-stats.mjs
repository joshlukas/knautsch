/*
 * Usage statistics of a Knautsch instance.
 *
 * Runs inside nginx (njs module, see docker/nginx.conf) and, unchanged, in
 * lib/dev-server.mjs and the tests. Hence the plain style: no syntax that the
 * njs engine might lack.
 *
 * The app reports what it did, never what it worked on: no file names, no
 * pictures, no addresses. An event is one line of JSON in
 * <dir>/events-YYYY-MM.jsonl. Switched on with KNAUTSCH_STATS=on.
 */
import fs from 'fs';

var FALLBACK_DIR = '/tmp/knautsch/stats';
var MAX_EVENTS_PER_REQUEST = 200;
var MAX_FILE_BYTES = 32 * 1024 * 1024;
var MAX_MONTHS = 36;
var DAY = 86400;

var KINDS = { visit: 1, image: 1, error: 1 };
var MODES = { editor: 1, bulk: 1, app: 1 };
var STEPS = { decode: 1, process: 1, encode: 1, zip: 1, app: 1 };

function env(name) {
  return (
    (typeof process !== 'undefined' && process.env && process.env[name]) || ''
  );
}

function enabled() {
  return env('KNAUTSCH_STATS') === 'on';
}

function primaryDir() {
  return env('KNAUTSCH_STATS_DIR') || '/data';
}

function int(value, max) {
  var n = Math.round(Number(value));
  if (!(n >= 0)) return 0;
  return n > max ? max : n;
}

function word(value) {
  var s = String(
    value === undefined || value === null ? '' : value
  ).toLowerCase();
  return /^[a-z0-9][a-z0-9+.-]{0,11}$/.test(s) ? s : 'other';
}

/** "Chrome 131 / Windows" from a User-Agent header. Coarse on purpose. */
function browser(userAgent) {
  var ua = String(userAgent || '');
  var m;
  var name = 'Other';
  if ((m = /Edg(?:e|A|iOS)?\/(\d+)/.exec(ua))) name = 'Edge ' + m[1];
  else if ((m = /Firefox\/(\d+)/.exec(ua))) name = 'Firefox ' + m[1];
  else if ((m = /(?:Chrome|CriOS)\/(\d+)/.exec(ua))) name = 'Chrome ' + m[1];
  else if ((m = /Version\/(\d+)[^ ]* (?:Mobile\/[^ ]+ )?Safari/.exec(ua)))
    name = 'Safari ' + m[1];

  var os = 'Other';
  if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS';
  else if (/Android/.test(ua)) os = 'Android';
  else if (/Windows/.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/.test(ua)) os = 'macOS';
  else if (/Linux|X11|CrOS/.test(ua)) os = 'Linux';
  return name + ' / ' + os;
}

/** Reduces whatever a client sent to the known fields. Returns null to drop it. */
function sanitize(raw, nowSec, userAgent) {
  if (!raw || typeof raw !== 'object' || !KINDS[raw.k]) return null;
  var event = { t: nowSec, k: raw.k };

  if (raw.k === 'visit') {
    event.lang = raw.lang === 'de' ? 'de' : 'en';
    event.br = browser(userAgent);
    return event;
  }

  event.mode = MODES[raw.mode] ? raw.mode : 'app';
  event.in = word(raw.in);
  event.inBytes = int(raw.inBytes, 1e12);

  if (raw.k === 'image') {
    event.out = word(raw.out);
    event.outBytes = int(raw.outBytes, 1e12);
    event.w = int(raw.w, 1e6);
    event.h = int(raw.h, 1e6);
    event.ms = int(raw.ms, 36e5);
    if (raw.rs) event.rs = 1;
    if (raw.rot) event.rot = 1;
    if (raw.kept) event.kept = 1;
    return event;
  }

  event.step = STEPS[raw.step] ? raw.step : 'app';
  event.msg = String(raw.msg === undefined ? '' : raw.msg)
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .slice(0, 300);
  event.br = browser(userAgent);
  return event;
}

function monthFile(nowSec) {
  return (
    'events-' + new Date(nowSec * 1000).toISOString().slice(0, 7) + '.jsonl'
  );
}

function append(dir, name, text) {
  var file = dir + '/' + name;
  try {
    if (fs.statSync(file).size > MAX_FILE_BYTES) return true;
  } catch (e) {
    // Not there yet.
  }
  try {
    fs.appendFileSync(file, text);
    return true;
  } catch (e) {
    return false;
  }
}

/** Stores the events; without a writable data folder they only last until restart. */
function store(events, nowSec) {
  if (!events.length) return;
  var text = '';
  events.forEach(function (event) {
    text += JSON.stringify(event) + '\n';
  });
  var name = monthFile(nowSec);
  if (append(primaryDir(), name, text)) return;
  try {
    fs.mkdirSync(FALLBACK_DIR, { recursive: true });
  } catch (e) {
    // Exists.
  }
  append(FALLBACK_DIR, name, text);
}

function persistent() {
  try {
    fs.appendFileSync(primaryDir() + '/.writable', '');
    return true;
  } catch (e) {
    return false;
  }
}

function readDir(dir, events) {
  var names;
  try {
    names = fs.readdirSync(dir);
  } catch (e) {
    return;
  }
  names = names
    .filter(function (name) {
      return /^events-\d{4}-\d{2}\.jsonl$/.test(name);
    })
    .sort()
    .slice(-MAX_MONTHS);
  names.forEach(function (name) {
    var text;
    try {
      text = fs.readFileSync(dir + '/' + name, 'utf8');
    } catch (e) {
      return;
    }
    text.split('\n').forEach(function (line) {
      if (!line) return;
      try {
        var event = JSON.parse(line);
        if (event && typeof event.t === 'number') events.push(event);
      } catch (e) {
        // A torn line.
      }
    });
  });
}

function readAll() {
  var events = [];
  readDir(primaryDir(), events);
  if (primaryDir() !== FALLBACK_DIR) readDir(FALLBACK_DIR, events);
  events.sort(function (a, b) {
    return a.t - b.t;
  });
  return events;
}

function emptyTotals() {
  return {
    visits: 0,
    images: 0,
    editor: 0,
    bulk: 0,
    errors: 0,
    inBytes: 0,
    outBytes: 0,
    ms: 0,
    timed: 0,
  };
}

function count(totals, event) {
  if (event.k === 'visit') totals.visits++;
  else if (event.k === 'error') totals.errors++;
  else if (event.k === 'image') {
    totals.images++;
    if (event.mode === 'bulk') totals.bulk++;
    else totals.editor++;
    if (event.inBytes > 0 && event.outBytes > 0) {
      totals.inBytes += event.inBytes;
      totals.outBytes += event.outBytes;
    }
    if (event.ms > 0) {
      totals.ms += event.ms;
      totals.timed++;
    }
  }
}

function tally(map, key) {
  map[key] = (map[key] || 0) + 1;
}

function ranked(map) {
  return Object.keys(map)
    .map(function (key) {
      return [key, map[key]];
    })
    .sort(function (a, b) {
      return b[1] - a[1] || (a[0] < b[0] ? -1 : 1);
    });
}

/**
 * Turns the events into what the dashboard shows. tzMinutes is the viewer's
 * Date.getTimezoneOffset(), so days are the viewer's days.
 */
function aggregate(events, nowSec, tzMinutes) {
  var shift = -int(Math.abs(tzMinutes), 840) * 60 * (tzMinutes < 0 ? -1 : 1);
  var dayOf = function (t) {
    return Math.floor((t + shift) / DAY);
  };
  var label = function (day) {
    return new Date(day * DAY * 1000).toISOString().slice(0, 10);
  };
  var today = dayOf(nowSec);
  var DAYS = 30;

  var days = [];
  for (var i = DAYS - 1; i >= 0; i--) {
    days.push({
      d: label(today - i),
      visits: 0,
      editor: 0,
      bulk: 0,
      errors: 0,
    });
  }

  var totals = { all: emptyTotals(), d30: emptyTotals(), today: emptyTotals() };
  var formatsIn = {};
  var formatsOut = {};
  var failed = {};
  var browsers = {};
  var errors = [];

  events.forEach(function (event) {
    var age = today - dayOf(event.t);
    count(totals.all, event);
    if (age < 0 || age >= 90) return;

    if (event.k === 'image') {
      tally(formatsIn, event.in);
      tally(formatsOut, event.out);
    } else if (event.k === 'error' && event.step === 'decode') {
      tally(failed, event.in);
    }
    if (age >= DAYS) return;

    count(totals.d30, event);
    if (age === 0) count(totals.today, event);
    var day = days[DAYS - 1 - age];
    if (event.k === 'visit') {
      day.visits++;
      tally(
        browsers,
        String(event.br || 'Other')
          .split(' / ')[0]
          .replace(/ \d+$/, '')
      );
    } else if (event.k === 'error') {
      day.errors++;
      errors.push(event);
    } else if (event.mode === 'bulk') day.bulk++;
    else day.editor++;
  });

  return {
    days: days,
    totals: totals,
    formatsIn: ranked(formatsIn),
    formatsOut: ranked(formatsOut),
    failedFormats: ranked(failed),
    browsers: ranked(browsers),
    errors: errors.reverse().slice(0, 50),
    first: events.length ? events[0].t : 0,
  };
}

function json(r, status, value) {
  r.headersOut['Content-Type'] = 'application/json; charset=utf-8';
  r.return(status, JSON.stringify(value));
}

/** POST /api/event: a JSON array of events. */
function event(r) {
  if (!enabled()) return r.return(404, '');
  var list;
  try {
    list = JSON.parse(r.requestText || '');
  } catch (e) {
    return r.return(400, '');
  }
  if (!Array.isArray(list)) return r.return(400, '');

  var nowSec = Math.floor(Date.now() / 1000);
  var userAgent = r.headersIn['User-Agent'];
  var events = [];
  list.slice(0, MAX_EVENTS_PER_REQUEST).forEach(function (raw) {
    var clean = sanitize(raw, nowSec, userAgent);
    if (clean) events.push(clean);
  });
  store(events, nowSec);
  r.return(204, '');
}

/** GET /api/stats?tz=<minutes> */
function data(r) {
  if (!enabled()) return json(r, 200, { enabled: false });
  var nowSec = Math.floor(Date.now() / 1000);
  var tz = Number((r.args && r.args.tz) || 0) || 0;
  var result = aggregate(readAll(), nowSec, tz);
  result.enabled = true;
  result.persistent = persistent();
  result.generated = nowSec;
  json(r, 200, result);
}

export default {
  event: event,
  data: data,
  sanitize: sanitize,
  aggregate: aggregate,
  browser: browser,
};
