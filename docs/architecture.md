# Architecture Documentation

## Overview

StellarPulse follows a modular monolith architecture with clearly separated services and background workers. This design allows for independent development and scaling while maintaining simplicity in deployment.

## System Components

```
┌─────────────────────────────────────────────────────────────────┐
│                        StellarPulse                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐             │
│  │    API      │  │  Dashboard  │  │   Worker    │             │
│  │  (Express)  │  │  (Next.js)  │  │  (Background)           │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘             │
│         │                │                │                    │
│         └────────────────┼────────────────┘                    │
│                          ▼                                     │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Shared Packages                       │   │
│  ├─────────────┬─────────────┬─────────────┬──────────────┤   │
│  │  shared     │  config     │stellar-client│event-indexer │   │
│  │  types,     │  Prisma,    │ Horizon,     │ Horizon,     │   │
│  │  utils,     │  migrations │ Soroban RPC  │ Soroban      │   │
│  │  errors     │             │              │              │   │
│  ├─────────────┼─────────────┼─────────────┼──────────────┤   │
│  │event-processor│webhook-engine              │              │   │
│  │  matching,  │ delivery,   │              │              │   │
│  │  queueing   │ retries     │              │              │   │
│  └─────────────┴─────────────┴─────────────┴──────────────┘   │
│                          │                                     │
│         ┌────────────────┼────────────────┐                    │
│         ▼                ▼                ▼                    │
│  ┌───────────┐    ┌───────────┐    ┌───────────┐              │
│  │ PostgreSQL │    │   Redis   │    │  Stellar  │              │
│  │  Database  │    │  (BullMQ) │    │  Networks │              │
│  └───────────┘    └───────────┘    └───────────┘              │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## Package Structure

### `@stellarpulse/shared`
Core types, utilities, and error classes used across all packages.

- **Types**: Network, EventType, EventStatus, SubscriptionFilters, RetryPolicy, WebhookPayload
- **Errors**: AppError, ValidationError, AuthenticationError, AuthorizationError, NotFoundError, etc.
- **Utils**: Crypto functions, ID generation, signature verification, retry calculations, IP validation

### `@stellarpulse/config`
Database configuration and Prisma schema.

- **Prisma Schema**: User, Application, ApiKey, Subscription, IndexedEvent, LedgerCheckpoint, WebhookDelivery, WebhookAttempt, WorkerStatus, UsageRecord, AuditLog
- **Migrations**: Version-controlled database schema changes

### `@stellarpulse/stellar-client`
Stellar network clients for Horizon and Soroban RPC.

- **HorizonClient**: Transaction streaming, payment operations, account details, ledger queries
- **SorobanClient**: Contract events, transaction simulation, event decoding

### `@stellarpulse/event-indexer`
Blockchain event indexing with checkpointing.

- **HorizonIndexer**: Polls Horizon for new ledgers, processes operations, classifies events
- **SorobanIndexer**: Polls Soroban RPC for contract events, handles topic filtering
- **IndexerManager**: Coordinates indexers across networks, manages subscriptions

### `@stellarpulse/event-processor`
Event filtering and subscription matching.

- **EventMatcher**: Evaluates subscription filters against indexed events
- **EventProcessor**: Creates webhook delivery jobs for matched events

### `@stellarpulse/webhook-engine`
Webhook delivery with reliability guarantees.

- **WebhookDeliverer**: HTTP delivery with HMAC signatures, timeout handling, response validation
- **RetryProcessor**: Exponential backoff, dead-letter queue, manual retry
- **WebhookVerification**: Signature verification middleware for consumers

### `apps/api`
REST API server (Express.js).

- **Routes**: Auth, Applications, API Keys, Subscriptions, Events, Deliveries, Health
- **Middleware**: Authentication (JWT/API Key), Validation (Zod), Error Handling
- **Swagger**: OpenAPI documentation at `/api/docs`

### `apps/dashboard`
Developer dashboard (Next.js 14, React 18, Tailwind CSS, shadcn/ui).

- **Pages**: Dashboard, Applications, Subscriptions, Events, Deliveries
- **Components**: Reusable UI components, forms, tables, dialogs
- **State**: SWR for data fetching, React Hook Form for forms

### `apps/worker`
Background worker process.

- **Services**: IndexerManager, EventProcessor, WebhookDeliverer, RetryProcessor
- **Lifecycle**: Graceful startup/shutdown, health monitoring

## Data Flow

### Event Indexing Flow

```
Stellar Network (Horizon/Soroban RPC)
         │
         ▼
┌────────────────────────┐
│    Indexer Manager     │
│  (per network, per     │
│   data source)         │
└───────────┬────────────┘
            │
            ▼
┌────────────────────────┐
│   Ledger Checkpoint    │  ──► PostgreSQL (LedgerCheckpoint)
│   (cursor-based)       │
└───────────┬────────────┘
            │
            ▼
┌────────────────────────┐
│  Event Classification  │  ──► PostgreSQL (IndexedEvent)
│  (type, filters, data) │
└───────────┬────────────┘
            │
            ▼
┌────────────────────────┐
│   Event Processor      │
│  (match subscriptions) │
└───────────┬────────────┘
            │
            ▼
┌────────────────────────┐
│   Webhook Queue        │  ──► Redis (BullMQ)
│  (delivery jobs)       │
└────────────────────────┘
```

### Webhook Delivery Flow

```
Redis (BullMQ Queue)
         │
         ▼
┌────────────────────────┐
│  Webhook Deliverer     │
│  (Worker Process)      │
└───────────┬────────────┘
            │
            ▼
┌────────────────────────┐
│  URL Validation        │  ──► DNS resolution, SSRF protection
│  (private IP check)    │
└───────────┬────────────┘
            │
            ▼
┌────────────────────────┐
│  HTTP POST with        │
│  HMAC-SHA256 Signature │
└───────────┬────────────┘
            │
     ┌──────┴──────┐
     ▼             ▼
 Success        Failure
     │             │
     ▼             ▼
┌─────────┐  ┌──────────────┐
│Delivered│  │Schedule Retry│
│ Status  │  │(exponential  │
│         │  │ backoff)     │
└─────────┘  └──────┬───────┘
                    │
                    ▼
            ┌──────────────┐
            │ Max Attempts │
            │ Exceeded?    │
            └──────┬───────┘
                   │
           ┌───────┴───────┐
           ▼               ▼
         No               Yes
           │               │
           ▼               ▼
      Requeue          Dead Letter
                       (manual retry)
```

## Database Design

### Key Models

**User** - Developer accounts
- email (unique), passwordHash, name

**Application** - Developer applications
- name, description, userId, environment (DEVELOPMENT/PRODUCTION)

**ApiKey** - Application API keys
- keyHash (unique, SHA-256), keyPrefix, applicationId, revokedAt, expiresAt

**Subscription** - Event subscriptions
- name, network, eventType, filters (JSON), webhookUrl, webhookSecret, isActive, retryPolicy (JSON)

**IndexedEvent** - Blockchain events
- eventId (unique), network, eventType, ledgerSequence, transactionHash, sourceAccount, assetCode, assetIssuer, contractId, eventTopic, eventData (JSON), status, rawData (JSON)

**LedgerCheckpoint** - Indexing position
- network (unique), cursor, ledgerSequence, source (horizon/soroban-rpc)

**WebhookDelivery** - Delivery tracking
- deliveryId (unique), subscriptionId, eventId, url, payload (JSON), signature, status, attempts, maxAttempts, nextRetryAt, responseCode, responseBody

**WebhookAttempt** - Individual attempt history
- deliveryId, attemptNumber, status, responseCode, responseBody, errorMessage, durationMs

**WorkerStatus** - Worker health monitoring
- workerType (unique), status, lastHeartbeat, currentLedger, processedCount, errorCount, lastError

### Indexing Strategy

- **Cursor-based**: Uses Horizon paging tokens and Soroban ledger sequences
- **Deduplication**: Unique constraint on `IndexedEvent.eventId`
- **Checkpointing**: Persists position after each ledger batch
- **Backfilling**: Supports historical range processing

## Security Architecture

### Authentication

1. **User Sessions**: JWT tokens (HS256, 7-day expiry)
2. **API Keys**: SHA-256 hashed, prefixed (`sk_live_`, `sk_test_`)
3. **Webhook Secrets**: Per-subscription, used for HMAC signatures

### Authorization

- User owns Applications and Subscriptions
- API Keys scoped to Application
- Subscription scoped to Application/User

### Webhook Security

- HMAC-SHA256 signatures on payload
- Timestamp validation (5-minute tolerance)
- SSRF protection (private IP blocking, DNS rebinding prevention)
- Request timeout (10s), response size limit (1MB)

## Scalability Considerations

### Horizontal Scaling

- **API**: Stateless, can run multiple instances behind load balancer
- **Workers**: Partition by network (each network gets dedicated indexers)
- **Queue**: BullMQ supports multiple workers consuming from same queue

### Performance Optimizations

- **Database Indexes**: On frequently queried fields (network, ledgerSequence, subscriptionId, status)
- **Subscription Caching**: In-memory cache with TTL in EventMatcher
- **Batch Processing**: Indexer processes ledgers in batches
- **Connection Pooling**: Prisma connection pool, Redis connection reuse

### Monitoring

- **Worker Health**: Heartbeat updates in WorkerStatus table
- **Metrics**: Events indexed, webhooks queued/delivered/failed
- **Logging**: Structured JSON logs with correlation IDs

## Deployment

### Docker Compose (Development)

```yaml
services:
  postgres:  # Database
  redis:     # Queue & cache
  api:       # REST API
  dashboard: # Frontend
  worker:    # Background workers
```

### Production Considerations

- Use managed PostgreSQL (RDS, Cloud SQL) and Redis (ElastiCache, Redis Cloud)
- Run API behind reverse proxy (nginx, Traefik) with TLS
- Configure rate limiting at edge
- Set up log aggregation (Datadog, Loki, etc.)
- Enable database backups and point-in-time recovery
- Use secrets manager for JWT_SECRET, database passwords

## Future Improvements

1. **Event Sourcing**: Full event log for audit trail
2. **GraphQL API**: Flexible querying for dashboard
3. **WebSocket Support**: Real-time event streaming to dashboard
4. **Multi-region**: Geographic distribution for latency
5. **Kubernetes Operator**: Custom resource definitions for subscriptions