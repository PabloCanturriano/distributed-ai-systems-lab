# Pin the official multi-platform Node 24 image; update the digest through review.
FROM node:24.22.3-bookworm-slim@sha256:dc26ae92c9fb15cf6b1d63e20f0944b2efe0f115b20e00be48fb23fceb061c54 AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/cli/package.json apps/cli/package.json
COPY apps/operations/package.json apps/operations/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/configuration/package.json packages/configuration/package.json
COPY packages/telemetry/package.json packages/telemetry/package.json
COPY packages/knowledge/package.json packages/knowledge/package.json
COPY database/package.json database/package.json

FROM manifests AS build
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY tsconfig.base.json ./
COPY apps/cli/tsconfig.json apps/cli/tsconfig.json
COPY apps/cli/src apps/cli/src
COPY apps/operations/tsconfig.json apps/operations/tsconfig.json
COPY apps/operations/src apps/operations/src
COPY apps/api/tsconfig.json apps/api/tsconfig.json
COPY apps/api/src apps/api/src
COPY apps/worker/tsconfig.json apps/worker/tsconfig.json
COPY apps/worker/src apps/worker/src
COPY packages/configuration/tsconfig.json packages/configuration/tsconfig.json
COPY packages/configuration/src packages/configuration/src
COPY packages/telemetry/tsconfig.json packages/telemetry/tsconfig.json
COPY packages/telemetry/src packages/telemetry/src
COPY packages/knowledge/tsconfig.json packages/knowledge/tsconfig.json
COPY packages/knowledge/src packages/knowledge/src
RUN npm run build --workspace=@lab/configuration --workspace=@lab/telemetry --workspace=@lab/knowledge && npm run build --workspace=@lab/api --workspace=@lab/worker --workspace=@lab/cli --workspace=@lab/operations

FROM manifests AS api-dependencies
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund --workspace=@lab/api

FROM manifests AS worker-dependencies
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund --workspace=@lab/worker

FROM manifests AS cli-dependencies
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund --workspace=@lab/cli

FROM manifests AS operations-dependencies
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund --workspace=@lab/operations

# A pinned native toolchain is used only at build time; no lifecycle hooks run.
FROM node:24.22.3-bookworm@sha256:49f7adaf9f1574bc45c20ea317139b39a59d7e758d0e93745e112fd85cb42623 AS kafka-native-build
WORKDIR /app
COPY --from=worker-dependencies /app/ /app/
COPY infra/docker/prepare-kafka-native.mjs infra/docker/kafka-native-policy.mjs infra/docker/kafka-native-inputs.json /tmp/
RUN node /tmp/prepare-kafka-native.mjs fetch
RUN --network=none node /tmp/prepare-kafka-native.mjs configure
COPY infra/docker/prepare-kafka-archive.mjs /tmp/
COPY infra/docker/native-curl-version.c /app/node_modules/@confluentinc/kafka-javascript/src/lab-native-curl-version.c
RUN --network=none node /tmp/prepare-kafka-archive.mjs
RUN --network=none node /tmp/prepare-kafka-native.mjs build
COPY infra/docker/retain-native-version-symbol.mjs /tmp/
RUN --network=none node /tmp/retain-native-version-symbol.mjs
RUN --network=none node /tmp/prepare-kafka-native.mjs verify
COPY infra/docker/native-version-probe.c infra/docker/verify-kafka-symbols.mjs /tmp/
RUN --network=none node /tmp/verify-kafka-symbols.mjs

FROM scratch AS kafka-native-evidence
COPY --from=kafka-native-build /app/native-build/ /

FROM worker-dependencies AS relay-dependencies
COPY --from=kafka-native-build /app/node_modules/@confluentinc/kafka-javascript /app/node_modules/@confluentinc/kafka-javascript

# Same Node release/ABI with the narrowly scoped upstream Zstandard backport.
FROM node:24.22.3-bookworm@sha256:49f7adaf9f1574bc45c20ea317139b39a59d7e758d0e93745e112fd85cb42623 AS node-security-build
COPY infra/docker/prepare-node-backport.mjs infra/docker/node-backport-inputs.json infra/docker/kafka-native-policy.mjs infra/docker/zstd-window-regression.c /tmp/
RUN node /tmp/prepare-node-backport.mjs fetch
RUN --network=none node /tmp/prepare-node-backport.mjs patch
# Apply both source corrections before configuring and compiling Node.
COPY infra/docker/prepare-node-openssl.mjs infra/docker/node-openssl-inputs.json /tmp/
RUN node /tmp/prepare-node-openssl.mjs fetch
RUN --network=none node /tmp/prepare-node-openssl.mjs configure
RUN --network=none node /tmp/prepare-node-openssl.mjs build
RUN --network=none node /tmp/prepare-node-openssl.mjs verify

FROM scratch AS node-backport-evidence
COPY --from=node-security-build /node-evidence/ /

FROM node:24.22.3-bookworm-slim@sha256:dc26ae92c9fb15cf6b1d63e20f0944b2efe0f115b20e00be48fb23fceb061c54 AS runtime-files
COPY infra/docker/prepare-glibc.mjs infra/docker/glibc-inputs.json infra/docker/kafka-native-policy.mjs /tmp/
RUN node /tmp/prepare-glibc.mjs fetch
RUN --network=none node /tmp/prepare-glibc.mjs install
COPY --from=node-security-build /node-runtime/ /
COPY infra/docker/prepare-runtime.mjs /tmp/prepare-runtime.mjs
COPY infra/docker/Dockerfile /tmp/source.Dockerfile
RUN node /tmp/prepare-runtime.mjs /runtime-root /tmp/source.Dockerfile

# Export only the retained filesystem: excluded tools are absent from every layer.
FROM scratch AS runtime
LABEL org.opencontainers.image.source="https://github.com/PabloCanturriano/distributed-ai-systems-lab" \
      org.opencontainers.image.description="Local evaluation lab with project-built Node Zstandard security backport"
COPY --from=runtime-files /runtime-root/ /
ENV NODE_ENV=production APP_MODE=local
ENV PATH=/usr/local/bin
WORKDIR /app
COPY LICENSE NOTICE ./
COPY third-party/licenses ./third-party/licenses
USER node

FROM runtime AS api
COPY --from=api-dependencies /app/node_modules ./node_modules
COPY --from=build /app/packages/telemetry/package.json ./packages/telemetry/package.json
COPY --from=build /app/packages/telemetry/dist ./packages/telemetry/dist
COPY --from=build /app/packages/configuration/package.json ./packages/configuration/package.json
COPY --from=build /app/packages/configuration/dist ./packages/configuration/dist
COPY --from=build /app/apps/api/package.json ./apps/api/package.json
COPY --from=build /app/apps/api/dist ./apps/api/dist
ENV API_HOST=0.0.0.0 API_PORT=3000
EXPOSE 3000
# Compose enables dependency readiness; standalone images default to liveness only.
HEALTHCHECK --interval=5s --timeout=3s --start-period=2s --retries=3 CMD ["node", "-e", "const host = process.env.API_HOST === '::1' ? '[::1]' : '127.0.0.1'; fetch('http://' + host + ':' + process.env.API_PORT + (process.env.API_DEPENDENCIES === 'local' ? '/health/ready' : '/health/live'), {signal: AbortSignal.timeout(2000)}).then(r => { if (!r.ok) process.exitCode = 1; }).catch(() => { process.exitCode = 1; });"]
CMD ["node", "apps/api/dist/main.js"]

# Select API or worker explicitly with --target; the worker exposes no HTTP port.
FROM runtime AS worker
COPY --from=build /app/packages/knowledge/package.json ./packages/knowledge/package.json
COPY --from=build /app/packages/knowledge/dist ./packages/knowledge/dist
COPY --from=worker-dependencies /app/node_modules ./node_modules
COPY --from=build /app/packages/telemetry/package.json ./packages/telemetry/package.json
COPY --from=build /app/packages/telemetry/dist ./packages/telemetry/dist
COPY --from=build /app/packages/configuration/package.json ./packages/configuration/package.json
COPY --from=build /app/packages/configuration/dist ./packages/configuration/dist
COPY --from=build /app/apps/worker/package.json ./apps/worker/package.json
COPY --from=build /app/apps/worker/dist ./apps/worker/dist
CMD ["node", "apps/worker/dist/main.js"]

FROM worker AS executor
COPY fixtures/knowledge/services-v1.json ./fixtures/knowledge/services-v1.json
CMD ["node", "apps/worker/dist/executor-main.js"]

FROM worker AS relay
COPY --from=relay-dependencies /app/node_modules ./node_modules
CMD ["node", "apps/worker/dist/relay-main.js"]

FROM relay AS consumer
CMD ["node", "apps/worker/dist/consumer-main.js"]

# The CLI has Commander and no database/native runtime dependencies.
FROM runtime AS cli
COPY --from=cli-dependencies /app/node_modules ./node_modules
COPY --from=build /app/apps/cli/dist ./apps/cli/dist
ENTRYPOINT ["node", "apps/cli/dist/main.js"]
CMD ["--help"]


FROM runtime AS operations
COPY --from=operations-dependencies /app/node_modules ./node_modules
COPY --from=build /app/apps/operations/dist ./apps/operations/dist
ENTRYPOINT ["node", "apps/operations/dist/main.js"]

FROM manifests AS database-build
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY tsconfig.base.json ./
COPY database/tsconfig.json database/tsconfig.json
COPY database/src database/src
COPY packages/knowledge/tsconfig.json packages/knowledge/tsconfig.json
COPY packages/knowledge/src packages/knowledge/src
RUN npm run build --workspace=@lab/knowledge && npm run build --workspace=@lab/database

FROM manifests AS database-dependencies
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund --workspace=@lab/database

FROM runtime AS database
COPY --from=database-build /app/packages/knowledge/package.json ./packages/knowledge/package.json
COPY --from=database-build /app/packages/knowledge/dist ./packages/knowledge/dist
COPY fixtures/knowledge ./fixtures/knowledge
COPY --from=database-dependencies /app/node_modules ./node_modules
COPY --from=database-build /app/database/package.json ./database/package.json
COPY --from=database-build /app/database/dist ./database/dist
COPY database/bootstrap ./database/bootstrap
COPY database/migrations ./database/migrations
CMD ["node", "database/dist/initialize.js"]
