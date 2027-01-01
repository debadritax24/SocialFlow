# Security Documentation

## Overview

Security is a foundational requirement for SocialFlow. The platform handles sensitive OAuth tokens, user-generated content, and automated publishing actions. This document outlines the security architecture, threat model, and mitigation strategies.

---

## Security Principles

1. **Defense in Depth**: Multiple layers of security controls
2. **Least Privilege**: Minimum necessary permissions
3. **Fail Secure**: Errors deny access by default
4. **Audit Trail**: Comprehensive logging of security events
5. **Data Protection**: Encryption at rest and in transit
6. **Input Validation**: Never trust user input
7. **Secure by Default**: Security features enabled out of the box

---

## Threat Model

### Assets to Protect

| Asset | Value | Threat |
|---|---|---|
| OAuth Tokens | Critical | Token theft → unauthorized posting |
| User Data | High | Privacy violation, data breach |
| API Keys | Critical | Abuse of AI/publishing services |
| User Sessions | High | Account takeover |
| Database | Critical | Data loss, corruption, theft |

### Threat Actors

1. **Malicious Users**: Abusing platform for spam, unauthorized access
2. **External Attackers**: Attempting to breach database, steal tokens
3. **Compromised Accounts**: Stolen credentials used for abuse
4. **Malicious Insiders**: (Future) Team members with excessive access

### Attack Vectors

1. **Authentication Bypass**: Accessing without valid credentials
2. **Authorization Bypass**: Accessing other users' data
3. **Injection Attacks**: SQL, XSS, command injection
4. **Token Theft**: Stealing OAuth tokens from database or transit
5. **API Abuse**: Excessive AI requests, publishing spam
6. **CSRF**: Forcing users to perform unwanted actions
7. **OAuth Flow Hijacking**: Intercepting OAuth callbacks

---

## Authentication

### Clerk Integration

**Why Clerk**:
- Industry-standard security
- Automatic session management
- JWT with short expiry
- Email verification
- Password strength enforcement
- Rate limiting on auth endpoints

**Implementation**:
```typescript
// middleware.ts
import { clerkMiddleware } from '@clerk/nextjs/server';

export default clerkMiddleware();

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
```

**Protected Routes**:
```typescript
// app/(dashboard)/layout.tsx
import { auth } from '@clerk/nextjs';
import { redirect } from 'next/navigation';

export default async function DashboardLayout({ children }) {
  const { userId } = await auth();
  
  if (!userId) {
    redirect('/sign-in');
  }
  
  return <>{children}</>;
}
```

### Session Management

- **Session Duration**: 7 days default
- **Inactivity Timeout**: 24 hours
- **Session Invalidation**: On password change, account deletion
- **Multi-Device**: Supported, each device has independent session

---

## Authorization

### Resource Ownership Validation

**Every data access must validate ownership**:

```typescript
// Example: Get post
async function getPost(postId: string, userId: string) {
  const post = await prisma.post.findUnique({
    where: { id: postId }
  });
  
  if (!post) {
    throw new NotFoundError('Post not found');
  }
  
  if (post.userId !== userId) {
    throw new UnauthorizedError('You do not own this post');
  }
  
  return post;
}
```

**Prisma Middleware for Automatic Filtering**:
```typescript
// lib/db/prisma.ts
prisma.$use(async (params, next) => {
  // Example: Automatically filter by userId
  if (params.model === 'Post' && params.action === 'findMany') {
    params.args.where = params.args.where || {};
    params.args.where.userId = getCurrentUserId();
  }
  
  return next(params);
});
```

### API Route Protection

```typescript
// app/api/v1/posts/[id]/route.ts
export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  // 1. Authenticate
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  // 2. Authorize
  const post = await postService.getPostById(params.id, userId);
  // (getPostById validates ownership)
  
  return Response.json({ success: true, data: post });
}
```

---

## Data Protection

### Encryption at Rest

**OAuth Tokens**:

All OAuth access and refresh tokens are encrypted using AES-256-GCM before storage.

**Implementation**:
```typescript
// lib/crypto/encryption.ts
import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32; // 256 bits
const IV_LENGTH = 12; // 96 bits for GCM
const AUTH_TAG_LENGTH = 16; // 128 bits

function getEncryptionKey(): Buffer {
  const key = process.env.ENCRYPTION_KEY;
  if (!key) {
    throw new Error('ENCRYPTION_KEY not configured');
  }
  
  const keyBuffer = Buffer.from(key, 'hex');
  if (keyBuffer.length !== KEY_LENGTH) {
    throw new Error(`ENCRYPTION_KEY must be ${KEY_LENGTH} bytes`);
  }
  
  return keyBuffer;
}

export function encrypt(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final()
  ]);
  
  const authTag = cipher.getAuthTag();
  
  // Format: iv:authTag:ciphertext (all hex-encoded)
  return [
    iv.toString('hex'),
    authTag.toString('hex'),
    encrypted.toString('hex')
  ].join(':');
}

export function decrypt(ciphertext: string): string {
  const key = getEncryptionKey();
  const parts = ciphertext.split(':');
  
  if (parts.length !== 3) {
    throw new Error('Invalid ciphertext format');
  }
  
  const [ivHex, authTagHex, encryptedHex] = parts;
  
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const encrypted = Buffer.from(encryptedHex, 'hex');
  
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  
  try {
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final()
    ]);
    
    return decrypted.toString('utf8');
  } catch (error) {
    throw new Error('Decryption failed - data may be tampered');
  }
}
```

**Key Management**:

Generate encryption key:
```bash
openssl rand -hex 32
```

Store in `.env.local` (development) and Vercel environment variables (production):
```env
ENCRYPTION_KEY=a1b2c3d4e5f6...
```

**Key Rotation** (Future):
- Store key version with encrypted data
- Support multiple active keys
- Re-encrypt on access after key rotation

### Encryption in Transit

**HTTPS Only**:
- Development: `http://localhost:3000` (acceptable)
- Production: Enforce HTTPS, HSTS enabled

**Vercel Automatic HTTPS**:
- TLS 1.2+ enforced
- Automatic certificate management
- HSTS headers included

---

## Input Validation

### Zod Schemas

All API inputs validated with Zod before processing.

**Example**:
```typescript
// lib/validators/post.validator.ts
import { z } from 'zod';

export const createPostSchema = z.object({
  content: z.string().min(1).max(3000),
  mediaUrls: z.array(z.object({
    url: z.string().url(),
    type: z.enum(['image/jpeg', 'image/png', 'image/gif', 'image/webp']),
    alt: z.string().max(200).optional()
  })).max(4).optional(),
  targetAccountIds: z.array(z.string().uuid()).min(1).max(10),
  scheduledAt: z.string().datetime().optional(),
  status: z.enum(['draft', 'scheduled'])
});

export type CreatePostInput = z.infer<typeof createPostSchema>;
```

**Usage in API Route**:
```typescript
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  const body = await req.json();
  
  // Validate input
  const validation = createPostSchema.safeParse(body);
  if (!validation.success) {
    return Response.json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details: validation.error.flatten()
      }
    }, { status: 400 });
  }
  
  const post = await postService.createPost(userId, validation.data);
  return Response.json({ success: true, data: post });
}
```

### SQL Injection Prevention

**Prisma provides automatic parameterization**:

```typescript
// ✅ Safe (Prisma automatically parameterizes)
await prisma.post.findMany({
  where: {
    userId: userId,
    content: {
      contains: searchTerm // Automatically escaped
    }
  }
});

// ❌ Unsafe (never do this)
await prisma.$queryRaw`SELECT * FROM posts WHERE content = ${searchTerm}`;
// Use $queryRaw with explicit parameters instead
await prisma.$queryRaw`SELECT * FROM posts WHERE content = ${Prisma.sql`${searchTerm}`}`;
```

### XSS Prevention

**React Automatic Escaping**:
- React escapes all rendered content by default
- Never use `dangerouslySetInnerHTML` with user content

**Content Security Policy**:
```typescript
// next.config.js
const securityHeaders = [
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-eval' 'unsafe-inline'", // Next.js requires unsafe-inline
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "font-src 'self' data:",
      "connect-src 'self' https://api.clerk.com https://*.inngest.com"
    ].join('; ')
  }
];
```

---

## API Security

### Rate Limiting

**Implementation Options**:

1. **Upstash Redis + Ratelimit** (Recommended):
```typescript
// lib/rate-limit.ts
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

export const apiRateLimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(100, '1 m'),
  prefix: 'api'
});

export const aiRateLimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(20, '1 h'),
  prefix: 'ai'
});

export const publishRateLimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, '1 d'),
  prefix: 'publish'
});
```

**Usage in API Route**:
```typescript
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return /* unauthorized */;
  
  // Check rate limit
  const { success, limit, remaining, reset } = await aiRateLimit.limit(userId);
  
  if (!success) {
    return Response.json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Rate limit exceeded. Try again in ${Math.ceil((reset - Date.now()) / 1000)}s`,
        details: { limit, remaining, reset }
      }
    }, {
      status: 429,
      headers: {
        'X-RateLimit-Limit': limit.toString(),
        'X-RateLimit-Remaining': remaining.toString(),
        'X-RateLimit-Reset': reset.toString()
      }
    });
  }
  
  // Process request...
}
```

2. **Vercel Edge Config** (Alternative):
- Simpler but less flexible
- Good for basic rate limiting

### CORS Configuration

```typescript
// middleware.ts
export function middleware(request: NextRequest) {
  const response = NextResponse.next();
  
  // Only allow requests from our frontend
  const origin = request.headers.get('origin');
  const allowedOrigins = [
    'https://socialflow.app',
    'https://www.socialflow.app',
    'http://localhost:3000' // Development
  ];
  
  if (origin && allowedOrigins.includes(origin)) {
    response.headers.set('Access-Control-Allow-Origin', origin);
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE');
    response.headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  }
  
  return response;
}
```

### CSRF Protection

**Clerk provides CSRF protection automatically** via:
- SameSite cookies
- Origin verification
- CSRF tokens in forms

**Additional Protection**:
```typescript
// For state-changing operations without Clerk
import { headers } from 'next/headers';

export async function POST(req: Request) {
  const headersList = await headers();
  const origin = headersList.get('origin');
  const referer = headersList.get('referer');
  
  const allowedOrigins = ['https://socialflow.app'];
  
  if (!origin || !allowedOrigins.some(allowed => origin.startsWith(allowed))) {
    return Response.json({ error: 'Invalid origin' }, { status: 403 });
  }
  
  // Process request...
}
```

---

## OAuth Security

### State Parameter (CSRF Protection)

```typescript
// lib/oauth/oauth-client.ts
import crypto from 'crypto';

export function generateOAuthState(): string {
  return crypto.randomBytes(32).toString('hex');
}

export async function initiateOAuth(platform: string, userId: string) {
  const state = generateOAuthState();
  
  // Store state in session or database
  await storeOAuthState(userId, state, platform);
  
  const authUrl = buildAuthUrl(platform, state);
  return authUrl;
}

export async function validateOAuthCallback(code: string, state: string, userId: string) {
  // Validate state
  const storedState = await getOAuthState(userId);
  
  if (!storedState || storedState !== state) {
    throw new Error('Invalid OAuth state - possible CSRF attack');
  }
  
  // Clear state
  await clearOAuthState(userId);
  
  // Exchange code for tokens...
}
```

### PKCE (Proof Key for Code Exchange)

For X OAuth 2.0:

```typescript
// lib/oauth/pkce.ts
import crypto from 'crypto';

export function generateCodeVerifier(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function generateCodeChallenge(verifier: string): string {
  return crypto
    .createHash('sha256')
    .update(verifier)
    .digest('base64url');
}

// Usage
const verifier = generateCodeVerifier();
const challenge = generateCodeChallenge(verifier);

// Store verifier in session
await storeCodeVerifier(userId, verifier);

// Include challenge in OAuth URL
const authUrl = `https://twitter.com/i/oauth2/authorize?` +
  `client_id=${clientId}&` +
  `redirect_uri=${redirectUri}&` +
  `response_type=code&` +
  `scope=${scope}&` +
  `state=${state}&` +
  `code_challenge=${challenge}&` +
  `code_challenge_method=S256`;

// In callback, use verifier to exchange code
const verifier = await getCodeVerifier(userId);
const tokens = await exchangeCode(code, verifier);
```

### Token Storage

**Never log or expose tokens**:

```typescript
// ✅ Good
logger.info('Token refreshed', { accountId });

// ❌ Bad
logger.info('Token refreshed', { accessToken });
```

**Never send tokens to frontend**:

```typescript
// ✅ Good
return Response.json({
  success: true,
  data: {
    id: account.id,
    platform: account.platform,
    username: account.platformUsername
    // NO tokens
  }
});

// ❌ Bad
return Response.json({
  success: true,
  data: {
    ...account,
    accessToken: account.accessTokenEncrypted // NEVER
  }
});
```

---

## Background Job Security

### Inngest Signature Verification

```typescript
// app/api/inngest/route.ts
import { serve } from 'inngest/next';
import { inngest } from '@/inngest/client';

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    /* function imports */
  ],
  signingKey: process.env.INNGEST_SIGNING_KEY, // Verifies requests from Inngest
});
```

**What this prevents**:
- Unauthorized triggering of background jobs
- Replay attacks
- Man-in-the-middle attacks

### Idempotency in Publishing

```typescript
// lib/services/publishing.service.ts
async publishPost(postId: string) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: { postTargets: true }
  });
  
  // Check if already publishing/published
  if (post.status === 'publishing' || post.status === 'published') {
    logger.warn('Post already being published or published', { postId });
    return; // Idempotent - safe to call multiple times
  }
  
  // Mark as publishing
  await prisma.post.update({
    where: { id: postId },
    data: { status: 'publishing' }
  });
  
  // Publish to each target...
}
```

---

## Logging and Monitoring

### Security Event Logging

**Events to Log**:
- Failed authentication attempts
- Authorization failures (accessing other users' data)
- OAuth token refresh failures
- Publishing failures
- Rate limit hits
- Unusual activity (many posts in short time)

**Implementation**:
```typescript
// lib/logger.ts
import winston from 'winston';

export const securityLogger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  defaultMeta: { service: 'socialflow-security' },
  transports: [
    new winston.transports.File({ filename: 'security.log' })
  ]
});

// Usage
securityLogger.warn('Authorization failure', {
  userId,
  resource: 'post',
  resourceId: postId,
  action: 'read',
  ip: req.ip
});
```

### Sensitive Data Redaction

```typescript
// lib/logger.ts
function redactSensitiveData(data: any): any {
  const redacted = { ...data };
  
  const sensitiveKeys = [
    'accessToken',
    'refreshToken',
    'password',
    'encryptedToken',
    'apiKey'
  ];
  
  for (const key of sensitiveKeys) {
    if (redacted[key]) {
      redacted[key] = '[REDACTED]';
    }
  }
  
  return redacted;
}

logger.info('Account connected', redactSensitiveData(account));
```

---

## Secrets Management

### Environment Variables

**Required Secrets**:
```env
# Never commit to git
DATABASE_URL=
CLERK_SECRET_KEY=
GEMINI_API_KEY=
INNGEST_EVENT_KEY=
INNGEST_SIGNING_KEY=
TWITTER_CLIENT_SECRET=
LINKEDIN_CLIENT_SECRET=
ENCRYPTION_KEY=
```

**Development**:
- Store in `.env.local` (gitignored)
- Never commit to repository

**Production**:
- Store in Vercel environment variables
- Access restricted to team members
- Rotate regularly

### Secret Rotation

**Quarterly Rotation**:
1. Generate new `ENCRYPTION_KEY`
2. Deploy code that can decrypt with both old and new keys
3. Re-encrypt all tokens with new key
4. Remove old key after verification

**On Security Incident**:
1. Immediately rotate all affected secrets
2. Revoke OAuth tokens if compromised
3. Notify affected users
4. Investigate breach source

---

## Compliance and Privacy

### GDPR Compliance

**User Rights**:
- **Right to Access**: API endpoint to export user data
- **Right to Deletion**: Delete account feature removes all data
- **Right to Rectification**: Users can update their profile
- **Right to Data Portability**: Export data in JSON format

**Implementation**:
```typescript
// app/api/v1/users/me/export/route.ts
export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) return /* unauthorized */;
  
  const userData = await userService.exportAllData(userId);
  
  return Response.json({
    success: true,
    data: userData
  }, {
    headers: {
      'Content-Disposition': `attachment; filename="socialflow-data-${userId}.json"`
    }
  });
}

// app/api/v1/users/me/route.ts DELETE
export async function DELETE(req: Request) {
  const { userId } = await auth();
  if (!userId) return /* unauthorized */;
  
  // Delete all user data (cascades via Prisma)
  await userService.deleteUser(userId);
  
  return Response.json({
    success: true,
    message: 'Account deleted successfully'
  });
}
```

### Data Retention

**Retention Periods**:
- User data: Until account deletion
- Publishing attempts: 90 days
- Security logs: 1 year
- OAuth tokens: Until disconnected or expired

**Cleanup Jobs**:
```typescript
// inngest/functions/cleanup.ts
export const cleanupOldAttempts = inngest.createFunction(
  { id: 'cleanup-old-attempts' },
  { cron: '0 2 * * *' }, // Daily at 2 AM
  async () => {
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
    
    await prisma.publishingAttempt.deleteMany({
      where: {
        attemptedAt: {
          lt: ninetyDaysAgo
        }
      }
    });
  }
);
```

---

## Incident Response

### Security Incident Checklist

1. **Detect**: Monitor logs, alerts, user reports
2. **Contain**: Disable affected accounts, rotate secrets
3. **Investigate**: Determine scope, affected users
4. **Remediate**: Fix vulnerability, deploy patch
5. **Notify**: Inform affected users (if required by law)
6. **Document**: Post-mortem, lessons learned

### Contact

**Security Issues**: Report to security@socialflow.app (hypothetical)

**Bug Bounty** (Future): Responsible disclosure program

---

## Security Checklist

### Pre-Deployment

- [ ] All secrets stored in environment variables
- [ ] No hardcoded credentials in code
- [ ] OAuth tokens encrypted at rest
- [ ] HTTPS enforced in production
- [ ] CORS configured correctly
- [ ] Rate limiting enabled
- [ ] Input validation on all endpoints
- [ ] Authentication required on protected routes
- [ ] Authorization checks on all data access
- [ ] Logging configured (no sensitive data logged)
- [ ] Error messages don't leak sensitive info
- [ ] Dependencies updated (no known vulnerabilities)

### Post-Deployment

- [ ] Monitor security logs daily
- [ ] Review failed authentication attempts
- [ ] Check for unusual publishing patterns
- [ ] Verify rate limits are effective
- [ ] Test OAuth flows in production
- [ ] Run security scans (Snyk, npm audit)
- [ ] Review Vercel security headers
- [ ] Test CSRF protection
- [ ] Verify token encryption/decryption

---

## Tools and Resources

### Security Scanning

```bash
# Dependency vulnerabilities
npm audit
pnpm audit

# Snyk scanning
npx snyk test

# TypeScript type checking
pnpm type-check
```

### Vercel Security Features

- Automatic HTTPS
- DDoS protection
- Built-in WAF (Enterprise)
- Security headers
- Environment variable encryption

### Third-Party Security

**Clerk Security Features**:
- SAML SSO (Enterprise)
- Multi-factor authentication
- Session management
- Anomaly detection

**Inngest Security Features**:
- Request signing
- Encryption in transit
- Replay protection

---

## Conclusion

SocialFlow implements defense-in-depth security:

✅ **Authentication**: Clerk with JWT  
✅ **Authorization**: Resource ownership validation  
✅ **Encryption**: AES-256-GCM for tokens  
✅ **Input Validation**: Zod schemas  
✅ **OAuth Security**: State + PKCE  
✅ **Rate Limiting**: Per-user limits  
✅ **Audit Logging**: Security event tracking  
✅ **HTTPS**: Enforced in production  
✅ **Secrets Management**: Environment variables  
✅ **GDPR Compliance**: Data export and deletion  

This security posture meets industry standards and protects user data and connected accounts.

**Security is not a feature — it's a requirement.**
