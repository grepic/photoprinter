# SnapPrint Pro - Deployment Guide

## Production Deployment

### Prerequisites

- VPS with Ubuntu 20.04+ (2GB RAM minimum, 4GB recommended)
- Docker and Docker Compose installed
- Domain name pointed to your server
- Stripe account (production keys)
- Printify account with API access

### Step 1: Server Setup

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Clone repository
git clone <your-repo-url> snapprint-pro
cd snapprint-pro
```

### Step 2: Environment Configuration

```bash
# Copy environment template
cp .env.example .env

# Edit .env with production values
nano .env
```

**Critical environment variables:**

```bash
# Database
DATABASE_URL=postgresql://snapprint:STRONG_PASSWORD@db:5432/snapprint_db

# JWT Secrets (generate strong random strings)
JWT_ACCESS_SECRET=your-super-secure-random-string-here
JWT_REFRESH_SECRET=another-super-secure-random-string-here

# Stripe (PRODUCTION keys)
STRIPE_SECRET_KEY=sk_live_your_production_key
STRIPE_PUBLISHABLE_KEY=pk_live_your_production_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret

# Printify
PRINTIFY_API_TOKEN=your_production_token
PRINTIFY_SHOP_ID=your_shop_id

# Storage (use AWS S3 in production)
STORAGE_PROVIDER=s3
AWS_ACCESS_KEY_ID=your_aws_key
AWS_SECRET_ACCESS_KEY=your_aws_secret
AWS_S3_BUCKET=snapprint-production
AWS_REGION=us-east-1

# App URLs
API_URL=https://api.yourdomain.com
FRONTEND_URL=https://yourdomain.com
```

### Step 3: SSL/TLS Setup

Install Certbot and get SSL certificates:

```bash
sudo apt install certbot python3-certbot-nginx

# Get certificate for your domain
sudo certbot certonly --standalone -d yourdomain.com -d api.yourdomain.com
```

Update nginx configuration:

```nginx
server {
    listen 443 ssl http2;
    server_name api.yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    location / {
        proxy_pass http://api:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### Step 4: Build and Deploy

```bash
# Build production images
docker-compose -f docker-compose.prod.yml build

# Start services
docker-compose -f docker-compose.prod.yml up -d

# Run migrations
docker-compose exec api npx prisma migrate deploy

# Seed database
docker-compose exec api npm run seed
```

### Step 5: Stripe Webhook Setup

1. Go to Stripe Dashboard → Webhooks
2. Add endpoint: `https://api.yourdomain.com/api/webhooks/stripe`
3. Select events:
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
4. Copy signing secret to `.env` as `STRIPE_WEBHOOK_SECRET`
5. Restart API: `docker-compose restart api`

### Step 6: Monitoring

Set up logging and monitoring:

```bash
# View logs
docker-compose logs -f

# View specific service
docker-compose logs -f api

# Set up log rotation
sudo nano /etc/docker/daemon.json
```

Add log rotation config:

```json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
```

### Step 7: Backup Strategy

**Database Backups:**

```bash
# Create backup script
cat > backup.sh << 'EOF'
#!/bin/bash
BACKUP_DIR="/backups/postgres"
mkdir -p $BACKUP_DIR
docker-compose exec -T db pg_dump -U snapprint snapprint_db | gzip > $BACKUP_DIR/backup_$(date +%Y%m%d_%H%M%S).sql.gz
# Keep only last 7 days
find $BACKUP_DIR -name "backup_*.sql.gz" -mtime +7 -delete
EOF

chmod +x backup.sh

# Add to crontab (daily at 2 AM)
(crontab -l 2>/dev/null; echo "0 2 * * * /path/to/backup.sh") | crontab -
```

**S3 Backups:**

Enable versioning on your S3 bucket and set up lifecycle policies.

### Step 8: Security Hardening

```bash
# Configure firewall
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable

# Disable password authentication for SSH
sudo nano /etc/ssh/sshd_config
# Set: PasswordAuthentication no
sudo systemctl restart sshd

# Set up fail2ban
sudo apt install fail2ban
sudo systemctl enable fail2ban
```

### Step 9: Performance Optimization

**Enable Redis caching:**

```typescript
// In your API, add caching layer
import Redis from 'ioredis';
const redis = new Redis(process.env.REDIS_URL);
```

**Configure PostgreSQL:**

```bash
# Adjust PostgreSQL settings for production
docker-compose exec db psql -U snapprint -d snapprint_db

# Inside psql:
ALTER SYSTEM SET shared_buffers = '256MB';
ALTER SYSTEM SET effective_cache_size = '1GB';
ALTER SYSTEM SET maintenance_work_mem = '64MB';
```

### Step 10: Mobile App Deployment

**iOS (App Store):**

```bash
cd apps/mobile
eas build --platform ios
eas submit --platform ios
```

**Android (Play Store):**

```bash
cd apps/mobile
eas build --platform android
eas submit --platform android
```

## Production Checklist

- [ ] SSL certificates installed and auto-renewing
- [ ] All environment variables set with production values
- [ ] Stripe webhooks configured with production endpoint
- [ ] Database backups running daily
- [ ] S3 bucket with versioning enabled
- [ ] Monitoring and alerting set up
- [ ] Firewall configured
- [ ] Rate limiting enabled
- [ ] CORS configured for production domains
- [ ] Error tracking set up (e.g., Sentry)
- [ ] CDN configured for static assets
- [ ] Mobile apps deployed to stores

## Scaling Considerations

### Horizontal Scaling

1. **API Servers:** Add more API containers behind a load balancer
2. **Workers:** Scale worker containers based on queue depth
3. **Database:** Consider read replicas for high traffic

### Vertical Scaling

1. **Database:** Increase CPU/RAM for PostgreSQL
2. **Redis:** Increase memory for caching
3. **API/Worker:** Increase container resources

### Cost Optimization

1. Use reserved instances for predictable workload
2. Implement S3 lifecycle policies
3. Enable database query caching
4. Use CloudFlare for CDN and DDoS protection

## Troubleshooting

### Database Connection Issues

```bash
# Check database status
docker-compose exec db pg_isready -U snapprint

# View database logs
docker-compose logs db
```

### Worker Not Processing Jobs

```bash
# Check Redis connection
docker-compose exec redis redis-cli ping

# View worker logs
docker-compose logs worker

# Check queue status
docker-compose exec redis redis-cli
> LLEN bullmq:orders:waiting
```

### High Memory Usage

```bash
# Check container stats
docker stats

# Restart services
docker-compose restart api worker
```

## Maintenance

### Update Application

```bash
# Pull latest code
git pull origin main

# Rebuild containers
docker-compose build

# Run migrations
docker-compose exec api npx prisma migrate deploy

# Restart services
docker-compose up -d
```

### Database Migrations

```bash
# Create new migration
cd server
npx prisma migrate dev --name migration_name

# Apply to production
docker-compose exec api npx prisma migrate deploy
```

## Support

For issues and questions:
- GitHub Issues: <repository-url>/issues
- Email: support@snapprint.com
