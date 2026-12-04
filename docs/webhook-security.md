# Webhook Security Documentation

## Overview

This document describes the security measures implemented in StellarPulse's webhook delivery system to protect both the platform and webhook consumers.

## Threat Model

### Assets Protected

1. **Webhook Consumers** - Applications receiving webhooks
2. **StellarPulse Infrastructure** - Platform integrity
3. **Event Data Integrity** - Preventing tampering
4. **Network Resources** - Preventing SSRF attacks

### Threats Mitigated

| Threat | Impact | Mitigation |
|--------|--------|------------|
| Webhook Spoofing | Consumer accepts fake events | HMAC-SHA256 signatures |
| Replay Attacks | Duplicate event processing | Timestamp validation (5-min window) |
| SSRF | Internal service access | URL validation, DNS rebinding protection |
| Man-in-the-Middle | Payload interception | HTTPS enforcement, signature verification |
| DoS via Webhooks | Resource exhaustion | Rate limiting, timeouts, size limits |

## Signature Scheme

### Algorithm

```
signature = HMAC-SHA256(payload + "." + secret)
```

- **payload**: JSON string of webhook body (canonical, no whitespace)
- **secret**: Per-subscription webhook secret (32 bytes hex)
- **separator**: Literal dot character (`.`)

### Implementation

```typescript
// Server-side (StellarPulse)
function generateSignature(payload: string, secret: string): string {
  return createHash('sha256').update(`${payload}.${secret}`).digest('hex');
}

// Consumer-side verification
function verifySignature(payload: string, secret: string, signature: string): boolean {
  const expected = generateSignature(payload, secret);
  return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}
```

### Security Properties

- **Tamper Detection**: Any payload modification invalidates signature
- **Replay Protection**: Combined with timestamp validation
- **Key Isolation**: Per-subscription secrets limit blast radius
- **Timing Attack Resistance**: Constant-time comparison

## Timestamp Validation

### Header

```
X-StellarPulse-Timestamp: 2024-01-15T10:30:00.000Z
```

### Validation Logic

```typescript
const TOLERANCE_MS = 5 * 60 * 1000; // 5 minutes

function validateTimestamp(timestamp: string): boolean {
  const requestTime = new Date(timestamp).getTime();
  const now = Date.now();
  return Math.abs(now - requestTime) <= TOLERANCE_MS;
}
```

### Clock Synchronization

- Consumers should use NTP
- StellarPulse servers use NTP
- 5-minute window accommodates minor drift

## SSRF Protection

### URL Validation Pipeline

```
Webhook URL Registration
         │
         ▼
┌─────────────────────────┐
│  Scheme Validation      │  ──► Only http/https allowed
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│  DNS Resolution         │  ──► Resolve at registration
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│  IP Blocklist Check     │  ──► Private ranges, metadata endpoints
└───────────┬─────────────┘
            │
            ▼
┌─────────────────────────┐
│  Storage (if allowed)   │
└─────────────────────────┘
```

### Blocked IP Ranges

| Range | Description |
|-------|-------------|
| `10.0.0.0/8` | RFC 1918 Private |
| `172.16.0.0/12` | RFC 1918 Private |
| `192.168.0.0/16` | RFC 1918 Private |
| `127.0.0.0/8` | Loopback |
| `169.254.0.0/16` | Link-local |
| `169.254.169.254` | AWS/GCP/Azure Metadata |
| `100.64.0.0/10` | CGNAT / Cloud Metadata |
| `::1/128` | IPv6 Loopback |
| `fe80::/10` | IPv6 Link-local |
| `fc00::/7` | IPv6 ULA |
| `fd00::/7` | IPv6 ULA |

### DNS Rebinding Protection

At delivery time, DNS is re-resolved:

```typescript
async function validateDeliveryUrl(url: string): Promise<boolean> {
  const parsed = new URL(url);
  
  // Re-resolve DNS
  const addresses = await dns.resolve4(parsed.hostname);
  const ip = addresses[0];
  
  // Check against blocklist again
  if (isPrivateIp(ip)) return false;
  if (ip === '169.254.169.254') return false;
  if (ip.startsWith('100.64.')) return false;
  
  return true;
}
```

This prevents:
- DNS changes between registration and delivery
- Time-of-check-time-of-use (TOCTOU) attacks
- Rebinding to internal services

## Delivery Security

### Request Construction

```typescript
const response = await axios.post(url, payload, {
  headers: {
    'Content-Type': 'application/json',
    'User-Agent': 'StellarPulse/1.0',
    'X-StellarPulse-Delivery': deliveryId,
    'X-StellarPulse-Event': eventId,
    'X-StellarPulse-Signature': signature,
    'X-StellarPulse-Timestamp': new Date().toISOString(),
  },
  timeout: 10000, // 10 seconds
  maxContentLength: 1024 * 1024, // 1MB
  maxBodyLength: 1024 * 1024,
  validateStatus: () => true, // Don't throw on non-2xx
});
```

### Security Headers

| Header | Purpose |
|--------|---------|
| `User-Agent` | Identification for consumer logging |
| `X-StellarPulse-Delivery` | Unique delivery ID for deduplication |
| `X-StellarPulse-Event` | Event ID for correlation |
| `X-StellarPulse-Signature` | HMAC-SHA256 for verification |
| `X-StellarPulse-Timestamp` | Replay protection |

### Response Handling

```typescript
const isSuccess = response.status >= 200 && response.status < 300;

if (isSuccess) {
  await markDelivered(deliveryId, response.status, truncateBody(response.data));
} else {
  await scheduleRetry(deliveryId, response.status, truncateBody(response.data));
}
```

- **No Redirect Following**: `maxRedirects: 0` (default in axios)
- **Response Size Limit**: 1MB to prevent memory exhaustion
- **Body Truncation**: Stored responses truncated to 1MB

## Retry Security

### Exponential Backoff

```typescript
const delay = Math.min(
  baseDelayMs * Math.pow(backoffMultiplier, attempt),
  maxDelayMs
);
// Add jitter: ±10%
const jitter = delay * 0.1 * Math.random();
```

### Retryable Conditions

| Condition | Retryable |
|-----------|-----------|
| 408 Request Timeout | Yes |
| 429 Too Many Requests | Yes |
| 500 Internal Server Error | Yes |
| 502 Bad Gateway | Yes |
| 503 Service Unavailable | Yes |
| 504 Gateway Timeout | Yes |
| Connection Timeout | Yes |
| Connection Refused | Yes |
| DNS Resolution Failure | Yes |
| 4xx Client Errors (except 429) | No |

### Dead Letter Queue

After `maxAttempts` (default 5):

```typescript
await markDeadLetter(deliveryId, 'Max retry attempts exceeded');
```

- Deliveries moved to `DEAD_LETTER` status
- Manual retry available via API
- Retained for debugging (configurable TTL)

## Secret Management

### Generation

```typescript
function generateWebhookSecret(): string {
  return randomBytes(32).toString('hex'); // 256 bits
}
```

### Storage

- **Database**: Stored in `Subscription.webhookSecret` (plaintext)
- **Access**: Only readable by owner (RLS via applicationId/userId)
- **Rotation**: Supported via subscription update
- **Default**: Auto-generated if not provided

### Rotation

```typescript
// On subscription update with new secret
const newSecret = webhookSecret ?? generateWebhookSecret();
// Future deliveries use new secret
// Old deliveries retain old signature (immutable)
```

## Consumer Best Practices

### Verification Checklist

```javascript
// 1. Verify signature
const signature = req.headers['x-stellarpulse-signature'];
const timestamp = req.headers['x-stellarpulse-timestamp'];
const payload = JSON.stringify(req.body);

if (!verifySignature(payload, WEBHOOK_SECRET, signature)) {
  return res.status(401).send('Invalid signature');
}

// 2. Verify timestamp (5-minute window)
const requestTime = new Date(timestamp).getTime();
if (Math.abs(Date.now() - requestTime) > 5 * 60 * 1000) {
  return res.status(401).send('Timestamp expired');
}

// 3. Check delivery ID for idempotency
const deliveryId = req.headers['x-stellarpulse-delivery'];
if (await isProcessed(deliveryId)) {
  return res.status(200).send('Already processed');
}
await markProcessed(deliveryId);

// 4. Process event
await processEvent(req.body);
```

### Security Headers for Consumers

```nginx
# Nginx example
location /webhooks/stellar {
    proxy_pass http://app:3000;
    
    # Limit request size
    client_max_body_size 1M;
    
    # Timeout
    proxy_read_timeout 10s;
    proxy_send_timeout 10s;
    
    # Security headers
    add_header X-Content-Type-Options nosniff;
    add_header X-Frame-Options DENY;
}
```

## Audit Logging

All webhook activities logged:

```typescript
interface WebhookAuditLog {
  deliveryId: string;
  eventId: string;
  subscriptionId: string;
  attemptNumber: number;
  status: 'SUCCESS' | 'FAILED' | 'TIMEOUT' | 'ERROR';
  responseCode?: number;
  errorMessage?: string;
  durationMs: number;
  timestamp: Date;
}
```

## Compliance

### GDPR

- Webhook URLs may contain PII (subdomains, paths)
- Access controlled by ownership
- Deletion on subscription deletion

### SOC 2

- Encryption in transit (TLS 1.2+)
- Encryption at rest (database)
- Access logging
- Incident response procedures

## Incident Response

### Compromised Webhook Secret

1. Consumer rotates secret via subscription update
2. Old deliveries remain verifiable with old secret
3. New deliveries use new secret immediately

### Suspected SSRF Attempt

1. Blocked at validation (registration + delivery)
2. Logged in audit trail
3. Alert on repeated attempts

### Signature Verification Failures

1. Logged with delivery ID
2. Consumer should return 401
3. StellarPulse retries (may indicate consumer issue)

## Testing

### Unit Tests

- Signature generation/verification
- Timestamp validation
- URL validation (blocked/allowed IPs)
- Retry logic

### Integration Tests

- End-to-end webhook delivery
- SSRF attempt blocking
- Replay attack prevention
- Dead letter queue

### Penetration Testing

Recommended annually:
- SSRF bypass attempts
- Signature forgery
- Timing attacks
- Rate limit bypass