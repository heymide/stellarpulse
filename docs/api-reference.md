# API Reference

Base URL: `http://localhost:3001/api/v1`

All endpoints return JSON with consistent structure:
```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

Error responses:
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message",
    "details": {}
  }
}
```

## Authentication

### Register
```http
POST /auth/register
Content-Type: application/json

{
  "email": "dev@example.com",
  "password": "securepass123",
  "name": "Developer Name"
}
```
**Response:** `201 Created` - Returns user object and JWT token

### Login
```http
POST /auth/login
Content-Type: application/json

{
  "email": "dev@example.com",
  "password": "securepass123"
}
```
**Response:** `200 OK` - Returns user object and JWT token

### Get Current User
```http
GET /auth/me
Authorization: Bearer <token>
```
**Response:** `200 OK` - Returns current user object

---

## Applications

### Create Application
```http
POST /apps
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "My Stellar App",
  "description": "Monitor USDC payments",
  "environment": "DEVELOPMENT"
}
```
**Response:** `201 Created`

### List Applications
```http
GET /apps?page=1&limit=20
Authorization: Bearer <token>
```
**Response:** `200 OK` - Paginated list with counts

### Get Application
```http
GET /apps/:id
Authorization: Bearer <token>
```
**Response:** `200 OK` - Includes API keys and subscriptions

### Update Application
```http
PATCH /apps/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Updated Name",
  "description": "Updated description"
}
```
**Response:** `200 OK`

### Delete Application
```http
DELETE /apps/:id
Authorization: Bearer <token>
```
**Response:** `204 No Content`

---

## API Keys

### Create API Key
```http
POST /apps/:appId/keys
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Production Key",
  "expiresAt": "2025-12-31T23:59:59.000Z"
}
```
**Response:** `201 Created` - Returns key **only once** (save it!)

### List API Keys
```http
GET /apps/:appId/keys
Authorization: Bearer <token>
```
**Response:** `200 OK` - Keys without full secret

### Revoke API Key
```http
DELETE /apps/:appId/keys/:keyId
Authorization: Bearer <token>
```
**Response:** `204 No Content`

### Rotate API Key
```http
POST /apps/:appId/keys/:keyId/rotate
Authorization: Bearer <token>
```
**Response:** `200 OK` - Returns new key **only once**

---

## Subscriptions

### Create Subscription (API Key Auth)
```http
POST /subscriptions
X-API-Key: sk_live_...
Content-Type: application/json

{
  "name": "USDC Payment Monitoring",
  "description": "Monitor USDC transfers",
  "network": "TESTNET",
  "eventType": "ASSET_TRANSFER",
  "filters": {
    "assetCode": "USDC",
    "account": "G...",
    "successStatus": true
  },
  "webhookUrl": "https://your-app.com/webhooks/stellar",
  "webhookSecret": "optional-custom-secret",
  "retryPolicy": {
    "maxAttempts": 5,
    "baseDelayMs": 1000,
    "maxDelayMs": 300000,
    "backoffMultiplier": 2
  }
}
```
**Response:** `201 Created`

### List Subscriptions
```http
GET /subscriptions?page=1&limit=20
Authorization: Bearer <token>
```
**Response:** `200 OK` - Paginated list

### Get Subscription
```http
GET /subscriptions/:id
Authorization: Bearer <token>
```
**Response:** `200 OK` - Includes recent deliveries

### Update Subscription
```http
PATCH /subscriptions/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Updated Name",
  "filters": { "assetCode": "XLM" },
  "webhookUrl": "https://new-url.com/webhook",
  "isActive": true
}
```
**Response:** `200 OK`

### Delete Subscription
```http
DELETE /subscriptions/:id
Authorization: Bearer <token>
```
**Response:** `204 No Content`

### Activate Subscription
```http
POST /subscriptions/:id/activate
Authorization: Bearer <token>
```
**Response:** `200 OK`

### Deactivate Subscription
```http
POST /subscriptions/:id/deactivate
Authorization: Bearer <token>
```
**Response:** `200 OK`

---

## Events

### List Events
```http
GET /events?page=1&limit=20&network=TESTNET&eventType=ASSET_TRANSFER&account=G...&assetCode=USDC&status=SUCCESS&fromLedger=1000000&toLedger=2000000&fromDate=2024-01-01T00:00:00Z&toDate=2024-01-31T23:59:59Z
Authorization: Bearer <token>
```
**Response:** `200 OK` - Paginated list

### Get Event
```http
GET /events/:eventId
Authorization: Bearer <token>
```
**Response:** `200 OK` - Includes raw data and matched subscriptions

### Event Statistics
```http
GET /events/stats/summary?network=TESTNET&fromDate=2024-01-01T00:00:00Z&toDate=2024-01-31T23:59:59Z
Authorization: Bearer <token>
```
**Response:** `200 OK` - Counts by type, network, status

---

## Deliveries

### List Deliveries
```http
GET /deliveries?page=1&limit=20&subscriptionId=sub_123&status=FAILED&fromDate=2024-01-01T00:00:00Z&toDate=2024-01-31T23:59:59Z
Authorization: Bearer <token>
```
**Response:** `200 OK` - Includes attempts history

### Get Delivery
```http
GET /deliveries/:id
Authorization: Bearer <token>
```
**Response:** `200 OK` - Full delivery with all attempts

### Retry Delivery
```http
POST /deliveries/:id/retry
Authorization: Bearer <token>
```
**Response:** `200 OK` - Re-queues delivery

### Delivery Statistics
```http
GET /deliveries/stats/summary?fromDate=2024-01-01T00:00:00Z&toDate=2024-01-31T23:59:59Z
Authorization: Bearer <token>
```
**Response:** `200 OK` - Counts by status

---

## Health Checks

### General Health
```http
GET /health
```
**Response:** `200 OK` - Service status, uptime, version

### Stellar Network Health
```http
GET /health/stellar
```
**Response:** `200 OK` / `503 Service Unavailable` - Per-network Horizon & Soroban RPC status

### Worker Health
```http
GET /health/workers
```
**Response:** `200 OK` - Worker statuses, heartbeats, processed counts

### Database Health
```http
GET /health/database
```
**Response:** `200 OK` / `503 Service Unavailable` - Connection test

### Redis Health
```http
GET /health/redis
```
**Response:** `200 OK` / `503 Service Unavailable` - Connection test

---

## Webhook Payload Format

All webhook deliveries include:

```json
{
  "eventId": "evt_abc123...",
  "eventType": "ASSET_TRANSFER",
  "network": "TESTNET",
  "transactionHash": "a1b2c3...",
  "ledgerSequence": "12345678",
  "sourceAccount": "G...",
  "assetCode": "USDC",
  "assetIssuer": "G...",
  "contractId": "C...",
  "eventTopic": "transfer",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "data": {
    "amount": "100.0000000",
    "from": "G...",
    "to": "G...",
    "assetType": "credit_alphanum4"
  }
}
```

### Headers

| Header | Description |
|--------|-------------|
| `X-StellarPulse-Delivery` | Unique delivery ID (`wh_...`) |
| `X-StellarPulse-Event` | Event ID (`evt_...`) |
| `X-StellarPulse-Signature` | HMAC-SHA256 signature |
| `X-StellarPulse-Timestamp` | ISO 8601 timestamp |

### Signature Verification

```javascript
const crypto = require('crypto');

function verify(payload, secret, signature) {
  const expected = crypto.createHash('sha256')
    .update(`${JSON.stringify(payload)}.${secret}`)
    .digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}
```

---

## Event Types & Filters

### Event Types

| Type | Description | Data Source |
|------|-------------|-------------|
| `ACCOUNT_ACTIVITY` | Account creation, merges, data changes | Horizon |
| `XLM_PAYMENT` | Native XLM payments | Horizon |
| `ASSET_TRANSFER` | Asset payments, path payments, trustlines | Horizon |
| `TRANSACTION_STATUS` | Transaction success/failure | Horizon |
| `SOROBAN_CONTRACT_EVENT` | Contract events (`env.events().publish()`) | Soroban RPC |
| `SOROBAN_CONTRACT_INVOCATION` | Contract function calls | Soroban RPC |

### Subscription Filters

```typescript
interface SubscriptionFilters {
  account?: string;           // Stellar account (G...)
  assetCode?: string;         // Asset code (e.g., "USDC")
  assetIssuer?: string;       // Asset issuer (G...)
  contractId?: string;        // Contract ID (C...)
  eventTopic?: string;        // Event topic for Soroban
  transactionTypes?: string[]; // Operation types
  successStatus?: boolean;    // true=success, false=failed
  minAmount?: string;         // Minimum amount
  maxAmount?: string;         // Maximum amount
}
```

### Networks

| Network | Horizon | Soroban RPC |
|---------|---------|-------------|
| `TESTNET` | horizon-testnet.stellar.org | soroban-testnet.stellar.org:443 |
| `MAINNET` | horizon.stellar.org | soroban-mainnet.stellar.org:443 |
| `FUTURENET` | horizon-futurenet.stellar.org | rpc-futurenet.stellar.org:443 |

---

## Rate Limits

- **API**: 1000 requests per 15 minutes per IP
- **Auth**: 10 requests per minute per IP
- **Webhook Delivery**: 10 concurrent per worker

---

## Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `VALIDATION_ERROR` | 400 | Request validation failed |
| `AUTHENTICATION_ERROR` | 401 | Missing/invalid credentials |
| `AUTHORIZATION_ERROR` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `CONFLICT` | 409 | Resource already exists |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests |
| `EXTERNAL_SERVICE_ERROR` | 502 | Upstream service failure |
| `INTERNAL_ERROR` | 500 | Unexpected server error |