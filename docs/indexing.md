# Indexing Documentation

## Overview

StellarPulse implements a dual-indexing architecture to handle both classic Stellar operations (via Horizon) and Soroban smart contract events (via Soroban RPC).

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Indexer Manager                               │
│  (Coordinates indexers per network & data source)               │
└────────────────────────────┬────────────────────────────────────┘
                             │
              ┌──────────────┴──────────────┐
              ▼                             ▼
    ┌─────────────────────┐         ┌─────────────────────┐
    │   Horizon Indexer   │         │   Soroban Indexer   │
    │  (Classic Ledger)   │         │  (Contract Events)  │
    └──────────┬──────────┘         └──────────┬──────────┘
               │                               │
               ▼                               ▼
    ┌─────────────────────┐         ┌─────────────────────┐
    │  Ledger Polling     │         │  Event Polling      │
    │  (cursor-based)     │         │  (ledger range)     │
    └──────────┬──────────┘         └──────────┬──────────┘
               │                               │
               └───────────────┬───────────────┘
                               ▼
                  ┌────────────────────────┐
                  │   Event Processor      │
                  │  (Filter & Match)      │
                  └────────────┬───────────┘
                               ▼
                  ┌────────────────────────┐
                  │   Webhook Queue        │
                  │   (BullMQ/Redis)       │
                  └────────────────────────┘
```

## Horizon Indexer (Classic)

### Data Source

- **Endpoint**: Horizon REST API (`/transactions`, `/operations`, `/payments`, `/ledgers`)
- **Streaming**: Server-Sent Events (SSE) for real-time
- **Polling**: Cursor-based pagination for reliability

### Indexing Process

```typescript
// 1. Load checkpoint from database
const checkpoint = await prisma.ledgerCheckpoint.findUnique({
  where: { network, source: 'horizon' }
});

// 2. Get latest ledger from Horizon
const latestLedger = await horizonClient.getLatestLedger();

// 3. Process new ledgers sequentially
for (let seq = checkpoint.ledgerSequence + 1; seq <= latestLedger; seq++) {
  const ledger = await horizonClient.getLedger(seq);
  
  // Get all transactions in ledger
  const transactions = await horizonClient.getTransactionsForLedger(ledger.hash);
  
  for (const tx of transactions) {
    // Get operations for transaction
    const operations = await horizonClient.getOperationsForTransaction(tx.hash);
    
    for (const op of operations) {
      // Classify and persist event
      const event = classifyOperation(op, tx, seq);
      await persistEvent(event);
      
      // Process through matcher
      await eventProcessor.processEvent(event);
    }
  }
  
  // Update checkpoint
  await saveCheckpoint(seq, ledger.paging_token);
}
```

### Operation Classification

| Horizon Operation Type | StellarPulse Event Type |
|------------------------|------------------------|
| `payment` (native) | `XLM_PAYMENT` |
| `payment` (asset) | `ASSET_TRANSFER` |
| `path_payment_strict_receive` | `ASSET_TRANSFER` |
| `path_payment_strict_send` | `ASSET_TRANSFER` |
| `create_account` | `ACCOUNT_ACTIVITY` |
| `account_merge` | `ACCOUNT_ACTIVITY` |
| `manage_data` | `ACCOUNT_ACTIVITY` |
| `set_options` | `ACCOUNT_ACTIVITY` |
| `change_trust` | `ASSET_TRANSFER` |
| `invoke_host_function` | `SOROBAN_CONTRACT_INVOCATION` |

### Streaming Mode

For real-time indexing, Horizon Indexer also supports SSE streaming:

```typescript
const closeStream = await horizonClient.streamTransactions(
  account,
  async (tx) => {
    const operations = await horizonClient.getOperationsForTransaction(tx.hash);
    for (const op of operations) {
      const event = classifyOperation(op, tx, tx.ledger);
      await persistEvent(event);
      await eventProcessor.processEvent(event);
    }
  },
  { cursor: 'now' } // Start from current ledger
);
```

### Checkpointing

- **Cursor**: Horizon paging token (opaque string)
- **Ledger Sequence**: Numeric ledger number (BigInt)
- **Persistence**: After each ledger batch (configurable)
- **Recovery**: On restart, resumes from last saved checkpoint

### Rate Limit Handling

```typescript
async function withRateLimit<T>(fn: () => Promise<T>): Promise<T> {
  const maxRetries = 3;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (isRateLimitError(error) && attempt < maxRetries - 1) {
        const delay = parseRetryAfter(error) || 1000 * Math.pow(2, attempt);
        await sleep(delay);
        continue;
      }
      throw error;
    }
  }
}
```

## Soroban Indexer (Smart Contracts)

### Data Source

- **Endpoint**: Soroban RPC (`getEvents`, `getTransaction`, `getLatestLedger`)
- **Method**: Ledger-range polling (no streaming API)
- **Filtering**: Server-side by contract ID and event topics

### Indexing Process

```typescript
// 1. Load checkpoint
const checkpoint = await prisma.ledgerCheckpoint.findUnique({
  where: { network, source: 'soroban-rpc' }
});

// 2. Get active contract subscriptions
const contractFilters = await getContractFilters(network);

// 3. Get latest ledger
const latestLedger = await sorobanClient.getLatestLedger();

// 4. Process ledger range
for (let seq = checkpoint.ledgerSequence + 1; seq <= latestLedger; seq++) {
  for (const contractId of contractFilters.keys()) {
    const filter = contractFilters.get(contractId);
    
    const events = await sorobanClient.getEvents({
      contractId,
      filter: filter.topics ? { topics: filter.topics } : undefined,
      startLedger: seq,
      endLedger: seq,
      limit: 1000,
    });
    
    for (const event of events.events) {
      const parsed = sorobanClient.parseContractEvent(event);
      const eventInput = buildEventInput(parsed, seq);
      await persistEvent(eventInput);
      await eventProcessor.processEvent(eventInput);
    }
  }
  
  await saveCheckpoint(seq, seq.toString());
}
```

### Event Filtering

Soroban RPC supports server-side filtering:

```typescript
interface EventFilter {
  topics?: xdr.ScVal[];  // Event topics to match
}

// Example: Filter for 'transfer' events
const topics = [
  xdr.ScVal.scvSymbol('transfer')  // First topic = event name
];

const events = await sorobanClient.getEvents({
  contractId: 'CCONTRACT...',
  filter: { topics },
  startLedger: 1000000,
  endLedger: 1000100,
});
```

### Event Decoding

Soroban events use XDR encoding. StellarPulse decodes:

```typescript
function decodeEventTopic(topic: xdr.ScVal): string | null {
  if (topic instanceof xdr.ScVal.scvVec) {
    const first = topic.vec()[0];
    if (first instanceof xdr.ScVal.scvSymbol) return first.sym().toString();
    if (first instanceof xdr.ScVal.scvString) return first.str().toString();
  }
  if (topic instanceof xdr.ScVal.scvSymbol) return topic.sym().toString();
  if (topic instanceof xdr.ScVal.scvString) return topic.str().toString();
  return topic.toXDR('base64'); // Fallback
}

function decodeEventValue(value: xdr.ScVal): unknown {
  // Recursive XDR to JSON conversion
  // Handles: void, bool, u32/i32, u64/i64, u128/i128, bytes, string, symbol, vec, map, address
}
```

### Contract Subscription Management

Subscriptions drive which contracts are indexed:

```typescript
// IndexerManager loads active subscriptions
async function loadSubscriptions() {
  const subscriptions = await prisma.subscription.findMany({
    where: { isActive: true, eventType: { in: [SOROBAN_TYPES] } },
    select: { id: true, filters: true }
  });
  
  // Build contract filter map
  const contractFilters = new Map();
  for (const sub of subscriptions) {
    if (sub.filters.contractId) {
      contractFilters.set(sub.filters.contractId, {
        topics: sub.filters.eventTopic ? [sub.filters.eventTopic] : undefined,
      });
    }
  }
  
  sorobanIndexer.updateContractFilters(contractFilters);
}
```

## Checkpointing Strategy

### Dual Checkpoints

Each network maintains two independent checkpoints:

| Source | Table | Key Fields |
|--------|-------|------------|
| Horizon | `LedgerCheckpoint` | `network`, `cursor`, `ledgerSequence`, `source='horizon'` |
| Soroban RPC | `LedgerCheckpoint` | `network`, `cursor`, `ledgerSequence`, `source='soroban-rpc'` |

### Checkpoint Persistence

```typescript
async function saveCheckpoint(network: Network, ledgerSequence: bigint, cursor: string, source: 'horizon' | 'soroban-rpc') {
  await prisma.ledgerCheckpoint.upsert({
    where: { network },
    update: { cursor, ledgerSequence, source },
    create: { network, cursor, ledgerSequence, source },
  });
}
```

### Recovery Scenarios

| Scenario | Behavior |
|----------|----------|
| Clean shutdown | Checkpoint saved, resume from next ledger |
| Crash mid-ledger | Re-process last ledger (idempotent) |
| Network partition | Pause, retry with backoff, resume |
| Horizon/Soroban sync issue | Log warning, continue with available source |

## Backfilling

### Historical Indexing

```typescript
async function backfill(network: Network, fromLedger: bigint, toLedger: bigint) {
  const horizonIndexer = indexerManager.getHorizonIndexer(network);
  const sorobanIndexer = indexerManager.getSorobanIndexer(network);
  
  // Can run in parallel for different sources
  const [horizonResult, sorobanResult] = await Promise.all([
    horizonIndexer?.backfill(fromLedger, toLedger) ?? { processed: 0, errors: 0 },
    sorobanIndexer?.backfill(fromLedger, toLedger) ?? { processed: 0, errors: 0 },
  ]);
  
  return { horizon: horizonResult, soroban: sorobanResult };
}
```

### Backfill Considerations

- **Rate Limits**: Use slower polling interval during backfill
- **Ordering**: Process sequentially for correctness
- **Checkpointing**: Save every N ledgers (default 100)
- **Resumable**: Can pause/resume from last checkpoint
- **Monitoring**: Progress logged every 100 ledgers

## Performance Optimization

### Batching

```typescript
// Batch event persistence
async function persistEventsBatch(events: IndexedEventInput[]) {
  await prisma.indexedEvent.createMany({
    data: events.map(e => ({
      eventId: e.eventId,
      network: e.network,
      eventType: e.eventType,
      ledgerSequence: e.ledgerSequence,
      transactionHash: e.transactionHash,
      sourceAccount: e.sourceAccount,
      assetCode: e.assetCode,
      assetIssuer: e.assetIssuer,
      contractId: e.contractId,
      eventTopic: e.eventTopic,
      eventData: e.eventData,
      status: e.status,
      rawData: e.rawData,
    })),
    skipDuplicates: true, // Handles reorgs
  });
}
```

### Subscription Caching

EventMatcher caches active subscriptions with TTL:

```typescript
private subscriptionCache: Map<string, Subscription> = new Map();
private cacheExpiry: Map<string, number> = new Map();
private readonly CACHE_TTL_MS = 60000; // 1 minute
```

### Database Indexes

```sql
-- Primary query patterns
CREATE INDEX idx_events_network_ledger ON indexed_events (network, ledger_sequence DESC);
CREATE INDEX idx_events_tx_hash ON indexed_events (transaction_hash);
CREATE INDEX idx_events_source_account ON indexed_events (source_account);
CREATE INDEX idx_events_asset ON indexed_events (asset_code, asset_issuer);
CREATE INDEX idx_events_contract ON indexed_events (contract_id);
CREATE INDEX idx_events_type_status ON indexed_events (event_type, status);
CREATE INDEX idx_events_created ON indexed_events (created_at);

-- Checkpoint lookups
CREATE UNIQUE INDEX idx_checkpoint_network ON ledger_checkpoints (network);
```

## Monitoring & Observability

### Metrics

| Metric | Description |
|--------|-------------|
| `events_indexed_total` | Total events persisted |
| `events_matched_total` | Events matching subscriptions |
| `webhooks_queued_total` | Deliveries queued |
| `indexer_errors_total` | Indexer errors by type |
| `indexer_lag` | Latest ledger - indexed ledger |
| `checkpoint_age_seconds` | Time since last checkpoint |

### Health Checks

```typescript
async function getIndexerHealth(network: Network) {
  const horizon = indexerManager.getHorizonIndexer(network);
  const soroban = indexerManager.getSorobanIndexer(network);
  
  const latestLedger = await horizonClient.getLatestLedger();
  
  return {
    network,
    horizon: {
      running: horizon?.getState().isRunning,
      currentLedger: horizon?.getState().currentLedger,
      latestLedger: latestLedger.sequence,
      lag: latestLedger.sequence - Number(horizon?.getState().currentLedger ?? 0),
      errors: horizon?.getState().errors,
    },
    soroban: {
      running: soroban?.getState().isRunning,
      currentLedger: soroban?.getState().currentLedger,
      errors: soroban?.getState().errors,
    },
  };
}
```

## Limitations & Known Issues

### Horizon Limitations

1. **No streaming for all accounts**: Must stream per account or poll globally
2. **Rate limits**: Strict limits on public endpoints
3. **Reorgs**: Short reorgs possible (~1-2 ledgers)
4. **Failed transactions**: `includeFailed=false` by default

### Soroban RPC Limitations

1. **No streaming**: Must poll for events
2. **Event retention**: Limited historical event availability
3. **Topic filtering**: Limited to exact topic matching
4. **Contract discovery**: No list-contracts endpoint

### Mitigation Strategies

- Use multiple Horizon/RPC endpoints for redundancy
- Implement exponential backoff for rate limits
- Accept brief delays during reorgs
- Document data freshness expectations