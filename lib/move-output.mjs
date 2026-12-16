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
// Move .tmp/build/static to docs/
import fs from 'fs';
import path from 'path';

fs.rmSync('build', { recursive: true, force: true });
fs.renameSync(path.join('.tmp', 'build', 'static'), 'build');

// Ship the licence texts with the app, as plain text files under /licenses/.
const licenseDir = path.join('build', 'licenses');
fs.mkdirSync(licenseDir, { recursive: true });
for (const file of ['LICENSE', 'NOTICE', 'THIRD-PARTY-NOTICES.md']) {
  fs.copyFileSync(
    file,
    path.join(licenseDir, file.replace(/\.md$/, '') + '.txt'),
  );
}
// The HEIC decoder comes from npm, with its own licence (LGPL).
fs.copyFileSync(
  path.join('node_modules', 'libheif-js', 'libheif-wasm', 'LICENSE'),
  path.join(licenseDir, 'libheif.txt'),
);
for (const codec of fs.readdirSync('codecs')) {
  const license = path.join('codecs', codec, 'LICENSE.codec.md');
  if (fs.existsSync(license)) {
    fs.copyFileSync(license, path.join(licenseDir, `${codec}.txt`));
  }
}
