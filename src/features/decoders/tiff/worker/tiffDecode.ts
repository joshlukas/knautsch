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
import * as UTIF from 'utif2';
import { blobToArrayBuffer } from 'features/worker-utils';

/**
 * Converts decoded CMYK samples to RGBA without colour management: the usual
 * approximation, good enough to view and convert the picture.
 */
function cmykToRgba(ifd: UTIF.IFD): Uint8Array {
  const width = ifd.width;
  const height = ifd.height;
  const data = ifd.data as Uint8Array;
  const samples = Number((ifd.t277 as number[] | undefined)?.[0] || 4);
  const bits = Number((ifd.t258 as number[] | undefined)?.[0] || 8);
  if (samples < 4 || (bits !== 8 && bits !== 16)) {
    throw new Error('Unsupported CMYK TIFF variant');
  }
  const bytesPerSample = bits / 8;
  const stride = samples * bytesPerSample;
  if (data.length < width * height * stride) {
    throw new Error('Unsupported CMYK TIFF variant');
  }
  // For 16 bits the more significant byte is enough. UTIF.js hands out
  // 16-bit samples as little-endian, whatever the byte order of the file.
  const high = bytesPerSample - 1;

  const out = new Uint8Array(width * height * 4);
  for (let i = 0, o = 0; o < out.length; i += stride, o += 4) {
    const c = data[i + high];
    const m = data[i + bytesPerSample + high];
    const y = data[i + 2 * bytesPerSample + high];
    const k = 255 - data[i + 3 * bytesPerSample + high];
    out[o] = ((255 - c) * k) / 255;
    out[o + 1] = ((255 - m) * k) / 255;
    out[o + 2] = ((255 - y) * k) / 255;
    out[o + 3] = 255;
  }
  return out;
}

/**
 * Decodes TIFF files with UTIF.js, which covers the common variants: strips
 * and tiles; no compression, LZW, Deflate, PackBits, JPEG and CCITT; RGB,
 * palette, grayscale, CMYK and YCbCr; 1 to 32 bits per sample.
 */
export default async function decode(blob: Blob): Promise<ImageData> {
  const buffer = await blobToArrayBuffer(blob);
  const ifds = UTIF.decode(buffer);

  // A file can hold several images (previews, pages). Take the largest.
  let best: UTIF.IFD | undefined;
  let bestArea = 0;
  for (const ifd of ifds) {
    const width = Number((ifd.t256 as number[] | undefined)?.[0] || 0);
    const height = Number((ifd.t257 as number[] | undefined)?.[0] || 0);
    if (width * height > bestArea) {
      best = ifd;
      bestArea = width * height;
    }
  }
  if (!best) throw new Error('No image found in the TIFF file');

  // The typings lack the third argument, which images with sub-directories need.
  (
    UTIF.decodeImage as (
      buffer: ArrayBuffer,
      ifd: UTIF.IFD,
      ifds: UTIF.IFD[],
    ) => void
  )(buffer, best, ifds);
  const photometric = Number((best.t262 as number[] | undefined)?.[0]);
  // UTIF.js needs an extra library for CMYK, so that case is handled here.
  const rgba = photometric === 5 ? cmykToRgba(best) : UTIF.toRGBA8(best);
  if (
    !best.width ||
    !best.height ||
    rgba.length !== best.width * best.height * 4
  ) {
    throw new Error('Unsupported TIFF variant');
  }

  return new ImageData(
    new Uint8ClampedArray(
      rgba.buffer as ArrayBuffer,
      rgba.byteOffset,
      rgba.length,
    ),
    best.width,
    best.height,
  );
}
