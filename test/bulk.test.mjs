// Unit tests for the framework-free parts of the bulk mode.
// Node runs the TypeScript sources directly (type stripping).
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  crc32,
  createZip,
  sanitizeEntryName,
  uniqueName,
} from '../src/client/lazy-app/Bulk/zip.ts';
import { targetSize } from '../src/client/lazy-app/Bulk/target-size.ts';

const resize = (patch) => ({
  enabled: true,
  mode: 'long-edge',
  size: 1920,
  width: 1920,
  height: 1080,
  percent: 50,
  allowUpscale: false,
  ...patch,
});

test('targetSize: longest side, landscape and portrait', () => {
  assert.deepEqual(targetSize(4000, 3000, resize({ size: 2000 })), {
    width: 2000,
    height: 1500,
  });
  assert.deepEqual(targetSize(3000, 4000, resize({ size: 2000 })), {
    width: 1500,
    height: 2000,
  });
});

test('targetSize: never enlarges unless allowed', () => {
  assert.deepEqual(targetSize(800, 600, resize({ size: 2000 })), {
    width: 800,
    height: 600,
  });
  assert.deepEqual(
    targetSize(800, 600, resize({ size: 1600, allowUpscale: true })),
    { width: 1600, height: 1200 },
  );
});

test('targetSize: width, height, fit and percent modes', () => {
  assert.deepEqual(
    targetSize(4000, 3000, resize({ mode: 'width', width: 1000 })),
    { width: 1000, height: 750 },
  );
  assert.deepEqual(
    targetSize(4000, 3000, resize({ mode: 'height', height: 600 })),
    { width: 800, height: 600 },
  );
  assert.deepEqual(
    targetSize(4000, 1000, resize({ mode: 'fit', width: 1920, height: 1080 })),
    { width: 1920, height: 480 },
  );
  assert.deepEqual(
    targetSize(1000, 4000, resize({ mode: 'fit', width: 1920, height: 1080 })),
    { width: 270, height: 1080 },
  );
  assert.deepEqual(
    targetSize(4000, 3000, resize({ mode: 'percent', percent: 25 })),
    { width: 1000, height: 750 },
  );
});

test('targetSize: degenerate input keeps at least one pixel', () => {
  assert.deepEqual(targetSize(5000, 3, resize({ size: 100 })), {
    width: 100,
    height: 1,
  });
  assert.deepEqual(targetSize(100, 100, resize({ size: 0 })), {
    width: 100,
    height: 100,
  });
  assert.deepEqual(targetSize(100, 100, resize({ size: NaN })), {
    width: 100,
    height: 100,
  });
});

test('crc32 matches the reference check value', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array(0)), 0);
});

test('sanitizeEntryName removes path traversal and absolute paths', () => {
  assert.equal(sanitizeEntryName('../../etc/passwd'), 'etc/passwd');
  assert.equal(sanitizeEntryName('/abs/./photo.jpg'), 'abs/photo.jpg');
  assert.equal(sanitizeEntryName('C:\\dir\\..\\photo.jpg'), 'C:/dir/photo.jpg');
  assert.equal(sanitizeEntryName('..'), 'file');
});

test('uniqueName numbers duplicates, ignoring case', () => {
  const used = new Set();
  assert.equal(uniqueName('a/photo.jpg', used), 'a/photo.jpg');
  assert.equal(uniqueName('a/PHOTO.jpg', used), 'a/PHOTO (2).jpg');
  assert.equal(uniqueName('a/photo.jpg', used), 'a/photo (3).jpg');
  assert.equal(uniqueName('a.b/readme', used), 'a.b/readme');
  assert.equal(uniqueName('a.b/readme', used), 'a.b/readme (2)');
});

/** Reads a ZIP back using only the central directory, like unzip does. */
function readZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = bytes.length - 22;
  assert.equal(view.getUint32(eocd, true), 0x06054b50, 'end record');
  const count = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true);
  let pos = view.getUint32(eocd + 16, true);
  assert.equal(pos + centralSize, eocd, 'central directory ends at end record');

  const decoder = new TextDecoder();
  const entries = [];
  for (let i = 0; i < count; i++) {
    assert.equal(view.getUint32(pos, true), 0x02014b50, 'central header');
    const crc = view.getUint32(pos + 16, true);
    const size = view.getUint32(pos + 24, true);
    const nameLength = view.getUint16(pos + 28, true);
    const localOffset = view.getUint32(pos + 42, true);
    const name = decoder.decode(
      bytes.subarray(pos + 46, pos + 46 + nameLength),
    );

    assert.equal(view.getUint32(localOffset, true), 0x04034b50, 'local header');
    const localNameLength = view.getUint16(localOffset + 26, true);
    const dataStart = localOffset + 30 + localNameLength;
    const data = bytes.subarray(dataStart, dataStart + size);
    assert.equal(crc32(data), crc, `crc of ${name}`);

    entries.push({ name, data });
    pos += 46 + nameLength;
  }
  return entries;
}

test('createZip writes a readable archive', async () => {
  const big = new Uint8Array(100_000).map((_, i) => (i * 31) % 256);
  const zip = await createZip([
    { name: 'fotos/Übersicht.webp', data: new Blob([big]) },
    { name: 'fotos/Übersicht.webp', data: new Blob(['second']) },
    { name: '../outside.jpg', data: new Blob([]) },
  ]);
  assert.equal(zip.type, 'application/zip');

  const entries = readZip(new Uint8Array(await zip.arrayBuffer()));
  assert.deepEqual(
    entries.map((entry) => entry.name),
    ['fotos/Übersicht.webp', 'fotos/Übersicht (2).webp', 'outside.jpg'],
  );
  assert.deepEqual(entries[0].data, big);
  assert.equal(new TextDecoder().decode(entries[1].data), 'second');
  assert.equal(entries[2].data.length, 0);
});

test('createZip rejects more entries than the format allows', async () => {
  const entries = Array.from({ length: 65536 }, (_, i) => ({
    name: `${i}.jpg`,
    data: new Blob([]),
  }));
  await assert.rejects(createZip(entries), /at most 65535/);
});
