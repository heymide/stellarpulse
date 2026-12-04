# Contributing Guide

## Welcome Contributors!

Thank you for your interest in contributing to StellarPulse. This guide will help you get started.

## Ways to Contribute

### Code Contributions

- **Bug Fixes** - Fix issues in indexing, API, dashboard, or webhook delivery
- **Features** - New event types, network support, dashboard improvements
- **Performance** - Optimize indexing, reduce latency, improve throughput
- **Tests** - Unit tests, integration tests, end-to-end tests

### Non-Code Contributions

- **Documentation** - Fix typos, add examples, improve guides
- **Issues** - Report bugs, request features, improve issue templates
- **Testing** - Test releases, verify fixes, report compatibility issues
- **Community** - Answer questions, review PRs, mentor newcomers

## Getting Started

### 1. Find an Issue

Check our [issue tracker](https://github.com/stellarpulse/stellarpulse/issues) for:
- `good first issue` - Beginner-friendly tasks
- `help wanted` - Tasks needing contributors
- `bug` - Confirmed bugs needing fixes

### 2. Set Up Development Environment

Follow [Local Development Guide](local-development.md)

### 3. Claim an Issue

Comment on the issue:
> "I'd like to work on this. I'll have a PR ready by [date]."

### 4. Create a Branch

```bash
git checkout -b fix/issue-123-description
# or
git checkout -b feat/issue-456-description
```

## Development Standards

### Code Style

- **TypeScript** - Strict mode, no `any` without justification
- **ESLint** - Run `pnpm lint` before committing
- **Prettier** - Auto-format on save
- **Naming** - Descriptive names, avoid abbreviations

### Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
type(scope): description

[optional body]

[optional footer]
```

Types:
- `feat` - New feature
- `fix` - Bug fix
- `docs` - Documentation
- `style` - Formatting
- `refactor` - Code restructuring
- `test` - Tests
- `chore` - Maintenance
- `perf` - Performance

Examples:
```
feat(api): add webhook retry endpoint
fix(indexer): handle horizon rate limit 429
docs(readme): update docker instructions
test(matcher): add asset issuer filter tests
```

### Pull Request Process

1. **Push your branch**
   ```bash
   git push origin fix/issue-123-description
   ```

2. **Open PR** against `main` branch

3. **PR Template** - Fill out:
   - Description of changes
   - Related issue number
   - Testing performed
   - Screenshots (if UI changes)

4. **CI Checks** - Must pass:
   - Lint
   - TypeCheck
   - Tests
   - Build

5. **Review** - Address feedback

6. **Merge** - Squash and merge (maintainers)

### PR Requirements

- [ ] All CI checks pass
- [ ] Tests added for new functionality
- [ ] Documentation updated
- [ ] No breaking changes (or documented)
- [ ] Self-reviewed code

## Project Structure

```
stellarpulse/
├── apps/
│   ├── api/           # Express.js REST API
│   ├── dashboard/     # Next.js dashboard
│   └── worker/        # Background workers
├── packages/
│   ├── shared/        # Types, utils, errors
│   ├── config/        # Prisma, database
│   ├── stellar-client/    # Horizon, Soroban
│   ├── event-indexer/     # Ledger polling
│   ├── event-processor/   # Filtering, matching
│   └── webhook-engine/    # Delivery, retries
├── examples/          # Integration examples
└── docs/              # Documentation
```

## Testing Guidelines

### Unit Tests

- Test pure functions in isolation
- Mock external dependencies
- Cover edge cases and error paths
- Target: >80% coverage for new code

```typescript
// Example
describe('calculateNextRetry', () => {
  it('should respect max delay', () => {
    const delay = calculateNextRetry(10, 1000, 5000, 2);
    expect(delay).toBeLessThanOrEqual(5500);
  });
});
```

### Integration Tests

- Test API endpoints with real database
- Use test database (separate from dev)
- Clean up after each test

```typescript
// Example
describe('POST /subscriptions', () => {
  it('should create subscription with valid API key', async () => {
    const res = await request(app)
      .post('/api/v1/subscriptions')
      .set('X-API-Key', validKey)
      .send(validSubscriptionData)
      .expect(201);
    
    expect(res.body.data.id).toBeDefined();
  });
});
```

### Running Tests

```bash
# All tests
pnpm test

# Specific package
pnpm --filter @stellarpulse/event-processor test

# Watch mode
pnpm test --watch

# With coverage
pnpm test --coverage
```

## Adding New Features

### New Event Type

1. Add to `EventType` enum in `packages/shared/src/types.ts`
2. Add classification in `HorizonIndexer` or `SorobanIndexer`
3. Add database migration if new fields needed
4. Update API validation in `packages/shared/src/types.ts`
5. Add dashboard UI for filters
6. Write tests

### New Network Support

1. Add to `Network` enum in `packages/shared/src/types.ts`
2. Add config in `packages/stellar-client/src/config.ts`
3. Update `IndexerManager` to initialize new network
4. Add to environment variables
5. Update documentation

### New Dashboard Page

1. Create page in `apps/dashboard/src/app/dashboard/`
2. Add to navigation in `DashboardLayout`
3. Use existing UI components
4. Follow existing patterns for data fetching (SWR)

## Code Review Guidelines

### For Authors

- Keep PRs focused and small (<500 lines ideal)
- Write clear PR descriptions
- Respond to feedback promptly
- Update tests/docs with changes

### For Reviewers

- Be constructive and specific
- Check for:
  - Correctness
  - Security issues
  - Performance implications
  - Test coverage
  - Documentation
- Approve when ready, request changes otherwise

## Release Process

### Versioning

[Semantic Versioning](https://semver.org/):
- `MAJOR` - Breaking changes
- `MINOR` - New features (backward compatible)
- `PATCH` - Bug fixes (backward compatible)

### Release Checklist

1. Update version in `package.json`
2. Update `CHANGELOG.md`
3. Create release branch
4. Run full test suite
5. Build and verify Docker images
6. Create GitHub release
7. Publish Docker images
8. Announce in discussions

## Community

### Communication Channels

- **GitHub Issues** - Bugs, features, questions
- **GitHub Discussions** - General discussion, Q&A
- **Discord** - Real-time chat (link in repo)

### Code of Conduct

See [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md)

### Getting Help

- Check existing issues/PRs first
- Search documentation
- Ask in Discussions
- Tag maintainers for urgent issues

## Recognition

Contributors are recognized in:
- GitHub contributors graph
- Release notes
- README contributors section
- Annual contributor highlights

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

## Questions?

Open a [Discussion](https://github.com/stellarpulse/stellarpulse/discussions) or email contributors@stellarpulse.dev