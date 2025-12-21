#!/bin/bash

set -e

echo "🚀 Setting up SnapPrint Pro..."

# Check if .env exists
if [ ! -f .env ]; then
    echo "📝 Creating .env file from .env.example..."
    cp .env.example .env
    echo "⚠️  Please update .env with your API keys!"
fi

# Start Docker services
echo "🐳 Starting Docker services..."
docker-compose up -d db redis minio

# Wait for services
echo "⏳ Waiting for services to be ready..."
sleep 10

# Initialize MinIO bucket
echo "📦 Creating MinIO bucket..."
bash infra/scripts/init-minio.sh

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Build shared package
echo "🔨 Building shared package..."
cd packages/shared
npm install
npm run build
cd ../..

# Generate Prisma client
echo "🗄️  Generating Prisma client..."
cd server
npm install
npx prisma generate
cd ..

# Run migrations
echo "🗄️  Running database migrations..."
cd server
npx prisma migrate deploy
cd ..

# Seed database
echo "🌱 Seeding database..."
cd server
npm run seed
cd ..

# Start all services
echo "🚀 Starting all services..."
docker-compose up -d

echo "✅ Setup complete!"
echo ""
echo "📝 Next steps:"
echo "  1. Update .env with your Stripe and Printify API keys"
echo "  2. API Server: http://localhost:3000"
echo "  3. MinIO Console: http://localhost:9001 (minioadmin / minioadmin123)"
echo "  4. Start mobile app: cd apps/mobile && npm start"
echo ""
echo "🔍 View logs: docker-compose logs -f"
