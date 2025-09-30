# Back-end Dockerfile, Node.js 
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

EXPOSE 4000

# Start the app
CMD ["npm", "run", "dev"]