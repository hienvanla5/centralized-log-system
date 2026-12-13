# ==============================================================================
# CSLA log-generator — Multi-Stage Production Dockerfile (Chapter 5 Load CLI)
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

RUN npm ci --workspace=shared --workspace=apps/log-generator --include-workspace-root

COPY shared ./shared
COPY apps/log-generator ./apps/log-generator

RUN npm run build --workspace=shared \
  && npm run build --workspace=apps/log-generator

FROM node:20-alpine AS prod-deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY apps/api-service/package.json ./apps/api-service/
COPY apps/alert-service/package.json ./apps/alert-service/
COPY apps/log-worker-service/package.json ./apps/log-worker-service/
COPY apps/web-dashboard/package.json ./apps/web-dashboard/
COPY apps/log-generator/package.json ./apps/log-generator/

RUN npm ci --omit=dev --workspace=shared --workspace=apps/log-generator --include-workspace-root

FROM node:20-alpine AS runner
ENV NODE_ENV=production
WORKDIR /app

COPY --from=prod-deps /app/package.json ./package.json
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/shared/package.json ./shared/package.json
COPY --from=builder /app/shared/dist ./shared/dist
COPY --from=builder /app/apps/log-generator/package.json ./apps/log-generator/package.json
COPY --from=builder /app/apps/log-generator/dist ./apps/log-generator/dist

RUN mkdir -p /app/infra/sample-logs

WORKDIR /app/apps/log-generator
ENTRYPOINT ["node", "dist/main.js"]
CMD ["--help"]
