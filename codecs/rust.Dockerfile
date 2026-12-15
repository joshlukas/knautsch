# Toolchain for the Rust-based modules (oxipng, resize, hqx).
FROM rust:1-bookworm

# Fixed nightly for the multi-threaded OxiPNG build, which has to rebuild the
# standard library with WebAssembly threads. The version is the one
# wasm-bindgen-rayon is tested with; keep codecs/oxipng/rust-toolchain.toml in
# sync.
ARG NIGHTLY=nightly-2025-11-15
ARG WASM_PACK_VERSION=v0.15.1

# clang compiles the C parts of OxiPNG (libdeflate) for WebAssembly.
RUN apt-get update && apt-get install -qqy --no-install-recommends clang && rm -rf /var/lib/apt/lists/*
RUN rustup target add wasm32-unknown-unknown && \
    rustup toolchain install ${NIGHTLY} --profile minimal --component rust-src --target wasm32-unknown-unknown
RUN curl -fsSL https://github.com/rustwasm/wasm-pack/releases/download/${WASM_PACK_VERSION}/wasm-pack-${WASM_PACK_VERSION}-x86_64-unknown-linux-musl.tar.gz \
    | tar -xz --strip-components=1 -C /usr/local/cargo/bin --wildcards '*/wasm-pack'

WORKDIR /src
CMD ["sh", "-c", "rm -rf pkg && wasm-pack build --target web && rm -f pkg/.gitignore pkg/README.md"]
