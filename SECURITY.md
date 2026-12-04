# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 0.1.x   | ✅        |

## Reporting a Vulnerability

We take security seriously. If you discover a security vulnerability, please report it responsibly.

### Private Disclosure

**Do not open a public GitHub issue for security vulnerabilities.**

Instead, email us at: **security@stellarpulse.dev**

Include:
- Description of the vulnerability
- Steps to reproduce
- Potential impact
- Any suggested fixes

We will:
- Acknowledge receipt within 48 hours
- Provide a preliminary assessment within 5 business days
- Keep you informed of progress
- Credit you in the security advisory (if desired)

### Public Disclosure Timeline

- We aim to fix critical vulnerabilities within 30 days
- We will coordinate public disclosure after a fix is available
- We will not take legal action against researchers who follow this policy

## Security Features

### Authentication & Authorization

- **Password Hashing**: bcrypt with cost factor 12
- **JWT Tokens**: HS256 with configurable expiration (default 7 days)
- **API Keys**: SHA-256 hashed, prefixed for identification (`sk_live_`, `sk_test_`)
- **Session Management**: Stateless JWT with secure cookies option

### Webhook Security

- **HMAC-SHA256 Signatures**: All webhooks signed with per-subscription secret
- **Timestamp Validation**: Requests rejected if timestamp > 5 minutes old
- **URL Validation**: Blocks private IPs, localhost, cloud metadata endpoints
- **DNS Rebinding Protection**: Re-resolves DNS at delivery time
- **Request Timeout**: 10 seconds
- **Response Size Limit**: 1MB

### Network Security

- **Rate Limiting**: 1000 requests per 15 minutes per IP
- **CORS**: Configurable origins, credentials support
- **Helmet**: Security headers (CSP, HSTS, etc.)
- **Input Validation**: Zod schemas on all endpoints

### Data Protection

- **Database**: PostgreSQL with parameterized queries (Prisma)
- **Secrets**: Environment variables only, never in code
- **Encryption**: TLS in production, HTTPS for all external calls
- **Audit Logging**: All auth and admin actions logged

### SSRF Protection

Webhook URLs are validated against:
- Private IP ranges (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16)
- Loopback (127.0.0.0/8, ::1)
- Link-local (169.254.0.0/16, fe80::/10)
- Cloud metadata (169.254.169.254, 100.64.0.0/10)
- Non-HTTP(S) schemes

DNS is re-resolved at delivery time to prevent rebinding attacks.

## Threat Model

### Assets

- User credentials (email, password hashes)
- API keys (hashed)
- Webhook secrets
- Event data (public blockchain data)
- Subscription configurations

### Threats Mitigated

| Threat | Mitigation |
|--------|------------|
| Credential stuffing | Rate limiting, bcrypt |
| API key leakage | Hash storage, prefix identification |
| Webhook spoofing | HMAC signatures, timestamps |
| SSRF via webhooks | URL validation, DNS rebinding protection |
| SQL injection | Prisma parameterized queries |
| XSS | CSP headers, React auto-escaping |
| CSRF | SameSite cookies, JWT in headers |
| Replay attacks | Timestamp validation, unique delivery IDs |

### Residual Risks

- **Stellar Network**: Public blockchain data - no confidentiality expectation
- **Webhook Endpoints**: Developer-controlled - we validate but cannot guarantee their security
- **API Key Rotation**: Requires developer action - we provide rotation endpoint

## Secure Development Practices

### Dependencies

- `pnpm audit` run in CI
- Dependabot alerts monitored
- Minimal dependency footprint
- Pinned versions in lockfile

### Code Review

- All changes require PR review
- Security-focused review for auth, webhook, crypto changes
- No direct pushes to main

### Testing

- Security-related unit tests
- Integration tests for auth flows
- Fuzzing for input validation (planned)

## Incident Response

1. **Detection**: Monitoring, user reports, security research
2. **Assessment**: Severity classification (Critical/High/Medium/Low)
3. **Containment**: Disable affected features, rotate secrets
4. **Eradication**: Root cause fix, deploy patch
5. **Recovery**: Verify fix, restore service
6. **Postmortem**: Document, improve processes

## Compliance

- **GDPR**: User data export/deletion endpoints (planned)
- **SOC 2**: Not currently certified
- **PCI DSS**: Not applicable (no payment processing)

## Contact

Security team: security@stellarpulse.dev

For non-security issues, use GitHub Issues.