# System Architecture

## Overview

SocialFlow is built as a monolithic Next.js application with a clear separation of concerns between presentation, business logic, and data access layers. The architecture emphasizes modularity, testability, security, and reliability.

---

## Architectural Principles

1. **Separation of Concerns**: UI, business logic, and data access are separated into distinct layers
2. **Modularity**: Features are organized into independent, composable modules
3. **Security by Default**: Authentication, authorization, and encryption are built into every layer
4. **Fail-Safe Operations**: Idempotency, retry logic, and error handling prevent data loss
5. **Scalability**: Background job processing enables horizontal scaling
6. **Provider Abstraction**: Social media integrations use a common adapter interface

---

## High-Level Architecture

```
┌───────────────────────────────────────────────────────────────┐
│                         USER BROWSER                          │
└────────────────────────────┬──────────────────────────────────┘
                             │
                             │ HTTPS
                             │
┌────────────────────────────▼──────────────────────────────────┐
│                    NEXT.JS APPLICATION                        │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │              FRONTEND LAYER (React)                     │  │
│  │  • Dashboard UI                                         │  │
│  │  • Post Editor                                          │  │
│  │  • Calendar View                                        │  │
│  │  • Account Management                                   │  │
│  │  • TanStack Query (data fetching)                       │  │
│  └───────────────────────┬─────────────────────────────────┘  │
│                          │                                     │
│  ┌───────────────────────▼─────────────────────────────────┐  │
│  │          API LAYER (Route Handlers)                     │  │
│  │  • Authentication middleware                            │  │
│  │  • Request validation (Zod)                             │  │
│  │  • Rate limiting                                        │  │
│  │  • Error handling                                       │  │
│  └───────────────────────┬─────────────────────────────────┘  │
│                          │                                     │
│  ┌───────────────────────▼─────────────────────────────────┐  │
│  │              SERVICE LAYER                              │  │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │  │
│  │  │   Post   │ │    AI    │ │ Account  │ │   User   │  │  │
│  │  │ Service  │ │ Service  │ │ Service  │ │ Service  │  │  │
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────┘  │  │
│  └───────────────────────┬─────────────────────────────────┘  │
│                          │                                     │
│  ┌───────────────────────▼─────────────────────────────────┐  │
│  │         DATABASE LAYER (Prisma ORM)                     │  │
│  │  • User data                                            │  │
│  │  • Social accounts (encrypted tokens)                   │  │
│  │  • Posts and targets                                    │  │
│  │  • Publishing attempts                                  │  │
│  └───────────────────────┬─────────────────────────────────┘  │
└────────────────────────────┼──────────────────────────────────┘
                             │
             ┌───────────────┼───────────────┐
             │               │               │
┌────────────▼──────┐ ┌──────▼─────┐ ┌──────▼──────────────────┐
│   PostgreSQL      │ │   Inngest  │ │   External Services     │
│   Database        │ │   Event    │ │  • Clerk Auth           │
│                   │ │   Bus      │ │  • Gemini AI            │
└───────────────────┘ └──────┬─────┘ │  • X API                │
                             │       │  • LinkedIn API         │
                             │       └─────────────────────────┘
                    ┌────────▼────────┐
                    │ Background Jobs │
                    │   (Inngest)     │
                    │  • Scheduler    │
                    │  • Publishers   │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │    Provider     │
                    │    Adapters     │
                    │  • X Adapter    │
                    │  • LinkedIn Adp │
                    └─────────────────┘
```

---

## Layer Descriptions

### 1. Frontend Layer

**Technology**: Next.js App Router, React 19, TypeScript, Tailwind CSS

**Responsibilities**:
- Render UI components
- Handle user interactions
- Manage client-side state (TanStack Query)
- Display validation errors
- Optimistic UI updates

**Key Patterns**:
- Server Components for static content
- Client Components for interactive features
- React Server Actions for mutations (where appropriate)
- Suspense boundaries for loading states

**Directory**: `/app`, `/components`

---

### 2. API Layer

**Technology**: Next.js Route Handlers (App Router)

**Responsibilities**:
- Authenticate requests (Clerk)
- Validate input (Zod schemas)
- Route requests to appropriate services
- Format responses
- Handle errors gracefully
- Apply rate limiting

**Structure**:
```
/app/api/v1/
├── posts/
│   ├── route.ts              # GET /posts, POST /posts
│   └── [id]/
│       ├── route.ts          # GET, PATCH, DELETE /posts/:id
│       ├── publish/route.ts  # POST /posts/:id/publish
│       └── schedule/route.ts # POST /posts/:id/schedule
├── accounts/
│   ├── route.ts              # GET /accounts
│   └── [platform]/
│       ├── connect/route.ts  # GET /accounts/:platform/connect
│       └── callback/route.ts # GET /accounts/:platform/callback
├── ai/
│   ├── generate/route.ts
│   ├── rephrase/route.ts
│   └── adapt/route.ts
├── calendar/route.ts
└── publishing/
    ├── history/route.ts
    └── [id]/
        ├── route.ts
        └── retry/route.ts
```

**Request Flow**:
1. Request arrives at route handler
2. Middleware extracts user from Clerk session
3. Zod schema validates request body/params
4. Authorization check (user owns resource)
5. Business logic delegated to service
6. Response formatted and returned

---

### 3. Service Layer

**Technology**: TypeScript classes/modules

**Responsibilities**:
- Implement core business logic
- Coordinate between database and external services
- Enforce business rules
- Transaction management
- Error classification

**Services**:

#### PostService
- Create, update, delete posts
- Manage drafts
- Validate content against platform rules
- Associate posts with target accounts
- Schedule posts

#### AccountService
- Initiate OAuth flows
- Handle OAuth callbacks
- Store encrypted tokens
- Refresh expired tokens
- Disconnect accounts
- Validate account ownership

#### AIService
- Generate content from prompts
- Rephrase, shorten, expand text
- Adapt content for specific platforms
- Handle API rate limits
- Retry failed AI requests

#### UserService
- Retrieve user profile
- Check subscription status
- Enforce usage limits

#### SchedulingService
- Query posts ready for publishing
- Dispatch Inngest events
- Track publishing attempts

#### PublishingService
- Coordinate with provider adapters
- Update post status
- Log attempts
- Classify errors (retryable vs permanent)

**Directory**: `/lib/services`

---

### 4. Data Access Layer

**Technology**: Prisma ORM

**Responsibilities**:
- Define database schema
- Generate type-safe queries
- Handle migrations
- Connection pooling

**Key Models**:
- `User`
- `SocialAccount`
- `Post`
- `PostTarget`
- `PublishingAttempt`
- `Subscription`

**Directory**: `/prisma`, `/lib/db`

---

### 5. Background Job Layer

**Technology**: Inngest

**Responsibilities**:
- Process scheduled posts
- Retry failed publishing attempts
- Refresh OAuth tokens
- Clean up expired drafts

**Jobs**:

#### `scheduler.check` (Every 1 minute)
- Query posts where `scheduled_at <= NOW()`
- Trigger `post.publish` for each

#### `post.publish`
- Look up post and targets
- For each target:
  - Get provider adapter
  - Call adapter.publish()
  - Log attempt
  - Update status

#### `token.refresh` (Triggered on 401)
- Attempt OAuth token refresh
- Update stored tokens
- Retry original operation

**Directory**: `/inngest`

---

### 6. Provider Adapter Layer

**Technology**: TypeScript adapter pattern

**Responsibilities**:
- Abstract platform-specific APIs
- Normalize responses
- Handle rate limits
- Classify errors

**Interface**:
```typescript
interface SocialMediaAdapter {
  platform: 'twitter' | 'linkedin';
  
  publish(params: PublishParams): Promise<PublishResult>;
  
  refreshToken(refreshToken: string): Promise<TokenResult>;
  
  validateContent(content: string, media?: Media[]): ValidationResult;
  
  getCharacterLimit(): number;
}
```

**Adapters**:
- `XAdapter` (X/Twitter)
- `LinkedInAdapter`

**Directory**: `/lib/adapters`

---

## Data Flow

### Creating and Scheduling a Post

```
1. User fills post form
   ↓
2. Frontend: TanStack Query mutation → POST /api/v1/posts
   ↓
3. API Handler: Validate with Zod
   ↓
4. PostService.create()
   ↓
5. Prisma: Insert post + post_targets
   ↓
6. Return post ID
   ↓
7. Frontend: Optimistically update UI
   ↓
8. User clicks "Schedule"
   ↓
9. Frontend: POST /api/v1/posts/:id/schedule { scheduled_at }
   ↓
10. PostService.schedule()
   ↓
11. Prisma: Update post.scheduled_at
   ↓
12. Return success
```

### Publishing a Scheduled Post

```
1. Inngest scheduler runs (every 1 min)
   ↓
2. Query: SELECT * FROM posts WHERE scheduled_at <= NOW() AND status = 'scheduled'
   ↓
3. For each post:
     Inngest.send('post.publish', { postId })
   ↓
4. Inngest worker: post.publish handler
   ↓
5. PublishingService.publish(postId)
   ↓
6. For each PostTarget:
     a. Get SocialAccount
     b. Decrypt OAuth token
     c. Get provider adapter (XAdapter or LinkedInAdapter)
     d. adapter.publish(content, token)
     e. Log PublishingAttempt
     f. On success: Update PostTarget.platform_status = 'published'
     g. On failure: Update PostTarget.platform_status = 'failed'
   ↓
7. Update Post.status = 'published' (if all targets succeeded)
   ↓
8. User sees updated status in dashboard
```

### Handling OAuth Callback

```
1. User clicks "Connect X Account"
   ↓
2. Frontend: Redirect to /api/v1/accounts/twitter/connect
   ↓
3. AccountService.initiateOAuth('twitter')
   ↓
4. Generate state + PKCE verifier
   ↓
5. Store state in session
   ↓
6. Redirect to X OAuth URL
   ↓
7. User authorizes on X
   ↓
8. X redirects to /api/v1/accounts/twitter/callback?code=...&state=...
   ↓
9. Validate state
   ↓
10. Exchange code for access_token
   ↓
11. Encrypt tokens
   ↓
12. Prisma: Insert SocialAccount
   ↓
13. Redirect to dashboard with success message
```

---

## Security Architecture

### Authentication Flow

```
┌──────────┐
│  User    │
└────┬─────┘
     │ Login
     ▼
┌────────────┐
│   Clerk    │  Issues JWT
└────┬───────┘
     │
     ▼
┌──────────────────┐
│  Next.js API     │  Validates JWT on every request
└────┬─────────────┘
     │
     ▼
┌──────────────────┐
│  Service Layer   │  Checks user_id matches resource owner
└──────────────────┘
```

### Token Encryption

OAuth tokens are encrypted using AES-256-GCM:

```typescript
function encrypt(plaintext: string, key: Buffer): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final()
  ]);
  
  const authTag = cipher.getAuthTag();
  
  // Format: iv:authTag:encrypted (all hex)
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}
```

**Key Management**:
- Encryption key stored in environment variable `ENCRYPTION_KEY`
- Key is 32 bytes (256 bits)
- Never logged or exposed to frontend
- Rotated on security events

---

## Scalability Considerations

### Current Architecture (Phase 1)

- **Monolithic deployment** on Vercel
- **PostgreSQL** single instance
- **Inngest** manages background job scaling
- **Clerk** handles auth scaling

**Capacity**:
- 10,000 active users
- 100,000 scheduled posts/month
- 1,000 concurrent dashboard users

### Future Scaling Path (Phase 2+)

**Horizontal Scaling**:
- Next.js: Vercel auto-scales frontend
- Database: Read replicas for queries
- Background jobs: Inngest auto-scales workers

**Caching**:
- Redis for session data
- CDN for static assets
- TanStack Query for client-side caching

**Database Optimization**:
- Index on `posts.scheduled_at` and `posts.user_id`
- Partition publishing_attempts by date
- Archive old publishing history

---

## Error Handling Strategy

### Error Classification

| Type | Retryable | Action |
|---|---|---|
| Network timeout | ✅ Yes | Retry with backoff |
| Rate limit (429) | ✅ Yes | Retry after delay |
| Expired token (401) | ✅ Yes | Refresh token, retry |
| Invalid content (400) | ❌ No | Mark failed, notify user |
| Account suspended (403) | ❌ No | Mark failed, notify user |
| Server error (500) | ✅ Yes | Retry with backoff |

### Retry Policy

```typescript
const retryConfig = {
  maxAttempts: 3,
  initialDelay: 1000,    // 1 second
  maxDelay: 60000,       // 1 minute
  backoffMultiplier: 2
};

// Attempt 1: Immediate
// Attempt 2: After 1s
// Attempt 3: After 2s
// Attempt 4: After 4s
```

### Error Propagation

```
Provider API Error
  ↓
Adapter (classify error)
  ↓
PublishingService (decide retry strategy)
  ↓
Log PublishingAttempt
  ↓
Update PostTarget status
  ↓
(If retryable) Schedule retry job
  ↓
(If permanent) Notify user via dashboard
```

---

## Testing Strategy

### Unit Tests

**Target**: 80% coverage

**Focus**:
- Service layer business logic
- Utility functions
- Validation schemas
- Encryption/decryption

**Tools**: Jest, ts-jest

### Integration Tests

**Target**: Critical paths

**Focus**:
- API route handlers
- Database operations
- OAuth flows
- Publishing workflows

**Tools**: Jest, Supertest, @testing-library/react

### End-to-End Tests

**Target**: Core user journeys

**Focus**:
- User signup → connect account → create post → schedule → verify publishing
- Token refresh flow
- Error handling

**Tools**: Playwright

### Manual Testing

**Required**:
- Actual publishing to X test account
- Actual publishing to LinkedIn test account
- OAuth callback with real credentials

---

## Deployment Architecture

### Vercel Deployment

```
┌─────────────────────────────────────────────┐
│              Vercel Edge Network            │
│  ┌───────────────────────────────────────┐  │
│  │         CDN (Static Assets)           │  │
│  └───────────────────────────────────────┘  │
│  ┌───────────────────────────────────────┐  │
│  │     Next.js Serverless Functions      │  │
│  │  • API Routes                         │  │
│  │  • Server Components                  │  │
│  └───────────────────────────────────────┘  │
└─────────────────────────────────────────────┘
              │               │
              │               │
    ┌─────────▼──────┐  ┌─────▼──────────┐
    │   PostgreSQL   │  │    Inngest     │
    │   (External)   │  │    Cloud       │
    └────────────────┘  └────────────────┘
```

### Environment Variables

**Required in Production**:
```bash
# Database
DATABASE_URL=postgresql://...

# Authentication
CLERK_SECRET_KEY=sk_live_...
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...

# AI
GEMINI_API_KEY=...

# Background Jobs
INNGEST_EVENT_KEY=...
INNGEST_SIGNING_KEY=...

# OAuth - Twitter
TWITTER_CLIENT_ID=...
TWITTER_CLIENT_SECRET=...

# OAuth - LinkedIn
LINKEDIN_CLIENT_ID=...
LINKEDIN_CLIENT_SECRET=...

# Security
ENCRYPTION_KEY=<32-byte-hex-string>

# App
NEXT_PUBLIC_APP_URL=https://socialflow.app
```

---

## Monitoring and Observability

### Metrics to Track

**Application Metrics**:
- API response times (p50, p95, p99)
- Error rates by endpoint
- Background job success/failure rates
- Publishing success rates by platform

**Business Metrics**:
- Active users
- Posts created
- Posts scheduled
- Posts published
- OAuth connection success rate

**Infrastructure Metrics**:
- Database connection pool usage
- Database query performance
- Vercel function execution time
- Inngest job queue depth

### Logging Strategy

**Log Levels**:
- `ERROR`: Publishing failures, unexpected errors
- `WARN`: Retryable errors, rate limits
- `INFO`: Successful operations, OAuth events
- `DEBUG`: Request/response details (development only)

**Log Destinations**:
- Vercel logs (application logs)
- PostgreSQL logs (database errors)
- Inngest dashboard (job execution)

---

## Architecture Decision Records (ADRs)

### ADR-001: Why Next.js App Router?

**Decision**: Use Next.js 14+ App Router instead of Pages Router

**Rationale**:
- Server Components reduce client bundle size
- Improved data fetching patterns
- Better TypeScript support
- Streaming and Suspense built-in
- Future-proof (Pages Router in maintenance mode)

**Tradeoffs**:
- Steeper learning curve
- Some libraries don't fully support Server Components yet

---

### ADR-002: Why Inngest for Background Jobs?

**Decision**: Use Inngest instead of cron jobs or BullMQ

**Rationale**:
- Serverless-native (works on Vercel)
- Built-in retries and failure handling
- Visual debugging dashboard
- No infrastructure to manage
- Event-driven architecture

**Alternatives Considered**:
- Vercel Cron: Limited to scheduled tasks, no retries
- BullMQ: Requires Redis, more infrastructure
- AWS SQS: More complex setup

---

### ADR-003: Why Prisma ORM?

**Decision**: Use Prisma instead of raw SQL or other ORMs

**Rationale**:
- Type-safe database access
- Excellent TypeScript integration
- Migration management
- Prisma Studio for debugging
- Active development and community

**Alternatives Considered**:
- Drizzle: Less mature, smaller ecosystem
- TypeORM: Decorator-based, less type-safe
- Raw SQL: No type safety, more boilerplate

---

### ADR-004: Why Provider Adapter Pattern?

**Decision**: Abstract social media APIs behind a common interface

**Rationale**:
- Adding new platforms doesn't require changing core logic
- Easy to test (mock adapters)
- Isolates platform-specific quirks
- Simplifies error handling

**Implementation**:
```typescript
// Core logic doesn't care which platform
const adapter = getAdapter(platform);
const result = await adapter.publish(content, token);
```

---

### ADR-005: Token Encryption in Database

**Decision**: Encrypt OAuth tokens at rest, not just in transit

**Rationale**:
- Defense in depth (even if database compromised)
- Compliance with data protection standards
- Minimal performance impact

**Implementation**: AES-256-GCM with environment-stored key

---

## Conclusion

This architecture provides a solid foundation for SocialFlow that is:

✅ **Secure**: Encrypted tokens, resource isolation, authentication at every layer  
✅ **Reliable**: Background jobs, retries, idempotency  
✅ **Maintainable**: Clear separation of concerns, modular services  
✅ **Scalable**: Serverless architecture, background job processing  
✅ **Extensible**: Provider adapter pattern for new platforms  

The architecture supports the Phase 1 requirements and provides a clear path for future enhancements.
