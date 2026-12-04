# Event Model Documentation

## Overview

This document describes the event data model used throughout StellarPulse, from blockchain ingestion to webhook delivery.

## Core Event Structure

### IndexedEvent (Database)

```prisma
model IndexedEvent {
  id              String    @id @default(cuid())
  eventId         String    @unique           // evt_<random>
  network         Network                     // TESTNET, MAINNET, FUTURENET
  eventType       EventType                   // Event classification
  ledgerSequence  BigInt                      // Stellar ledger number
  transactionHash String?                     // 64-char hex
  sourceAccount   String?                     // G... account
  assetCode       String?                     // e.g., "USDC"
  assetIssuer     String?                     // G... issuer
  contractId      String?                     // C... contract
  eventTopic      String?                     // Soroban event topic
  eventData       Json                        // Structured event data
  status          EventStatus                 // OBSERVED, INCLUDED, SUCCESS, FAILED, FINALIZED
  rawData         Json                        // Original blockchain data
  createdAt       DateTime  @default(now())
}
```

### EventId Format

```
evt_<16 bytes hex> = evt_ + 32 hex characters
Example: evt_a1b2c3d4e5f6789012345678901234ab
```

Generated using cryptographically secure random bytes.

## Event Types

### 1. ACCOUNT_ACTIVITY
Account-level operations that don't involve payments.

**Operations:**
- `create_account` - New account funded
- `account_merge` - Account merged into another
- `manage_data` - Data entry added/removed
- `set_options` - Account options changed
- `change_trust` - Trustline created/updated

**EventData:**
```json
{
  "operationType": "create_account",
  "operationIndex": 0,
  "funder": "G...",
  "account": "G...",
  "startingBalance": "2.5000000"
}
```

### 2. XLM_PAYMENT
Native XLM (lumens) payments.

**Operations:**
- `payment` - Direct XLM payment

**EventData:**
```json
{
  "operationType": "payment",
  "operationIndex": 0,
  "amount": "100.0000000",
  "from": "GSOURCE...",
  "to": "GDEST...",
  "assetType": "native"
}
```

### 3. ASSET_TRANSFER
Non-native asset transfers (issued assets).

**Operations:**
- `payment` - Direct asset payment
- `path_payment_strict_receive` - Path payment (receive amount fixed)
- `path_payment_strict_send` - Path payment (send amount fixed)
- `change_trust` - Trustline limit change

**EventData:**
```json
{
  "operationType": "payment",
  "operationIndex": 0,
  "amount": "500.0000000",
  "from": "GSOURCE...",
  "to": "GDEST...",
  "assetType": "credit_alphanum4",
  "assetCode": "USDC",
  "assetIssuer": "GISSUER..."
}
```

### 4. TRANSACTION_STATUS
Transaction success/failure status changes.

**EventData:**
```json
{
  "operationType": "transaction_status",
  "operationIndex": 0,
  "transactionHash": "abc123...",
  "successful": true,
  "feeCharged": "100",
  "operationsCount": 2,
  "status": "SUCCESS"
}
```

### 5. SOROBAN_CONTRACT_EVENT
Events emitted by Soroban smart contracts via `env.events().publish()`.

**EventData:**
```json
{
  "topic": ["transfer", "from", "to", "amount"],
  "value: {
    "from": "GSOURCE...",
    "to": "GDEST...",
    "amount": "1000000"
  },
  "contractId": "CCONTRACT...",
  "inSuccessfulContractCall": true
}
```

**Decoded Format:**
```json
{
  "topic": "transfer",
  "value": {
    "from": "GSOURCE...",
    "to": "GDEST...",
    "amount": "1000000"
  },
  "contractId": "CCONTRACT..."
}
```

### 6. SOROBAN_CONTRACT_INVOCATION
Contract function invocations (successful or failed).

**EventData:**
```json
{
  "operationType": "invoke_host_function",
  "operationIndex": 0,
  "contractId": "CCONTRACT...",
  "functionName": "transfer",
  "auth": [...],
  "successful": true
}
```

## Event Status Lifecycle

```
OBSERVED → INCLUDED → SUCCESS/FAILED → FINALIZED
                ↓
            (reorg possible)
```

| Status | Description | Horizon | Soroban |
|--------|-------------|---------|---------|
| `OBSERVED` | Seen in stream, not in ledger yet | Streaming API | - |
| `INCLUDED` | In ledger, not confirmed | Ledger closed | Transaction included |
| `SUCCESS` | Successful execution | `successful=true` | `status=SUCCESS` |
| `FAILED` | Failed execution | `successful=false` | `status=FAILED` |
| `FINALIZED` | Immutable (enough confirmations) | ~10 ledgers | ~10 ledgers |

**Note:** Never treat `OBSERVED` or `INCLUDED` as confirmed. Only `SUCCESS`/`FINALIZED` for payments, `FINALIZED` for critical operations.

## Webhook Payload

### Standard Fields

```typescript
interface WebhookPayload {
  eventId: string;              // evt_...
  eventType: EventType;         // ASSET_TRANSFER, etc.
  network: Network;             // TESTNET, MAINNET, FUTURENET
  transactionHash?: string;     // 64-char hex
  ledgerSequence: string;       // Stringified BigInt
  sourceAccount?: string;       // G...
  assetCode?: string;           // USDC
  assetIssuer?: string;         // G...
  contractId?: string;          // C...
  eventTopic?: string;          // transfer
  timestamp: string;            // ISO 8601
  data: Record<string, unknown>; // Event-specific data
}
```

### Headers

| Header | Value |
|--------|-------|
| `Content-Type` | `application/json` |
| `User-Agent` | `StellarPulse/1.0` |
| `X-StellarPulse-Delivery` | `wh_<16 bytes hex>` |
| `X-StellarPulse-Event` | `evt_<16 bytes hex>` |
| `X-StellarPulse-Signature` | HMAC-SHA256 hex |
| `X-StellarPulse-Timestamp` | ISO 8601 |

### Signature Algorithm

```
signature = HMAC-SHA256(payload + "." + secret)
```

Where:
- `payload` = JSON string of webhook body
- `secret` = Per-subscription webhook secret
- `.` = Literal dot separator

**Verification:**
```javascript
const expected = crypto.createHash('sha256')
  .update(`${JSON.stringify(payload)}.${secret}`)
  .digest('hex');
const valid = crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
```

## Event Deduplication

### Strategy

1. **Unique EventId**: Every event gets a unique `eventId` at ingestion
2. **Database Constraint**: Unique index on `IndexedEvent.eventId`
3. **SubscriptionEvent Link**: Unique constraint on `(subscriptionId, eventId)`
4. **DeliveryId**: Unique per delivery attempt

### Idempotency Keys

- **Event Level**: `eventId` - Prevents duplicate indexing
- **Subscription Level**: `(subscriptionId, eventId)` - Prevents duplicate matching
- **Delivery Level**: `deliveryId` - Prevents duplicate webhook sends

## Filtering Model

### SubscriptionFilters

```typescript
interface SubscriptionFilters {
  account?: string;           // Exact match on sourceAccount
  assetCode?: string;         // Exact match on assetCode
  assetIssuer?: string;       // Exact match on assetIssuer
  contractId?: string;        // Exact match on contractId
  eventTopic?: string;        // Exact match on eventTopic (Soroban)
  transactionTypes?: string[]; // Match operationType
  successStatus?: boolean;    // true=SUCCESS, false=FAILED
  minAmount?: string;         // Numeric comparison on amount
  maxAmount?: string;         // Numeric comparison on amount
}
```

### Matching Logic

All specified filters must match (AND logic). Unspecified filters are ignored.

```javascript
function matches(event, filters) {
  if (filters.account && event.sourceAccount !== filters.account) return false;
  if (filters.assetCode && event.assetCode !== filters.assetCode) return false;
  if (filters.assetIssuer && event.assetIssuer !== filters.assetIssuer) return false;
  if (filters.contractId && event.contractId !== filters.contractId) return false;
  if (filters.eventTopic && event.eventTopic !== filters.eventTopic) return false;
  if (filters.successStatus !== undefined) {
    const isSuccess = event.status === EventStatus.SUCCESS || event.status === EventStatus.FINALIZED;
    if (isSuccess !== filters.successStatus) return false;
  }
  if (filters.minAmount || filters.maxAmount) {
    const amount = parseFloat(extractAmount(event));
    if (filters.minAmount && amount < parseFloat(filters.minAmount)) return false;
    if (filters.maxAmount && amount > parseFloat(filters.maxAmount)) return false;
  }
  return true;
}
```

## Data Source Mapping

### Horizon (Classic)

| Event Type | Horizon Endpoint | Operation Types |
|------------|------------------|-----------------|
| ACCOUNT_ACTIVITY | `/accounts/{id}/operations` | create_account, account_merge, manage_data, set_options, change_trust |
| XLM_PAYMENT | `/accounts/{id}/payments` | payment (native) |
| ASSET_TRANSFER | `/accounts/{id}/payments` | payment, path_payment_*, change_trust (asset) |
| TRANSACTION_STATUS | `/transactions` | All |

### Soroban RPC

| Event Type | RPC Method | Notes |
|------------|------------|-------|
| SOROBAN_CONTRACT_EVENT | `getEvents` | Filter by contractId, topics, ledger range |
| SOROBAN_CONTRACT_INVOCATION | `getEvents` + `getTransaction` | InvokeHostFunction operations |

## Performance Considerations

### Indexing Strategy

```sql
-- Primary query patterns
CREATE INDEX idx_events_network_ledger ON indexed_events (network, ledger_sequence DESC);
CREATE INDEX idx_events_tx_hash ON indexed_events (transaction_hash);
CREATE INDEX idx_events_source_account ON indexed_events (source_account);
CREATE INDEX idx_events_asset ON indexed_events (asset_code, asset_issuer);
CREATE INDEX idx_events_contract ON indexed_events (contract_id);
CREATE INDEX idx_events_type_status ON indexed_events (event_type, status);
```

### Event Data Size

- `eventData`: Typically 200-2000 bytes
- `rawData`: Full Horizon/Soroban response (1-10KB)
- Stored as JSONB for efficient querying

## Versioning

Event model version tracked via:
- `eventData.__version` (future)
- API version in URL (`/api/v1/`)
- Database migrations for schema changes

Breaking changes require:
1. New event type (not modifying existing)
2. New API version
3. Migration period with both versions