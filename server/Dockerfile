FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY server/package*.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY server/ ./

# Copy shared package
COPY packages/shared /packages/shared
WORKDIR /packages/shared
RUN npm install && npm run build

# Go back to app directory
WORKDIR /app

# Generate Prisma client
RUN npx prisma generate

EXPOSE 3000

CMD ["npm", "run", "dev"]
