# Back-end Dockerfile, Node.js 
# Base image
FROM node:18-alpine AS base
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .


# --- Development Stage ---
FROM base AS dev
EXPOSE 4000
CMD ["npm", "run", "dev"]

# --- Test Stage ---
FROM base AS test
CMD ["npm", "run", "test:ci"]

# For testing, you can override with:
# docker run -it <image> npm test
# docker run -it <image> npm run test:coverage