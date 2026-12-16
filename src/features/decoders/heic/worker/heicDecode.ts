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
import { blobToArrayBuffer } from 'features/worker-utils';

interface HeifImage {
  get_width(): number;
  get_height(): number;
  display(
    target: { data: Uint8ClampedArray; width: number; height: number },
    callback: (result: unknown) => void,
  ): void;
  free(): void;
}

interface LibHeif {
  HeifDecoder: new () => { decode(data: Uint8Array): HeifImage[] };
}

let libheifReady: Promise<LibHeif>;

/**
 * Decodes HEIC/HEIF (the format of iPhone photos) with libheif. The library is
 * large, so it is only loaded when such a file turns up.
 */
export default async function decode(blob: Blob): Promise<ImageData> {
  if (!libheifReady) {
    libheifReady = import('libheif-js/libheif-wasm/libheif-bundle.mjs').then(
      (module) => module.default() as LibHeif,
    );
  }
  const [libheif, buffer] = await Promise.all([
    libheifReady,
    blobToArrayBuffer(blob),
  ]);

  const images = new libheif.HeifDecoder().decode(new Uint8Array(buffer));
  if (!images.length) throw new Error('No image found in the HEIC file');

  try {
    // The first image is the primary one. Bursts and live photos hold more.
    const image = images[0];
    const width = image.get_width();
    const height = image.get_height();
    const data = new Uint8ClampedArray(width * height * 4);

    await new Promise<void>((resolve, reject) => {
      image.display({ data, width, height }, (result) => {
        if (result) resolve();
        else reject(new Error('Decoding the HEIC image failed'));
      });
    });

    return new ImageData(data, width, height);
  } finally {
    for (const image of images) image.free();
  }
}
