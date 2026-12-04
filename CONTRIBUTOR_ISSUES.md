# Contributor Issues for Drips Wave

This document contains 15+ genuine development issues organized by category, suitable for open-source contribution cycles.

---

## Good First Issues

### 1. Add Health Check Endpoint for Individual Networks
**Problem**: Current `/health/stellar` returns all networks at once. Consumers need per-network health checks.
**Solution**: Add `GET /health/stellar/:network` endpoint returning single network status.
**Acceptance Criteria**: 
- Endpoint returns Horizon and Soroban RPC status for specified network
- Proper 404 for invalid network
- Documented in Swagger
**Files**: `apps/api/src/routes/health.ts`, `docs/api-reference.md`
**Dependencies**: None
**Complexity**: Low (2-4 hours)
**Outcome**: Better monitoring granularity

### 2. Add Request ID Middleware and Logging
**Problem**: No request correlation IDs for debugging across services.
**Solution**: Add middleware generating `X-Request-ID` header, include in all logs.
**Acceptance Criteria**:
- Unique ID per request (UUID v4)
- Added to response headers
- Included in structured log output
**Files**: `apps/api/src/middleware/request-id.ts`, `apps/api/src/index.ts`
**Dependencies**: None
**Complexity**: Low (1-2 hours)
**Outcome**: Improved observability

### 3. Create Webhook Consumer Example in Python
**Problem**: Only Node.js webhook consumer example exists.
**Solution**: Add Python Flask/FastAPI example with signature verification.
**Acceptance Criteria**:
- Working Python example in `examples/webhook-consumer-python/`
- Signature verification implementation
- README with setup instructions
**Files**: `examples/webhook-consumer-python/`
**Dependencies**: None
**Complexity**: Low (3-4 hours)
**Outcome**: Multi-language example coverage

---

## Stellar SDK Integration

### 4. Add Support for Claimable Balances
**Problem**: Claimable balance operations (`create_claimable_balance`, `claim_claimable_balance`) not indexed.
**Solution**: Classify and index these operations as new event types or under ACCOUNT_ACTIVITY.
**Acceptance Criteria**:
- Operations detected and persisted
- Event data includes balance ID, claimants, amount
- Subscription filters support asset/claimant
**Files**: `packages/stellar-client/src/horizon-client.ts`, `packages/event-indexer/src/horizon-indexer.ts`
**Dependencies**: Stellar SDK supports these operations
**Complexity**: Medium (4-8 hours)
**Outcome**: Complete operation coverage

### 5. Implement Horizon Effect Indexing
**Problem**: Only operations indexed; effects (ledger entry changes) not captured.
**Solution**: Add `/effects` endpoint polling for detailed state changes.
**Acceptance Criteria**:
- Effects fetched per transaction/operation
- Stored in new `IndexedEffect` model or extended `IndexedEvent`
- Useful for balance tracking, trustline changes
**Files**: `packages/stellar-client/src/horizon-client.ts`, `packages/event-indexer/src/horizon-indexer.ts`, `packages/config/prisma/schema.prisma`
**Dependencies**: Horizon effects endpoint
**Complexity**: High (8-16 hours)
**Outcome**: Granular state change visibility

### 6. Add Transaction Envelope XDR Parsing
**Problem**: Raw transaction XDR not parsed for detailed analysis.
**Solution**: Parse transaction envelope XDR to extract operations, signatures, memo.
**Acceptance Criteria**:
- XDR parsing utility in stellar-client
- Transaction details include decoded operations
- Available in event rawData and API
**Files**: `packages/stellar-client/src/xdr-parser.ts`, `packages/event-indexer/src/horizon-indexer.ts`
**Dependencies**: `@stellar/stellar-sdk` xdr module
**Complexity**: Medium (6-10 hours)
**Outcome**: Rich transaction introspection

---

## Event Indexing

### 7. Implement Ledger Reorg Detection
**Problem**: Short reorgs (1-2 ledgers) may cause missed or duplicate events.
**Solution**: Detect reorgs by comparing checkpoint ledger hash with current chain.
**Acceptance Criteria**:
- On restart, verify last N ledger hashes match
- If mismatch, re-index from divergence point
- Log reorg events for monitoring
**Files**: `packages/event-indexer/src/horizon-indexer.ts`, `packages/event-indexer/src/indexer-manager.ts`
**Dependencies**: Horizon ledger hash endpoint
**Complexity**: High (10-20 hours)
**Outcome**: Data consistency guarantee

### 8. Add Parallel Ledger Processing
**Problem**: Sequential ledger processing limits throughput.
**Solution**: Process multiple ledgers concurrently with ordering guarantees.
**Acceptance Criteria**:
- Configurable parallelism (default 3)
- Events emitted in ledger order
- Checkpoint only advances after all prior ledgers complete
**Files**: `packages/event-indexer/src/horizon-indexer.ts`
**Dependencies**: None
**Complexity**: High (8-16 hours)
**Outcome**: Higher indexing throughput

### 9. Implement Indexer Metrics Export (Prometheus)
**Problem**: No standardized metrics export for monitoring systems.
**Solution**: Add `/metrics` endpoint with Prometheus format.
**Acceptance Criteria**:
- Metrics: events_indexed, webhook_queued, errors, lag, checkpoint_age
- Per-network labels
- Compatible with Prometheus/Grafana
**Files**: `apps/api/src/routes/metrics.ts`, `apps/api/src/index.ts`
**Dependencies**: `prom-client` package
**Complexity**: Medium (4-8 hours)
**Outcome**: Production monitoring readiness

---

## Soroban Monitoring

### 10. Add Contract Spec/ABI Fetching and Decoding
**Problem**: Soroban event values only decoded as generic XDR; no structured types.
**Solution**: Fetch contract WASM/ABI, generate TypeScript types, decode events with schema.
**Acceptance Criteria**:
- ABI fetching from contract deployment or registry
- Structured event decoding (typed values)
- Fallback to generic decoding
**Files**: `packages/stellar-client/src/soroban-client.ts`, `packages/stellar-client/src/contract-abi.ts`
**Dependencies**: `soroban-spec` tools, contract metadata
**Complexity**: High (16-30 hours)
**Outcome**: Developer-friendly event payloads

### 11. Implement Contract State Subscription
**Problem**: Only events monitored; ledger entry changes (state) not tracked.
**Solution**: Add subscription type for contract ledger entry changes via `getLedgerEntries`.
**Acceptance Criteria**:
- New event type: `SOROBAN_CONTRACT_STATE`
- Filters: contractId, ledger keys
- Polling detects create/update/delete
**Files**: `packages/stellar-client/src/soroban-client.ts`, `packages/event-indexer/src/soroban-indexer.ts`, `packages/shared/src/types.ts`
**Dependencies**: Soroban RPC `getLedgerEntries`
**Complexity**: High (10-20 hours)
**Outcome**: Complete contract observability

### 12. Add Example Soroban Contract for Testing
**Problem**: No deployable example contract for end-to-end testing.
**Solution**: Create simple Rust contract (increment, transfer events) with deployment scripts.
**Acceptance Criteria**:
- Contract in `examples/soroban-contract/`
- Cargo.toml with dependencies
- Deploy script for testnet
- Integration test in CI
**Files**: `examples/soroban-contract/`
**Dependencies**: Rust, Soroban CLI
**Complexity**: Medium (6-10 hours)
**Outcome**: Testable Soroban integration

---

## Webhook Infrastructure

### 13. Add Webhook Delivery Batching
**Problem**: Each event triggers separate webhook; high-volume subscriptions overwhelm consumers.
**Solution**: Batch multiple events into single webhook payload (configurable size/time window).
**Acceptance Criteria**:
- Subscription config: `batchSize`, `batchWindowMs`
- Batched payload: `{ events: [...], batchId, count }`
- Signature covers entire batch
- Backward compatible (default: no batching)
**Files**: `packages/webhook-engine/src/batch-processor.ts`, `packages/event-processor/src/event-processor.ts`, `packages/shared/src/types.ts`
**Dependencies**: None
**Complexity**: High (10-20 hours)
**Outcome**: Consumer-friendly high-volume delivery

### 14. Implement Webhook Circuit Breaker
**Problem**: Failing endpoints keep receiving retries, wasting resources.
**Solution**: Circuit breaker pattern - stop deliveries after consecutive failures, auto-recover.
**Acceptance Criteria**:
- Configurable: failure threshold, timeout, half-open requests
- Per-endpoint state (URL + subscription)
- Metrics: circuit_open, circuit_closed
- Manual reset via API
**Files**: `packages/webhook-engine/src/circuit-breaker.ts`, `packages/webhook-engine/src/webhook-deliverer.ts`
**Dependencies**: None
**Complexity**: Medium (6-12 hours)
**Outcome**: Resilient delivery system

### 15. Add Webhook HMAC Key Rotation API
**Problem**: No way to rotate webhook secrets without downtime.
**Solution**: Support multiple active secrets with versioning, gradual rotation.
**Acceptance Criteria**:
- Subscription stores secret versions: `[{ version, secret, createdAt, activeUntil }]`
- Sign with latest, verify with all active
- API: `POST /subscriptions/:id/secrets/rotate`
- Automatic cleanup of expired secrets
**Files**: `packages/webhook-engine/src/secret-manager.ts`, `apps/api/src/routes/subscriptions.ts`, `packages/config/prisma/schema.prisma`
**Dependencies**: Database migration
**Complexity**: Medium (6-10 hours)
**Outcome**: Zero-downtime secret rotation

---

## Backend API

### 16. Add GraphQL API Endpoint
**Problem**: REST API requires multiple requests for related data.
**Solution**: Add GraphQL endpoint for flexible querying.
**Acceptance Criteria**:
- Schema: User, Application, Subscription, Event, Delivery
- Queries: nested relationships, filtering, pagination
- Mutations: create/update subscriptions
- Playground at `/api/graphql`
**Files**: `apps/api/src/graphql/`, `apps/api/src/index.ts`
**Dependencies**: `graphql-yoga` or `apollo-server`
**Complexity**: High (20-40 hours)
**Outcome**: Flexible data access

### 17. Implement API Key Scopes/Permissions
**Problem**: API keys have full application access.
**Solution**: Add scopes: `subscriptions:read`, `subscriptions:write`, `events:read`, `deliveries:read`, `webhooks:retry`.
**Acceptance Criteria**:
- ApiKey model adds `scopes` field
- Middleware validates scope per endpoint
- Dashboard UI for scope selection
- Default: all scopes for backward compat
**Files**: `packages/config/prisma/schema.prisma`, `apps/api/src/middleware/auth.ts`, `apps/api/src/routes/api-keys.ts`
**Dependencies**: Database migration
**Complexity**: Medium (8-16 hours)
**Outcome**: Least-privilege API access

### 18. Add Usage Quotas and Billing Preparation
**Problem**: No usage limits or tracking for potential monetization.
**Solution**: Add quota enforcement: events/month, deliveries/month, active subscriptions.
**Acceptance Criteria**:
- Application model: `plan` (FREE, PRO, ENTERPRISE), `quotas` JSON
- Middleware checks quotas before indexing/delivery
- UsageRecord tracks daily counts
- API returns quota headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`
**Files**: `packages/config/prisma/schema.prisma`, `apps/api/src/middleware/quotas.ts`, `apps/api/src/routes/`
**Dependencies**: Database migration
**Complexity**: High (16-30 hours)
**Outcome**: Foundation for SaaS billing

---

## Dashboard

### 19. Add Real-time Event Stream (WebSocket)
**Problem**: Dashboard polls for events; not real-time.
**Solution**: WebSocket connection for live event updates.
**Acceptance Criteria**:
- `/ws/events` endpoint with subscription filters
- Dashboard shows live event feed
- Auto-reconnect on disconnect
- Fallback to polling
**Files**: `apps/api/src/websocket/`, `apps/dashboard/src/hooks/useEventStream.ts`
**Dependencies**: `ws` or `socket.io`
**Complexity**: High (12-24 hours)
**Outcome**: Live dashboard experience

### 20. Implement Dark/Light Theme Toggle
**Problem**: Dashboard only supports dark mode.
**Solution**: Add theme switching with persistence.
**Acceptance Criteria**:
- Toggle in header/user menu
- Persists in localStorage
- Respects system preference
- All components styled for both themes
**Files**: `apps/dashboard/src/app/providers.tsx`, `apps/dashboard/src/components/theme-toggle.tsx`, `apps/dashboard/tailwind.config.ts`
**Dependencies**: None
**Complexity**: Low (3-6 hours)
**Outcome**: Better UX

### 21. Add Subscription Creation Wizard
**Problem**: Creating subscriptions requires knowing filter syntax.
**Solution**: Multi-step wizard with network-specific guidance.
**Acceptance Criteria**:
- Step 1: Select event type (with descriptions)
- Step 2: Network-specific filter form
- Step 3: Webhook URL validation (live check)
- Step 4: Review and create
- Tooltips explaining each filter
**Files**: `apps/dashboard/src/app/dashboard/subscriptions/new/page.tsx`
**Dependencies**: None
**Complexity**: Medium (8-16 hours)
**Outcome**: Lower barrier to entry

---

## Testing

### 22. Add Integration Tests for Stellar Testnet
**Problem**: Unit tests mock Stellar; no real network validation.
**Solution**: Separate test suite hitting actual Testnet (opt-in).
**Acceptance Criteria**:
- `pnpm test:integration` command
- Tests: account creation, payment, contract deploy/invoke
- Uses dedicated testnet accounts (funded by friendbot)
- CI runs weekly (not on every PR)
- Documented in CONTRIBUTING.md
**Files**: `tests/integration/`, `package.json`
**Dependencies**: Testnet access, friendbot
**Complexity**: High (16-30 hours)
**Outcome**: Confidence in real network compatibility

### 23. Add Contract Tests for Event Matching
**Problem**: EventMatcher tests use mocked Prisma; no DB verification.
**Solution**: Integration tests with real PostgreSQL (testcontainers).
**Acceptance Criteria**:
- Testcontainers for PostgreSQL/Redis
- Full flow: index event → match → queue webhook
- Test all filter combinations
- Run in CI
**Files**: `tests/integration/event-matching.test.ts`
**Dependencies**: `testcontainers` package
**Complexity**: Medium (8-16 hours)
**Outcome**: Verified matching logic

### 24. Add Load Testing Script
**Problem**: No performance benchmarks.
**Solution**: k6 or Artillery script simulating high event throughput.
**Acceptance Criteria**:
- Script in `tests/load/`
- Scenarios: 100, 1000, 10000 events/sec
- Measures: latency, throughput, error rate, memory
- Results documented in PERFORMANCE.md
**Files**: `tests/load/`, `docs/performance.md`
**Dependencies**: k6 or Artillery
**Complexity**: Medium (6-12 hours)
**Outcome**: Performance baselines

---

## Security

### 25. Add API Request Signing (Optional)
**Problem**: API keys in headers can leak in logs.
**Solution**: Optional HMAC request signing for sensitive operations.
**Acceptance Criteria**:
- New auth scheme: `Authorization: StellarPulse-HMAC <signature>`
- Signature covers: method, path, timestamp, body hash
- Timestamp validation (5 min)
- Per-API-key opt-in
- Documented in API reference
**Files**: `apps/api/src/middleware/hmac-auth.ts`, `apps/api/src/routes/`
**Dependencies**: None
**Complexity**: Medium (6-12 hours)
**Outcome**: Enhanced API security

### 26. Implement Audit Log Retention Policy
**Problem**: Audit logs grow unbounded.
**Solution**: Configurable retention with automatic cleanup.
**Acceptance Criteria**:
- Environment variable: `AUDIT_LOG_RETENTION_DAYS` (default 90)
- Cron job deletes old entries
- Archive option before delete (S3/Blob)
- Admin API to trigger/manual cleanup
**Files**: `apps/worker/src/retention.ts`, `apps/worker/src/index.ts`
**Dependencies**: Cron scheduler
**Complexity**: Low (4-8 hours)
**Outcome**: Compliance-ready logging

---

## Documentation

### 27. Create Video Tutorial Series
**Problem**: Text docs only; some learners prefer video.
**Solution**: Short (5-10 min) videos for key workflows.
**Acceptance Criteria**:
- Videos: Quickstart, Dashboard Tour, Webhook Setup, Soroban Monitoring
- Hosted on YouTube/GitHub
- Linked from README
- Captions/transcripts
**Files**: `docs/videos/`, `README.md`
**Dependencies**: Recording setup
**Complexity**: Medium (8-16 hours)
**Outcome**: Accessible learning

### 28. Add Architecture Decision Records (ADRs)
**Problem**: Key architectural decisions not documented.
**Solution**: ADR format in `docs/adr/` for major choices.
**Acceptance Criteria**:
- ADRs for: Monolith vs Microservices, BullMQ vs Kafka, Prisma vs Raw SQL, Horizon vs Soroban
- Template: Context, Decision, Consequences
- Numbered sequentially
**Files**: `docs/adr/`
**Dependencies**: None
**Complexity**: Low (4-8 hours)
**Outcome**: Preserved architectural knowledge

---

## Performance

### 29. Add Database Connection Pooling (PgBouncer)
**Problem**: Direct Prisma connections exhaust PostgreSQL under load.
**Solution**: Configure PgBouncer in transaction mode.
**Acceptance Criteria**:
- Docker Compose includes PgBouncer
- Prisma config for PgBouncer (`?pgbouncer=true`)
- Connection limits configured
- Documented in local-development.md
**Files**: `docker-compose.yml`, `apps/api/src/index.ts`, `docs/local-development.md`
**Dependencies**: PgBouncer image
**Complexity**: Low (3-6 hours)
**Outcome**: Production-ready database scaling

### 30. Implement Event Indexing Checkpoint Compression
**Problem**: Frequent checkpoint writes cause DB contention.
**Solution**: Batch checkpoint updates, write every N ledgers or T seconds.
**Acceptance Criteria**:
- Configurable: `checkpointBatchSize`, `checkpointIntervalMs`
- In-memory buffer with periodic flush
- Crash recovery: replay from last persisted + buffer
- Metrics: checkpoint_write_latency
**Files**: `packages/event-indexer/src/horizon-indexer.ts`, `packages/event-indexer/src/soroban-indexer.ts`
**Dependencies**: None
**Complexity**: Medium (6-12 hours)
**Outcome**: Reduced DB write amplification

---

## Issue Templates

Each issue above should be created in GitHub with:
- Labels: category, `good first issue` (where applicable), `help wanted`
- Assignee: unassigned
- Milestone: appropriate release
- Description template from this document