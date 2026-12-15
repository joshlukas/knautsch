# Third-party software in Knautsch

Knautsch itself is licensed under the Apache License 2.0 (`LICENSE`, `NOTICE`).
It ships the following third-party components, compiled to WebAssembly or
bundled as JavaScript. The prebuilt codec binaries were taken unchanged from
Squoosh (commit e8d35e0, August 2024); their build scripts are in `codecs/`.

In a running instance the license texts that are part of this repository are
available under `/licenses/` (for example `/licenses/imagequant.txt`).

## Image codecs and processors (WebAssembly)

| Component                                                      | Version        | Used for                      | License                                 |
| -------------------------------------------------------------- | -------------- | ----------------------------- | --------------------------------------- |
| [MozJPEG](https://github.com/mozilla/mozjpeg)                  | 3.3.1          | JPEG encoding                 | IJG, BSD-3-Clause, zlib — `mozjpeg.txt` |
| [libwebp](https://github.com/webmproject/libwebp)              | commit d2e245e | WebP encoding and decoding    | BSD-3-Clause — `webp.txt`               |
| [libavif](https://github.com/AOMediaCodec/libavif)             | 1.0.1          | AVIF encoding and decoding    | BSD-2-Clause                            |
| [libaom](https://aomedia.googlesource.com/aom/)                | 3.7.0          | AV1 codec used by libavif     | BSD-2-Clause, AOM Patent License 1.0    |
| [libjxl](https://github.com/libjxl/libjxl)                     | commit 9f54464 | JPEG XL encoding and decoding | BSD-3-Clause                            |
| [libwebp2](https://chromium.googlesource.com/codecs/libwebp2/) | commit 413df7c | WebP 2 encoding and decoding  | Apache-2.0                              |
| [QOI](https://github.com/phoboslab/qoi)                        | commit 8d35d93 | QOI encoding and decoding     | MIT                                     |
| [OxiPNG](https://github.com/shssoichiro/oxipng)                | 9.0            | PNG optimisation              | MIT — `oxipng.txt`                      |
| [libimagequant](https://github.com/ImageOptim/libimagequant)   | 2.12.1         | "Reduce palette"              | **GPL-3.0-or-later** — `imagequant.txt` |
| [resize](https://github.com/PistonDevelopers/resize)           | 0.5.5          | Resizing                      | MIT — `resize.txt`                      |
| [hqx](https://github.com/CryZe/wasmboy-rs)                     | 0.1.3          | Pixel-art upscaling           | Apache-2.0 — `hqx.txt`                  |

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

Emscripten and wasm-bindgen runtime code that is part of the compiled codecs is
licensed under MIT (Emscripten: MIT or University of Illinois/NCSA) and
MIT or Apache-2.0 (wasm-bindgen).

## Container image

The published image is based on
[nginx-unprivileged](https://github.com/nginxinc/docker-nginx-unprivileged)
(nginx: BSD-2-Clause) on Alpine Linux, whose packages carry their own licenses.
