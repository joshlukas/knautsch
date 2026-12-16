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
import { h, Component } from 'preact';

import * as style from './style.css';
import 'add-css:./style.css';
import * as optStyle from '../Compress/Options/style.css';
import 'add-css:../Compress/Options/style.css';
import 'shared/custom-els/loading-spinner';
import type SnackBarElement from 'shared/custom-els/snack-bar';
import { linkRef } from 'shared/prerendered-app/util';
import {
  EncoderOptions,
  EncoderState,
  EncoderType,
  ProcessorOptions,
  encoderMap,
} from '../feature-meta';
import { decodeImage, processSvg, compressImage } from '../image-pipeline';
import type { SourceImage } from '../Compress';
import { supportedEncoderMapP } from '../Compress/Options';
import Expander from '../Compress/Options/Expander';
import Toggle from '../Compress/Options/Toggle';
import Select from '../Compress/Options/Select';
import Checkbox from '../Compress/Options/Checkbox';
import prettyBytes from '../Compress/Results/pretty-bytes';
import { Options as QuantOptionsComponent } from 'features/processors/quantize/client';
import { resize } from 'features/processors/resize/client';
import type { Options as ResizeOptions } from 'features/processors/resize/shared/meta';
import WorkerBridge from '../worker-bridge';
import { drawableToImageData } from '../util/canvas';
import { DownloadIcon, RemoveIcon } from '../icons';
import { createZip } from './zip';
import {
  BulkResizeMode,
  BulkResizeSettings,
  BulkSettings,
  loadEditorSettings,
  loadSettings,
  resizeModeLabels,
  saveSettings,
  targetSize,
} from './settings';

type ItemStatus = 'queued' | 'working' | 'done' | 'error';

interface Item {
  id: number;
  file: File;
  /** Path of the source file, including folders if a folder was added. */
  path: string;
  status: ItemStatus;
  result?: File;
  downloadUrl?: string;
  /** True if the source file was kept because the result wasn't smaller. */
  keptOriginal?: boolean;
  sourceWidth?: number;
  sourceHeight?: number;
  width?: number;
  height?: number;
  error?: string;
}

interface Props {
  /** Files to add. Each new array is treated as a new batch. */
  files: File[];
  showSnack: SnackBarElement['showSnackbar'];
  onBack: () => void;
}

interface State {
  items: Item[];
  settings: BulkSettings;
  running: boolean;
  zipping: boolean;
  supportedEncoderMap?: Partial<typeof encoderMap>;
  hasEditorSettings: boolean;
}

interface ProcessResult {
  file: File;
  keptOriginal: boolean;
  sourceWidth: number;
  sourceHeight: number;
  width: number;
  height: number;
}

const imageExtensionRe =
  /\.(jpe?g|jfif|png|apng|gif|webp|avif|jxl|wp2|qoi|bmp|svg|tiff?|ico|heic|heif)$/i;

function looksLikeImage(file: File): boolean {
  return file.type.startsWith('image/') || imageExtensionRe.test(file.name);
}

/** How many images are processed in parallel. Encoders use threads themselves. */
const concurrency = Math.max(
  1,
  Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2)),
);

async function processFile(
  signal: AbortSignal,
  file: File,
  settings: BulkSettings,
  workerBridge: WorkerBridge,
): Promise<ProcessResult> {
  let vectorImage: HTMLImageElement | undefined;
  let decoded: ImageData;

  // Same special case as in the editor: SVGs are drawn rather than decoded,
  // and resized as vectors.
  if (file.type.startsWith('image/svg+xml')) {
    vectorImage = await processSvg(signal, file);
    decoded = drawableToImageData(vectorImage);
  } else {
    decoded = await decodeImage(signal, file, workerBridge);
  }

  let data = decoded;

  if (settings.resize.enabled) {
    const { width, height } = targetSize(
      decoded.width,
      decoded.height,
      settings.resize,
    );

    if (width !== decoded.width || height !== decoded.height) {
      const source: SourceImage = {
        file,
        decoded,
        preprocessed: decoded,
        vectorImage,
      };
      const options: ResizeOptions = vectorImage
        ? { width, height, method: 'vector', fitMethod: 'stretch' }
        : {
            width,
            height,
            method: 'lanczos3',
            fitMethod: 'stretch',
            premultiply: true,
            linearRGB: true,
          };
      data = await resize(signal, source, options, workerBridge);
    }
  }

  if (settings.quantize.enabled) {
    data = await workerBridge.quantize(signal, data, settings.quantize);
  }

  const encoded = await compressImage(
    signal,
    data,
    settings.encoderState,
    file.name,
    workerBridge,
  );

  const sameFormat =
    file.type === encoderMap[settings.encoderState.type].meta.mimeType;
  const sameSize =
    data.width === decoded.width && data.height === decoded.height;
  const keptOriginal =
    settings.keepSmallerOriginal &&
    sameFormat &&
    sameSize &&
    encoded.size >= file.size;

  return {
    file: keptOriginal ? file : encoded,
    keptOriginal,
    sourceWidth: decoded.width,
    sourceHeight: decoded.height,
    width: data.width,
    height: data.height,
  };
}

function formatBytes(bytes: number): string {
  const { value, unit } = prettyBytes(bytes);
  return `${value} ${unit}`;
}

function percentChange(before: number, after: number): string {
  if (before === 0) return '';
  const change = Math.round((after / before - 1) * 100);
  if (change === 0) return '±0%';
  return change > 0 ? `+${change}%` : `−${-change}%`;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser time to start the download before the URL goes away.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

const originalDocumentTitle = document.title;

export default class Bulk extends Component<Props, State> {
  state: State = {
    items: [],
    settings: loadSettings(),
    running: false,
    zipping: false,
    supportedEncoderMap: undefined,
    hasEditorSettings: false,
  };

  private nextId = 1;
  /** Non-image files among the files the view was opened with. */
  private initiallyIgnored = 0;
  private abortController?: AbortController;
  private fileInput?: HTMLInputElement;
  private folderInput?: HTMLInputElement;

  constructor(props: Props) {
    super(props);
    this.state.items = this.itemsFromFiles(props.files);
    this.initiallyIgnored = props.files.length - this.state.items.length;
    this.state.hasEditorSettings = !!loadEditorSettings(this.state.settings);

    supportedEncoderMapP.then((supportedEncoderMap) => {
      this.setState({ supportedEncoderMap });
    });

    import('../sw-bridge').then(({ mainAppLoaded }) => mainAppLoaded());
  }

  componentDidMount(): void {
    document.title = `Bulk - ${originalDocumentTitle}`;
    // Folder selection isn't in the DOM typings.
    if (this.folderInput) this.folderInput.setAttribute('webkitdirectory', '');
    this.reportIgnored(this.initiallyIgnored);
  }

  componentWillReceiveProps(nextProps: Props): void {
    if (nextProps.files !== this.props.files) this.addFiles(nextProps.files);
  }

  componentWillUnmount(): void {
    document.title = originalDocumentTitle;
    if (this.abortController) this.abortController.abort();
    for (const item of this.state.items) {
      if (item.downloadUrl) URL.revokeObjectURL(item.downloadUrl);
    }
  }

  private itemsFromFiles(files: File[]): Item[] {
    return files.filter(looksLikeImage).map((file) => ({
      id: this.nextId++,
      file,
      path: file.webkitRelativePath || file.name,
      status: 'queued' as ItemStatus,
    }));
  }

  private reportIgnored(ignored: number): void {
    if (ignored <= 0) return;
    this.props.showSnack(
      `Ignored ${ignored} ${
        ignored === 1 ? 'file that is' : 'files that are'
      } not an image`,
      { timeout: 4000, actions: ['dismiss'] },
    );
  }

  private addFiles(files: File[]): void {
    const newItems = this.itemsFromFiles(files);
    const ignored = files.length - newItems.length;

    this.reportIgnored(ignored);
    if (newItems.length === 0) return;
    this.setState((state) => ({ items: [...state.items, ...newItems] }));
  }

  private patchItem(id: number, patch: Partial<Item>): void {
    this.setState((state) => ({
      items: state.items.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  }

  /** Changing the settings invalidates everything that's been encoded. */
  private updateSettings(settings: BulkSettings): void {
    if (this.state.running) return;
    saveSettings(settings);
    this.setState((state) => ({
      settings,
      items: state.items.map((item) => {
        if (item.status === 'queued') return item;
        if (item.downloadUrl) URL.revokeObjectURL(item.downloadUrl);
        return {
          id: item.id,
          file: item.file,
          path: item.path,
          status: 'queued' as ItemStatus,
          sourceWidth: item.sourceWidth,
          sourceHeight: item.sourceHeight,
        };
      }),
    }));
  }

  private updateResize(patch: Partial<BulkResizeSettings>): void {
    const { settings } = this.state;
    this.updateSettings({
      ...settings,
      resize: { ...settings.resize, ...patch },
    });
  }

  private onStartClick = async () => {
    if (this.state.running) return;

    const controller = new AbortController();
    const { signal } = controller;
    const settings = this.state.settings;
    this.abortController = controller;

    // Failed files get another go.
    await new Promise<void>((resolve) => {
      this.setState(
        (state) => ({
          running: true,
          items: state.items.map((item) =>
            item.status === 'error'
              ? { ...item, status: 'queued' as ItemStatus, error: undefined }
              : item,
          ),
        }),
        resolve,
      );
    });

    const claimed = new Set<number>();

    const runWorker = async () => {
      const workerBridge = new WorkerBridge();

      while (!signal.aborted) {
        // Read from state each time, so files added mid-run are picked up.
        const item = this.state.items.find(
          (item) => item.status === 'queued' && !claimed.has(item.id),
        );
        if (!item) return;
        claimed.add(item.id);
        this.patchItem(item.id, { status: 'working' });

        try {
          const result = await processFile(
            signal,
            item.file,
            settings,
            workerBridge,
          );
          if (signal.aborted) return;
          this.patchItem(item.id, {
            status: 'done',
            result: result.file,
            downloadUrl: URL.createObjectURL(result.file),
            keptOriginal: result.keptOriginal,
            sourceWidth: result.sourceWidth,
            sourceHeight: result.sourceHeight,
            width: result.width,
            height: result.height,
          });
        } catch (err) {
          if (signal.aborted) return;
          this.patchItem(item.id, {
            status: 'error',
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    };

    await Promise.all(Array.from({ length: concurrency }, runWorker));

    // Whatever was in flight when the run was cancelled goes back in the queue.
    this.setState((state) => ({
      running: false,
      items: state.items.map((item) =>
        item.status === 'working'
          ? { ...item, status: 'queued' as ItemStatus }
          : item,
      ),
    }));
    if (this.abortController === controller) this.abortController = undefined;
  };

  private onCancelClick = () => {
    if (this.abortController) this.abortController.abort();
  };

  private onDownloadAllClick = async () => {
    const done = this.state.items.filter((item) => item.result);
    if (done.length === 0 || this.state.zipping) return;

    this.setState({ zipping: true });
    try {
      const zip = await createZip(
        done.map((item) => {
          const slash = item.path.lastIndexOf('/');
          const folder = slash === -1 ? '' : item.path.slice(0, slash + 1);
          return {
            name: folder + item.result!.name,
            data: item.result!,
            lastModified: new Date(),
          };
        }),
      );
      triggerDownload(zip, 'knautsch-bulk.zip');
    } catch (err) {
      this.props.showSnack(
        `Couldn't create ZIP: ${err instanceof Error ? err.message : err}`,
        { actions: ['dismiss'] },
      );
    } finally {
      this.setState({ zipping: false });
    }
  };

  private onClearClick = () => {
    if (this.state.running) return;
    for (const item of this.state.items) {
      if (item.downloadUrl) URL.revokeObjectURL(item.downloadUrl);
    }
    this.setState({ items: [] });
  };

  private onRemoveClick = (id: number) => {
    this.setState((state) => ({
      items: state.items.filter((item) => {
        if (item.id !== id || item.status === 'working') return true;
        if (item.downloadUrl) URL.revokeObjectURL(item.downloadUrl);
        return false;
      }),
    }));
  };

  private onAddImagesClick = () => this.fileInput!.click();
  private onAddFolderClick = () => this.folderInput!.click();

  private onFileInputChange = (event: Event) => {
    const input = event.currentTarget as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    input.value = '';
    if (files.length) this.addFiles(files);
  };

  private onResizeEnabledChange = (event: Event) => {
    const el = event.currentTarget as HTMLInputElement;
    this.updateResize({ enabled: el.checked });
  };

  private onResizeModeChange = (event: Event) => {
    const el = event.currentTarget as HTMLSelectElement;
    this.updateResize({ mode: el.value as BulkResizeMode });
  };

  private onResizeNumberInput = (event: Event) => {
    const el = event.currentTarget as HTMLInputElement;
    const value = Number(el.value);
    // Half-typed values aren't applied, they'd throw away finished work.
    if (!Number.isFinite(value) || value <= 0) return;
    const name = el.name as 'size' | 'width' | 'height' | 'percent';
    this.updateResize({
      [name]: name === 'percent' ? value : Math.round(value),
    });
  };

  private onAllowUpscaleChange = (event: Event) => {
    const el = event.currentTarget as HTMLInputElement;
    this.updateResize({ allowUpscale: el.checked });
  };

  private onQuantizeEnabledChange = (event: Event) => {
    const el = event.currentTarget as HTMLInputElement;
    const { settings } = this.state;
    this.updateSettings({
      ...settings,
      quantize: { ...settings.quantize, enabled: el.checked },
    });
  };

  private onQuantizeOptionsChange = (opts: ProcessorOptions['quantize']) => {
    const { settings } = this.state;
    this.updateSettings({
      ...settings,
      quantize: { ...settings.quantize, ...opts },
    });
  };

  private onEncoderTypeChange = (event: Event) => {
    const el = event.currentTarget as HTMLSelectElement;
    const type = el.value as EncoderType;
    this.updateSettings({
      ...this.state.settings,
      encoderState: {
        type,
        options: encoderMap[type].meta.defaultOptions,
      } as EncoderState,
    });
  };

  private onEncoderOptionsChange = (options: EncoderOptions) => {
    const { settings } = this.state;
    this.updateSettings({
      ...settings,
      encoderState: { ...settings.encoderState, options } as EncoderState,
    });
  };

  private onKeepSmallerOriginalChange = (event: Event) => {
    const el = event.currentTarget as HTMLInputElement;
    this.updateSettings({
      ...this.state.settings,
      keepSmallerOriginal: el.checked,
    });
  };

  private onUseEditorSettingsClick = () => {
    const settings = loadEditorSettings(this.state.settings);
    if (!settings) {
      this.props.showSnack('No saved editor settings found', {
        timeout: 3000,
        actions: ['dismiss'],
      });
      return;
    }
    this.updateSettings(settings);
    this.props.showSnack('Editor settings applied', {
      timeout: 2000,
      actions: ['dismiss'],
    });
  };

  private renderResizeFields(resize: BulkResizeSettings) {
    const numberField = (
      label: string,
      name: 'size' | 'width' | 'height' | 'percent',
    ) => (
      <label class={optStyle.optionTextFirst}>
        {label}
        <input
          class={optStyle.textField}
          type="number"
          name={name}
          min="1"
          step={name === 'percent' ? 'any' : '1'}
          value={resize[name]}
          onInput={this.onResizeNumberInput}
        />
      </label>
    );

    return (
      <div>
        <label class={optStyle.optionTextFirst}>
          Mode:
          <Select value={resize.mode} onChange={this.onResizeModeChange}>
            {Object.entries(resizeModeLabels).map(([mode, label]) => (
              <option value={mode}>{label}</option>
            ))}
          </Select>
        </label>
        {resize.mode === 'long-edge' && numberField('Pixels:', 'size')}
        {(resize.mode === 'width' || resize.mode === 'fit') &&
          numberField('Width:', 'width')}
        {(resize.mode === 'height' || resize.mode === 'fit') &&
          numberField('Height:', 'height')}
        {resize.mode === 'percent' && numberField('Percent:', 'percent')}
        <label class={optStyle.optionToggle}>
          Enlarge smaller images
          <Checkbox
            name="allowUpscale"
            checked={resize.allowUpscale}
            onChange={this.onAllowUpscaleChange}
          />
        </label>
      </div>
    );
  }

  private renderSettings() {
    const { settings, supportedEncoderMap, running, hasEditorSettings } =
      this.state;
    const { encoderState } = settings;
    const encoder = encoderMap[encoderState.type];
    const EncoderOptionComponent =
      'Options' in encoder ? (encoder.Options as any) : undefined;

    return (
      <div
        class={`${style.settings} ${running ? style.settingsLocked : ''}`}
        aria-disabled={running}
      >
        <div class={`${optStyle.optionsScroller} ${style.settingsScroller}`}>
          <h3 class={optStyle.optionsTitle}>Edit</h3>
          <label class={optStyle.sectionEnabler}>
            Resize
            <Toggle
              name="resize.enable"
              checked={settings.resize.enabled}
              onChange={this.onResizeEnabledChange}
            />
          </label>
          <Expander>
            {settings.resize.enabled
              ? this.renderResizeFields(settings.resize)
              : null}
          </Expander>

          <label class={optStyle.sectionEnabler}>
            Reduce palette
            <Toggle
              name="quantize.enable"
              checked={settings.quantize.enabled}
              onChange={this.onQuantizeEnabledChange}
            />
          </label>
          <Expander>
            {settings.quantize.enabled ? (
              <QuantOptionsComponent
                options={settings.quantize}
                onChange={this.onQuantizeOptionsChange}
              />
            ) : null}
          </Expander>

          <h3 class={optStyle.optionsTitle}>Compress</h3>
          <section
            class={`${optStyle.optionOneCell} ${optStyle.optionsSection}`}
          >
            {supportedEncoderMap ? (
              <Select
                value={encoderState.type}
                onChange={this.onEncoderTypeChange}
                large
              >
                {Object.entries(supportedEncoderMap).map(([type, encoder]) => (
                  <option value={type}>{encoder!.meta.label}</option>
                ))}
              </Select>
            ) : (
              <Select large>
                <option>Loading…</option>
              </Select>
            )}
          </section>
          <Expander>
            {EncoderOptionComponent && (
              <EncoderOptionComponent
                options={encoderState.options}
                onChange={this.onEncoderOptionsChange}
              />
            )}
          </Expander>

          <h3 class={optStyle.optionsTitle}>Output</h3>
          <div class={optStyle.optionsSection}>
            <label class={optStyle.optionToggle}>
              Keep original if not smaller
              <Checkbox
                name="keepSmallerOriginal"
                checked={settings.keepSmallerOriginal}
                onChange={this.onKeepSmallerOriginalChange}
              />
            </label>
            {hasEditorSettings && (
              <div class={optStyle.optionOneCell}>
                <button
                  class={style.secondaryButton}
                  onClick={this.onUseEditorSettingsClick}
                  title="Applies the settings stored with “Save side settings” in the editor"
                >
                  Use saved editor settings
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  private renderItem(item: Item) {
    const { settings, running } = this.state;
    let dimensions = '';
    if (item.sourceWidth && item.sourceHeight) {
      dimensions = `${item.sourceWidth}×${item.sourceHeight}`;
      const target =
        item.width && item.height
          ? { width: item.width, height: item.height }
          : settings.resize.enabled
            ? targetSize(item.sourceWidth, item.sourceHeight, settings.resize)
            : undefined;
      if (
        target &&
        (target.width !== item.sourceWidth ||
          target.height !== item.sourceHeight)
      ) {
        dimensions += ` → ${target.width}×${target.height}`;
      }
    }

    return (
      <li class={style.item} key={item.id}>
        <div class={style.itemName} title={item.path} data-i18n-skip>
          {item.path}
        </div>
        <div class={style.itemDimensions}>{dimensions}</div>
        <div class={style.itemSize}>{formatBytes(item.file.size)}</div>
        <div class={style.itemResult}>
          {item.status === 'queued' && <span class={style.muted}>Waiting</span>}
          {item.status === 'working' && (
            <loading-spinner class={style.itemSpinner} />
          )}
          {item.status === 'error' && (
            <span class={style.error} title={item.error}>
              {item.error || 'Failed'}
            </span>
          )}
          {item.status === 'done' && item.result && (
            <span>
              {formatBytes(item.result.size)}{' '}
              <span
                class={
                  item.result.size > item.file.size
                    ? style.changeWorse
                    : style.changeBetter
                }
                title={
                  item.keptOriginal
                    ? 'The result was not smaller, so the original was kept'
                    : ''
                }
              >
                {item.keptOriginal
                  ? 'kept'
                  : percentChange(item.file.size, item.result.size)}
              </span>
            </span>
          )}
        </div>
        <div class={style.itemActions}>
          {item.status === 'done' && item.result && (
            <a
              class={style.iconButton}
              href={item.downloadUrl}
              download={item.result.name}
              title={`Download ${item.result.name}`}
            >
              <DownloadIcon />
            </a>
          )}
          <button
            class={style.iconButton}
            title="Remove from list"
            disabled={item.status === 'working'}
            onClick={() => this.onRemoveClick(item.id)}
          >
            <RemoveIcon />
          </button>
        </div>
      </li>
    );
  }

  render({ onBack }: Props, { items, running, zipping }: State) {
    const done = items.filter((item) => item.status === 'done' && item.result);
    const failed = items.filter((item) => item.status === 'error');
    const pending = items.filter(
      (item) => item.status === 'queued' || item.status === 'working',
    );
    const sizeBefore = done.reduce((sum, item) => sum + item.file.size, 0);
    const sizeAfter = done.reduce((sum, item) => sum + item.result!.size, 0);
    const startable = pending.length + failed.length;

    return (
      <div class={style.bulk}>
        <input
          class={style.hide}
          ref={linkRef(this, 'fileInput')}
          type="file"
          accept="image/*,.avif,.jxl,.wp2,.qoi"
          multiple
          onChange={this.onFileInputChange}
        />
        <input
          class={style.hide}
          ref={linkRef(this, 'folderInput')}
          type="file"
          multiple
          onChange={this.onFileInputChange}
        />

        <header class={style.header}>
          <button class={style.back} onClick={onBack}>
            <svg viewBox="0 0 61 53.3">
              <title>Back</title>
              <path
                class={style.backBlob}
                d="M0 25.6c-.5-7.1 4.1-14.5 10-19.1S23.4.1 32.2 0c8.8 0 19 1.6 24.4 8s5.6 17.8 1.7 27a29.7 29.7 0 01-20.5 18c-8.4 1.5-17.3-2.6-24.5-8S.5 32.6.1 25.6z"
              />
              <path
                class={style.backX}
                d="M41.6 17.1l-2-2.1-8.3 8.2-8.2-8.2-2 2 8.2 8.3-8.3 8.2 2.1 2 8.2-8.1 8.3 8.2 2-2-8.2-8.3z"
              />
            </svg>
          </button>
          <div class={style.headerText}>
            <h1 class={style.title}>Bulk</h1>
            <p class={style.summary} aria-live="polite">
              {items.length === 0
                ? 'Resize and recompress many images with the same settings.'
                : `${done.length} of ${items.length} done` +
                  (failed.length ? `, ${failed.length} failed` : '') +
                  (done.length
                    ? ` · ${formatBytes(sizeBefore)} → ${formatBytes(
                        sizeAfter,
                      )} (${percentChange(sizeBefore, sizeAfter)})`
                    : '')}
            </p>
          </div>
        </header>

        <main class={style.main}>
          {items.length === 0 ? (
            <div class={style.empty}>
              <p class={style.emptyTitle}>Drop images here</p>
              <p>
                or{' '}
                <button
                  class={style.linkButton}
                  onClick={this.onAddImagesClick}
                >
                  choose images
                </button>{' '}
                or{' '}
                <button
                  class={style.linkButton}
                  onClick={this.onAddFolderClick}
                >
                  a folder
                </button>
                .
              </p>
              <p class={style.muted}>
                Everything is processed in your browser. Nothing is uploaded.
              </p>
            </div>
          ) : (
            <ul class={style.items}>
              <li class={style.itemsHead} aria-hidden="true">
                <div>File</div>
                <div class={style.itemDimensions}>Dimensions</div>
                <div class={style.itemSize}>Original</div>
                <div class={style.itemResult}>Result</div>
                <div />
              </li>
              {items.map((item) => this.renderItem(item))}
            </ul>
          )}
        </main>

        {this.renderSettings()}

        <footer class={style.actions}>
          <button class={style.secondaryButton} onClick={this.onAddImagesClick}>
            Add images
          </button>
          <button class={style.secondaryButton} onClick={this.onAddFolderClick}>
            Add folder
          </button>
          <button
            class={style.secondaryButton}
            onClick={this.onClearClick}
            disabled={running || items.length === 0}
          >
            Clear
          </button>
          <span class={style.actionsSpacer} />
          {running ? (
            <button class={style.primaryButton} onClick={this.onCancelClick}>
              Cancel
            </button>
          ) : (
            <button
              class={style.primaryButton}
              onClick={this.onStartClick}
              disabled={startable === 0}
            >
              {startable ? `Start (${startable})` : 'Start'}
            </button>
          )}
          <button
            class={style.downloadButton}
            onClick={this.onDownloadAllClick}
            disabled={done.length === 0 || zipping}
          >
            {zipping
              ? 'Creating ZIP…'
              : done.length
                ? `Download all (${done.length}) as ZIP`
                : 'Download all as ZIP'}
          </button>
        </footer>
      </div>
    );
  }
}
