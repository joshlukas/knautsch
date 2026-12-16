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
import { EncodeOptions } from '../shared/meta';
import type WorkerBridge from 'client/lazy-app/worker-bridge';
import { h, Component } from 'preact';
import { inputFieldChecked, preventDefault } from 'client/lazy-app/util';
import * as style from 'client/lazy-app/Compress/Options/style.css';
import Select from 'client/lazy-app/Compress/Options/Select';
import Checkbox from 'client/lazy-app/Compress/Options/Checkbox';

export function encode(
  signal: AbortSignal,
  workerBridge: WorkerBridge,
  imageData: ImageData,
  options: EncodeOptions,
) {
  return workerBridge.tiffEncode(signal, imageData, options);
}

type Props = {
  options: EncodeOptions;
  onChange(newOptions: EncodeOptions): void;
};

export class Options extends Component<Props, {}> {
  onChange = (event: Event) => {
    const form = (event.currentTarget as HTMLElement).closest(
      'form',
    ) as HTMLFormElement;
    this.props.onChange({
      compression: (form.compression as HTMLSelectElement)
        .value as EncodeOptions['compression'],
      keepTransparency: inputFieldChecked(form.keepTransparency, true),
    });
  };

  render({ options }: Props) {
    return (
      <form class={style.optionsSection} onSubmit={preventDefault}>
        <label class={style.optionToggle}>
          Keep transparency
          <Checkbox
            name="keepTransparency"
            checked={options.keepTransparency !== false}
            onChange={this.onChange}
          />
        </label>
        <label class={style.optionTextFirst}>
          Compression:
          <Select
            name="compression"
            value={options.compression}
            onChange={this.onChange}
          >
            <option value="deflate">Deflate (smaller)</option>
            <option value="none">None (most compatible)</option>
          </Select>
        </label>
      </form>
    );
  }
}
