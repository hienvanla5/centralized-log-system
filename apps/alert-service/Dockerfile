# ==============================================================================
# CSLA alert-service (Hot Path <= 30s) — Multi-Stage Production Dockerfile
# ==============================================================================

FROM node:20-alpine AS builder
RUN apk add --no-cache openssl
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY shared/package.json ./shared/
COPY apps/api-service/package.json ./apps/api-service/
COPY apps/alert-service/package.json ./apps/alert-service/
COPY apps/log-worker-service/package.json ./apps/log-worker-service/
COPY apps/web-dashboard/package.json ./apps/web-dashboard/
COPY apps/log-generator/package.json ./apps/log-generator/

# Include api-service in builder stage solely so locked Prisma CLI is available offline
RUN npm ci --workspace=shared --workspace=apps/alert-service --workspace=apps/api-service --include-workspace-root

COPY shared ./shared
COPY apps/api-service/prisma ./apps/api-service/prisma
COPY apps/alert-service ./apps/alert-service

RUN npm run build --workspace=shared \
  && npx prisma generate --schema=apps/api-service/prisma/schema.prisma \
  && npm run build --workspace=apps/alert-service

FROM node:20-alpine AS prod-deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY apps/api-service/package.json ./apps/api-service/
COPY apps/alert-service/package.json ./apps/alert-service/
COPY apps/log-worker-service/package.json ./apps/log-worker-service/
COPY apps/web-dashboard/package.json ./apps/web-dashboard/
COPY apps/log-generator/package.json ./apps/log-generator/

RUN npm ci --omit=dev --workspace=shared --workspace=apps/alert-service --include-workspace-root
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

FROM node:20-alpine AS runner
RUN apk add --no-cache openssl
ENV NODE_ENV=production
WORKDIR /app

COPY --from=prod-deps /app/package.json ./package.json
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/shared/package.json ./shared/package.json
COPY --from=builder /app/shared/dist ./shared/dist
COPY --from=builder /app/apps/alert-service/package.json ./apps/alert-service/package.json
COPY --from=builder /app/apps/alert-service/dist ./apps/alert-service/dist

WORKDIR /app/apps/alert-service
CMD ["node", "dist/main.js"]
