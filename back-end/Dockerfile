# Base stage
FROM node:18-alpine AS base

RUN npm install -g pnpm
WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .

# --- Development Stage ---
FROM base AS dev
ARG DATABASE_URL
ARG RESEND_API_KEY
ENV DATABASE_URL=$DATABASE_URL
ENV RESEND_API_KEY=$RESEND_API_KEY

EXPOSE 3000
CMD ["pnpm", "run", "dev"]

# --- Test Stage ---
FROM base AS test
CMD ["pnpm", "run", "test:ci"]

# --- Production Stage ---
FROM base AS prod
ARG DATABASE_URL
ARG RESEND_API_KEY
ENV DATABASE_URL=$DATABASE_URL
ENV RESEND_API_KEY=$RESEND_API_KEY
RUN pnpm run build
EXPOSE 3000
CMD ["pnpm", "start"]
