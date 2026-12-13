# ==============================================================================
# CSLA log-worker-service (Cold Path) — Multi-Stage Production Dockerfile
# Horizontally scalable across 3 Kafka partitions (--scale log-worker-service=2)
# ==============================================================================

FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY shared/package.json ./shared/
COPY apps/api-service/package.json ./apps/api-service/
COPY apps/alert-service/package.json ./apps/alert-service/
COPY apps/log-worker-service/package.json ./apps/log-worker-service/
COPY apps/web-dashboard/package.json ./apps/web-dashboard/
COPY apps/log-generator/package.json ./apps/log-generator/

RUN npm ci --workspace=shared --workspace=apps/log-worker-service --include-workspace-root

COPY shared ./shared
COPY apps/log-worker-service ./apps/log-worker-service

RUN npm run build --workspace=shared \
  && npm run build --workspace=apps/log-worker-service

FROM node:20-alpine AS prod-deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY apps/api-service/package.json ./apps/api-service/
COPY apps/alert-service/package.json ./apps/alert-service/
COPY apps/log-worker-service/package.json ./apps/log-worker-service/
COPY apps/web-dashboard/package.json ./apps/web-dashboard/
COPY apps/log-generator/package.json ./apps/log-generator/

RUN npm ci --omit=dev --workspace=shared --workspace=apps/log-worker-service --include-workspace-root

FROM node:20-alpine AS runner
ENV NODE_ENV=production
WORKDIR /app

COPY --from=prod-deps /app/package.json ./package.json
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/shared/package.json ./shared/package.json
COPY --from=builder /app/shared/dist ./shared/dist
COPY --from=builder /app/apps/log-worker-service/package.json ./apps/log-worker-service/package.json
COPY --from=builder /app/apps/log-worker-service/dist ./apps/log-worker-service/dist

WORKDIR /app/apps/log-worker-service
CMD ["node", "dist/main.js"]
