# SnapPrint Pro - Quick Start Guide

Get SnapPrint Pro up and running in under 5 minutes!

## Prerequisites

- Node.js 18+ installed
- Docker and Docker Compose installed
- Stripe test account (free)
- Printify account (free)

## Step 1: Clone and Setup

```bash
git clone <repository-url>
cd photoprinter

# Copy environment file
cp .env.example .env
```

## Step 2: Configure API Keys

Edit `.env` and add your keys:

```bash
# Stripe (get from https://dashboard.stripe.com/test/apikeys)
STRIPE_SECRET_KEY=sk_test_your_key_here
STRIPE_PUBLISHABLE_KEY=pk_test_your_key_here

# Printify (get from https://printify.com/app/account/api)
PRINTIFY_API_TOKEN=your_token_here
PRINTIFY_SHOP_ID=your_shop_id_here
```

## Step 3: Start Backend

```bash
# Using Make (recommended)
make setup

# Or manual setup
docker-compose up -d
npm install
cd server && npx prisma generate && npx prisma migrate deploy && npm run seed
```

Wait for all services to start (about 30 seconds).

## Step 4: Start Mobile App

```bash
cd apps/mobile
npm install
npm start
```

Scan the QR code with Expo Go app on your phone!

## Step 5: Test the Flow

1. **Sign Up**: Create a new account in the app
2. **Take Photo**: Use camera or choose from library
3. **Edit**: Apply filters and presets
4. **Select Product**: Choose print size
5. **Add Address**: Enter shipping details
6. **Checkout**: Use Stripe test card: `4242 4242 4242 4242`

## Test Card Numbers

Use these Stripe test cards:

- **Success**: 4242 4242 4242 4242
- **Decline**: 4000 0000 0000 0002
- **3D Secure**: 4000 0025 0000 3155

Any future expiry date and any 3-digit CVC work.

## Access Points

- **API Server**: http://localhost:3000/api
- **MinIO Console**: http://localhost:9001 (minioadmin / minioadmin123)
- **Database**: localhost:5432 (snapprint / snapprint123)

## Verify Installation

```bash
# Check all services are running
docker-compose ps

# Should show:
# - snapprint-db (healthy)
# - snapprint-redis (healthy)
# - snapprint-minio (healthy)
# - snapprint-api (running)
# - snapprint-worker (running)
```

## Useful Commands

```bash
# View logs
docker-compose logs -f

# Stop everything
docker-compose down

# Restart services
docker-compose restart

# Open database viewer
cd server && npx prisma studio
```

## Troubleshooting

### "Port already in use"

```bash
# Check what's using the port
lsof -i :3000

# Stop the service or change the port in docker-compose.yml
```

### "Cannot connect to Docker"

```bash
# Start Docker Desktop or Docker daemon
# On macOS: Open Docker Desktop
# On Linux: sudo systemctl start docker
```

### "Database migration failed"

```bash
# Reset database
docker-compose down -v
docker-compose up -d db
cd server && npx prisma migrate deploy
```

### Mobile app won't connect

1. Make sure your phone and computer are on the same network
2. Update `API_URL` in `apps/mobile/app.config.js`:
   ```javascript
   apiUrl: 'http://YOUR_COMPUTER_IP:3000/api'
   ```

## Next Steps

- Read the full [README.md](README.md)
- Check out [API Documentation](API.md)
- See [DEPLOYMENT.md](DEPLOYMENT.md) for production setup
- Review [CONTRIBUTING.md](CONTRIBUTING.md) to contribute

## Need Help?

- Check existing issues: <repository-url>/issues
- Create a new issue with logs and error messages
- Join our community: <discord-link>

Happy printing! 📸✨
