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

export type BulkResizeMode =
  'long-edge' | 'width' | 'height' | 'fit' | 'percent';

export interface BulkResizeSettings {
  enabled: boolean;
  mode: BulkResizeMode;
  /** Target for 'long-edge', in pixels. */
  size: number;
  /** Target for 'width' and 'fit', in pixels. */
  width: number;
  /** Target for 'height' and 'fit', in pixels. */
  height: number;
  /** Target for 'percent'. */
  percent: number;
  /** Whether images smaller than the target may be enlarged. */
  allowUpscale: boolean;
}

/**
 * The size an image gets with the given resize settings. The aspect ratio is
 * always kept.
 */
export function targetSize(
  sourceWidth: number,
  sourceHeight: number,
  settings: BulkResizeSettings,
): { width: number; height: number } {
  let scale = 1;

  switch (settings.mode) {
    case 'long-edge':
      scale = settings.size / Math.max(sourceWidth, sourceHeight);
      break;
    case 'width':
      scale = settings.width / sourceWidth;
      break;
    case 'height':
      scale = settings.height / sourceHeight;
      break;
    case 'fit':
      scale = Math.min(
        settings.width / sourceWidth,
        settings.height / sourceHeight,
      );
      break;
    case 'percent':
      scale = settings.percent / 100;
      break;
  }

  if (!Number.isFinite(scale) || scale <= 0) scale = 1;
  if (!settings.allowUpscale) scale = Math.min(scale, 1);

  return {
    width: Math.max(1, Math.round(sourceWidth * scale)),
    height: Math.max(1, Math.round(sourceHeight * scale)),
  };
}
