#!/bin/sh -e
docker build -t knautsch-rust - < ../rust.Dockerfile
docker run --rm -v "$PWD:/src" knautsch-rust "$@"
