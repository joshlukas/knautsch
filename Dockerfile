# syntax=docker/dockerfile:1

# --- Build stage -----------------------------------------------------------
# The output is plain static files, so the build always runs on the build
# host's own architecture, also for multi-arch images.
FROM --platform=$BUILDPLATFORM node:26-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

# Optional public URL of the deployment (https://images.example.com). Only
# used for absolute URLs in the page metadata.
ARG SITE_ORIGIN=""
RUN SITE_ORIGIN="$SITE_ORIGIN" npm run build

# --- Runtime stage ---------------------------------------------------------
# nginx running as an unprivileged user (uid 101), listening on port 8080.
FROM nginxinc/nginx-unprivileged:stable-alpine

LABEL org.opencontainers.image.title="Knautsch" \
      org.opencontainers.image.description="Browser-based image resizer and compressor with bulk mode, based on Squoosh" \
      org.opencontainers.image.source="https://github.com/joshlukas/knautsch" \
      org.opencontainers.image.licenses="Apache-2.0 AND LGPL-3.0-or-later AND BSD-3-Clause AND BSD-2-Clause AND MIT AND Zlib"

COPY docker/nginx-main.conf /etc/nginx/nginx.conf
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
# Usage statistics (off unless KNAUTSCH_STATS=on). Mount a volume at /data to
# keep them; see README, "Statistik".
COPY docker/knautsch-stats.mjs /etc/nginx/knautsch-stats.mjs
USER root
RUN mkdir -p /data && chown 101:101 /data
USER 101
# Theme management: applies the selected theme at start and keeps watching the
# themes folder. See README, "Theme".
COPY --chmod=755 docker/knautsch-theme /usr/local/bin/knautsch-theme
COPY --chmod=755 docker/40-knautsch-theme.sh /docker-entrypoint.d/40-knautsch-theme.sh
COPY --from=build /app/build /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
