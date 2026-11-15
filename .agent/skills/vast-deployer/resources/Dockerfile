# =============================================================================
# Vast.Farm v3.0 — Zero-CVE Hardened Multi-Stage Rust + WASM + DIG Capsule Build
# =============================================================================
# Stage 1: Compile `vast-gateway` (musl release) & `vast_core.wasm` (wasm32)
# Stage 2: Build Vite React Terminal SPA (`dist/`) & Serverless DIG Capsule (`dApp/`)
# Stage 3: Minimal patched `alpine:3.21` non-root runtime (~20 MB, 0 CVEs)
# =============================================================================

FROM rust:alpine AS rust-builder

RUN apk update && apk upgrade --no-cache && \
    apk add --no-cache build-base musl-dev pkgconfig && \
    rustup target add wasm32-unknown-unknown

WORKDIR /build
COPY rust/Cargo.toml rust/Cargo.lock ./rust/
COPY rust/vast-core ./rust/vast-core
COPY rust/vast-gateway ./rust/vast-gateway

# Build WebAssembly cryptographic & Chia 3.0 PoS2 module (`vast_core.wasm`)
RUN cargo build --manifest-path rust/Cargo.toml \
    --target wasm32-unknown-unknown \
    --release \
    -p vast-core

# Build ultra-lightweight native Axum + SQLite WAL + DataLayer gateway binary
RUN cargo build --manifest-path rust/Cargo.toml \
    --release \
    -p vast-gateway

# -----------------------------------------------------------------------------
# Stage 2: Frontend SPA + Standalone Serverless DIG Network Capsule (`dApp/`)
# -----------------------------------------------------------------------------
FROM node:22-alpine AS web-builder

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm install --legacy-peer-deps --no-audit --no-fund

COPY VERSION index.html vite.config.js tailwind.config.js postcss.config.js ./
COPY public ./public
COPY resources ./resources
COPY scripts ./scripts

# Embed compiled Rust WebAssembly core into both `/wasm/vast_core.wasm` and `/dApp/vast_core.wasm`
RUN rm -rf public/storage public/index.php && mkdir -p public/wasm public/reports dist/wasm
COPY --from=rust-builder /build/rust/target/wasm32-unknown-unknown/release/vast_core.wasm ./public/wasm/vast_core.wasm

RUN node scripts/build-llms-full.mjs && \
    npx vite build && \
    rm -rf dist/reports dist/frontend-coverage dist/coverage && \
    mkdir -p dist/wasm && \
    cp public/wasm/vast_core.wasm dist/wasm/vast_core.wasm && \
    node scripts/build-dapp.mjs

# -----------------------------------------------------------------------------
# Stage 3: Hardened Non-Root Alpine 3.21 Runtime (Zero Node/PHP/Python Attack Surface)
# -----------------------------------------------------------------------------
FROM alpine:3.21 AS runtime

ARG VAST_VERSION="3.3.0"
ARG VAST_GIT_SHA="dev"
ARG VAST_BUILD_DATE="unknown"

LABEL org.opencontainers.image.title="vast-pool" \
      org.opencontainers.image.description="Vast.Farm Chia 3.0 PoS 2.0 + DataLayer + DIG Decentralized Pool Gateway" \
      org.opencontainers.image.version="${VAST_VERSION}" \
      org.opencontainers.image.revision="${VAST_GIT_SHA}" \
      org.opencontainers.image.created="${VAST_BUILD_DATE}" \
      org.opencontainers.image.source="https://vast.farm"

RUN apk update && apk upgrade --no-cache && \
    apk add --no-cache ca-certificates tzdata && \
    addgroup -g 1001 -S vast && \
    adduser -u 1001 -S -G vast -h /var/lib/vast vast && \
    mkdir -p /var/lib/vast/reports /srv/vast/dist /srv/vast/dApp /srv/vast/reports && \
    chown -R 1001:1001 /var/lib/vast /srv/vast

COPY --from=rust-builder --chown=1001:1001 /build/rust/target/release/vast-gateway /usr/local/bin/vast-gateway
COPY --from=web-builder --chown=1001:1001 /app/dist /srv/vast/dist
COPY --from=web-builder --chown=1001:1001 /app/dApp /srv/vast/dApp
COPY --from=web-builder --chown=1001:1001 /app/public/reports /srv/vast/reports

ENV VAST_APP_VERSION="${VAST_VERSION}" \
    VAST_BIND_ADDR="0.0.0.0:8080" \
    VAST_SQLITE_PATH="/var/lib/vast/vast.sqlite" \
    VAST_DIST_DIR="/srv/vast/dist" \
    VAST_DAPP_DIR="/srv/vast/dApp" \
    VAST_REPORTS_DIR="/var/lib/vast/reports" \
    VAST_FALLBACK_REPORTS_DIR="/srv/vast/reports"

USER 1001:1001
WORKDIR /var/lib/vast
EXPOSE 8080

ENTRYPOINT ["/usr/local/bin/vast-gateway"]
