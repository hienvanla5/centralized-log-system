# ==============================================================================
# CSLA api-service — Multi-Stage Production Dockerfile (Node 20 Alpine + Prisma)
# ==============================================================================

FROM node:20-alpine AS builder
RUN apk add --no-cache openssl
WORKDIR /app

# Copy workspace manifests first for deterministic layer caching
COPY package.json package-lock.json tsconfig.base.json ./
COPY shared/package.json ./shared/
COPY apps/api-service/package.json ./apps/api-service/
COPY apps/alert-service/package.json ./apps/alert-service/
COPY apps/log-worker-service/package.json ./apps/log-worker-service/
COPY apps/web-dashboard/package.json ./apps/web-dashboard/
COPY apps/log-generator/package.json ./apps/log-generator/

RUN npm ci --workspace=shared --workspace=apps/api-service --include-workspace-root

COPY shared ./shared
COPY apps/api-service ./apps/api-service

RUN npm run build --workspace=shared \
  && npx prisma generate --schema=apps/api-service/prisma/schema.prisma \
  && npm run build --workspace=apps/api-service

FROM node:20-alpine AS prod-deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY apps/api-service/package.json ./apps/api-service/
COPY apps/alert-service/package.json ./apps/alert-service/
COPY apps/log-worker-service/package.json ./apps/log-worker-service/
COPY apps/web-dashboard/package.json ./apps/web-dashboard/
COPY apps/log-generator/package.json ./apps/log-generator/

RUN npm ci --omit=dev --workspace=shared --workspace=apps/api-service --include-workspace-root
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

FROM node:20-alpine AS runner
RUN apk add --no-cache openssl wget
ENV NODE_ENV=production
WORKDIR /app

COPY --from=prod-deps /app/package.json ./package.json
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/shared/package.json ./shared/package.json
COPY --from=builder /app/shared/dist ./shared/dist
COPY --from=builder /app/apps/api-service/package.json ./apps/api-service/package.json
COPY --from=builder /app/apps/api-service/dist ./apps/api-service/dist
COPY --from=builder /app/apps/api-service/prisma ./apps/api-service/prisma

RUN mkdir -p /app/reports-output

WORKDIR /app/apps/api-service
EXPOSE 4000

HEALTHCHECK --interval=10s --timeout=5s --start-period=15s --retries=10 \
  CMD wget -qO- http://127.0.0.1:4000/api/v1/health || exit 1

CMD ["node", "dist/main.js"]
