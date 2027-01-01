# Database Schema

## Overview

SocialFlow uses PostgreSQL as its primary database, accessed through Prisma ORM. The schema is designed for:

- **Data integrity**: Foreign keys, constraints, and proper normalization
- **Performance**: Strategic indexes on frequently queried columns
- **Security**: Encrypted sensitive data, user data isolation
- **Auditability**: Timestamps and attempt logging

---

## Entity Relationship Diagram

```
┌─────────────┐
│    users    │
└──────┬──────┘
       │
       │ 1:N
       │
       ├─────────────┬─────────────┬──────────────┐
       │             │             │              │
       ▼             ▼             ▼              ▼
┌─────────────┐ ┌────────┐ ┌──────────────┐ ┌──────────────┐
│   social_   │ │ posts  │ │subscriptions │ │ usage_limits │
│  accounts   │ └───┬────┘ └──────────────┘ └──────────────┘
└──────┬──────┘     │
       │            │ 1:N
       │ 1:N        │
       │            ▼
       │     ┌─────────────┐
       │     │post_targets │◄───────┐
       │     └──────┬──────┘        │
       │            │               │ N:1
       └────────────┘               │
                    │ 1:N           │
                    │               │
                    ▼               │
             ┌──────────────────────┴──┐
             │  publishing_attempts    │
             └─────────────────────────┘
```

---

## Tables

### 1. users

Stores user account information. Synced with Clerk authentication service.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY | Unique user identifier (matches Clerk user ID) |
| `email` | VARCHAR(255) | UNIQUE, NOT NULL | User's email address |
| `name` | VARCHAR(255) | | User's display name |
| `avatar_url` | TEXT | | Profile picture URL |
| `subscription_plan` | VARCHAR(50) | DEFAULT 'free' | Current plan: 'free', 'pro', 'enterprise' |
| `timezone` | VARCHAR(50) | DEFAULT 'UTC' | User's preferred timezone (IANA format) |
| `created_at` | TIMESTAMP | DEFAULT NOW() | Account creation time |
| `updated_at` | TIMESTAMP | DEFAULT NOW() | Last update time |

**Indexes**:
- `idx_users_email` on `email`

**Example**:
```sql
{
  id: 'user_2abc123xyz',
  email: 'jane@example.com',
  name: 'Jane Smith',
  subscription_plan: 'pro',
  timezone: 'America/New_York',
  created_at: '2025-01-01T00:00:00Z'
}
```

---

### 2. social_accounts

Stores connected social media accounts with encrypted OAuth tokens.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY | Unique account identifier |
| `user_id` | UUID | FOREIGN KEY → users(id), NOT NULL | Owner of this account |
| `platform` | VARCHAR(50) | NOT NULL | 'twitter', 'linkedin', etc. |
| `platform_user_id` | VARCHAR(255) | NOT NULL | User ID on the platform |
| `platform_username` | VARCHAR(255) | | Username/handle on the platform |
| `platform_name` | VARCHAR(255) | | Display name on the platform |
| `platform_avatar_url` | TEXT | | Profile picture on the platform |
| `access_token_encrypted` | TEXT | NOT NULL | AES-256-GCM encrypted access token |
| `refresh_token_encrypted` | TEXT | | AES-256-GCM encrypted refresh token (if available) |
| `token_expires_at` | TIMESTAMP | | When the access token expires (NULL = no expiry) |
| `scope` | TEXT | | OAuth scopes granted |
| `is_active` | BOOLEAN | DEFAULT TRUE | Whether account is connected |
| `created_at` | TIMESTAMP | DEFAULT NOW() | When account was connected |
| `updated_at` | TIMESTAMP | DEFAULT NOW() | Last token refresh or update |

**Indexes**:
- `idx_social_accounts_user_id` on `user_id`
- `idx_social_accounts_platform` on `platform`
- `unique_user_platform_account` on `(user_id, platform, platform_user_id)` (UNIQUE)

**Constraints**:
- A user can connect the same platform multiple times (different accounts)
- Each specific platform account can only be connected once per user

**Example**:
```sql
{
  id: '550e8400-e29b-41d4-a716-446655440000',
  user_id: 'user_2abc123xyz',
  platform: 'twitter',
  platform_user_id: '123456789',
  platform_username: 'janesmith',
  access_token_encrypted: 'abc123:def456:ghi789...',
  refresh_token_encrypted: 'xyz789:uvw456:rst123...',
  token_expires_at: '2025-02-01T00:00:00Z',
  is_active: true,
  created_at: '2025-01-01T10:00:00Z'
}
```

---

### 3. posts

Stores post content and metadata.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY | Unique post identifier |
| `user_id` | UUID | FOREIGN KEY → users(id), NOT NULL | Post author |
| `content` | TEXT | NOT NULL | Post text content |
| `media_urls` | JSONB | DEFAULT '[]' | Array of media URLs: `[{url, type, alt}]` |
| `status` | VARCHAR(50) | DEFAULT 'draft' | 'draft', 'scheduled', 'publishing', 'published', 'failed', 'cancelled' |
| `scheduled_at` | TIMESTAMP | | When to publish (NULL for drafts) |
| `published_at` | TIMESTAMP | | When actually published (NULL until published) |
| `created_at` | TIMESTAMP | DEFAULT NOW() | When post was created |
| `updated_at` | TIMESTAMP | DEFAULT NOW() | Last update time |

**Indexes**:
- `idx_posts_user_id` on `user_id`
- `idx_posts_status` on `status`
- `idx_posts_scheduled_at` on `scheduled_at` (critical for scheduler queries)
- `idx_posts_user_status` on `(user_id, status)`

**Status Flow**:
```
draft → scheduled → publishing → published
                              ↘ failed
```

**Example**:
```sql
{
  id: '660e8400-e29b-41d4-a716-446655440001',
  user_id: 'user_2abc123xyz',
  content: 'Excited to announce our new product launch! 🚀',
  media_urls: [
    {
      url: 'https://cdn.example.com/image.jpg',
      type: 'image/jpeg',
      alt: 'Product screenshot'
    }
  ],
  status: 'scheduled',
  scheduled_at: '2025-01-15T14:00:00Z',
  created_at: '2025-01-10T09:00:00Z'
}
```

---

### 4. post_targets

Associates posts with specific social accounts and tracks per-platform publishing status.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY | Unique target identifier |
| `post_id` | UUID | FOREIGN KEY → posts(id), NOT NULL | The post to publish |
| `social_account_id` | UUID | FOREIGN KEY → social_accounts(id), NOT NULL | Where to publish |
| `platform_status` | VARCHAR(50) | DEFAULT 'pending' | 'pending', 'published', 'failed' |
| `external_post_id` | VARCHAR(255) | | Platform's ID for the published post |
| `external_post_url` | TEXT | | Public URL of the published post |
| `error_message` | TEXT | | Last error message (if failed) |
| `published_at` | TIMESTAMP | | When successfully published to this account |
| `created_at` | TIMESTAMP | DEFAULT NOW() | When target was added |
| `updated_at` | TIMESTAMP | DEFAULT NOW() | Last status update |

**Indexes**:
- `idx_post_targets_post_id` on `post_id`
- `idx_post_targets_social_account_id` on `social_account_id`
- `idx_post_targets_platform_status` on `platform_status`

**Rationale**: 
- A single post can target multiple accounts (e.g., publish to both X and LinkedIn)
- Each target tracks its own publishing status independently

**Example**:
```sql
{
  id: '770e8400-e29b-41d4-a716-446655440002',
  post_id: '660e8400-e29b-41d4-a716-446655440001',
  social_account_id: '550e8400-e29b-41d4-a716-446655440000',
  platform_status: 'published',
  external_post_id: '1745678901234567890',
  external_post_url: 'https://twitter.com/janesmith/status/1745678901234567890',
  published_at: '2025-01-15T14:00:32Z',
  created_at: '2025-01-10T09:00:00Z'
}
```

---

### 5. publishing_attempts

Logs every attempt to publish a post target. Used for debugging, retries, and audit trails.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY | Unique attempt identifier |
| `post_target_id` | UUID | FOREIGN KEY → post_targets(id), NOT NULL | The target being published |
| `attempt_number` | INTEGER | NOT NULL | Sequential attempt number (1, 2, 3...) |
| `status` | VARCHAR(50) | NOT NULL | 'success', 'failed_retryable', 'failed_permanent' |
| `http_status_code` | INTEGER | | HTTP status from platform API |
| `error_code` | VARCHAR(100) | | Platform-specific error code |
| `error_message` | TEXT | | Human-readable error message |
| `request_payload` | JSONB | | Request sent (for debugging) |
| `response_payload` | JSONB | | Response received (for debugging) |
| `attempted_at` | TIMESTAMP | DEFAULT NOW() | When this attempt occurred |

**Indexes**:
- `idx_publishing_attempts_post_target_id` on `post_target_id`
- `idx_publishing_attempts_status` on `status`
- `idx_publishing_attempts_attempted_at` on `attempted_at`

**Example**:
```sql
{
  id: '880e8400-e29b-41d4-a716-446655440003',
  post_target_id: '770e8400-e29b-41d4-a716-446655440002',
  attempt_number: 1,
  status: 'success',
  http_status_code: 201,
  error_code: null,
  error_message: null,
  attempted_at: '2025-01-15T14:00:32Z'
}
```

**Failure Example**:
```sql
{
  id: '990e8400-e29b-41d4-a716-446655440004',
  post_target_id: '770e8400-e29b-41d4-a716-446655440002',
  attempt_number: 2,
  status: 'failed_retryable',
  http_status_code: 429,
  error_code: 'RATE_LIMIT_EXCEEDED',
  error_message: 'Rate limit exceeded. Retry after 60 seconds.',
  attempted_at: '2025-01-15T14:05:00Z'
}
```

---

### 6. subscriptions

Tracks user subscription status and billing information.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY | Unique subscription identifier |
| `user_id` | UUID | FOREIGN KEY → users(id), UNIQUE, NOT NULL | Subscriber |
| `plan` | VARCHAR(50) | NOT NULL | 'free', 'pro', 'enterprise' |
| `status` | VARCHAR(50) | DEFAULT 'active' | 'active', 'cancelled', 'expired', 'payment_failed' |
| `stripe_customer_id` | VARCHAR(255) | | Stripe customer ID (if applicable) |
| `stripe_subscription_id` | VARCHAR(255) | | Stripe subscription ID (if applicable) |
| `current_period_start` | TIMESTAMP | | Billing period start |
| `current_period_end` | TIMESTAMP | | Billing period end |
| `cancel_at_period_end` | BOOLEAN | DEFAULT FALSE | Whether subscription will auto-cancel |
| `created_at` | TIMESTAMP | DEFAULT NOW() | When subscription started |
| `updated_at` | TIMESTAMP | DEFAULT NOW() | Last update |

**Indexes**:
- `idx_subscriptions_user_id` on `user_id` (UNIQUE)
- `idx_subscriptions_status` on `status`

---

### 7. usage_limits

Tracks usage against subscription limits (posts per month, etc.).

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PRIMARY KEY | Unique record identifier |
| `user_id` | UUID | FOREIGN KEY → users(id), NOT NULL | User |
| `period_start` | DATE | NOT NULL | Start of usage period |
| `period_end` | DATE | NOT NULL | End of usage period |
| `posts_created` | INTEGER | DEFAULT 0 | Posts created this period |
| `posts_scheduled` | INTEGER | DEFAULT 0 | Posts scheduled this period |
| `ai_requests` | INTEGER | DEFAULT 0 | AI requests this period |
| `created_at` | TIMESTAMP | DEFAULT NOW() | When record created |
| `updated_at` | TIMESTAMP | DEFAULT NOW() | Last update |

**Indexes**:
- `idx_usage_limits_user_period` on `(user_id, period_start)` (UNIQUE)

---

## Prisma Schema

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id                String    @id @default(cuid())
  email             String    @unique
  name              String?
  avatarUrl         String?   @map("avatar_url")
  subscriptionPlan  String    @default("free") @map("subscription_plan")
  timezone          String    @default("UTC")
  createdAt         DateTime  @default(now()) @map("created_at")
  updatedAt         DateTime  @updatedAt @map("updated_at")

  socialAccounts    SocialAccount[]
  posts             Post[]
  subscription      Subscription?
  usageLimits       UsageLimit[]

  @@index([email])
  @@map("users")
}

model SocialAccount {
  id                      String    @id @default(uuid())
  userId                  String    @map("user_id")
  platform                String
  platformUserId          String    @map("platform_user_id")
  platformUsername        String?   @map("platform_username")
  platformName            String?   @map("platform_name")
  platformAvatarUrl       String?   @map("platform_avatar_url")
  accessTokenEncrypted    String    @map("access_token_encrypted") @db.Text
  refreshTokenEncrypted   String?   @map("refresh_token_encrypted") @db.Text
  tokenExpiresAt          DateTime? @map("token_expires_at")
  scope                   String?
  isActive                Boolean   @default(true) @map("is_active")
  createdAt               DateTime  @default(now()) @map("created_at")
  updatedAt               DateTime  @updatedAt @map("updated_at")

  user                    User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  postTargets             PostTarget[]

  @@unique([userId, platform, platformUserId], name: "unique_user_platform_account")
  @@index([userId])
  @@index([platform])
  @@map("social_accounts")
}

model Post {
  id            String    @id @default(uuid())
  userId        String    @map("user_id")
  content       String    @db.Text
  mediaUrls     Json      @default("[]") @map("media_urls")
  status        String    @default("draft")
  scheduledAt   DateTime? @map("scheduled_at")
  publishedAt   DateTime? @map("published_at")
  createdAt     DateTime  @default(now()) @map("created_at")
  updatedAt     DateTime  @updatedAt @map("updated_at")

  user          User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  postTargets   PostTarget[]

  @@index([userId])
  @@index([status])
  @@index([scheduledAt])
  @@index([userId, status])
  @@map("posts")
}

model PostTarget {
  id                String    @id @default(uuid())
  postId            String    @map("post_id")
  socialAccountId   String    @map("social_account_id")
  platformStatus    String    @default("pending") @map("platform_status")
  externalPostId    String?   @map("external_post_id")
  externalPostUrl   String?   @map("external_post_url")
  errorMessage      String?   @map("error_message") @db.Text
  publishedAt       DateTime? @map("published_at")
  createdAt         DateTime  @default(now()) @map("created_at")
  updatedAt         DateTime  @updatedAt @map("updated_at")

  post              Post      @relation(fields: [postId], references: [id], onDelete: Cascade)
  socialAccount     SocialAccount @relation(fields: [socialAccountId], references: [id], onDelete: Cascade)
  publishingAttempts PublishingAttempt[]

  @@index([postId])
  @@index([socialAccountId])
  @@index([platformStatus])
  @@map("post_targets")
}

model PublishingAttempt {
  id              String    @id @default(uuid())
  postTargetId    String    @map("post_target_id")
  attemptNumber   Int       @map("attempt_number")
  status          String
  httpStatusCode  Int?      @map("http_status_code")
  errorCode       String?   @map("error_code")
  errorMessage    String?   @map("error_message") @db.Text
  requestPayload  Json?     @map("request_payload")
  responsePayload Json?     @map("response_payload")
  attemptedAt     DateTime  @default(now()) @map("attempted_at")

  postTarget      PostTarget @relation(fields: [postTargetId], references: [id], onDelete: Cascade)

  @@index([postTargetId])
  @@index([status])
  @@index([attemptedAt])
  @@map("publishing_attempts")
}

model Subscription {
  id                    String    @id @default(uuid())
  userId                String    @unique @map("user_id")
  plan                  String
  status                String    @default("active")
  stripeCustomerId      String?   @map("stripe_customer_id")
  stripeSubscriptionId  String?   @map("stripe_subscription_id")
  currentPeriodStart    DateTime? @map("current_period_start")
  currentPeriodEnd      DateTime? @map("current_period_end")
  cancelAtPeriodEnd     Boolean   @default(false) @map("cancel_at_period_end")
  createdAt             DateTime  @default(now()) @map("created_at")
  updatedAt             DateTime  @updatedAt @map("updated_at")

  user                  User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([status])
  @@map("subscriptions")
}

model UsageLimit {
  id              String    @id @default(uuid())
  userId          String    @map("user_id")
  periodStart     DateTime  @map("period_start") @db.Date
  periodEnd       DateTime  @map("period_end") @db.Date
  postsCreated    Int       @default(0) @map("posts_created")
  postsScheduled  Int       @default(0) @map("posts_scheduled")
  aiRequests      Int       @default(0) @map("ai_requests")
  createdAt       DateTime  @default(now()) @map("created_at")
  updatedAt       DateTime  @updatedAt @map("updated_at")

  user            User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, periodStart], name: "unique_user_period")
  @@index([userId, periodStart])
  @@map("usage_limits")
}
```

---

## Query Patterns

### Most Critical Queries

#### 1. Find Posts Ready to Publish
```sql
SELECT p.id, p.content, p.media_urls, pt.id as target_id, pt.social_account_id
FROM posts p
JOIN post_targets pt ON pt.post_id = p.id
WHERE p.status = 'scheduled'
  AND p.scheduled_at <= NOW()
  AND pt.platform_status = 'pending'
ORDER BY p.scheduled_at ASC
LIMIT 100;
```

**Optimization**: Index on `(status, scheduled_at)` enables efficient range scan.

#### 2. Get User's Scheduled Posts for Calendar
```sql
SELECT p.id, p.content, p.scheduled_at, p.status,
       json_agg(json_build_object(
         'platform', sa.platform,
         'username', sa.platform_username,
         'status', pt.platform_status
       )) as targets
FROM posts p
JOIN post_targets pt ON pt.post_id = p.id
JOIN social_accounts sa ON sa.id = pt.social_account_id
WHERE p.user_id = $1
  AND p.status IN ('scheduled', 'publishing', 'published')
  AND p.scheduled_at BETWEEN $2 AND $3
GROUP BY p.id
ORDER BY p.scheduled_at ASC;
```

#### 3. Get Publishing History with Attempts
```sql
SELECT p.id, p.content, p.published_at,
       pt.platform_status, pt.external_post_url,
       sa.platform, sa.platform_username,
       (SELECT json_agg(pa.* ORDER BY pa.attempted_at DESC)
        FROM publishing_attempts pa
        WHERE pa.post_target_id = pt.id) as attempts
FROM posts p
JOIN post_targets pt ON pt.post_id = p.id
JOIN social_accounts sa ON sa.id = pt.social_account_id
WHERE p.user_id = $1
  AND p.status IN ('published', 'failed')
ORDER BY p.published_at DESC NULLS LAST
LIMIT 50;
```

---

## Migrations Strategy

### Initial Migration

```bash
npx prisma migrate dev --name init
```

### Future Migrations

When adding new features:

```bash
# 1. Update schema.prisma
# 2. Generate migration
npx prisma migrate dev --name add_feature_x

# 3. For production
npx prisma migrate deploy
```

### Data Migrations

For complex data transformations:

```sql
-- Example: Backfill missing timezones
UPDATE users
SET timezone = 'America/New_York'
WHERE timezone IS NULL;
```

---

## Performance Considerations

### Indexes

All critical indexes are defined in the schema. Monitor query performance and add composite indexes as needed:

```sql
-- If filtering by user + status is common
CREATE INDEX idx_posts_user_status ON posts(user_id, status);

-- If querying recent publishing attempts
CREATE INDEX idx_publishing_attempts_recent 
ON publishing_attempts(attempted_at DESC) 
WHERE attempted_at > NOW() - INTERVAL '7 days';
```

### Partitioning (Future)

When `publishing_attempts` grows large (>1M rows), partition by date:

```sql
-- Partition by month
CREATE TABLE publishing_attempts_2025_01 
PARTITION OF publishing_attempts
FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
```

### Connection Pooling

Use Prisma's connection pooling in production:

```env
DATABASE_URL="postgresql://user:pass@host:5432/db?connection_limit=10&pool_timeout=20"
```

---

## Security Notes

1. **Never log decrypted tokens** - Only log encrypted versions or token IDs
2. **Cascade deletes** - When a user is deleted, all related data is removed
3. **Row-level security** - Every query includes `user_id` filter
4. **Audit trail** - Publishing attempts provide complete audit log

---

## Backup and Recovery

### Automated Backups

Configure PostgreSQL automated backups:
- Daily full backups
- Point-in-time recovery (PITR) enabled
- Retention: 30 days

### Manual Backup

```bash
pg_dump -h localhost -U postgres socialflow > backup_$(date +%Y%m%d).sql
```

### Restore

```bash
psql -h localhost -U postgres socialflow < backup_20250101.sql
```

---

## Database Size Estimates

### Projection for 10,000 Active Users

**Assumptions**:
- 5 posts per user per week
- 2 social accounts per user
- 90-day retention for publishing attempts

| Table | Rows | Size |
|---|---|---|
| users | 10,000 | 2 MB |
| social_accounts | 20,000 | 5 MB |
| posts | 200,000 | 50 MB |
| post_targets | 400,000 | 80 MB |
| publishing_attempts | 1,200,000 | 300 MB |
| **Total** | | **~450 MB** |

**With indexes**: ~700 MB  
**Growth rate**: ~100 MB/month

PostgreSQL can easily handle this scale on a modest instance.

---

## Conclusion

This database schema provides:

✅ **Referential integrity** through foreign keys  
✅ **Performance** through strategic indexes  
✅ **Security** through encrypted tokens and user isolation  
✅ **Auditability** through publishing attempt logs  
✅ **Scalability** with clear partitioning paths  

The schema supports all Phase 1 requirements and is designed to scale with the application.
