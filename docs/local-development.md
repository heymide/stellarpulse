# Local Development Guide

## Prerequisites

### Required Software

| Tool | Version | Installation |
|------|---------|--------------|
| Node.js | 20+ | [nodejs.org](https://nodejs.org/) |
| pnpm | 8+ | `npm install -g pnpm` |
| PostgreSQL | 16+ | [postgresql.org](https://www.postgresql.org/download/) |
| Redis | 7+ | [redis.io](https://redis.io/download/) |
| Docker | 24+ | [docker.com](https://www.docker.com/) |
| Git | 2.40+ | [git-scm.com](https://git-scm.com/) |

### Optional Tools

- **ngrok** - For testing webhooks locally: `ngrok http 3002`
- **Postman/Insomnia** - API testing
- **Prisma Studio** - Database GUI: `pnpm db:studio`

## Quick Start

### 1. Clone & Install

```bash
git clone https://github.com/stellarpulse/stellarpulse.git
cd stellarpulse

# Install all dependencies
pnpm install
```

### 2. Environment Setup

```bash
# Copy example environment
cp .env.example .env

# Edit with your values (at minimum: JWT_SECRET)
# Generate a secure secret:
# openssl rand -base64 32
```

### 3. Start Infrastructure

```bash
# Start PostgreSQL and Redis
docker-compose up -d postgres redis

# Verify they're healthy
docker-compose ps
```

### 4. Database Setup

```bash
# Generate Prisma client
pnpm db:generate

# Run migrations
pnpm db:migrate

# Optional: Open Prisma Studio
pnpm db:studio
```

### 5. Start Development Servers

```bash
# Terminal 1: API server
pnpm dev:api

# Terminal 2: Dashboard
pnpm dev:dashboard

# Terminal 3: Worker (optional)
pnpm dev:worker
```

Or start all at once:
```bash
pnpm dev
```

### 6. Verify

- **API**: http://localhost:3001/api/docs
- **Dashboard**: http://localhost:3000
- **Health**: http://localhost:3001/health

## Detailed Setup

### Database Configuration

#### Local PostgreSQL (without Docker)

```bash
# Create database and user
psql -U postgres -c "CREATE USER stellarpulse WITH PASSWORD 'stellarpulse';"
psql -U postgres -c "CREATE DATABASE stellarpulse OWNER stellarpulse;"
psql -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE stellarpulse TO stellarpulse;"

# Update .env
DATABASE_URL=postgresql://stellarpulse:stellarpulse@localhost:5432/stellarpulse?schema=public
```

#### Connection Pooling (Production-like)

```bash
# Add to .env for PgBouncer
DATABASE_URL=postgresql://stellarpulse:stellarpulse@localhost:6432/stellarpulse?schema=public&pgbouncer=true
```

### Redis Configuration

```bash
# Local Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# With password
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your-password
# DATABASE_URL=redis://:your-password@localhost:6379
```

### Network Configuration

```bash
# Single network (default)
NETWORKS=TESTNET

# Multiple networks
NETWORKS=TESTNET,MAINNET,FUTURENET
```

### Custom Horizon/Soroban Endpoints

For local Stellar networks (e.g., Stellar Quickstart):

```bash
# .env additions
TESTNET_HORIZON_URL=http://localhost:8000
TESTNET_SOROBAN_RPC_URL=http://localhost:8000/soroban/rpc
```

## Development Workflow

### Running Tests

```bash
# All tests
pnpm test

# Specific package
pnpm --filter @stellarpulse/shared test
pnpm --filter @stellarpulse/event-processor test

# Watch mode
pnpm --filter @stellarpulse/shared test --watch

# Coverage
pnpm test --coverage
```

### Linting & Formatting

```bash
# Lint all packages
pnpm lint

# Type check
pnpm -r exec tsc --noEmit
```

### Database Operations

```bash
# Generate client after schema changes
pnpm db:generate

# Push schema (dev only, no migrations)
pnpm db:push

# Create migration
pnpm db:migrate dev --name "add_new_field"

# Apply migrations
pnpm db:migrate deploy

# Reset database (dev only)
pnpm db:migrate reset

# Seed data
pnpm db:seed
```

### Building

```bash
# Build all packages
pnpm build

# Build specific app
pnpm build:api
pnpm build:dashboard
pnpm build:worker
```

## Webhook Testing with ngrok

### Setup

```bash
# Install ngrok
# https://ngrok.com/download

# Start tunnel to webhook consumer
ngrok http 3002
```

### Configure Webhook

Use the ngrok HTTPS URL in your subscription:

```json
{
  "webhookUrl": "https://abc123.ngrok-free.app/webhooks/stellar"
}
```

### Test Event

Trigger a test event from the dashboard or API:

```bash
curl -X POST http://localhost:3001/api/v1/subscriptions/<id>/test-webhook \
  -H "X-API-Key: sk_live_..."
```

## Debugging

### API Logs

```bash
# Follow API logs
docker-compose logs -f api

# Or in dev mode, check terminal output
```

### Worker Logs

```bash
# Follow worker logs
docker-compose logs -f worker
```

### Database Queries

```bash
# Prisma query logging
DEBUG=prisma:query pnpm dev:api
```

### Redis Queue Inspection

```bash
# Connect to Redis
redis-cli

# Check queues
> KEYS bull:*
> LRANGE bull:webhook-delivery:wait 0 -1
```

## Common Issues

### Port Conflicts

```bash
# Check what's using ports
lsof -i :3000  # Dashboard
lsof -i :3001  # API
lsof -i :5432  # PostgreSQL
lsof -i :6379  # Redis

# Change ports in .env
PORT=3001
# Dashboard: next.config.js
```

### Database Connection Issues

```bash
# Verify PostgreSQL is running
docker-compose ps postgres
pg_isready -h localhost -p 5432 -U stellarpulse

# Check DATABASE_URL format
postgresql://user:pass@host:port/db?schema=public
```

### Migration Errors

```bash
# Reset and re-run (dev only!)
pnpm db:migrate reset
pnpm db:migrate dev
```

### TypeScript Errors

```bash
# Regenerate Prisma client
pnpm db:generate

# Clear TypeScript cache
rm -rf node_modules/.cache
pnpm -r exec tsc --noEmit
```

## IDE Setup

### VS Code Extensions

Recommended extensions:
- **ESLint** - Linting
- **Prettier** - Formatting
- **Prisma** - Schema support
- **Tailwind CSS** - Dashboard styling
- **REST Client** - API testing

### Settings (`.vscode/settings.json`)

```json
{
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit"
  },
  "typescript.tsdk": "node_modules/typescript/lib",
  "prisma.enableDebugLogs": true
}
```

## Testing Stellar Integration

### Testnet Accounts

Use Stellar Laboratory to create testnet accounts:
https://laboratory.stellar.org/#account-creator?network=testnet

### Fund Testnet Account

```bash
# Friendbot
curl "https://friendbot.stellar.org?addr=GYOURACCOUNT..."

# Or use laboratory
```

### Test Transactions

```bash
# Send test payment via Laboratory
# https://laboratory.stellar.org/#payment?network=testnet
```

### Soroban Testnet

Deploy test contracts:
```bash
# Install Soroban CLI
cargo install --locked soroban-cli

# Deploy example contract
soroban contract deploy \
  --wasm target/wasm32-unknown-unknown/release/contract.wasm \
  --source your-account \
  --network testnet
```

## Environment Variables Reference

### Required

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection | `postgresql://user:pass@localhost:5432/db` |
| `REDIS_HOST` | Redis host | `localhost` |
| `REDIS_PORT` | Redis port | `6379` |
| `JWT_SECRET` | JWT signing key (32+ chars) | `openssl rand -base64 32` |

### Optional

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3001` | API server port |
| `NODE_ENV` | `development` | Environment |
| `JWT_EXPIRES_IN` | `7d` | Token expiry |
| `NETWORKS` | `TESTNET` | Comma-separated networks |
| `CORS_ORIGIN` | `http://localhost:3000` | Dashboard URL |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001/api/v1` | Dashboard API URL |

## Performance Tuning (Local)

### Database

```bash
# Increase connections for local dev
# postgresql.conf
max_connections = 100
shared_buffers = 256MB
```

### Redis

```bash
# Increase maxmemory for local dev
# redis.conf
maxmemory 256mb
maxmemory-policy allkeys-lru
```

### Node.js

```bash
# Increase memory limit
export NODE_OPTIONS="--max-old-space-size=4096"
```

## Useful Commands

```bash
# Full reset (careful!)
docker-compose down -v
rm -rf node_modules
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm dev

# Check service health
curl http://localhost:3001/health
curl http://localhost:3001/health/stellar
curl http://localhost:3001/health/workers

# View all routes
curl http://localhost:3001/api/docs.json | jq '.paths | keys[]'

# Test authentication
curl -X POST http://localhost:3001/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"password123"}'
```

## Contributing

See [CONTRIBUTING.md](../CONTRIBUTING.md) for contribution guidelines.