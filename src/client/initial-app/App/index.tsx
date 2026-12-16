import type { FileDropEvent } from 'file-drop-element';
import type SnackBarElement from 'shared/custom-els/snack-bar';
import type { SnackOptions } from 'shared/custom-els/snack-bar';

import { h, Component } from 'preact';

import { linkRef } from 'shared/prerendered-app/util';
import * as style from './style.css';
import 'add-css:./style.css';
import 'file-drop-element';
import 'shared/custom-els/snack-bar';
import Intro from 'shared/prerendered-app/Intro';
import 'shared/custom-els/loading-spinner';
import { Lang, getLang, languages, setLang } from 'client/i18n';

const ROUTE_EDITOR = '/editor';
const ROUTE_BULK = '/bulk';

type View = 'intro' | 'editor' | 'bulk';

function viewForPath(pathname: string): View {
  if (pathname === ROUTE_EDITOR) return 'editor';
  if (pathname === ROUTE_BULK) return 'bulk';
  return 'intro';
}

const compressPromise = import('client/lazy-app/Compress');
const bulkPromise = import('client/lazy-app/Bulk');
const swBridgePromise = import('client/lazy-app/sw-bridge');

function back() {
  window.history.back();
}

interface Props {}

interface State {
  awaitingShareTarget: boolean;
  file?: File;
  /** The latest batch of files for the bulk view. */
  bulkFiles: File[];
  view: View;
  lang: Lang;
  Compress?: typeof import('client/lazy-app/Compress').default;
  Bulk?: typeof import('client/lazy-app/Bulk').default;
}

export default class App extends Component<Props, State> {
  state: State = {
    awaitingShareTarget: new URL(location.href).searchParams.has(
      'share-target',
    ),
    view: 'intro',
    lang: getLang(),
    file: undefined,
    bulkFiles: [],
    Compress: undefined,
    Bulk: undefined,
  };

  snackbar?: SnackBarElement;

  constructor() {
    super();

    compressPromise
      .then((module) => {
        this.setState({ Compress: module.default });
      })
      .catch(() => {
        this.showSnack('Failed to load app');
      });

    bulkPromise
      .then((module) => {
        this.setState({ Bulk: module.default });
      })
      .catch(() => {
        this.showSnack('Failed to load app');
      });

    swBridgePromise.then(async ({ offliner, getSharedImage }) => {
      offliner(this.showSnack);
      if (!this.state.awaitingShareTarget) return;
      const file = await getSharedImage();
      // Remove the ?share-target from the URL
      history.replaceState('', '', '/');
      this.openEditor();
      this.setState({ file, awaitingShareTarget: false });
    });

    // Since iOS 10, Apple tries to prevent disabling pinch-zoom. This is great in theory, but
    // really breaks things on Squoosh, as you can easily end up zooming the UI when you mean to
    // zoom the image. Once you've done this, it's really difficult to undo. Anyway, this seems to
    // prevent it.
    document.body.addEventListener('gesturestart', (event: any) => {
      event.preventDefault();
    });

    window.addEventListener('popstate', this.onPopState);
  }

  private onFileDrop = ({ files }: FileDropEvent) => {
    if (!files || files.length === 0) return;
    // In the bulk view every drop adds to the list. Elsewhere, several files
    // at once open the bulk view, and a single file opens the editor.
    if (this.state.view === 'bulk' || files.length > 1) {
      this.openBulk(Array.from(files));
      return;
    }
    const file = files[0];
    this.openEditor();
    this.setState({ file });
  };

  private onIntroPickFile = (file: File) => {
    this.openEditor();
    this.setState({ file });
  };

  private onIntroPickFiles = (files: File[]) => {
    this.openBulk(files);
  };

  private onIntroBulk = () => {
    this.openBulk([]);
  };

  private showSnack = (
    message: string,
    options: SnackOptions = {},
  ): Promise<string> => {
    if (!this.snackbar) throw Error('Snackbar missing');
    return this.snackbar.showSnackbar(message, options);
  };

  private onLangClick = (event: Event) => {
    const lang = (event.currentTarget as HTMLButtonElement).value as Lang;
    setLang(lang);
    this.setState({ lang });
  };

  private onPopState = () => {
    this.setState({ view: viewForPath(location.pathname) });
  };

  private openView(view: 'editor' | 'bulk') {
    if (this.state.view === view) return;
    // Change path, but preserve query string.
    const url = new URL(location.href);
    url.pathname = view === 'editor' ? ROUTE_EDITOR : ROUTE_BULK;
    // Going from one view straight to the other shouldn't stack up history
    // entries, so "back" always returns to the start page.
    if (this.state.view === 'intro') {
      history.pushState(null, '', url.href);
    } else {
      history.replaceState(null, '', url.href);
    }
    this.setState({ view });
  }

  private openEditor = () => {
    this.openView('editor');
  };

  private openBulk = (files: File[]) => {
    this.openView('bulk');
    this.setState({ bulkFiles: files });
  };

  render(
    {}: Props,
    { file, bulkFiles, view, lang, Compress, Bulk, awaitingShareTarget }: State,
  ) {
    const showSpinner =
      awaitingShareTarget ||
      (view === 'editor' && !Compress) ||
      (view === 'bulk' && !Bulk);

    return (
      <div class={style.app}>
        <file-drop onfiledrop={this.onFileDrop} class={style.drop} multiple>
          {showSpinner ? (
            <loading-spinner class={style.appLoader} />
          ) : view === 'editor' ? (
            Compress && (
              <Compress file={file!} showSnack={this.showSnack} onBack={back} />
            )
          ) : view === 'bulk' ? (
            Bulk && (
              <Bulk
                files={bulkFiles}
                showSnack={this.showSnack}
                onBack={back}
              />
            )
          ) : (
            <Intro
              onFile={this.onIntroPickFile}
              onFiles={this.onIntroPickFiles}
              onBulk={this.onIntroBulk}
              showSnack={this.showSnack}
            />
          )}
          {view === 'intro' && !showSpinner && (
            <div class={style.langSwitch} data-i18n-skip>
              {languages.map(({ id, label, name }) => (
                <button
                  class={id === lang ? style.langActive : style.langButton}
                  value={id}
                  title={name}
                  aria-pressed={id === lang}
                  onClick={this.onLangClick}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <snack-bar ref={linkRef(this, 'snackbar')} />
        </file-drop>
      </div>
    );
  }
}
