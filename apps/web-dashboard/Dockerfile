# ==============================================================================
# CSLA web-dashboard + Nginx Reverse Proxy (:3000 -> :80)
# Multi-Stage Dockerfile: Node 20 Alpine (Vite build) -> Nginx 1.27 Alpine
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

RUN npm ci --workspace=shared --workspace=apps/web-dashboard --include-workspace-root

COPY shared ./shared
COPY apps/web-dashboard ./apps/web-dashboard

RUN npm run build --workspace=shared \
  && npm run build --workspace=apps/web-dashboard

FROM nginx:1.27-alpine AS runner

RUN rm -f /etc/nginx/conf.d/default.conf
COPY infra/nginx/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/web-dashboard/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/nginx-health || exit 1

CMD ["nginx", "-g", "daemon off;"]
