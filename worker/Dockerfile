FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY worker/package*.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY worker/ ./

# Copy shared package
COPY packages/shared /packages/shared
WORKDIR /packages/shared
RUN npm install && npm run build

# Copy server's Prisma schema for client generation
COPY server/prisma /prisma

# Go back to app directory
WORKDIR /app

# Generate Prisma client
RUN npx prisma generate --schema=/prisma/schema.prisma

CMD ["npm", "run", "dev"]
