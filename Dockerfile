# One image for the API and the worker (they share the core code and Prisma).
#   docker build --target api -t snapprint-api .
#   docker build --target worker -t snapprint-worker .
FROM node:22-bookworm-slim AS build
# Fonts for text on prints, OpenSSL for Prisma.
RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json* ./
COPY packages/shared/package.json packages/shared/
COPY packages/core/package.json packages/core/
COPY server/package.json server/
COPY worker/package.json worker/
COPY apps/admin/package.json apps/admin/
# The mobile app is not part of the server image.
RUN node -e "const p=require('./package.json');p.workspaces=['packages/*','server','worker','apps/admin'];require('fs').writeFileSync('package.json',JSON.stringify(p,null,2))" \
  && if [ -f package-lock.json ]; then npm ci --workspace server --workspace worker --workspace packages/shared --workspace packages/core --include-workspace-root; \
     else npm install --workspace server --workspace worker --workspace packages/shared --workspace packages/core --include-workspace-root; fi
COPY packages packages
COPY server server
COPY worker worker
RUN npm run build -w packages/shared \
  && npm run build -w packages/core \
  && npx prisma generate --schema server/prisma/schema.prisma \
  && npm run build -w server \
  && npm run build -w worker

FROM build AS api
ENV NODE_ENV=production
WORKDIR /app/server
EXPOSE 3000
# Applies pending migrations, then starts. Seeding is a separate, one-time step:
#   docker compose run --rm api npm run seed
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]

FROM build AS worker
ENV NODE_ENV=production
WORKDIR /app/worker
CMD ["node", "dist/index.js"]
