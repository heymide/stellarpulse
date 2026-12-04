# Contributing to StellarPulse

Thank you for your interest in contributing to StellarPulse! This document provides guidelines for contributing to the project.

## Code of Conduct

By participating in this project, you agree to abide by our [Code of Conduct](CODE_OF_CONDUCT.md).

## Getting Started

### Prerequisites

- Node.js 20+
- PostgreSQL 16+
- Redis 7+
- pnpm 8+
- Git

### Development Setup

1. Fork the repository
2. Clone your fork:
   ```bash
   git clone https://github.com/YOUR_USERNAME/stellarpulse.git
   cd stellarpulse
   ```

3. Install dependencies:
   ```bash
   pnpm install
   ```

4. Copy environment template:
   ```bash
   cp .env.example .env
   ```

5. Start infrastructure:
   ```bash
   docker-compose up -d postgres redis
   ```

6. Run migrations:
   ```bash
   pnpm db:migrate
   ```

7. Start development:
   ```bash
   pnpm dev
   ```

## Development Workflow

### Branch Naming

- `feature/<short-description>` - New features
- `fix/<short-description>` - Bug fixes
- `docs/<short-description>` - Documentation updates
- `refactor/<short-description>` - Code refactoring
- `test/<short-description>` - Test additions/improvements

### Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `perf`

Examples:
```
feat(api): add webhook retry endpoint
fix(indexer): handle horizon rate limiting
docs(readme): update docker instructions
```

### Pull Request Process

1. Create a feature branch from `main`
2. Make your changes with tests
3. Run linting and tests:
   ```bash
   pnpm lint
   pnpm test
   pnpm build
   ```
4. Push your branch and open a PR
5. Ensure CI passes
6. Request review from maintainers

### PR Requirements

- All tests pass
- Code follows project style (ESLint/Prettier)
- New features include tests
- Documentation updated for user-facing changes
- No breaking changes without discussion

## Coding Standards

### TypeScript

- Use strict TypeScript configuration
- Prefer interfaces over type aliases for object shapes
- Use Zod schemas for runtime validation
- Avoid `any` - use `unknown` or proper types

### Error Handling

- Use custom error classes from `@stellarpulse/shared`
- Never expose internal stack traces in production
- Log errors with context for debugging

### Database

- Use Prisma for all database operations
- Use transactions for multi-step operations
- Add indexes for query performance
- Never use raw SQL without review

### API Design

- Follow REST conventions
- Use consistent error response format
- Version APIs in URL path (`/api/v1/`)
- Validate all inputs with Zod

### Testing

- Write unit tests for business logic
- Write integration tests for API endpoints
- Mock external services (Horizon, Soroban RPC)
- Test edge cases and error conditions

## Project Structure

```
stellarpulse/
├── apps/
│   ├── api/           # REST API (Express.js)
│   ├── dashboard/     # Developer dashboard (Next.js)
│   └── worker/        # Background workers
├── packages/
│   ├── shared/        # Shared types, utils, errors
│   ├── config/        # Prisma schema, DB config
│   ├── stellar-client/    # Horizon & Soroban clients
│   ├── event-indexer/     # Blockchain indexing
│   ├── event-processor/   # Event filtering & matching
│   └── webhook-engine/    # Webhook delivery
```

## Adding New Features

### New Event Type

1. Add to `EventType` enum in `@stellarpulse/shared`
2. Add classification logic in `HorizonIndexer` or `SorobanIndexer`
3. Add database migration for any new fields
4. Update API validation schemas
5. Add dashboard UI for new filters
6. Write tests

### New Network Support

1. Add to `Network` enum in `@stellarpulse/shared`
2. Add network config in `@stellarpulse/stellar-client`
3. Update indexer manager to initialize new network
4. Add network to environment variables
5. Update documentation

## Reporting Issues

### Bug Reports

Include:
- Clear description of the bug
- Steps to reproduce
- Expected vs actual behavior
- Environment (OS, Node version, network)
- Relevant logs/error messages
- Screenshots if applicable

### Feature Requests

Include:
- Clear description of the feature
- Use case/motivation
- Proposed API/interface
- Potential implementation approach
- Any breaking changes

## Security Issues

Report security vulnerabilities privately to security@stellarpulse.dev. See [SECURITY.md](SECURITY.md) for details.

## Recognition

Contributors are recognized in:
- GitHub contributors page
- Release notes
- Project README

Thank you for contributing to StellarPulse!