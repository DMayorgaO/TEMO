FROM node:22.23.4-bookworm-slim AS build
WORKDIR /app/ops/cron
COPY ops/cron/package*.json ./
RUN npm ci --omit=dev --ignore-scripts
FROM postgres:18-bookworm
COPY --from=build /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY --from=build /app/ops/cron/node_modules ops/cron/node_modules
COPY scripts/lib/backup-b.mjs scripts/lib/
COPY ops/cron/run.mjs ops/cron/
USER postgres
ENTRYPOINT ["node","ops/cron/run.mjs"]
CMD []
