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
 * A small baseline TIFF writer: 8 bits per channel, RGB or RGB with
 * unassociated alpha, one strip, optionally Deflate-compressed with
 * horizontal differencing. Written for this project; no library involved.
 */

const Tag = {
  ImageWidth: 256,
  ImageLength: 257,
  BitsPerSample: 258,
  Compression: 259,
  Photometric: 262,
  StripOffsets: 273,
  Orientation: 274,
  SamplesPerPixel: 277,
  RowsPerStrip: 278,
  StripByteCounts: 279,
  XResolution: 282,
  YResolution: 283,
  PlanarConfiguration: 284,
  ResolutionUnit: 296,
  Predictor: 317,
  ExtraSamples: 338,
} as const;

const SHORT = 3;
const LONG = 4;
const RATIONAL = 5;

/** What the writer needs of an ImageData. */
export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Alpha is only stored if some pixel is not fully opaque. */
function hasTransparency(rgba: Uint8ClampedArray): boolean {
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i] !== 255) return true;
  }
  return false;
}

/** Interleaved samples, with horizontal differencing if asked for. */
function packPixels(
  data: Pixels,
  samples: 3 | 4,
  predictor: boolean,
): Uint8Array<ArrayBuffer> {
  const { width, height } = data;
  const rgba = data.data;
  const out = new Uint8Array(width * height * samples);
  for (let y = 0; y < height; y++) {
    let src = y * width * 4;
    let dst = y * width * samples;
    for (let x = 0; x < width; x++) {
      for (let s = 0; s < samples; s++) {
        const value = rgba[src + s];
        out[dst + s] =
          predictor && x > 0 ? (value - rgba[src + s - 4]) & 0xff : value;
      }
      src += 4;
      dst += samples;
    }
  }
  return out;
}

async function deflate(
  bytes: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  // 'deflate' is the zlib format, which is what TIFF compression 8 holds.
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function writeTiff(
  data: Pixels,
  compression: 'deflate' | 'none',
): Promise<ArrayBuffer> {
  const { width, height } = data;
  const samples = hasTransparency(data.data) ? 4 : 3;
  const compress =
    compression === 'deflate' && typeof CompressionStream === 'function';

  let pixels = packPixels(data, samples, compress);
  if (compress) pixels = await deflate(pixels);

  // Layout: header, pixel data, values that don't fit into a tag, directory.
  const pixelOffset = 8;
  const pad = (offset: number) => offset + (offset % 2);
  const bitsOffset = pad(pixelOffset + pixels.length);
  const resolutionOffset = bitsOffset + samples * 2;

  const entries: [tag: number, type: number, count: number, value: number][] = [
    [Tag.ImageWidth, LONG, 1, width],
    [Tag.ImageLength, LONG, 1, height],
    [Tag.BitsPerSample, SHORT, samples, bitsOffset],
    [Tag.Compression, SHORT, 1, compress ? 8 : 1],
    [Tag.Photometric, SHORT, 1, 2],
    [Tag.StripOffsets, LONG, 1, pixelOffset],
    [Tag.Orientation, SHORT, 1, 1],
    [Tag.SamplesPerPixel, SHORT, 1, samples],
    [Tag.RowsPerStrip, LONG, 1, height],
    [Tag.StripByteCounts, LONG, 1, pixels.length],
    [Tag.XResolution, RATIONAL, 1, resolutionOffset],
    [Tag.YResolution, RATIONAL, 1, resolutionOffset + 8],
    [Tag.PlanarConfiguration, SHORT, 1, 1],
    [Tag.ResolutionUnit, SHORT, 1, 2],
  ];
  if (compress) entries.push([Tag.Predictor, SHORT, 1, 2]);
  // 2 = unassociated alpha, i.e. colours are not premultiplied.
  if (samples === 4) entries.push([Tag.ExtraSamples, SHORT, 1, 2]);
  entries.sort((a, b) => a[0] - b[0]);

  const directoryOffset = resolutionOffset + 16;
  const totalSize = directoryOffset + 2 + entries.length * 12 + 4;
  if (totalSize > 0xffffffff) {
    throw new Error('The image is too large for a TIFF file (4 GB limit)');
  }

  const file = new Uint8Array(totalSize);
  const view = new DataView(file.buffer);

  // Header: little-endian, version 42, offset of the directory.
  file[0] = file[1] = 0x49;
  view.setUint16(2, 42, true);
  view.setUint32(4, directoryOffset, true);

  file.set(pixels, pixelOffset);

  for (let s = 0; s < samples; s++) view.setUint16(bitsOffset + s * 2, 8, true);
  // 72 dpi, horizontally and vertically.
  for (const offset of [resolutionOffset, resolutionOffset + 8]) {
    view.setUint32(offset, 72, true);
    view.setUint32(offset + 4, 1, true);
  }

  view.setUint16(directoryOffset, entries.length, true);
  entries.forEach(([tag, type, count, value], index) => {
    const offset = directoryOffset + 2 + index * 12;
    view.setUint16(offset, tag, true);
    view.setUint16(offset + 2, type, true);
    view.setUint32(offset + 4, count, true);
    // A single SHORT sits left-aligned in the value field.
    if (type === SHORT && count === 1) view.setUint16(offset + 8, value, true);
    else view.setUint32(offset + 8, value, true);
  });
  // Offset of the next directory: none.
  view.setUint32(directoryOffset + 2 + entries.length * 12, 0, true);

  return file.buffer;
}
