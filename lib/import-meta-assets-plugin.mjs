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
import { promises as fsp } from 'fs';
import { basename, dirname, resolve as resolvePath } from 'path';
import MagicString from 'magic-string';

// Matches `new URL('some/file.ext', import.meta.url)` with a literal path.
const assetUrlRe =
  /new\s+URL\(\s*(['"])([^'"\n]+)\1\s*,\s*import\.meta\.url\s*\)/g;

/**
 * Emits files referenced as `new URL('./file', import.meta.url)` (the pattern
 * Emscripten and wasm-bindgen use to locate their .wasm binaries) as assets
 * and rewrites the first argument to the final asset URL.
 *
 * The second argument is kept on purpose: this build resolves asset URLs to
 * root-relative paths, which are only valid together with a base URL.
 */
export default function importMetaAssetsPlugin() {
  return {
    name: 'import-meta-assets',
    async transform(code, id) {
      if (!code.includes('import.meta.url')) return null;
      if (id.startsWith('\0') || !/\.[cm]?[jt]sx?$/.test(id)) return null;

      const ms = new MagicString(code);
      let changed = false;

      for (const match of code.matchAll(assetUrlRe)) {
        const [fullMatch, quote, relativePath] = match;
        if (/^([a-z][a-z0-9+.-]*:|\/)/i.test(relativePath)) continue;

        const assetPath = resolvePath(dirname(id), relativePath);
        // Script references (e.g. worker entry points) are handled elsewhere.
        if (/\.[cm]?js$/.test(assetPath)) continue;

        const source = await fsp.readFile(assetPath).catch(() => undefined);
        // Not a real file (e.g. the pattern quoted in a comment): leave as is.
        if (!source) continue;
        this.addWatchFile(assetPath);

        const ref = this.emitFile({
          type: 'asset',
          name: basename(assetPath),
          source,
        });
        const argStart = match.index + fullMatch.indexOf(quote);
        const argEnd = argStart + relativePath.length + 2;
        ms.overwrite(argStart, argEnd, `import.meta.ROLLUP_FILE_URL_${ref}`);
        changed = true;
      }

      if (!changed) return null;
      return { code: ms.toString(), map: ms.generateMap({ hires: true }) };
    },
  };
}
