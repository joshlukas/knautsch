// The TIFF writer, checked by reading its output back with UTIF.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import UTIF from 'utif2';

import { writeTiff } from '../src/features/encoders/tiff/shared/tiff-writer.ts';
import { flattenOnWhite } from '../src/features/worker-utils/index.ts';

const encode = (image, options) => writeTiff(image, options.compression);

function image(width, height, alpha) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = (i * 7) % 256;
    data[i * 4 + 1] = (i * 13) % 256;
    data[i * 4 + 2] = (i * 29) % 256;
    data[i * 4 + 3] = alpha ? (i * 3) % 256 : 255;
  }
  return { width, height, data };
}

function readBack(buffer) {
  const ifds = UTIF.decode(buffer);
  UTIF.decodeImage(buffer, ifds[0], ifds);
  return { ifd: ifds[0], rgba: UTIF.toRGBA8(ifds[0]) };
}

for (const compression of ['deflate', 'none']) {
  for (const alpha of [false, true]) {
    test(`TIFF ${compression}, ${alpha ? 'with' : 'without'} transparency`, async () => {
      const source = image(37, 23, alpha);
      const buffer = await encode(source, { compression });
      const { ifd, rgba } = readBack(buffer);

      assert.equal(ifd.width, 37);
      assert.equal(ifd.height, 23);
      assert.equal(ifd.t259[0], compression === 'deflate' ? 8 : 1);
      assert.equal(ifd.t277[0], alpha ? 4 : 3);
      assert.deepEqual(Array.from(rgba), Array.from(source.data));
    });
  }
}

test('TIFF without transparency is put on white', async () => {
  // Node has no ImageData; the writer only needs the three fields.
  globalThis.ImageData ??= class {
    constructor(data, width, height) {
      Object.assign(this, { data, width, height });
    }
  };
  const source = {
    width: 2,
    height: 1,
    // One fully transparent black pixel, one half-transparent red one.
    data: new Uint8ClampedArray([0, 0, 0, 0, 255, 0, 0, 128]),
  };
  const buffer = await writeTiff(flattenOnWhite(source), 'none');
  const { ifd, rgba } = readBack(buffer);
  assert.equal(ifd.t277[0], 3);
  assert.deepEqual(Array.from(rgba), [255, 255, 255, 255, 255, 127, 127, 255]);
});

test('Deflate makes a flat image much smaller', async () => {
  const flat = {
    width: 200,
    height: 200,
    data: new Uint8ClampedArray(200 * 200 * 4).fill(200),
  };
  const packed = await encode(flat, { compression: 'deflate' });
  const plain = await encode(flat, { compression: 'none' });
  assert.ok(plain.byteLength > 200 * 200 * 3);
  assert.ok(packed.byteLength < plain.byteLength / 20);
});
