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

let agPsdReady: Promise<typeof import('ag-psd')>;

/** Loads the library on first use; it is not needed for any other format. */
function loadAgPsd() {
  if (!agPsdReady) {
    agPsdReady = import('ag-psd').then((agPsd) => {
      // ag-psd wants a canvas to create pixel buffers. In a worker there is
      // none, and plain ImageData is all that is needed here.
      agPsd.initializeCanvas(
        () => {
          throw new Error('No canvas in a worker');
        },
        (width, height) => new ImageData(width, height),
      );
      return agPsd;
    });
  }
  return agPsdReady;
}

/**
 * Reads the flattened picture of a Photoshop file (PSD/PSB). Photoshop stores
 * it when "Maximize compatibility" is on, which is the default.
 */
export default async function decode(blob: Blob): Promise<ImageData> {
  const [{ readPsd }, buffer] = await Promise.all([
    loadAgPsd(),
    blobToArrayBuffer(blob),
  ]);
  const psd = readPsd(buffer, {
    skipLayerImageData: true,
    skipThumbnail: true,
    useImageData: true,
  });

  const image = psd.imageData;
  if (!image || !image.width || !image.height) {
    throw new Error('The Photoshop file contains no flattened picture');
  }
  if (!(image.data instanceof Uint8ClampedArray)) {
    throw new Error(
      'Only Photoshop files with 8 bits per channel are supported',
    );
  }
  return new ImageData(
    new Uint8ClampedArray(image.data),
    image.width,
    image.height,
  );
}
