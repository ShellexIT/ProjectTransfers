# Base stage
FROM node:18-alpine AS base

RUN npm install -g pnpm
WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .

# --- Development Stage ---
FROM base AS dev
# DATABASE_URL and other secrets are injected at runtime via docker-compose environment,
# not baked into the image at build time.
EXPOSE 3000
CMD ["pnpm", "run", "dev"]

# --- Test Stage ---
FROM base AS test
CMD ["pnpm", "run", "test:ci"]

# --- Production Stage ---
FROM base AS prod
RUN pnpm run build
EXPOSE 3000
CMD ["pnpm", "start"]
