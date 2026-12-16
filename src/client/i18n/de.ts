/**
 * Copyright 2026 The Knautsch Authors.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * German. Keys are the English texts exactly as the components render them.
 * Names of codecs, algorithms and colour models stay as they are.
 */
import type { Pattern } from '.';

export const exact: { [english: string]: string } = {
  // Start page
  Drop: 'Ablegen',
  OR: 'ODER',
  Paste: 'Einfügen',
  'Many images?': 'Viele Bilder?',
  'Bulk compress': 'Stapelverarbeitung',
  Or: 'Oder',
  'try one': 'probiere eines',
  'of these:': 'dieser Bilder:',
  Install: 'Installieren',
  Privacy: 'Datenschutz',
  Licenses: 'Lizenzen',
  'Source on Github': 'Quellcode auf GitHub',
  Small: 'Klein',
  Simple: 'Einfach',
  Secure: 'Sicher',
  'Smaller images mean faster load times. Knautsch can reduce file size and maintain high quality.':
    'Kleinere Bilder laden schneller. Knautsch verringert die Dateigröße und erhält dabei die Qualität.',
  'Open your image, inspect the differences, then save instantly. Feeling adventurous? Adjust the settings for even smaller files.':
    'Bild öffnen, Unterschiede prüfen, sofort speichern. Lust auf mehr? Mit den Einstellungen werden die Dateien noch kleiner.',
  'Worried about privacy? Images never leave your device since Knautsch does all the work locally.':
    'Sorge um den Datenschutz? Die Bilder verlassen das Gerät nie, denn Knautsch arbeitet vollständig lokal.',
  'Large photo': 'Großes Foto',
  Artwork: 'Illustration',
  'Device screen': 'Bildschirmfoto',
  'SVG icon': 'SVG-Symbol',
  'silhouette of a large 1.4 megabyte image shrunk into a smaller 80 kilobyte image':
    'Umriss eines großen Bildes mit 1,4 Megabyte, verkleinert auf 80 Kilobyte',
  'grid of multiple shrunk images displaying various options':
    'Raster aus mehreren verkleinerten Bildern mit verschiedenen Einstellungen',
  "silhouette of a cloud with a 'no' symbol on top":
    'Umriss einer Wolke mit einem Verbotssymbol darüber',
  'Initialization error: This site requires JavaScript, which is disabled in your browser.':
    'Fehler beim Start: Diese Seite benötigt JavaScript, das in deinem Browser deaktiviert ist.',

  // Messages
  'Failed to load app': 'Die Anwendung konnte nicht geladen werden',
  "Couldn't fetch demo image": 'Das Beispielbild konnte nicht geladen werden',
  'No permission to access clipboard':
    'Kein Zugriff auf die Zwischenablage erlaubt',
  'No image found in the clipboard': 'Kein Bild in der Zwischenablage gefunden',
  'Ready to work offline': 'Bereit für die Arbeit ohne Internet',
  'Update available': 'Aktualisierung verfügbar',
  dismiss: 'schließen',
  reload: 'neu laden',

  // Editor
  Back: 'Zurück',
  Edit: 'Bearbeiten',
  Resize: 'Größe ändern',
  Compress: 'Komprimieren',
  'Loading…': 'Wird geladen …',
  Download: 'Herunterladen',
  Rotate: 'Drehen',
  'Toggle smoothing': 'Glättung umschalten',
  'Toggle background': 'Hintergrund umschalten',

  // Resize
  'Preset:': 'Vorgabe:',
  Custom: 'Eigene',
  'Width:': 'Breite:',
  'Height:': 'Höhe:',
  'Maintain aspect ratio': 'Seitenverhältnis beibehalten',
  'Fit method:': 'Einpassen:',
  Stretch: 'Strecken',
  Contain: 'Einpassen',

  // Codec options, shared
  'Quality:': 'Qualität:',
  'Effort:': 'Aufwand:',
  None: 'Keine',

  'Keep transparency': 'Transparenz erhalten',
  'No image found in the HEIC file':
    'In der HEIC-Datei wurde kein Bild gefunden',
  'Decoding the HEIC image failed':
    'Das HEIC-Bild konnte nicht dekodiert werden',
  'The Photoshop file contains no flattened picture':
    'Die Photoshop-Datei enthält kein zusammengerechnetes Bild',
  'Only Photoshop files with 8 bits per channel are supported':
    'Es werden nur Photoshop-Dateien mit 8 Bit pro Kanal unterstützt',

  // TIFF
  'Compression:': 'Kompression:',
  'Deflate (smaller)': 'Deflate (kleiner)',
  'None (most compatible)': 'Keine (am kompatibelsten)',
  'No image found in the TIFF file':
    'In der TIFF-Datei wurde kein Bild gefunden',
  'Unsupported TIFF variant': 'Diese TIFF-Variante wird nicht unterstützt',
  'Unsupported CMYK TIFF variant':
    'Diese CMYK-TIFF-Variante wird nicht unterstützt',
  'The image is too large for a TIFF file (4 GB limit)':
    'Das Bild ist zu groß für eine TIFF-Datei (Grenze 4 GB)',

  // Bulk mode
  Bulk: 'Stapelverarbeitung',
  'Resize and recompress many images with the same settings.':
    'Viele Bilder mit denselben Einstellungen verkleinern und neu komprimieren.',
  'Drop images here': 'Bilder hier ablegen',
  or: 'oder',
  'choose images': 'Bilder auswählen',
  'a folder': 'einen Ordner',
  'Everything is processed in your browser. Nothing is uploaded.':
    'Alles wird in deinem Browser verarbeitet. Nichts wird hochgeladen.',
  File: 'Datei',
  Dimensions: 'Maße',
  Original: 'Original',
  Result: 'Ergebnis',
  Waiting: 'Wartet',
  Failed: 'Fehlgeschlagen',
  kept: 'behalten',
  "Couldn't decode image": 'Bild konnte nicht dekodiert werden',
  'The result was not smaller, so the original was kept':
    'Das Ergebnis war nicht kleiner, daher wurde das Original behalten',
  'Remove from list': 'Aus der Liste entfernen',
  'Add images': 'Bilder hinzufügen',
  'Add folder': 'Ordner hinzufügen',
  Clear: 'Leeren',
  Cancel: 'Abbrechen',
  'Creating ZIP…': 'ZIP wird erstellt …',
  'Download all as ZIP': 'Alle als ZIP laden',
  Output: 'Ausgabe',
  'Keep original if not smaller': 'Original behalten, wenn nicht kleiner',
  'Rotate:': 'Drehen:',
  'No rotation': 'Nicht drehen',
  '90° clockwise': '90° im Uhrzeigersinn',
  '90° counter-clockwise': '90° gegen den Uhrzeigersinn',
  'Mode:': 'Modus:',
  'Longest side': 'Längste Seite',
  Width: 'Breite',
  Height: 'Höhe',
  'Fit within box': 'In Rahmen einpassen',
  Percentage: 'Prozent',
  'Pixels:': 'Pixel:',
  'Percent:': 'Prozent:',
  'Enlarge smaller images': 'Kleinere Bilder vergrößern',
};

const errorKinds: { [english: string]: string } = {
  'Source decoding': 'Fehler beim Dekodieren',
  Preprocessing: 'Fehler bei der Vorverarbeitung',
  Processing: 'Fehler bei der Verarbeitung',
};

/** Translates the inner message of an error, as far as it is known. */
function errorDetail(detail: string): string {
  const message = detail.replace(/^Error: /, '');
  return Object.prototype.hasOwnProperty.call(exact, message)
    ? exact[message]
    : detail;
}

export const patterns: Pattern[] = [
  [
    /^Original Image(?: \(([\s\S]*)\))?$/,
    (m) => (m[1] === undefined ? 'Originalbild' : `Originalbild (${m[1]})`),
  ],
  [
    /^(\d+) of (\d+) done(?:, (\d+) failed)?([\s\S]*)$/,
    (m) =>
      `${m[1]} von ${m[2]} fertig` +
      (m[3] ? `, ${m[3]} fehlgeschlagen` : '') +
      m[4],
  ],
  [/^Start \((\d+)\)$/, (m) => `Start (${m[1]})`],
  [/^Download all \((\d+)\) as ZIP$/, (m) => `Alle (${m[1]}) als ZIP laden`],
  [/^Download ([\s\S]+)$/, (m) => `${m[1]} herunterladen`],
  [
    /^Ignored (\d+) files? that (?:is|are) not an image$/,
    (m) =>
      m[1] === '1'
        ? '1 Datei ignoriert, weil sie kein Bild ist'
        : `${m[1]} Dateien ignoriert, weil sie keine Bilder sind`,
  ],
  [
    /^Couldn't create ZIP: ([\s\S]*)$/,
    (m) => `ZIP konnte nicht erstellt werden: ${m[1]}`,
  ],
  [
    /^(Source decoding|Preprocessing|Processing) error: ([\s\S]*)$/,
    (m) => `${errorKinds[m[1]]}: ${errorDetail(m[2])}`,
  ],
];
