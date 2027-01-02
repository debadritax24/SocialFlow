# Implementation Plan

## Overview

This document outlines the detailed implementation strategy for SocialFlow. The project is divided into 8 phases, each building on the previous one to deliver a complete, production-ready application.

**Estimated Duration**: 8-10 weeks  
**Approach**: Incremental development with continuous testing  
**Methodology**: Agile with 1-week sprints  

---

## Phase 0: Foundation and Planning ✅

**Duration**: 3-5 days  
**Status**: Complete

### Objectives
- Audit existing codebase (if any)
- Document architecture and requirements
- Set up project infrastructure
- Establish development environment

### Deliverables
- ✅ `README.md`
- ✅ `docs/PROBLEM_STATEMENT.md`
- ✅ `docs/ARCHITECTURE.md`
- ✅ `docs/DATABASE_SCHEMA.md`
- ✅ `docs/API_SPECIFICATION.md`
- ✅ `docs/IMPLEMENTATION_PLAN.md`
- ✅ `docs/SECURITY.md`

### Success Criteria
- All documentation complete and internally consistent
- Architecture reviewed and approved
- Database schema validated
- API design complete

---

## Phase 1: Project Setup and Foundation

**Duration**: 1 week  
**Priority**: Critical  

### 1.1 Initialize Next.js Project

**Tasks**:
```bash
# Create Next.js 15 app with App Router
npx create-next-app@latest socialflow --typescript --tailwind --app --src-dir --import-alias "@/*"

# Install core dependencies
pnpm add @prisma/client prisma
pnpm add @clerk/nextjs
pnpm add @tanstack/react-query
pnpm add zod
pnpm add inngest
pnpm add @google/generative-ai

# Install UI dependencies
pnpm add class-variance-authority clsx tailwind-merge
pnpm add lucide-react
pnpm add @radix-ui/react-* (as needed for shadcn/ui)

# Install dev dependencies
pnpm add -D @types/node
pnpm add -D eslint-config-next
pnpm add -D prettier
```

**File Structure**:
```
socialflow/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   ├── (dashboard)/
│   │   ├── api/
│   │   └── layout.tsx
│   ├── components/
│   ├── lib/
│   ├── types/
│   └── middleware.ts
├── prisma/
├── inngest/
├── public/
├── docs/
├── .env.example
├── .env.local
└── package.json
```

### 1.2 Configure Clerk Authentication

**Environment Variables**:
```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard
```

**Files to Create**:
- `src/middleware.ts` - Clerk middleware for route protection
- `src/app/(auth)/sign-in/[[...sign-in]]/page.tsx`
- `src/app/(auth)/sign-up/[[...sign-up]]/page.tsx`

### 1.3 Set Up PostgreSQL and Prisma

**Tasks**:
```bash
# Initialize Prisma
npx prisma init

# Update prisma/schema.prisma with full schema
# (Copy from docs/DATABASE_SCHEMA.md)

# Create initial migration
npx prisma migrate dev --name init

# Generate Prisma Client
npx prisma generate
```

**Files to Create**:
- `prisma/schema.prisma`
- `src/lib/db/prisma.ts` - Singleton Prisma client

### 1.4 Configure Tailwind and shadcn/ui

**Tasks**:
```bash
# Initialize shadcn/ui
npx shadcn-ui@latest init

# Install initial components
npx shadcn-ui@latest add button
npx shadcn-ui@latest add card
npx shadcn-ui@latest add input
npx shadcn-ui@latest add textarea
npx shadcn-ui@latest add select
npx shadcn-ui@latest add dialog
npx shadcn-ui@latest add dropdown-menu
npx shadcn-ui@latest add toast
```

### 1.5 Set Up Development Tools

**ESLint Configuration** (`.eslintrc.json`):
```json
{
  "extends": ["next/core-web-vitals", "prettier"],
  "rules": {
    "@typescript-eslint/no-unused-vars": "warn",
    "@typescript-eslint/no-explicit-any": "warn"
  }
}
```

**Prettier Configuration** (`.prettierrc`):
```json
{
  "semi": true,
  "singleQuote": true,
  "tabWidth": 2,
  "trailingComma": "es5"
}
```

### Success Criteria
- ✅ Next.js app runs on `localhost:3000`
- ✅ Clerk authentication works (sign up, sign in, sign out)
- ✅ Database connection established
- ✅ Prisma migrations applied successfully
- ✅ TypeScript compiles without errors
- ✅ Basic dashboard layout renders

---

## Phase 2: User Management and Dashboard ✅

**Duration**: 1 week  
**Priority**: Critical  
**Status**: Implemented (code & unit tests verified; live Supabase DB verification pending `.env.local`)

### 2.1 User Service

**Files to Create**:
- `src/lib/services/user.service.ts`
- `src/types/user.types.ts`

**Implementation**:
```typescript
// user.service.ts
export class UserService {
  async findOrCreateUser(clerkUserId: string, email: string, name?: string): Promise<User>;
  async getUserProfile(userId: string): Promise<User>;
  async updateUserProfile(userId: string, data: UpdateUserData): Promise<User>;
  async deleteUser(userId: string): Promise<void>;
}
```

### 2.2 User API Routes

**Files to Create**:
- `src/app/api/v1/users/me/route.ts` - GET, PATCH

**Implementation**:
```typescript
// GET /api/v1/users/me
export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  
  const userService = new UserService();
  const user = await userService.getUserProfile(userId);
  
  return Response.json({ success: true, data: user });
}
```

### 2.3 Dashboard Layout

**Files to Create**:
- `src/app/(dashboard)/layout.tsx` - Dashboard shell
- `src/app/(dashboard)/dashboard/page.tsx` - Dashboard home
- `src/components/dashboard/sidebar.tsx`
- `src/components/dashboard/header.tsx`
- `src/components/dashboard/stats-card.tsx`

**Layout Structure**:
```
┌────────────────────────────────────┐
│          Header (with user)        │
├─────────┬──────────────────────────┤
│         │                          │
│ Sidebar │    Main Content          │
│         │                          │
│ - Home  │    Dashboard Stats       │
│ - Posts │    Recent Activity       │
│ - Cal   │    Quick Actions         │
│ - Accts │                          │
│         │                          │
└─────────┴──────────────────────────┘
```

### 2.4 Dashboard Home Page

**Features**:
- Welcome message
- Stats cards (total posts, scheduled posts, connected accounts)
- Recent posts preview
- Quick action buttons

### Success Criteria
- ✅ Users can sign up and sign in
- ✅ User profile synced with Clerk
- ✅ Dashboard layout renders correctly
- ✅ Dashboard shows user-specific data
- ✅ Navigation between dashboard pages works

---

## Phase 3: Post Management ✅

**Duration**: 1 week  
**Priority**: Critical  
**Status**: Implemented (code & unit tests verified; live Supabase DB verification pending `.env.local`)

### 3.1 Post Service

**Files to Create**:
- `src/lib/services/post.service.ts`
- `src/types/post.types.ts`
- `src/lib/validators/post.validator.ts`

**Implementation**:
```typescript
export class PostService {
  async createPost(userId: string, data: CreatePostData): Promise<Post>;
  async getPosts(userId: string, filters: PostFilters): Promise<PaginatedPosts>;
  async getPostById(postId: string, userId: string): Promise<Post>;
  async updatePost(postId: string, userId: string, data: UpdatePostData): Promise<Post>;
  async deletePost(postId: string, userId: string): Promise<void>;
  async schedulePost(postId: string, scheduledAt: Date): Promise<Post>;
}
```

### 3.2 Post API Routes

**Files to Create**:
- `src/app/api/v1/posts/route.ts` - GET, POST
- `src/app/api/v1/posts/[id]/route.ts` - GET, PATCH, DELETE
- `src/app/api/v1/posts/[id]/schedule/route.ts` - POST
- `src/app/api/v1/posts/[id]/publish/route.ts` - POST

### 3.3 Post Editor UI

**Files to Create**:
- `src/app/(dashboard)/posts/new/page.tsx`
- `src/app/(dashboard)/posts/[id]/edit/page.tsx`
- `src/app/(dashboard)/posts/page.tsx` - Post list
- `src/components/dashboard/post-editor.tsx`
- `src/components/dashboard/post-card.tsx`
- `src/components/dashboard/media-upload.tsx`

**Post Editor Features**:
- Textarea for content
- Character counter
- Media upload (images)
- Target account selection
- Save as draft button
- Schedule button
- Publish now button

### 3.4 Media Upload

**Implementation Strategy**:
- Phase 1: Store URLs only (assume images hosted elsewhere)
- Future: Integrate with Vercel Blob or Cloudinary

### Success Criteria
- ✅ Users can create draft posts
- ✅ Users can edit draft posts
- ✅ Users can delete posts
- ✅ Character counter works
- ✅ Post list displays correctly
- ✅ Validation prevents invalid posts

---

## Phase 4: AI Content Assistant ✅

**Duration**: 1 week  
**Priority**: High  
**Status**: Implemented (code & unit tests verified; live Gemini API & Supabase migration pending `.env.local`)

### 4.1 AI Service

**Files to Create**:
- `src/lib/services/ai.service.ts`
- `src/lib/ai/gemini-client.ts`
- `src/types/ai.types.ts`

**Implementation**:
```typescript
export class AIService {
  async generateContent(params: GenerateContentParams): Promise<string>;
  async rephraseContent(content: string, style: string): Promise<string>;
  async shortenContent(content: string, targetLength?: number): Promise<string>;
  async expandContent(content: string, targetLength?: number): Promise<string>;
  async adaptForPlatform(content: string, targetPlatform: Platform): Promise<string>;
}
```

**Gemini Integration**:
```typescript
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
```

### 4.2 AI API Routes

**Files to Create**:
- `src/app/api/v1/ai/generate/route.ts`
- `src/app/api/v1/ai/rephrase/route.ts`
- `src/app/api/v1/ai/shorten/route.ts`
- `src/app/api/v1/ai/expand/route.ts`
- `src/app/api/v1/ai/adapt/route.ts`

### 4.3 AI Assistant UI

**Files to Create**:
- `src/components/dashboard/ai-assistant-dialog.tsx`
- `src/components/dashboard/ai-action-buttons.tsx`

**UI Features**:
- Dialog with AI options
- Topic input for generation
- Style/tone selector
- Platform selector
- Insert generated content button
- Loading states

### 4.4 Rate Limiting

**Implementation**:
```typescript
// src/lib/rate-limit.ts
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

export const aiRateLimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(20, '1 h'),
});
```

### Success Criteria
- ✅ AI generates relevant content from topics
- ✅ Rephrasing works and changes tone
- ✅ Shortening preserves meaning
- ✅ Expansion adds relevant details
- ✅ Platform adaptation adjusts style
- ✅ Rate limiting prevents abuse
- ✅ Error handling for AI failures

---

## Phase 5: OAuth Integration ✅

**Duration**: 1-2 weeks  
**Priority**: Critical  
**Status**: Implemented (code & unit tests verified; live X/LinkedIn OAuth verification pending real `.env` credentials)

### 5.1 Account Service

**Files to Create**:
- `src/lib/services/account.service.ts`
- `src/lib/oauth/oauth-client.ts`
- `src/lib/crypto/encryption.ts`
- `src/types/account.types.ts`

**Implementation**:
```typescript
export class AccountService {
  async initiateOAuth(platform: Platform, userId: string): Promise<OAuthUrl>;
  async handleCallback(platform: Platform, code: string, state: string): Promise<SocialAccount>;
  async refreshToken(accountId: string): Promise<void>;
  async disconnectAccount(accountId: string, userId: string): Promise<void>;
  async getAccounts(userId: string): Promise<SocialAccount[]>;
}
```

### 5.2 Token Encryption

**Implementation**:
```typescript
// src/lib/crypto/encryption.ts
import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const KEY = Buffer.from(process.env.ENCRYPTION_KEY!, 'hex');

export function encrypt(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
  
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final()
  ]);
  
  const authTag = cipher.getAuthTag();
  
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decrypt(ciphertext: string): string {
  const [ivHex, authTagHex, encryptedHex] = ciphertext.split(':');
  
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const encrypted = Buffer.from(encryptedHex, 'hex');
  
  const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
  decipher.setAuthTag(authTag);
  
  return decipher.update(encrypted) + decipher.final('utf8');
}
```

### 5.3 X (Twitter) OAuth Integration

**Files to Create**:
- `src/lib/adapters/twitter/oauth.ts`
- `src/app/api/v1/accounts/twitter/connect/route.ts`
- `src/app/api/v1/accounts/twitter/callback/route.ts`

**OAuth Flow**:
1. Generate PKCE code verifier and challenge
2. Store verifier in session
3. Redirect to Twitter OAuth with challenge
4. Twitter redirects back with code
5. Exchange code + verifier for tokens
6. Encrypt and store tokens

**Environment Variables**:
```env
TWITTER_CLIENT_ID=your_client_id
TWITTER_CLIENT_SECRET=your_client_secret
TWITTER_REDIRECT_URI=http://localhost:3000/api/v1/accounts/twitter/callback
```

### 5.4 LinkedIn OAuth Integration

**Files to Create**:
- `src/lib/adapters/linkedin/oauth.ts`
- `src/app/api/v1/accounts/linkedin/connect/route.ts`
- `src/app/api/v1/accounts/linkedin/callback/route.ts`

**Environment Variables**:
```env
LINKEDIN_CLIENT_ID=your_client_id
LINKEDIN_CLIENT_SECRET=your_client_secret
LINKEDIN_REDIRECT_URI=http://localhost:3000/api/v1/accounts/linkedin/callback
```

### 5.5 Account Management UI

**Files to Create**:
- `src/app/(dashboard)/accounts/page.tsx`
- `src/components/dashboard/account-card.tsx`
- `src/components/dashboard/connect-account-dialog.tsx`

**Features**:
- List connected accounts
- Connect new account buttons
- Disconnect account button
- Token expiry warning
- Re-authentication flow

### Success Criteria
- ✅ X OAuth flow completes successfully
- ✅ LinkedIn OAuth flow completes successfully
- ✅ Tokens encrypted and stored
- ✅ Tokens can be decrypted and used
- ✅ Token refresh works
- ✅ Account disconnection works
- ✅ State validation prevents CSRF
- ✅ Multiple accounts per platform supported

---

## Phase 6: Scheduling and Publishing ✅

**Duration**: 1-2 weeks  
**Priority**: Critical  
**Status**: Implemented (code & unit tests verified; live Inngest/OAuth/Supabase verification pending `.env` credentials)

### 6.1 Inngest Setup

**Files to Create**:
- `inngest/client.ts`
- `inngest/functions/scheduler.ts`
- `inngest/functions/publisher.ts`
- `src/app/api/inngest/route.ts`

**Environment Variables**:
```env
INNGEST_EVENT_KEY=...
INNGEST_SIGNING_KEY=...
```

### 6.2 Scheduling Service

**Files to Create**:
- `src/lib/services/scheduling.service.ts`

**Implementation**:
```typescript
export class SchedulingService {
  async checkScheduledPosts(): Promise<Post[]>;
  async triggerPublishing(postId: string): Promise<void>;
}
```

### 6.3 Publishing Service

**Files to Create**:
- `src/lib/services/publishing.service.ts`
- `src/lib/adapters/base.adapter.ts`
- `src/lib/adapters/twitter/publisher.ts`
- `src/lib/adapters/linkedin/publisher.ts`

**Adapter Interface**:
```typescript
export interface SocialMediaAdapter {
  platform: Platform;
  publish(params: PublishParams): Promise<PublishResult>;
  refreshToken(refreshToken: string): Promise<TokenRefreshResult>;
  validateContent(content: string): ValidationResult;
  getCharacterLimit(): number;
}
```

### 6.4 X Publishing Adapter

**Implementation**:
```typescript
// src/lib/adapters/twitter/publisher.ts
export class TwitterAdapter implements SocialMediaAdapter {
  platform = 'twitter' as const;
  
  async publish(params: PublishParams): Promise<PublishResult> {
    // Use Twitter API v2 to create tweet
    const response = await fetch('https://api.twitter.com/2/tweets', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        text: params.content,
        // media, etc.
      })
    });
    
    if (!response.ok) {
      throw new PublishingError(await response.text());
    }
    
    const data = await response.json();
    return {
      externalPostId: data.data.id,
      externalPostUrl: `https://twitter.com/${params.username}/status/${data.data.id}`
    };
  }
  
  getCharacterLimit() { return 280; }
}
```

### 6.5 LinkedIn Publishing Adapter

**Implementation**:
```typescript
// src/lib/adapters/linkedin/publisher.ts
export class LinkedInAdapter implements SocialMediaAdapter {
  platform = 'linkedin' as const;
  
  async publish(params: PublishParams): Promise<PublishResult> {
    // Use LinkedIn Share API
    const response = await fetch('https://api.linkedin.com/v2/ugcPosts', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0'
      },
      body: JSON.stringify({
        author: `urn:li:person:${params.platformUserId}`,
        lifecycleState: 'PUBLISHED',
        specificContent: {
          'com.linkedin.ugc.ShareContent': {
            shareCommentary: {
              text: params.content
            },
            shareMediaCategory: 'NONE'
          }
        },
        visibility: {
          'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC'
        }
      })
    });
    
    if (!response.ok) {
      throw new PublishingError(await response.text());
    }
    
    const postId = response.headers.get('x-restli-id');
    return {
      externalPostId: postId,
      externalPostUrl: `https://www.linkedin.com/feed/update/${postId}/`
    };
  }
  
  getCharacterLimit() { return 3000; }
}
```

### 6.6 Inngest Functions

**Scheduler Function**:
```typescript
// inngest/functions/scheduler.ts
export const scheduler = inngest.createFunction(
  { id: 'scheduler-check' },
  { cron: '*/1 * * * *' }, // Every minute
  async ({ step }) => {
    const schedulingService = new SchedulingService();
    const posts = await schedulingService.checkScheduledPosts();
    
    for (const post of posts) {
      await step.sendEvent('post.publish', {
        data: { postId: post.id }
      });
    }
  }
);
```

**Publisher Function**:
```typescript
// inngest/functions/publisher.ts
export const publisher = inngest.createFunction(
  { id: 'post-publisher', retries: 3 },
  { event: 'post.publish' },
  async ({ event, step }) => {
    const { postId } = event.data;
    
    const publishingService = new PublishingService();
    await publishingService.publishPost(postId);
  }
);
```

### 6.7 Publishing Attempt Logging

**Implementation**:
```typescript
async logAttempt(postTargetId: string, attemptData: AttemptData) {
  await prisma.publishingAttempt.create({
    data: {
      postTargetId,
      attemptNumber: attemptData.attemptNumber,
      status: attemptData.status,
      httpStatusCode: attemptData.httpStatusCode,
      errorCode: attemptData.errorCode,
      errorMessage: attemptData.errorMessage,
      attemptedAt: new Date()
    }
  });
}
```

### Success Criteria
- ✅ Scheduler runs every minute
- ✅ Scheduled posts trigger publishing jobs
- ✅ Posts publish successfully to X
- ✅ Posts publish successfully to LinkedIn
- ✅ Publishing attempts are logged
- ✅ Failures are retried with backoff
- ✅ Idempotency prevents duplicate posts
- ✅ Token expiry handled gracefully

---

## Phase 7: Calendar and History

**Duration**: 1 week  
**Priority**: High  

### 7.1 Calendar API

**Files to Create**:
- `src/app/api/v1/calendar/route.ts`
- `src/app/api/v1/calendar/[date]/route.ts`

### 7.2 Calendar UI

**Files to Create**:
- `src/app/(dashboard)/calendar/page.tsx`
- `src/components/dashboard/calendar-view.tsx`
- `src/components/dashboard/calendar-event.tsx`

**Install Dependencies**:
```bash
pnpm add react-big-calendar
pnpm add date-fns
```

**Features**:
- Month view
- Week view
- Day view
- Click event to view/edit post
- Drag to reschedule (future)

### 7.3 Publishing History

**Files to Create**:
- `src/app/api/v1/publishing/history/route.ts`
- `src/app/api/v1/publishing/[id]/route.ts`
- `src/app/api/v1/publishing/[id]/retry/route.ts`
- `src/app/(dashboard)/history/page.tsx`
- `src/components/dashboard/publishing-history-table.tsx`

**Features**:
- List published posts
- Show success/failure status
- Display error messages
- Retry failed posts
- View detailed attempts

### Success Criteria
- ✅ Calendar displays scheduled posts
- ✅ Calendar allows viewing post details
- ✅ History shows published posts
- ✅ History shows failed posts with errors
- ✅ Manual retry works

---

## Phase 8: Testing and Deployment

**Duration**: 1-2 weeks  
**Priority**: Critical  

### 8.1 Unit Tests

**Files to Create**:
- `src/lib/services/__tests__/user.service.test.ts`
- `src/lib/services/__tests__/post.service.test.ts`
- `src/lib/services/__tests__/publishing.service.test.ts`
- `src/lib/crypto/__tests__/encryption.test.ts`

**Install Dependencies**:
```bash
pnpm add -D jest @testing-library/react @testing-library/jest-dom
pnpm add -D @types/jest ts-jest
```

**Run Tests**:
```bash
pnpm test
```

### 8.2 Integration Tests

**Files to Create**:
- `tests/integration/auth.test.ts`
- `tests/integration/posts.test.ts`
- `tests/integration/oauth.test.ts`
- `tests/integration/publishing.test.ts`

### 8.3 Manual Testing Checklist

**Authentication**:
- [ ] Sign up with email
- [ ] Sign in with existing account
- [ ] Sign out
- [ ] Access protected routes (should redirect)

**Post Management**:
- [ ] Create draft post
- [ ] Edit draft post
- [ ] Delete draft post
- [ ] Schedule post for future
- [ ] Publish post immediately

**AI Assistant**:
- [ ] Generate content from topic
- [ ] Rephrase content
- [ ] Shorten content
- [ ] Expand content
- [ ] Adapt for platform

**OAuth**:
- [ ] Connect X account
- [ ] Connect LinkedIn account
- [ ] Disconnect account
- [ ] Handle expired token

**Publishing**:
- [ ] Post publishes to X at scheduled time
- [ ] Post publishes to LinkedIn at scheduled time
- [ ] Failed post shows error
- [ ] Retry works for failed post

**Calendar**:
- [ ] View scheduled posts
- [ ] Switch between month/week/day
- [ ] Click post to view details

**History**:
- [ ] View published posts
- [ ] View failed posts
- [ ] Retry failed post

### 8.4 Performance Testing

**Metrics to Measure**:
- Page load time (should be < 2s)
- API response time (should be < 500ms)
- Database query time (should be < 100ms)
- Background job processing time

### 8.5 Security Audit

**Checklist**:
- [ ] OAuth tokens encrypted at rest
- [ ] No secrets in frontend code
- [ ] Resource ownership validated
- [ ] CSRF protection enabled
- [ ] Rate limiting enforced
- [ ] Input validation on all endpoints
- [ ] SQL injection prevented (Prisma)
- [ ] XSS prevented (React escaping)

### 8.6 Deployment to Vercel

**Steps**:
1. Push code to GitHub
2. Connect repository to Vercel
3. Configure environment variables
4. Set up PostgreSQL (Vercel Postgres or external)
5. Run migrations: `npx prisma migrate deploy`
6. Deploy

**Environment Variables (Production)**:
```env
DATABASE_URL=
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
GEMINI_API_KEY=
INNGEST_EVENT_KEY=
INNGEST_SIGNING_KEY=
TWITTER_CLIENT_ID=
TWITTER_CLIENT_SECRET=
LINKEDIN_CLIENT_ID=
LINKEDIN_CLIENT_SECRET=
ENCRYPTION_KEY=
NEXT_PUBLIC_APP_URL=https://socialflow.app
```

### 8.7 Documentation

**Files to Update**:
- `README.md` - Add deployment URL, final notes
- `docs/DEPLOYMENT.md` - Deployment guide
- `docs/USER_GUIDE.md` - End-user documentation

### Success Criteria
- ✅ All tests pass
- ✅ Application deployed to production
- ✅ Real publishing works on production
- ✅ No console errors
- ✅ Performance metrics meet targets
- ✅ Security audit passes
- ✅ Documentation complete

---

## Risk Mitigation

### Risk 1: OAuth Integration Complexity

**Mitigation**:
- Start with one platform (X) and validate fully before adding LinkedIn
- Use OAuth libraries where available
- Test with real accounts early

### Risk 2: Background Job Reliability

**Mitigation**:
- Use Inngest's built-in retry logic
- Log all attempts for debugging
- Implement idempotency
- Test with scheduled posts in near future (2-3 minutes)

### Risk 3: Token Expiry During Publishing

**Mitigation**:
- Check token expiry before publishing
- Attempt automatic refresh
- Notify user if manual re-auth needed
- Retry after successful refresh

### Risk 4: Rate Limiting by Platforms

**Mitigation**:
- Respect platform rate limits
- Implement queue with delay
- Notify user of delays
- Don't schedule too many posts at same time

---

## Dependencies and Blockers

### External Dependencies
- Clerk account (free tier available)
- Gemini API key (free tier available)
- Inngest account (free tier available)
- X Developer account (approval may take time)
- LinkedIn Developer account (approval may take time)

### Potential Blockers
- **X API approval**: Apply early, have backup plan
- **LinkedIn API approval**: Apply early, may require company verification
- **Encryption key generation**: Use `openssl rand -hex 32`

---

## Testing Strategy by Phase

| Phase | Unit Tests | Integration Tests | Manual Testing |
|---|---|---|---|
| Phase 1 | DB utils | Auth flow | Sign up/in |
| Phase 2 | User service | API routes | Dashboard navigation |
| Phase 3 | Post service, validators | CRUD operations | Post creation |
| Phase 4 | AI service | AI API | Content generation |
| Phase 5 | Encryption | OAuth flow | Connect accounts |
| Phase 6 | Publishing service, adapters | End-to-end publishing | Real social posts |
| Phase 7 | - | Calendar queries | Calendar UI |
| Phase 8 | All services | Full regression | Complete user journey |

---

## Definition of Done

A phase is complete when:

1. **Code**:
   - All planned files created
   - TypeScript compiles without errors
   - ESLint passes
   - Code reviewed

2. **Tests**:
   - Unit tests written and passing
   - Integration tests passing (where applicable)
   - Manual testing checklist complete

3. **Documentation**:
   - Code comments added
   - README updated (if needed)
   - API docs updated (if new endpoints)

4. **Verification**:
   - Feature works in development
   - No regressions in previous features
   - Performance acceptable

---

## Rollout Plan

### Week 1: Foundation
- Day 1-2: Project setup, Clerk auth
- Day 3-4: Database, Prisma migrations
- Day 5: Dashboard layout

### Week 2: Core Features
- Day 1-3: Post management
- Day 4-5: AI integration

### Week 3: OAuth
- Day 1-2: X OAuth
- Day 3-4: LinkedIn OAuth
- Day 5: Account management UI

### Week 4-5: Publishing
- Week 4: Inngest setup, scheduling
- Week 5: Publishing adapters, testing

### Week 6: UI Polish
- Calendar views
- Publishing history
- Error handling improvements

### Week 7: Testing
- Write tests
- Fix bugs
- Performance optimization

### Week 8: Deployment
- Security audit
- Deploy to Vercel
- Production testing
- Documentation

---

## Success Metrics

**Technical Metrics**:
- 90%+ test coverage for services
- < 2s page load time
- < 500ms API response time
- 98%+ publishing success rate

**Functional Metrics**:
- All user stories implemented
- All acceptance criteria met
- No critical bugs
- Documentation complete

**User Experience**:
- Intuitive UI/UX
- Clear error messages
- Responsive design
- Accessible (WCAG 2.1 AA)

---

## Post-Launch Roadmap

### Phase 9 (Future): Enhancements
- Instagram integration
- Facebook integration
- Video upload support
- Bulk scheduling (CSV import)
- Content templates
- Analytics and insights

### Phase 10 (Future): Collaboration
- Team workspaces
- Content approval workflows
- Role-based permissions
- Activity logs

---

## Conclusion

This implementation plan provides a clear, step-by-step path from empty repository to production-ready application. Each phase builds on the previous one, ensuring continuous progress and early detection of issues.

The plan is realistic for the 8-10 week timeline and accounts for the complexity of OAuth integration, background job processing, and real-world publishing.

**Current Status**: Phase 0 complete ✅  
**Next Step**: Begin Phase 1 (Project Setup)
