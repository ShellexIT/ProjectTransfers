# Base stage
FROM node:18-alpine AS base

RUN npm install -g pnpm && \
    addgroup -S appgroup && \
    adduser -S appuser -G appgroup
WORKDIR /app
RUN chown -R appuser:appgroup /app

COPY --chown=appuser:appgroup package.json pnpm-lock.yaml ./
USER appuser
RUN pnpm install --frozen-lockfile

# --- Development Stage ---
FROM base AS dev
# DATABASE_URL and other secrets are injected at runtime via docker-compose environment,
# not baked into the image at build time.
COPY --chown=appuser:appgroup . .
EXPOSE 3000
CMD ["pnpm", "run", "dev"]

# --- Test Stage ---
FROM base AS test
COPY --chown=appuser:appgroup . .
CMD ["pnpm", "run", "test:ci"]

# --- Production Stage ---
FROM base AS prod
COPY --chown=appuser:appgroup . .
RUN pnpm run build && pnpm prune --prod
EXPOSE 3000
CMD ["pnpm", "start"]
