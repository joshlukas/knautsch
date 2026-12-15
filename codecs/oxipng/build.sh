#!/bin/bash

set -e

rm -rf pkg pkg-parallel
export CFLAGS="${CFLAGS} -DUNALIGNED_ACCESS_IS_FAST=1"

# Single-threaded build.
wasm-pack build -t web

# Multi-threaded build: needs the standard library rebuilt with atomics and a
# shared, imported memory. Flags as documented by wasm-bindgen-rayon; the
# memory limit is raised to 2 GiB for large images.
RUSTFLAGS='-C target-feature=+atomics,+bulk-memory -C link-arg=--shared-memory -C link-arg=--max-memory=2147483648 -C link-arg=--import-memory -C link-arg=--export=__wasm_init_tls -C link-arg=--export=__tls_size -C link-arg=--export=__tls_align -C link-arg=--export=__tls_base' \
  wasm-pack build -t web -d pkg-parallel . -- -Z build-std=panic_abort,std --features=parallel

rm -f pkg/.gitignore pkg-parallel/.gitignore
