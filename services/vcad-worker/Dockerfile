FROM debian:bookworm-slim AS libredwg-builder
ARG LIBREDWG_VERSION=0.14
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl xz-utils build-essential autoconf automake libtool pkg-config python3 \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /tmp
RUN curl -fL "https://github.com/LibreDWG/libredwg/releases/download/${LIBREDWG_VERSION}/libredwg-${LIBREDWG_VERSION}.tar.xz" -o libredwg.tar.xz \
    && tar -xJf libredwg.tar.xz \
    && cd "libredwg-${LIBREDWG_VERSION}" \
    && ./configure --prefix=/opt/libredwg --enable-release --disable-bindings --disable-docs \
    && make -j1 \
    && make install

FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=libredwg-builder /opt/libredwg /opt/libredwg
ENV PATH="/opt/libredwg/bin:${PATH}"
ENV LD_LIBRARY_PATH="/opt/libredwg/lib"
WORKDIR /app
COPY packages/vcad-learning ./packages/vcad-learning
COPY services/vcad-worker/package.json ./services/vcad-worker/package.json
COPY services/vcad-worker/lib ./services/vcad-worker/lib
WORKDIR /app/services/vcad-worker
RUN npm install --omit=dev --no-audit --no-fund
COPY services/vcad-worker/worker.mjs ./worker.mjs
COPY services/vcad-worker/tests ./tests
RUN /opt/libredwg/bin/dwgread --version && npm run check
ENV NODE_ENV=production
ENV VCAD_PREVIEW_ENTITY_LIMIT=60000
ENV VCAD_MAX_INPUT_MB=250
ENV VCAD_NATIVE_TIMEOUT_MS=1200000
CMD ["node","worker.mjs"]
