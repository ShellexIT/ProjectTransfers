# Development Dockerfile
FROM node:18-alpine AS base

# Install pnpm
RUN npm install -g pnpm

WORKDIR /app

COPY package.json pnpm-lock.yaml ./

RUN pnpm install --frozen-lockfile

COPY . .

# --- Development Stage ---
FROM base AS dev

EXPOSE 3000

CMD ["pnpm", "run", "dev"]

# --- Test Stage ---
FROM base AS test
CMD ["pnpm", "run", "test:ci"]

# For testing, you can override with:
# docker run -it <image> npm test
# docker run -it <image> npm run test:coverage
