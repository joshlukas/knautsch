// The TIFF writer, checked by reading its output back with UTIF.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import UTIF from 'utif2';

import encode from '../src/features/encoders/tiff/worker/tiffEncode.ts';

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
