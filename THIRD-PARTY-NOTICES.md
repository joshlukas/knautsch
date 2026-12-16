# Third-party software in Knautsch

Knautsch itself is licensed under the Apache License 2.0 (`LICENSE`, `NOTICE`).
It ships the following third-party components, compiled to WebAssembly or
bundled as JavaScript. The WebAssembly modules were compiled for Knautsch from
the listed upstream versions with Emscripten 3.1.57 or, for the Rust modules,
current Rust and wasm-pack 0.15 (workflow `.github/workflows/codecs.yml`). All
build scripts are in `codecs/`.

In a running instance the license texts that are part of this repository are
available under `/licenses/` (for example `/licenses/mozjpeg.txt`).

## Image codecs and processors (WebAssembly)

| Component                                                                                                | Version                                                                                   | Used for                    | License                                                                                          |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------ |
| [MozJPEG](https://github.com/mozilla/mozjpeg)                                                            | 4.1.5                                                                                     | Writing JPEG                | IJG, BSD-3-Clause, zlib — `mozjpeg.txt`                                                          |
| [OxiPNG](https://github.com/shssoichiro/oxipng)                                                          | 10.2.1                                                                                    | Writing PNG                 | MIT — `oxipng.txt`                                                                               |
| [resize](https://github.com/PistonDevelopers/resize)                                                     | 0.8.9                                                                                     | Resizing                    | MIT — `resize.txt`                                                                               |
| [libwebp](https://github.com/webmproject/libwebp)                                                        | 1.6.0                                                                                     | Reading WebP                | BSD-3-Clause — `webp.txt`                                                                        |
| [libavif](https://github.com/AOMediaCodec/libavif)                                                       | 1.4.2                                                                                     | Reading AVIF                | BSD-2-Clause — `avif.txt`                                                                        |
| [libaom](https://aomedia.googlesource.com/aom/)                                                          | 3.15.3                                                                                    | AV1 decoder used by libavif | BSD-2-Clause, AOM Patent License 1.0 — `avif.txt`                                                |
| [libjxl](https://github.com/libjxl/libjxl)                                                               | 0.13.0, with its bundled Highway, Brotli and skcms                                        | Reading JPEG XL             | BSD-3-Clause (Highway: Apache-2.0 or BSD-3-Clause, Brotli: MIT, skcms: BSD-3-Clause) — `jxl.txt` |
| [QOI](https://github.com/phoboslab/qoi)                                                                  | commit ffb2d2c                                                                            | Reading QOI                 | MIT — `qoi.txt`                                                                                  |
| [libheif](https://github.com/strukturag/libheif) with [libde265](https://github.com/strukturag/libde265) | 1.23.7, as built by [libheif-js](https://github.com/catdad-experiments/libheif-js) 1.23.7 | Reading HEIC/HEIF           | **LGPL-3.0-or-later** — `libheif.txt`                                                            |

### Note on libheif (LGPL)

libheif and libde265 are licensed under the GNU Lesser General Public License,
version 3 or later. They are not mixed into the application code: the decoder
is a separate file (`c/libheif-bundle-*.js`, WebAssembly included) that is only
loaded when a HEIC/HEIF file is opened, and it can be replaced by another build
of the same library. Knautsch uses the unmodified build published as the npm
package `libheif-js`; the source code is available from the projects linked
above. The license text is shipped as `/licenses/libheif.txt`.

HEIC pictures are compressed with HEVC (H.265), a format covered by patents in
some countries. Whether using a decoder needs a patent license is a question
for whoever operates an instance.

The WebP, AVIF and JPEG XL decoders are only loaded in browsers that cannot
show these formats themselves. The module that rotates images and the TIFF
writer are part of Knautsch.

## JavaScript libraries bundled into the app

| Component                                                                      | License      |
| ------------------------------------------------------------------------------ | ------------ |
| [Preact](https://github.com/preactjs/preact)                                   | MIT          |
| [linkstate](https://github.com/developit/linkstate)                            | MIT          |
| [Comlink](https://github.com/GoogleChromeLabs/comlink)                         | Apache-2.0   |
| [idb-keyval](https://github.com/jakearchibald/idb-keyval)                      | Apache-2.0   |
| [pointer-tracker](https://github.com/GoogleChromeLabs/pointer-tracker)         | Apache-2.0   |
| [file-drop-element](https://github.com/GoogleChromeLabs/file-drop)             | Apache-2.0   |
| [wasm-feature-detect](https://github.com/GoogleChromeLabs/wasm-feature-detect) | Apache-2.0   |
| [UTIF.js](https://github.com/photopea/UTIF.js) (utif2 4.1.0) – reading TIFF    | MIT          |
| [pako](https://github.com/nodeca/pako) 1.x – used by UTIF.js                   | MIT and Zlib |
| [ag-psd](https://github.com/Agamnentzar/ag-psd) – reading Photoshop files      | MIT          |
| [base64-js](https://github.com/beatgammit/base64-js) – used by ag-psd          | MIT          |

The Rust modules additionally contain libdeflate (MIT, used by OxiPNG) and Rust
crates such as rayon, wasm-bindgen-rayon, indexmap and rgb, licensed under MIT
and/or Apache-2.0; the exact versions are in the `Cargo.lock` files in
`codecs/`.

Emscripten and wasm-bindgen runtime code that is part of the compiled codecs is
licensed under MIT (Emscripten: MIT or University of Illinois/NCSA) and
MIT or Apache-2.0 (wasm-bindgen).

## Container image

The published image is based on
[nginx-unprivileged](https://github.com/nginxinc/docker-nginx-unprivileged)
(nginx: BSD-2-Clause) on Alpine Linux, whose packages carry their own licenses.
