// Checks the German dictionary: no empty entries, and the patterns for texts
// with changing parts.
import test from 'node:test';
import assert from 'node:assert/strict';

import { exact, patterns } from '../src/client/i18n/de.ts';

const viaPattern = (text) => {
  for (const [pattern, replace] of patterns) {
    const match = text.match(pattern);
    if (match) return replace(match);
  }
  return undefined;
};

test('dictionary entries are complete', () => {
  for (const [english, german] of Object.entries(exact)) {
    assert.ok(english.trim() === english && english, `key "${english}"`);
    assert.ok(
      typeof german === 'string' && german.trim(),
      `value of "${english}"`,
    );
  }
});

test('patterns translate texts with changing parts', () => {
  assert.equal(
    viaPattern('Original Image (foto.jpg)'),
    'Originalbild (foto.jpg)',
  );
  assert.equal(viaPattern('Original Image'), 'Originalbild');
  assert.equal(
    viaPattern('4 of 5 done, 1 failed · 7.35 MB → 166 kB (−98%)'),
    '4 von 5 fertig, 1 fehlgeschlagen · 7.35 MB → 166 kB (−98%)',
  );
  assert.equal(viaPattern('0 of 3 done'), '0 von 3 fertig');
  assert.equal(viaPattern('Start (12)'), 'Start (12)');
  assert.equal(viaPattern('Download all (4) as ZIP'), 'Alle (4) als ZIP laden');
  assert.equal(viaPattern('Download foto.webp'), 'foto.webp herunterladen');
  assert.equal(
    viaPattern('Ignored 1 file that is not an image'),
    '1 Datei ignoriert, weil sie kein Bild ist',
  );
  assert.equal(
    viaPattern('Ignored 3 files that are not an image'),
    '3 Dateien ignoriert, weil sie keine Bilder sind',
  );
  assert.equal(
    viaPattern("Source decoding error: Error: Couldn't decode image"),
    'Fehler beim Dekodieren: Bild konnte nicht dekodiert werden',
  );
  assert.equal(
    viaPattern('Processing error: RangeError: out of memory'),
    'Fehler bei der Verarbeitung: RangeError: out of memory',
  );
  assert.equal(viaPattern('foto.jpg'), undefined);
});
