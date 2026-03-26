# Image: node:20-alpine
FROM node@sha256:b88333c42c23fbd91596ebd7fd10de239cedab9617de04142dde7315e3bc0afa AS base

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

# -------- Production (nginx) image --------
FROM nginx@sha256:1beed3ca46acebe9d3fb62e9067f03d05d5bfa97a00f30938a0a3580563272ad AS nginx

# Remove default nginx html files
RUN rm -rf /usr/share/nginx/html/*

# Copy build output from prod stage to nginx's html dir
COPY --from=prod /app/dist /usr/share/nginx/html

# (Optional) Add SPA-compatible nginx config
# For React Router (SPA) support
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
