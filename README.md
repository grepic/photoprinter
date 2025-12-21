# SnapPrint Pro

A production-ready photo printing mobile app with Snapchat-like filters, themed overlays, and print-on-demand fulfillment.

## Features

- 📸 Photo capture and upload
- 🎨 Advanced photo editor with filters and overlays
- 🖼️ Multiple product types (prints, posters, canvas, calendars)
- 💳 Stripe payment integration
- 📦 Printify print-on-demand fulfillment
- 📱 Real-time order tracking
- 🎄 Themed templates (Christmas, Valentine's, Travel, etc.)

## Architecture

```
/apps
  /mobile       - React Native (Expo) mobile app
  /admin        - Next.js admin dashboard
/server         - NestJS API server
/worker         - BullMQ background workers
/packages
  /shared       - Shared types and utilities
/infra          - Docker Compose and infrastructure
```

## Prerequisites

- Node.js 18+
- Docker and Docker Compose
- Expo CLI (`npm install -g expo-cli`)
- Stripe account (test mode)
- Printify account

## Quick Start

### 1. Clone and Install

```bash
git clone <repository-url>
cd photoprinter
npm install
```

### 2. Set Up Environment

```bash
cp .env.example .env
# Edit .env with your API keys
```

### 3. Start Infrastructure

```bash
docker-compose up -d
```

This starts:
- PostgreSQL (port 5432)
- Redis (port 6379)
- MinIO (port 9000, console: 9001)
- Nginx (port 80)

### 4. Run Database Migrations

```bash
npm run prisma:generate
npm run prisma:migrate
npm run seed
```

### 5. Start Development Servers

```bash
# Terminal 1 - API Server
cd server && npm run dev

# Terminal 2 - Worker
cd worker && npm run dev

# Terminal 3 - Mobile App
cd apps/mobile && npm start

# Terminal 4 - Admin (optional)
cd apps/admin && npm run dev
```

## Mobile App Development

```bash
cd apps/mobile

# Start Expo
npm start

# Run on iOS simulator
npm run ios

# Run on Android emulator
npm run android
```

## API Documentation

The API runs on `http://localhost:3000`

### Authentication

```bash
# Sign up
POST /auth/signup
{
  "email": "user@example.com",
  "password": "password123",
  "name": "John Doe"
}

# Login
POST /auth/login
{
  "email": "user@example.com",
  "password": "password123"
}
```

### Orders Flow

1. Upload image → `POST /images/upload`
2. Create design → `POST /designs`
3. Get shipping rates → `POST /orders/shipping-estimate`
4. Create payment intent → `POST /payments/create-intent`
5. Confirm payment (client-side Stripe)
6. Order auto-created via webhook
7. Track order → `GET /orders/:id`

## Stripe Webhook Setup

### Local Development (using Stripe CLI)

```bash
# Install Stripe CLI
brew install stripe/stripe-cli/stripe

# Login
stripe login

# Forward webhooks to local server
stripe listen --forward-to localhost:3000/webhooks/stripe

# Copy the webhook signing secret to .env
STRIPE_WEBHOOK_SECRET=whsec_xxxxx
```

### Production

1. Go to Stripe Dashboard → Webhooks
2. Add endpoint: `https://yourdomain.com/webhooks/stripe`
3. Select events: `payment_intent.succeeded`, `payment_intent.payment_failed`
4. Copy signing secret to environment

## Printify Setup

1. Create account at https://printify.com
2. Create a shop
3. Get API token from Settings → API
4. Add to `.env`:
   ```
   PRINTIFY_API_TOKEN=your_token
   PRINTIFY_SHOP_ID=your_shop_id
   ```

## Database Schema

See `server/prisma/schema.prisma` for complete schema.

Key models:
- **User** - App users
- **Address** - Shipping addresses
- **Design** - Photo editor saves
- **Template** - Overlay templates
- **ProductCatalogItem** - Available products
- **ProductVariant** - Product sizes/options
- **Order** - Customer orders
- **Payment** - Stripe payments
- **OrderEvent** - Order status timeline

## Background Jobs

The worker processes:
- **Image rendering** - Apply filters and overlays
- **Calendar generation** - Create multi-photo calendars
- **Provider order submission** - Send to Printify
- **Status sync** - Poll provider for updates
- **Email notifications** - Order confirmations

## Storage

Images are stored in MinIO (S3-compatible) with three versions:
- **Original** - User upload
- **Preview** - Thumbnail for UI
- **Print-ready** - High-res processed file

## Product Types

- **Photo Prints** - 4x6, 5x7, 8x10
- **Posters** - 12x18, 16x20, 24x36
- **Canvas** - Gallery wraps
- **Calendar** - 12-month wall calendar

## Environment Variables Reference

See `.env.example` for all required variables.

Critical variables:
- `DATABASE_URL` - PostgreSQL connection
- `REDIS_URL` - Redis connection
- `JWT_ACCESS_SECRET` - JWT signing key
- `STRIPE_SECRET_KEY` - Stripe API key
- `STRIPE_WEBHOOK_SECRET` - Webhook signature verification
- `PRINTIFY_API_TOKEN` - Printify API access

## Troubleshooting

### Database Connection Failed

```bash
docker-compose ps  # Check if PostgreSQL is running
docker-compose logs db  # Check database logs
```

### Migrations Failed

```bash
docker-compose down
docker volume rm photoprinter_postgres-data
docker-compose up -d db
npm run prisma:migrate
```

### MinIO Access Denied

1. Open MinIO Console: http://localhost:9001
2. Login: minioadmin / minioadmin123
3. Create bucket: `snapprint`
4. Set policy to public read

### Expo Build Issues

```bash
cd apps/mobile
rm -rf node_modules
npm install
npx expo start -c
```

## Production Deployment

### Build

```bash
npm run build
```

### Deploy with Docker

```bash
docker-compose -f docker-compose.prod.yml up -d
```

### Environment

Update `.env` with production values:
- Use strong JWT secrets
- Use production Stripe keys
- Configure production database
- Set up S3 or production MinIO
- Configure domain and HTTPS

## Security Checklist

- [ ] Change default JWT secrets
- [ ] Use strong database password
- [ ] Enable HTTPS in production
- [ ] Configure CORS properly
- [ ] Set up rate limiting
- [ ] Enable Stripe webhook signature verification
- [ ] Secure MinIO with strong credentials
- [ ] Use environment-specific Stripe keys
- [ ] Validate all user inputs
- [ ] Sanitize uploaded images

## License

Proprietary - All rights reserved

## Support

For issues and questions, contact support@snapprint.com
