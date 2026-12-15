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
import {
  EncoderState,
  EncoderType,
  ProcessorState,
  defaultProcessorState,
  encoderMap,
} from '../feature-meta';

import type { BulkResizeMode, BulkResizeSettings } from './target-size';

export type { BulkResizeMode, BulkResizeSettings };
export { targetSize } from './target-size';

export interface BulkSettings {
  resize: BulkResizeSettings;
  quantize: ProcessorState['quantize'];
  encoderState: EncoderState;
  /**
   * Keep the source file if it has the output format already and the result
   * isn't smaller.
   */
  keepSmallerOriginal: boolean;
}

export const resizeModeLabels: { [mode in BulkResizeMode]: string } = {
  'long-edge': 'Longest side',
  width: 'Width',
  height: 'Height',
  fit: 'Fit within box',
  percent: 'Percentage',
};

export const defaultBulkSettings: BulkSettings = {
  resize: {
    enabled: false,
    mode: 'long-edge',
    size: 1920,
    width: 1920,
    height: 1080,
    percent: 50,
    allowUpscale: false,
  },
  quantize: defaultProcessorState.quantize,
  encoderState: {
    type: 'mozJPEG',
    options: encoderMap.mozJPEG.meta.defaultOptions,
  },
  keepSmallerOriginal: true,
};

const storageKey = 'bulkSettings';

function isEncoderState(value: any): value is EncoderState {
  return (
    !!value &&
    typeof value.type === 'string' &&
    Object.prototype.hasOwnProperty.call(encoderMap, value.type) &&
    !!value.options &&
    typeof value.options === 'object'
  );
}

function positiveNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

/** Builds valid settings from untrusted JSON, falling back to defaults. */
function sanitizeSettings(raw: any): BulkSettings {
  const defaults = defaultBulkSettings;
  if (!raw || typeof raw !== 'object') return defaults;

  const resize = raw.resize || {};
  const quantize = raw.quantize || {};

  return {
    resize: {
      enabled: resize.enabled === true,
      mode: Object.prototype.hasOwnProperty.call(resizeModeLabels, resize.mode)
        ? resize.mode
        : defaults.resize.mode,
      size: positiveNumber(resize.size, defaults.resize.size),
      width: positiveNumber(resize.width, defaults.resize.width),
      height: positiveNumber(resize.height, defaults.resize.height),
      percent: positiveNumber(resize.percent, defaults.resize.percent),
      allowUpscale: resize.allowUpscale === true,
    },
    quantize: {
      ...defaults.quantize,
      ...(typeof quantize === 'object' ? quantize : {}),
      enabled: quantize.enabled === true,
    },
    encoderState: isEncoderState(raw.encoderState)
      ? ({
          type: raw.encoderState.type,
          // Fill in options that didn't exist when the settings were saved.
          options: {
            ...encoderMap[raw.encoderState.type as EncoderType].meta
              .defaultOptions,
            ...raw.encoderState.options,
          },
        } as EncoderState)
      : defaults.encoderState,
    keepSmallerOriginal: raw.keepSmallerOriginal !== false,
  };
}

export function loadSettings(): BulkSettings {
  try {
    return sanitizeSettings(JSON.parse(localStorage.getItem(storageKey)!));
  } catch (err) {
    return defaultBulkSettings;
  }
}

export function saveSettings(settings: BulkSettings): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(settings));
  } catch (err) {
    // Storage may be unavailable or full. Not fatal.
  }
}

/**
 * Settings saved in the single-image editor ("Save side settings"), if any.
 * The right side wins, as that's the side most people tune.
 */
export function loadEditorSettings(
  current: BulkSettings,
): BulkSettings | undefined {
  for (const key of ['rightSideSettings', 'leftSideSettings']) {
    try {
      const saved = JSON.parse(localStorage.getItem(key)!);
      const latest = saved && saved.latestSettings;
      if (!latest || !isEncoderState(latest.encoderState)) continue;

      const quantize = latest.processorState && latest.processorState.quantize;

      return sanitizeSettings({
        ...current,
        encoderState: latest.encoderState,
        quantize: quantize || current.quantize,
      });
    } catch (err) {
      // Try the other side.
    }
  }
  return undefined;
}
