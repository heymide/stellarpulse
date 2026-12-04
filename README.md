# StellarPulse

Real-time Stellar blockchain event indexing, monitoring and webhook infrastructure.

[![CI](https://github.com/stellarpulse/stellarpulse/workflows/CI/badge.svg)](https://github.com/stellarpulse/stellarpulse/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D20-brightgreen)](https://nodejs.org)

StellarPulse provides reusable infrastructure for developers to monitor Stellar blockchain activity, subscribe to specific events, and receive reliable webhook notifications without independently building blockchain indexers and event-delivery systems.

## Features

- **Developer Account & API Management** - Registration, authentication, application management, API keys with rotation/revocation
- **Stellar Blockchain Event Indexer** - Real-time monitoring via Horizon (classic) and Soroban RPC (smart contracts)
- **Flexible Event Subscriptions** - Filter by account, asset, contract, transaction type, network, and success status
- **Reliable Webhook Delivery** - HMAC-SHA256 signatures, exponential backoff, dead-letter queues, manual retry
- **REST API & Dashboard** - Complete API with Swagger docs and a dark-mode developer dashboard
- **Soroban Contract Monitoring** - Real-time contract event monitoring with topic filtering
- **Multi-Network Support** - Testnet, Mainnet, and Futurenet

## Architecture

```
stellarpulse/
├── apps/
│   ├── api/          # Express.js REST API
│   ├── dashboard/    # Next.js developer dashboard
│   └── worker/       # Background workers (indexer, processor, webhook delivery)
├── packages/
│   ├── shared/       # Shared types, utilities, errors
│   ├── config/       # Prisma schema, database config
│   ├── stellar-client/  # Horizon & Soroban RPC clients
│   ├── event-indexer/   # Blockchain event indexing
│   ├── event-processor/ # Event filtering & subscription matching
│   └── webhook-engine/  # Webhook delivery & retry logic
└── docker-compose.yml
```

## Quick Start

### Prerequisites

- Node.js 20+
- PostgreSQL 16+
- Redis 7+
- pnpm 8+

### Local Development

1. Clone the repository:
```bash
git clone https://github.com/stellarpulse/stellarpulse.git
cd stellarpulse
```

2. Install dependencies:
```bash
pnpm install
```

3. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. Start infrastructure:
```bash
docker-compose up -d postgres redis
```

5. Run database migrations:
```bash
pnpm db:migrate
```

6. Start development servers:
```bash
pnpm dev
```

This starts:
- API at http://localhost:3001
- Dashboard at http://localhost:3000
- API Docs at http://localhost:3001/api/docs

### Docker

```bash
docker-compose up -d
```

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://stellarpulse:stellarpulse@localhost:5432/stellarpulse` |
| `REDIS_HOST` | Redis host | `localhost` |
| `REDIS_PORT` | Redis port | `6379` |
| `JWT_SECRET` | JWT signing secret | Required |
| `JWT_EXPIRES_IN` | JWT expiration | `7d` |
| `PORT` | API port | `3001` |
| `NETWORKS` | Comma-separated networks | `TESTNET` |
| `CORS_ORIGIN` | CORS origin for dashboard | `http://localhost:3000` |

### Networks

| Network | Horizon URL | Soroban RPC URL |
|---------|-------------|-----------------|
| TESTNET | https://horizon-testnet.stellar.org | https://soroban-testnet.stellar.org:443 |
| MAINNET | https://horizon.stellar.org | https://soroban-mainnet.stellar.org:443 |
| FUTURENET | https://horizon-futurenet.stellar.org | https://rpc-futurenet.stellar.org:443 |

## API Usage

### Authentication

```bash
# Register
curl -X POST http://localhost:3001/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email": "dev@example.com", "password": "securepass123", "name": "Developer"}'

# Login
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "dev@example.com", "password": "securepass123"}'
```

### Create Application

```bash
curl -X POST http://localhost:3001/api/v1/apps \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"name": "My Stellar App", "environment": "DEVELOPMENT"}'
```

### Create API Key

```bash
curl -X POST http://localhost:3001/api/v1/apps/<app-id>/keys \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"name": "Production Key"}'
```

### Create Subscription

```bash
curl -X POST http://localhost:3001/api/v1/subscriptions \
  -H "X-API-Key: sk_live_..." \
  -H "Content-Type: application/json" \
  -d '{
    "name": "USDC Payment Monitoring",
    "network": "TESTNET",
    "eventType": "ASSET_TRANSFER",
    "filters": {"assetCode": "USDC"},
    "webhookUrl": "https://your-app.com/webhooks/stellar"
  }'
```

### Webhook Payload

```json
{
  "eventId": "evt_abc123",
  "eventType": "ASSET_TRANSFER",
  "network": "TESTNET",
  "transactionHash": "a1b2c3...",
  "ledgerSequence": "12345678",
  "sourceAccount": "G...",
  "assetCode": "USDC",
  "assetIssuer": "G...",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "data": {
    "amount": "100.0000000",
    "from": "G...",
    "to": "G...",
    "assetType": "credit_alphanum4"
  }
}
```

### Verify Webhook Signature

```javascript
const crypto = require('crypto');

function verifyWebhook(payload, secret, signature) {
  const expected = crypto.createHash('sha256')
    .update(`${JSON.stringify(payload)}.${secret}`)
    .digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}
```

## Event Types

| Event Type | Description | Data Source |
|------------|-------------|-------------|
| `ACCOUNT_ACTIVITY` | Account creation, merges, data changes | Horizon |
| `XLM_PAYMENT` | Native XLM payments | Horizon |
| `ASSET_TRANSFER` | Asset transfers (payments, path payments, trustlines) | Horizon |
| `TRANSACTION_STATUS` | Transaction success/failure | Horizon |
| `SOROBAN_CONTRACT_EVENT` | Contract events emitted via `env.events().publish()` | Soroban RPC |
| `SOROBAN_CONTRACT_INVOCATION` | Contract function invocations | Soroban RPC |

## Subscription Filters

```typescript
interface SubscriptionFilters {
  account?: string;           // Stellar account address (G...)
  assetCode?: string;         // Asset code (e.g., "USDC")
  assetIssuer?: string;       // Asset issuer account (G...)
  contractId?: string;        // Contract ID (C...)
  eventTopic?: string;        // Event topic for Soroban events
  transactionTypes?: string[]; // Operation types to filter
  successStatus?: boolean;    // true=success, false=failed
  minAmount?: string;         // Minimum amount
  maxAmount?: string;         // Maximum amount
}
```

## Webhook Delivery

### Retry Policy

```json
{
  "maxAttempts": 5,
  "baseDelayMs": 1000,
  "maxDelayMs": 300000,
  "backoffMultiplier": 2
}
```

### Delivery Headers

| Header | Description |
|--------|-------------|
| `X-StellarPulse-Delivery` | Unique delivery ID |
| `X-StellarPulse-Event` | Event ID |
| `X-StellarPulse-Signature` | HMAC-SHA256 signature |
| `X-StellarPulse-Timestamp` | ISO 8601 timestamp |

### Security

- Webhook URLs are validated against private IP ranges, localhost, and cloud metadata endpoints
- DNS rebinding protection via re-resolution at delivery time
- HMAC-SHA256 signatures for payload verification
- Request timeout: 10 seconds
- Max response size: 1MB

## Development

### Project Structure

```
packages/
├── shared/           # Types, errors, utilities
├── config/           # Prisma schema, database
├── stellar-client/   # Horizon & Soroban clients
├── event-indexer/    # Ledger polling, checkpointing
├── event-processor/  # Event matching, webhook queueing
└── webhook-engine/   # Delivery, retries, verification
```

### Running Tests

```bash
# All tests
pnpm test

# Specific package
pnpm --filter @stellarpulse/shared test
pnpm --filter @stellarpulse/stellar-client test
```

### Database Commands

```bash
# Generate Prisma client
pnpm db:generate

# Push schema changes
pnpm db:push

# Run migrations
pnpm db:migrate

# Open Prisma Studio
pnpm db:studio
```

## Contributing

We welcome contributions! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

### Good First Issues

- Add integration tests for Soroban event decoding
- Implement webhook delivery metrics endpoint
- Add support for Futurenet network
- Create example webhook consumer applications
- Improve dashboard accessibility

## Security

See [SECURITY.md](SECURITY.md) for security policies and vulnerability reporting.

## License

MIT License - see [LICENSE](LICENSE) for details.

## Links

- [Stellar SDK Documentation](https://stellar.github.io/js-stellar-sdk/)
- [Horizon API Reference](https://developers.stellar.org/docs/data/horizon/api-reference)
- [Soroban RPC Documentation](https://soroban.stellar.org/docs/rpc)
- [Drips Wave Programme](https://drips.network/wave)

## Support

- GitHub Issues: [github.com/stellarpulse/stellarpulse/issues](https://github.com/stellarpulse/stellarpulse/issues)
- Discussions: [github.com/stellarpulse/stellarpulse/discussions](https://github.com/stellarpulse/stellarpulse/discussions)