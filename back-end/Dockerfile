# Back-end Dockerfile, Node.js 
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY . .

# Expose port
EXPOSE 4000

# Default command for development
CMD ["npm", "run", "dev"]

# For testing, you can override with:
# docker run -it <image> npm test
# docker run -it <image> npm run test:coverage