FROM node:20-alpine AS base

RUN npm install -g pnpm

WORKDIR /app

COPY package.json pnpm-lock.yaml* ./

RUN pnpm install

COPY . .


# --- Development Stage ---
FROM base AS dev
EXPOSE 7000
CMD ["pnpm", "dev", "--host", "0.0.0.0", "--port", "7000"]

# --- Production Stage ---
FROM base AS prod
RUN pnpm run build
# EXPOSE 7000 # Not needed in prod since nginx will handle the serving
# CMD ["pnpm", "start"]
