# syntax=docker/dockerfile:1

# ---- Build stage: compile the client and bundle the API ----
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci

COPY shared ./shared
COPY server ./server
COPY client ./client
RUN npm run build

# ---- Runtime stage: only production server dependencies + built assets ----
FROM node:22-alpine AS runtime
ENV NODE_ENV=production \
    PORT=4000 \
    ARTIFACTS_DIR=/app/data/processed \
    CLIENT_DIST=/app/client/dist
WORKDIR /app

COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --omit=dev --workspace @travelmind/server --include-workspace-root \
    && npm cache clean --force

COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/client/dist ./client/dist
COPY data/processed ./data/processed

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "const port = process.env.PORT || 4000; fetch('http://127.0.0.1:' + port + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

USER node
CMD ["node", "server/dist/index.js"]
