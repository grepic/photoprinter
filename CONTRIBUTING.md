# Contributing to SnapPrint Pro

Thank you for your interest in contributing to SnapPrint Pro!

## Development Setup

1. Fork the repository
2. Clone your fork: `git clone <your-fork-url>`
3. Install dependencies: `npm install`
4. Copy `.env.example` to `.env` and configure
5. Run setup: `make setup`
6. Start development: `make up`

## Code Structure

```
/apps
  /mobile       - React Native mobile app
  /admin        - Next.js admin dashboard
/server         - NestJS API server
/worker         - BullMQ background workers
/packages
  /shared       - Shared TypeScript types and utilities
/infra          - Docker and infrastructure configs
```

## Development Workflow

### Backend (Server/Worker)

```bash
# Start server in dev mode
cd server && npm run dev

# Run tests
npm test

# Lint code
npm run lint
```

### Frontend (Mobile)

```bash
# Start Expo
cd apps/mobile && npm start

# Run on iOS
npm run ios

# Run on Android
npm run android
```

### Database Changes

```bash
# Create migration
cd server
npx prisma migrate dev --name my_migration

# Generate Prisma client
npx prisma generate

# View database
npx prisma studio
```

## Coding Standards

### TypeScript

- Use strict TypeScript
- Prefer interfaces over types for object shapes
- Use meaningful variable names
- Add JSDoc comments for public APIs

### API Endpoints

- Follow REST conventions
- Use proper HTTP status codes
- Validate all inputs with Zod schemas
- Handle errors gracefully

### Mobile App

- Use functional components with hooks
- Follow React Native best practices
- Keep components small and focused
- Add proper error boundaries

## Testing

### Unit Tests

```bash
# Run unit tests
npm test

# Watch mode
npm test -- --watch
```

### Integration Tests

```bash
# Run integration tests
npm run test:integration
```

### E2E Tests

```bash
# Run E2E tests
npm run test:e2e
```

## Commit Messages

Follow conventional commits:

```
feat: add calendar generation
fix: resolve payment webhook issue
docs: update README
style: format code
refactor: simplify image processing
test: add order tests
chore: update dependencies
```

## Pull Request Process

1. Create a feature branch: `git checkout -b feature/my-feature`
2. Make your changes
3. Write/update tests
4. Run linter: `npm run lint`
5. Commit changes following commit message conventions
6. Push to your fork
7. Open a Pull Request

### PR Checklist

- [ ] Tests pass
- [ ] Linter passes
- [ ] Documentation updated
- [ ] Changelog updated (if applicable)
- [ ] Migrations included (if database changes)
- [ ] Mobile app builds successfully

## Questions?

Open an issue or reach out to the maintainers!
