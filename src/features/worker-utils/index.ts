/**
 * Copyright 2020 Google Inc. All Rights Reserved.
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
export function initEmscriptenModule<T extends EmscriptenWasm.Module>(
  moduleFactory: EmscriptenWasm.ModuleFactory<T>,
): Promise<T> {
  return moduleFactory({
    // Just to be safe, don't automatically invoke any wasm functions
    noInitialRun: true,
  });
}

/**
 * Puts the picture on a white background. Returns the input untouched if
 * every pixel is opaque already.
 */
export function flattenOnWhite(image: ImageData): ImageData {
  const source = image.data;
  let transparent = false;
  for (let i = 3; i < source.length; i += 4) {
    if (source[i] !== 255) {
      transparent = true;
      break;
    }
  }
  if (!transparent) return image;

  const data = new Uint8ClampedArray(source.length);
  for (let i = 0; i < source.length; i += 4) {
    const alpha = source[i + 3];
    const white = 255 - alpha;
    data[i] = (source[i] * alpha + 255 * white) / 255;
    data[i + 1] = (source[i + 1] * alpha + 255 * white) / 255;
    data[i + 2] = (source[i + 2] * alpha + 255 * white) / 255;
    data[i + 3] = 255;
  }
  return new ImageData(data, image.width, image.height);
}

export function blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  return new Response(blob).arrayBuffer();
}
