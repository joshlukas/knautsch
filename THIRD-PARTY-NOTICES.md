# Third-party software in Knautsch

Knautsch itself is licensed under the Apache License 2.0 (`LICENSE`, `NOTICE`).
It ships the following third-party components, compiled to WebAssembly or
bundled as JavaScript. The codecs marked "rebuilt" were compiled for Knautsch
from the listed upstream versions with Emscripten 3.1.57 or, for the Rust
modules, current Rust and wasm-pack 0.15 (workflow
`.github/workflows/codecs.yml`). The others are the prebuilt binaries of
Squoosh (commit e8d35e0, August 2024). All build scripts are in `codecs/`.

In a running instance the license texts that are part of this repository are
available under `/licenses/` (for example `/licenses/imagequant.txt`).

## Image codecs and processors (WebAssembly)

| Component                                                      | Version                                                      | Used for                                                  | License                                                                                          |
| -------------------------------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [MozJPEG](https://github.com/mozilla/mozjpeg)                  | 4.1.5 (rebuilt)                                              | JPEG encoding                                             | IJG, BSD-3-Clause, zlib — `mozjpeg.txt`                                                          |
| [libwebp](https://github.com/webmproject/libwebp)              | 1.6.0 (rebuilt)                                              | WebP encoding and decoding, sharp YUV conversion for AVIF | BSD-3-Clause — `webp.txt`                                                                        |
| [libavif](https://github.com/AOMediaCodec/libavif)             | 1.4.2 (rebuilt)                                              | AVIF encoding and decoding                                | BSD-2-Clause — `avif.txt`                                                                        |
| [libaom](https://aomedia.googlesource.com/aom/)                | 3.15.3 (rebuilt)                                             | AV1 codec used by libavif                                 | BSD-2-Clause, AOM Patent License 1.0 — `avif.txt`                                                |
| [libjxl](https://github.com/libjxl/libjxl)                     | 0.13.0 (rebuilt), with its bundled Highway, Brotli and skcms | JPEG XL encoding and decoding                             | BSD-3-Clause (Highway: Apache-2.0 or BSD-3-Clause, Brotli: MIT, skcms: BSD-3-Clause) — `jxl.txt` |
| [libwebp2](https://chromium.googlesource.com/codecs/libwebp2/) | commit e6df9b0 (rebuilt)                                     | WebP 2 encoding and decoding                              | Apache-2.0 — `wp2.txt`                                                                           |
| [QOI](https://github.com/phoboslab/qoi)                        | commit ffb2d2c (rebuilt)                                     | QOI encoding and decoding                                 | MIT — `qoi.txt`                                                                                  |
| [OxiPNG](https://github.com/shssoichiro/oxipng)                | 10.2.1 (rebuilt)                                             | PNG optimisation                                          | MIT — `oxipng.txt`                                                                               |
| [libimagequant](https://github.com/ImageOptim/libimagequant)   | 2.12.1 (Squoosh build)                                       | "Reduce palette"                                          | **GPL-3.0-or-later** — `imagequant.txt`                                                          |
| [resize](https://github.com/PistonDevelopers/resize)           | 0.8.9 (rebuilt)                                              | Resizing                                                  | MIT — `resize.txt`                                                                               |
| [hqx](https://github.com/CryZe/wasmboy-rs)                     | 0.1.3 (rebuilt)                                              | Pixel-art upscaling                                       | Apache-2.0 — `hqx.txt`                                                                           |

### Note on libimagequant (GPL)

libimagequant 2.x is licensed under the GNU General Public License, version 3
or later. It is a separate WebAssembly module (`imagequant.wasm`) that is only
loaded when "Reduce palette" is switched on. If you redistribute Knautsch
(source or container image), the GPL applies to that module: keep its license
text and make the corresponding source available. The source is the upstream
release linked above together with `codecs/imagequant/` in this repository.
If the GPL does not fit your use, remove `src/features/processors/quantize`
and `codecs/imagequant` before building.

## JavaScript libraries bundled into the app

| Component                                                                      | License    |
| ------------------------------------------------------------------------------ | ---------- |
| [Preact](https://github.com/preactjs/preact)                                   | MIT        |
| [linkstate](https://github.com/developit/linkstate)                            | MIT        |
| [Comlink](https://github.com/GoogleChromeLabs/comlink)                         | Apache-2.0 |
| [idb-keyval](https://github.com/jakearchibald/idb-keyval)                      | Apache-2.0 |
| [pointer-tracker](https://github.com/GoogleChromeLabs/pointer-tracker)         | Apache-2.0 |
| [file-drop-element](https://github.com/GoogleChromeLabs/file-drop)             | Apache-2.0 |
| [wasm-feature-detect](https://github.com/GoogleChromeLabs/wasm-feature-detect) | Apache-2.0 |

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
