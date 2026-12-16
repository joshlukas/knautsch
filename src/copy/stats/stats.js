/* Dashboard of a Knautsch instance. Plain script, no dependencies. */
(function () {
  'use strict';

  var texts = {
    en: {
      title: 'Dashboard',
      sub: 'Usage and errors of this Knautsch instance',
      updated: 'as of',
      back: '← To the app',
      dark: 'Dark',
      light: 'Light',
      usage: 'Usage',
      perDay: 'Pictures per day (last 30 days)',
      asTable: 'Show as table',
      formats: 'Formats (last 90 days)',
      formatsIn: 'Received',
      formatsOut: 'Saved as',
      failedFormats: 'Could not be read',
      browsers: 'Browsers (visits, 30 days)',
      errors: 'Errors (last 30 days)',
      privacy:
        'Counted is what the app did, not what it worked on: no file names, no pictures, no addresses. Pictures never leave the browser.',
      today: 'Pictures today',
      d30: 'Pictures, 30 days',
      all: 'Pictures in total',
      since: 'since',
      visits: 'Visits, 30 days',
      visitsToday: 'today',
      errors30: 'Errors, 30 days',
      errorRate: 'of all pictures',
      noErrors: 'all went well',
      saved: 'Saved, 30 days',
      savedNote: 'from {in} to {out}',
      perImage: 'Ø {s} s per picture in bulk mode',
      editor: 'Editor',
      bulk: 'Bulk',
      day: 'Day',
      visitsShort: 'Visits',
      errorsShort: 'Errors',
      none: 'Nothing yet.',
      noneFailed: 'Every file could be read.',
      noErrorList: 'No errors recorded.',
      step_decode: 'Reading the file',
      step_process: 'Processing',
      step_encode: 'Saving',
      step_zip: 'Creating the ZIP',
      step_app: 'App',
      mode_editor: 'Editor',
      mode_bulk: 'Bulk',
      mode_app: 'App',
      disabled:
        'The statistics are switched off on this server. They are switched on with KNAUTSCH_STATS=on and a volume at /data (see README, "Statistik").',
      volatile:
        'No writable data folder: the figures are lost when the container restarts. Mount a volume at /data that user 101 may write to.',
      failed: 'The figures could not be loaded.',
    },
    de: {
      title: 'Dashboard',
      sub: 'Nutzung und Fehler dieser Knautsch-Instanz',
      updated: 'Stand',
      back: '← Zur App',
      dark: 'Dunkel',
      light: 'Hell',
      usage: 'Nutzung',
      perDay: 'Bilder pro Tag (letzte 30 Tage)',
      asTable: 'Als Tabelle anzeigen',
      formats: 'Formate (letzte 90 Tage)',
      formatsIn: 'Eingegangen',
      formatsOut: 'Gespeichert als',
      failedFormats: 'Nicht lesbar',
      browsers: 'Browser (Aufrufe, 30 Tage)',
      errors: 'Fehler (letzte 30 Tage)',
      privacy:
        'Gezählt wird, was die App getan hat, nicht woran: keine Dateinamen, keine Bilder, keine Adressen. Bilder verlassen den Browser nie.',
      today: 'Bilder heute',
      d30: 'Bilder, 30 Tage',
      all: 'Bilder gesamt',
      since: 'seit',
      visits: 'Aufrufe, 30 Tage',
      visitsToday: 'heute',
      errors30: 'Fehler, 30 Tage',
      errorRate: 'aller Bilder',
      noErrors: 'alles lief glatt',
      saved: 'Eingespart, 30 Tage',
      savedNote: 'von {in} auf {out}',
      perImage: 'Ø {s} s pro Bild im Bulk-Modus',
      editor: 'Editor',
      bulk: 'Bulk',
      day: 'Tag',
      visitsShort: 'Aufrufe',
      errorsShort: 'Fehler',
      none: 'Noch nichts.',
      noneFailed: 'Alle Dateien konnten gelesen werden.',
      noErrorList: 'Keine Fehler protokolliert.',
      step_decode: 'Datei lesen',
      step_process: 'Verarbeiten',
      step_encode: 'Speichern',
      step_zip: 'ZIP erstellen',
      step_app: 'App',
      mode_editor: 'Editor',
      mode_bulk: 'Bulk',
      mode_app: 'App',
      disabled:
        'Die Statistik ist auf diesem Server ausgeschaltet. Eingeschaltet wird sie mit KNAUTSCH_STATS=on und einem Volume unter /data (siehe README, „Statistik“).',
      volatile:
        'Kein beschreibbarer Datenordner: Die Zahlen gehen beim Neustart des Containers verloren. Ein Volume unter /data einhängen, in das Benutzer 101 schreiben darf.',
      failed: 'Die Zahlen konnten nicht geladen werden.',
    },
  };

  var $ = function (id) {
    return document.getElementById(id);
  };
  var store = {
    get: function (key) {
      try {
        return localStorage.getItem(key);
      } catch (e) {
        return null;
      }
    },
    set: function (key, value) {
      try {
        localStorage.setItem(key, value);
      } catch (e) {}
    },
  };

  // Same key as the app, so the choice made there applies here too.
  var lang = store.get('knautsch-lang');
  if (lang !== 'de' && lang !== 'en') {
    lang = /^de\b/i.test(navigator.language || '') ? 'de' : 'en';
  }
  var dark = store.get('knautsch-stats-theme');
  dark = dark
    ? dark === 'dark'
    : matchMedia('(prefers-color-scheme: dark)').matches;
  var data = null;

  function t(key) {
    return texts[lang][key] || texts.en[key] || key;
  }
  function num(value, digits) {
    return new Intl.NumberFormat(lang, {
      maximumFractionDigits: digits || 0,
    }).format(value);
  }
  function bytes(value) {
    var units = ['B', 'kB', 'MB', 'GB', 'TB'];
    var i = 0;
    while (value >= 1000 && i < units.length - 1) {
      value /= 1000;
      i++;
    }
    return num(value, value < 10 && i > 0 ? 1 : 0) + ' ' + units[i];
  }
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
    return node;
  }
  function dayLabel(iso, long) {
    var date = new Date(iso + 'T12:00:00');
    return new Intl.DateTimeFormat(
      lang,
      long
        ? { weekday: 'short', day: 'numeric', month: 'long' }
        : { day: 'numeric', month: 'numeric' },
    ).format(date);
  }
  function timeLabel(seconds) {
    return new Intl.DateTimeFormat(lang, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(seconds * 1000));
  }

  function kpi(label, value, note, kind) {
    var box = el('div', 'stats-kpi' + (kind ? ' is-' + kind : ''));
    box.appendChild(el('p', 'stats-kpi-label', label));
    box.appendChild(el('p', 'stats-kpi-value', value));
    box.appendChild(el('p', 'stats-kpi-note', note || ' '));
    return box;
  }

  function renderKpis() {
    var box = clear($('kpis'));
    var totals = data.totals;
    var d30 = totals.d30;
    var split = function (x) {
      return (
        t('editor') +
        ' ' +
        num(x.editor) +
        ' · ' +
        t('bulk') +
        ' ' +
        num(x.bulk)
      );
    };
    box.appendChild(
      kpi(t('today'), num(totals.today.images), split(totals.today)),
    );
    box.appendChild(kpi(t('d30'), num(d30.images), split(d30)));
    box.appendChild(
      kpi(
        t('all'),
        num(totals.all.images),
        data.first
          ? t('since') +
              ' ' +
              new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(
                new Date(data.first * 1000),
              )
          : '',
        'quiet',
      ),
    );
    box.appendChild(
      kpi(
        t('visits'),
        num(d30.visits),
        t('visitsToday') + ' ' + num(totals.today.visits),
        'quiet',
      ),
    );
    var attempts = d30.images + d30.errors;
    box.appendChild(
      kpi(
        t('errors30'),
        num(d30.errors),
        d30.errors
          ? num((d30.errors / attempts) * 100, 1) + ' % ' + t('errorRate')
          : t('noErrors'),
        d30.errors ? 'bad' : 'quiet',
      ),
    );
    var saved = d30.inBytes ? (1 - d30.outBytes / d30.inBytes) * 100 : 0;
    var note = d30.inBytes
      ? t('savedNote')
          .replace('{in}', bytes(d30.inBytes))
          .replace('{out}', bytes(d30.outBytes))
      : '';
    box.appendChild(
      kpi(t('saved'), d30.inBytes ? num(saved) + ' %' : '–', note),
    );
  }

  /** Top of the scale: four equal steps of a round size. */
  function niceMax(value) {
    var rough = Math.max(value, 4) / 4;
    var pow = Math.pow(10, Math.floor(Math.log10(rough)));
    var steps = [1, 1.5, 2, 2.5, 5, 10];
    for (var i = 0; i < steps.length; i++) {
      if (steps[i] * pow >= rough && (steps[i] * pow) % 1 === 0)
        return steps[i] * pow * 4;
    }
    return 10 * pow * 4;
  }

  function showTip(target, day) {
    var tip = clear($('tip'));
    tip.appendChild(el('b', '', dayLabel(day.d, true)));
    [
      [t('editor'), day.editor],
      [t('bulk'), day.bulk],
      [t('visitsShort'), day.visits],
      [t('errorsShort'), day.errors],
    ].forEach(function (row) {
      var line = el('div');
      line.appendChild(el('span', '', row[0]));
      line.appendChild(el('span', '', num(row[1])));
      tip.appendChild(line);
    });
    tip.hidden = false;
    var rect = target.getBoundingClientRect();
    var left = rect.left + rect.width / 2 - tip.offsetWidth / 2;
    left = Math.max(8, Math.min(left, innerWidth - tip.offsetWidth - 8));
    var top = rect.top - tip.offsetHeight - 8;
    if (top < 8) top = rect.top + 24;
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }
  function hideTip() {
    $('tip').hidden = true;
  }

  function renderChart() {
    var legend = clear($('legend'));
    [
      ['editor', '--st-series-1'],
      ['bulk', '--st-series-2'],
    ].forEach(function (entry) {
      var item = el('li');
      var swatch = el('i');
      swatch.style.background = 'var(' + entry[1] + ')';
      item.appendChild(swatch);
      item.appendChild(document.createTextNode(t(entry[0])));
      legend.appendChild(item);
    });

    var chart = clear($('chart'));
    var max = 0;
    data.days.forEach(function (day) {
      max = Math.max(max, day.editor + day.bulk);
    });
    max = niceMax(max);
    for (var i = 0; i <= 4; i++) {
      var line = el('div', 'stats-gridline');
      line.style.bottom = i * 25 + '%';
      line.appendChild(el('span', '', num((max * i) / 4)));
      chart.appendChild(line);
    }
    var bars = el('div', 'stats-bars');
    data.days.forEach(function (day, index) {
      var column = el('button', 'stats-day');
      column.type = 'button';
      column.setAttribute(
        'aria-label',
        dayLabel(day.d, true) +
          ': ' +
          t('editor') +
          ' ' +
          day.editor +
          ', ' +
          t('bulk') +
          ' ' +
          day.bulk,
      );
      // Bulk on top of the editor; the gap between them comes from the layout.
      [
        ['bulk', '--st-series-2'],
        ['editor', '--st-series-1'],
      ].forEach(function (entry) {
        if (!day[entry[0]]) return;
        var segment = el('span', 'stats-seg');
        segment.style.height = (day[entry[0]] / max) * 100 + '%';
        segment.style.background = 'var(' + entry[1] + ')';
        column.appendChild(segment);
      });
      if ((data.days.length - 1 - index) % 5 === 0) {
        column.appendChild(el('span', 'stats-day-label', dayLabel(day.d)));
      }
      column.addEventListener('mouseenter', function () {
        showTip(column, day);
      });
      column.addEventListener('focus', function () {
        showTip(column, day);
      });
      column.addEventListener('mouseleave', hideTip);
      column.addEventListener('blur', hideTip);
      bars.appendChild(column);
    });
    chart.appendChild(bars);

    var table = clear($('dayTable'));
    var head = el('tr');
    [
      t('day'),
      t('editor'),
      t('bulk'),
      t('visitsShort'),
      t('errorsShort'),
    ].forEach(function (text) {
      head.appendChild(el('th', '', text));
    });
    table.appendChild(head);
    data.days
      .slice()
      .reverse()
      .forEach(function (day) {
        var row = el('tr');
        row.appendChild(el('td', '', dayLabel(day.d, true)));
        [day.editor, day.bulk, day.visits, day.errors].forEach(
          function (value) {
            row.appendChild(el('td', '', num(value)));
          },
        );
        table.appendChild(row);
      });
  }

  function renderRank(id, list, emptyText, kind) {
    var box = clear($(id));
    if (!list.length) {
      box.appendChild(el('p', 'stats-empty', emptyText));
      return;
    }
    var max = list[0][1];
    var grid = el('div', 'stats-rank' + (kind ? ' is-' + kind : ''));
    list.slice(0, 10).forEach(function (entry) {
      grid.appendChild(
        el(
          'span',
          '',
          /^[a-z0-9+.-]+$/.test(entry[0]) ? entry[0].toUpperCase() : entry[0],
        ),
      );
      var bar = el('span', 'stats-rank-bar');
      bar.style.width = (entry[1] / max) * 100 + '%';
      grid.appendChild(bar);
      grid.appendChild(el('span', 'stats-rank-count', num(entry[1])));
    });
    box.appendChild(grid);
  }

  function renderErrors() {
    var box = clear($('errors'));
    if (!data.errors.length) {
      var panel = el('div', 'stats-panel');
      panel.appendChild(el('p', 'stats-empty', t('noErrorList')));
      box.appendChild(panel);
      return;
    }
    data.errors.forEach(function (error) {
      var item = el('div', 'stats-error');
      var head = el('div', 'stats-error-head');
      head.appendChild(el('strong', '', timeLabel(error.t)));
      head.appendChild(
        el(
          'span',
          '',
          t('mode_' + error.mode) + ' · ' + t('step_' + error.step),
        ),
      );
      if (error.in && error.in !== 'other') {
        head.appendChild(
          el(
            'span',
            '',
            error.in.toUpperCase() +
              (error.inBytes ? ' (' + bytes(error.inBytes) + ')' : ''),
          ),
        );
      }
      head.appendChild(el('span', '', error.br || ''));
      item.appendChild(head);
      item.appendChild(el('pre', '', error.msg || ''));
      box.appendChild(item);
    });
  }

  function notice(text) {
    var box = $('notice');
    box.hidden = !text;
    box.textContent = text || '';
  }

  function render() {
    document.documentElement.lang = lang;
    document.documentElement.setAttribute(
      'data-theme',
      dark ? 'dark' : 'light',
    );
    document.title = 'Knautsch – ' + t('title');
    document.querySelectorAll('[data-t]').forEach(function (node) {
      node.textContent = t(node.getAttribute('data-t'));
    });
    document.querySelectorAll('[data-lang]').forEach(function (node) {
      node.setAttribute(
        'aria-pressed',
        String(node.getAttribute('data-lang') === lang),
      );
    });
    $('mode').textContent = dark ? t('light') : t('dark');
    $('sub').textContent =
      t('sub') +
      (data && data.generated
        ? ' · ' + t('updated') + ' ' + timeLabel(data.generated)
        : '');

    if (!data) return;
    if (data.failed) return notice(t('failed'));
    if (!data.enabled) {
      $('content').hidden = true;
      return notice(t('disabled'));
    }
    notice(data.persistent ? '' : t('volatile'));
    $('content').hidden = false;
    renderKpis();
    renderChart();
    renderRank('formatsIn', data.formatsIn, t('none'));
    renderRank('formatsOut', data.formatsOut, t('none'));
    renderRank('failedFormats', data.failedFormats, t('noneFailed'), 'bad');
    renderRank('browsers', data.browsers, t('none'));
    renderErrors();
  }

  function load() {
    fetch('/api/stats?tz=' + new Date().getTimezoneOffset(), {
      cache: 'no-store',
    })
      .then(function (response) {
        if (!response.ok) throw Error(String(response.status));
        return response.json();
      })
      .then(
        function (result) {
          data = result;
          render();
        },
        function () {
          // Keep showing the last figures if a refresh fails.
          if (!data || data.failed) data = { failed: true };
          render();
        },
      );
  }

  document.querySelectorAll('[data-lang]').forEach(function (node) {
    node.addEventListener('click', function () {
      lang = node.getAttribute('data-lang');
      store.set('knautsch-lang', lang);
      render();
    });
  });
  $('mode').addEventListener('click', function () {
    dark = !dark;
    store.set('knautsch-stats-theme', dark ? 'dark' : 'light');
    render();
  });
  addEventListener('scroll', hideTip, true);

  render();
  load();
  setInterval(load, 60000);
})();
