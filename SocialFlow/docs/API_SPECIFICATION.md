# API Specification

## Overview

The SocialFlow API follows RESTful principles with JSON request/response bodies. All endpoints require authentication unless explicitly marked as public.

**Base URL**: `/api/v1`

**Authentication**: Clerk JWT in `Authorization` header or session cookie

**Content Type**: `application/json`

---

## Authentication

All protected endpoints validate the user session via Clerk middleware. The authenticated user's ID is extracted and used for authorization.

### Headers

```
Authorization: Bearer <clerk_session_token>
Content-Type: application/json
```

---

## Standard Response Format

### Success Response

```json
{
  "success": true,
  "data": {
    // Response payload
  },
  "message": "Operation completed successfully"
}
```

### Error Response

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": {
      // Optional additional context
    }
  }
}
```

### Common Error Codes

| Code | HTTP Status | Description |
|---|---|---|
| `UNAUTHENTICATED` | 401 | No valid session |
| `UNAUTHORIZED` | 403 | User doesn't own resource |
| `NOT_FOUND` | 404 | Resource doesn't exist |
| `VALIDATION_ERROR` | 400 | Invalid request body/params |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests |
| `INTERNAL_ERROR` | 500 | Server error |
| `SERVICE_UNAVAILABLE` | 503 | External service down |

---

## Endpoints

## 1. User Management

### GET /api/v1/users/me

Get the current authenticated user's profile.

**Authorization**: Required

**Response**:
```json
{
  "success": true,
  "data": {
    "id": "user_2abc123xyz",
    "email": "jane@example.com",
    "name": "Jane Smith",
    "avatarUrl": "https://img.clerk.com/...",
    "subscriptionPlan": "pro",
    "timezone": "America/New_York",
    "createdAt": "2025-01-01T00:00:00Z"
  }
}
```

---

### PATCH /api/v1/users/me

Update current user's profile.

**Authorization**: Required

**Request Body**:
```json
{
  "name": "Jane Doe",
  "timezone": "Europe/London"
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "id": "user_2abc123xyz",
    "name": "Jane Doe",
    "timezone": "Europe/London"
  }
}
```

---

## 2. Social Account Management

### GET /api/v1/accounts

List all connected social media accounts for the current user.

**Authorization**: Required

**Query Parameters**:
- `platform` (optional): Filter by platform ('twitter', 'linkedin')
- `active` (optional): Filter by active status (true/false)

**Response**:
```json
{
  "success": true,
  "data": {
    "accounts": [
      {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "platform": "twitter",
        "platformUserId": "123456789",
        "platformUsername": "janesmith",
        "platformName": "Jane Smith",
        "platformAvatarUrl": "https://pbs.twimg.com/...",
        "isActive": true,
        "tokenExpiresAt": "2025-02-01T00:00:00Z",
        "createdAt": "2025-01-01T10:00:00Z"
      },
      {
        "id": "660e8400-e29b-41d4-a716-446655440001",
        "platform": "linkedin",
        "platformUserId": "abc123def",
        "platformUsername": null,
        "platformName": "Jane Smith",
        "platformAvatarUrl": "https://media.licdn.com/...",
        "isActive": true,
        "tokenExpiresAt": null,
        "createdAt": "2025-01-02T14:30:00Z"
      }
    ]
  }
}
```

---

### GET /api/v1/accounts/:id

Get details of a specific connected account.

**Authorization**: Required (must own account)

**Response**:
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "platform": "twitter",
    "platformUsername": "janesmith",
    "platformName": "Jane Smith",
    "isActive": true,
    "scope": "tweet.read tweet.write users.read",
    "tokenExpiresAt": "2025-02-01T00:00:00Z",
    "createdAt": "2025-01-01T10:00:00Z",
    "updatedAt": "2025-01-01T10:00:00Z"
  }
}
```

---

### DELETE /api/v1/accounts/:id

Disconnect a social media account.

**Authorization**: Required (must own account)

**Response**:
```json
{
  "success": true,
  "message": "Account disconnected successfully"
}
```

**Side Effects**:
- All scheduled posts targeting this account are cancelled
- Publishing history is retained

---

### GET /api/v1/accounts/:platform/connect

Initiate OAuth flow for connecting a social media account.

**Authorization**: Required

**Supported Platforms**: `twitter`, `linkedin`

**Response**: Redirects to OAuth provider authorization page

**Flow**:
1. User clicks "Connect X Account"
2. Browser redirects to `/api/v1/accounts/twitter/connect`
3. Server generates OAuth state and PKCE verifier
4. Server stores state in session
5. Server redirects to Twitter OAuth URL
6. User authorizes on Twitter
7. Twitter redirects to callback endpoint

---

### GET /api/v1/accounts/:platform/callback

OAuth callback handler. Called by the OAuth provider after user authorization.

**Authorization**: Required (session)

**Query Parameters**:
- `code`: OAuth authorization code
- `state`: CSRF protection state
- `error` (optional): Error code if authorization failed
- `error_description` (optional): Error details

**Response**: Redirects to dashboard with success/error message

**Success Flow**:
1. Validate state matches session
2. Exchange code for access token
3. Fetch user profile from platform
4. Encrypt tokens
5. Store in database
6. Redirect to dashboard

**Error Handling**:
- Invalid state: Reject as potential CSRF attack
- Token exchange failure: Log error, redirect with error message
- Duplicate account: Update existing tokens

---

## 3. Post Management

### POST /api/v1/posts

Create a new post (draft or scheduled).

**Authorization**: Required

**Request Body**:
```json
{
  "content": "Excited to announce our new product launch! 🚀",
  "mediaUrls": [
    {
      "url": "https://cdn.example.com/image.jpg",
      "type": "image/jpeg",
      "alt": "Product screenshot"
    }
  ],
  "targetAccountIds": [
    "550e8400-e29b-41d4-a716-446655440000",
    "660e8400-e29b-41d4-a716-446655440001"
  ],
  "scheduledAt": "2025-01-15T14:00:00Z",  // Optional, omit for draft
  "status": "scheduled"  // or "draft"
}
```

**Validation**:
- `content`: Required, max 3000 chars
- `mediaUrls`: Optional, max 4 items
- `targetAccountIds`: Required, at least 1, must be owned by user
- `scheduledAt`: Must be in the future

**Response**:
```json
{
  "success": true,
  "data": {
    "id": "770e8400-e29b-41d4-a716-446655440002",
    "content": "Excited to announce our new product launch! 🚀",
    "status": "scheduled",
    "scheduledAt": "2025-01-15T14:00:00Z",
    "createdAt": "2025-01-10T09:00:00Z",
    "targets": [
      {
        "id": "880e8400-e29b-41d4-a716-446655440003",
        "socialAccountId": "550e8400-e29b-41d4-a716-446655440000",
        "platform": "twitter",
        "platformStatus": "pending"
      },
      {
        "id": "990e8400-e29b-41d4-a716-446655440004",
        "socialAccountId": "660e8400-e29b-41d4-a716-446655440001",
        "platform": "linkedin",
        "platformStatus": "pending"
      }
    ]
  }
}
```

---

### GET /api/v1/posts

List posts for the current user.

**Authorization**: Required

**Query Parameters**:
- `status` (optional): Filter by status ('draft', 'scheduled', 'published', 'failed')
- `limit` (optional): Number of posts to return (default: 20, max: 100)
- `offset` (optional): Pagination offset (default: 0)
- `sort` (optional): Sort order ('createdAt', 'scheduledAt', 'publishedAt'), prefix with `-` for descending

**Response**:
```json
{
  "success": true,
  "data": {
    "posts": [
      {
        "id": "770e8400-e29b-41d4-a716-446655440002",
        "content": "Excited to announce...",
        "mediaUrls": [...],
        "status": "scheduled",
        "scheduledAt": "2025-01-15T14:00:00Z",
        "publishedAt": null,
        "createdAt": "2025-01-10T09:00:00Z",
        "targets": [...]
      }
    ],
    "pagination": {
      "total": 45,
      "limit": 20,
      "offset": 0,
      "hasMore": true
    }
  }
}
```

---

### GET /api/v1/posts/:id

Get details of a specific post.

**Authorization**: Required (must own post)

**Response**:
```json
{
  "success": true,
  "data": {
    "id": "770e8400-e29b-41d4-a716-446655440002",
    "content": "Excited to announce our new product launch! 🚀",
    "mediaUrls": [...],
    "status": "published",
    "scheduledAt": "2025-01-15T14:00:00Z",
    "publishedAt": "2025-01-15T14:00:32Z",
    "createdAt": "2025-01-10T09:00:00Z",
    "updatedAt": "2025-01-15T14:00:32Z",
    "targets": [
      {
        "id": "880e8400-e29b-41d4-a716-446655440003",
        "socialAccountId": "550e8400-e29b-41d4-a716-446655440000",
        "platform": "twitter",
        "platformUsername": "janesmith",
        "platformStatus": "published",
        "externalPostId": "1745678901234567890",
        "externalPostUrl": "https://twitter.com/janesmith/status/1745678901234567890",
        "publishedAt": "2025-01-15T14:00:32Z"
      },
      {
        "id": "990e8400-e29b-41d4-a716-446655440004",
        "socialAccountId": "660e8400-e29b-41d4-a716-446655440001",
        "platform": "linkedin",
        "platformStatus": "published",
        "externalPostId": "urn:li:share:7152345678901234567",
        "externalPostUrl": "https://www.linkedin.com/feed/update/...",
        "publishedAt": "2025-01-15T14:00:35Z"
      }
    ]
  }
}
```

---

### PATCH /api/v1/posts/:id

Update a post. Only drafts and scheduled posts can be edited.

**Authorization**: Required (must own post)

**Request Body** (all fields optional):
```json
{
  "content": "Updated content",
  "mediaUrls": [...],
  "targetAccountIds": [...],
  "scheduledAt": "2025-01-16T10:00:00Z"
}
```

**Response**: Same as GET /api/v1/posts/:id

**Constraints**:
- Cannot edit published posts
- Cannot change target accounts after publishing started

---

### DELETE /api/v1/posts/:id

Delete a post. Published posts are marked as deleted but retained in history.

**Authorization**: Required (must own post)

**Response**:
```json
{
  "success": true,
  "message": "Post deleted successfully"
}
```

---

### POST /api/v1/posts/:id/publish

Immediately publish a draft or scheduled post.

**Authorization**: Required (must own post)

**Request Body**: None

**Response**:
```json
{
  "success": true,
  "message": "Post is being published",
  "data": {
    "postId": "770e8400-e29b-41d4-a716-446655440002",
    "status": "publishing"
  }
}
```

**Side Effects**:
- Post status changed to 'publishing'
- Inngest job triggered
- Returns immediately (async publishing)

---

### POST /api/v1/posts/:id/schedule

Schedule a draft post for future publication.

**Authorization**: Required (must own post)

**Request Body**:
```json
{
  "scheduledAt": "2025-01-20T15:00:00Z"
}
```

**Validation**:
- `scheduledAt` must be in the future

**Response**:
```json
{
  "success": true,
  "data": {
    "id": "770e8400-e29b-41d4-a716-446655440002",
    "status": "scheduled",
    "scheduledAt": "2025-01-20T15:00:00Z"
  }
}
```

---

## 4. AI Content Generation

All AI endpoints require authentication and count against usage limits.

### POST /api/v1/ai/generate

Generate post content from a topic.

**Authorization**: Required

**Request Body**:
```json
{
  "topic": "Announcing a new software product",
  "platform": "linkedin",  // Optional: 'twitter', 'linkedin'
  "tone": "professional",  // Optional: 'professional', 'casual', 'enthusiastic'
  "language": "en",        // Optional: ISO 639-1 code
  "maxLength": 280         // Optional: character limit
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "content": "We're thrilled to introduce our latest innovation in social media management. SocialFlow combines powerful automation with intelligent content generation to transform how you connect with your audience. Learn more and start your free trial today.",
    "platform": "linkedin",
    "characterCount": 247
  }
}
```

**Error Cases**:
- Rate limit exceeded (429)
- AI service unavailable (503)
- Invalid topic (400)

---

### POST /api/v1/ai/rephrase

Rewrite existing content in a different style.

**Authorization**: Required

**Request Body**:
```json
{
  "content": "Check out our new app!",
  "style": "professional",  // 'professional', 'casual', 'formal', 'friendly'
  "platform": "linkedin"    // Optional
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "content": "We are pleased to announce the launch of our new application, designed to streamline your workflow and enhance productivity.",
    "characterCount": 134
  }
}
```

---

### POST /api/v1/ai/shorten

Reduce content length while preserving meaning.

**Authorization**: Required

**Request Body**:
```json
{
  "content": "We are extremely excited to finally announce the launch of our groundbreaking new product that will completely revolutionize the way you manage your social media presence across multiple platforms.",
  "targetLength": 100  // Optional: desired character count
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "content": "Excited to launch our new product that revolutionizes multi-platform social media management.",
    "characterCount": 96,
    "reductionPercentage": 58
  }
}
```

---

### POST /api/v1/ai/expand

Expand brief content into a longer post.

**Authorization**: Required

**Request Body**:
```json
{
  "content": "New product launch",
  "targetLength": 500,  // Optional
  "platform": "linkedin"
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "content": "We're thrilled to announce the launch of our newest product...",
    "characterCount": 487
  }
}
```

---

### POST /api/v1/ai/adapt

Adapt content for a specific platform's requirements and style.

**Authorization**: Required

**Request Body**:
```json
{
  "content": "We are pleased to announce the official launch of SocialFlow, a comprehensive social media management platform.",
  "sourcePlatform": "linkedin",  // Optional
  "targetPlatform": "twitter"
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "content": "🚀 Launching SocialFlow – your all-in-one social media management platform!",
    "characterCount": 78,
    "changes": [
      "Shortened for Twitter's format",
      "Added emoji",
      "Made more casual"
    ]
  }
}
```

---

## 5. Calendar

### GET /api/v1/calendar

Retrieve scheduled and published posts for calendar display.

**Authorization**: Required

**Query Parameters**:
- `start`: Start date (ISO 8601, required)
- `end`: End date (ISO 8601, required)
- `status`: Filter by status ('scheduled', 'published', 'all')

**Response**:
```json
{
  "success": true,
  "data": {
    "posts": [
      {
        "id": "770e8400-e29b-41d4-a716-446655440002",
        "content": "Excited to announce...",
        "status": "scheduled",
        "scheduledAt": "2025-01-15T14:00:00Z",
        "targets": [
          {
            "platform": "twitter",
            "platformUsername": "janesmith",
            "platformStatus": "pending"
          },
          {
            "platform": "linkedin",
            "platformUsername": null,
            "platformStatus": "pending"
          }
        ]
      }
    ]
  }
}
```

---

### GET /api/v1/calendar/:date

Retrieve posts for a specific date.

**Authorization**: Required

**Path Parameters**:
- `date`: Date in YYYY-MM-DD format

**Response**: Same structure as GET /api/v1/calendar

---

### PATCH /api/v1/calendar/:id/reschedule

Change the scheduled time for a post.

**Authorization**: Required (must own post)

**Request Body**:
```json
{
  "scheduledAt": "2025-01-16T10:00:00Z"
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "id": "770e8400-e29b-41d4-a716-446655440002",
    "scheduledAt": "2025-01-16T10:00:00Z"
  }
}
```

---

## 6. Publishing History

### GET /api/v1/publishing/history

View publishing history and status.

**Authorization**: Required

**Query Parameters**:
- `status` (optional): Filter by status ('published', 'failed', 'pending')
- `platform` (optional): Filter by platform
- `limit` (optional): Number of results (default: 20, max: 100)
- `offset` (optional): Pagination offset

**Response**:
```json
{
  "success": true,
  "data": {
    "history": [
      {
        "postId": "770e8400-e29b-41d4-a716-446655440002",
        "content": "Excited to announce...",
        "scheduledAt": "2025-01-15T14:00:00Z",
        "publishedAt": "2025-01-15T14:00:32Z",
        "targets": [
          {
            "id": "880e8400-e29b-41d4-a716-446655440003",
            "platform": "twitter",
            "platformUsername": "janesmith",
            "platformStatus": "published",
            "externalPostUrl": "https://twitter.com/...",
            "attemptsCount": 1,
            "lastAttempt": {
              "attemptNumber": 1,
              "status": "success",
              "attemptedAt": "2025-01-15T14:00:32Z"
            }
          },
          {
            "id": "990e8400-e29b-41d4-a716-446655440004",
            "platform": "linkedin",
            "platformStatus": "failed",
            "errorMessage": "Rate limit exceeded",
            "attemptsCount": 3,
            "lastAttempt": {
              "attemptNumber": 3,
              "status": "failed_retryable",
              "errorMessage": "Rate limit exceeded. Retry after 3600 seconds.",
              "attemptedAt": "2025-01-15T14:15:00Z"
            }
          }
        ]
      }
    ],
    "pagination": {
      "total": 120,
      "limit": 20,
      "offset": 0
    }
  }
}
```

---

### GET /api/v1/publishing/:id

Get detailed publishing information for a specific post target.

**Authorization**: Required (must own post)

**Response**:
```json
{
  "success": true,
  "data": {
    "id": "880e8400-e29b-41d4-a716-446655440003",
    "postId": "770e8400-e29b-41d4-a716-446655440002",
    "platform": "twitter",
    "platformUsername": "janesmith",
    "platformStatus": "published",
    "externalPostId": "1745678901234567890",
    "externalPostUrl": "https://twitter.com/janesmith/status/1745678901234567890",
    "publishedAt": "2025-01-15T14:00:32Z",
    "attempts": [
      {
        "id": "aa0e8400-e29b-41d4-a716-446655440005",
        "attemptNumber": 1,
        "status": "success",
        "httpStatusCode": 201,
        "attemptedAt": "2025-01-15T14:00:32Z"
      }
    ]
  }
}
```

---

### POST /api/v1/publishing/:id/retry

Manually retry a failed publishing attempt.

**Authorization**: Required (must own post)

**Request Body**: None

**Response**:
```json
{
  "success": true,
  "message": "Retry initiated",
  "data": {
    "postTargetId": "990e8400-e29b-41d4-a716-446655440004",
    "nextAttemptNumber": 4
  }
}
```

**Constraints**:
- Only retryable failures can be retried
- Maximum 5 retry attempts

---

## Rate Limiting

### Limits by Endpoint

| Endpoint | Free Tier | Pro Tier |
|---|---|---|
| AI endpoints | 20/hour | 200/hour |
| Publishing | 10/day | Unlimited |
| Other | 100/minute | 300/minute |

### Rate Limit Headers

```
X-RateLimit-Limit: 20
X-RateLimit-Remaining: 15
X-RateLimit-Reset: 1705334400
```

### Rate Limit Exceeded Response

```json
{
  "success": false,
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Rate limit exceeded. Try again in 3600 seconds.",
    "details": {
      "limit": 20,
      "remaining": 0,
      "resetAt": "2025-01-15T15:00:00Z"
    }
  }
}
```

---

## Webhooks (Future)

### POST /api/v1/webhooks/inngest

Inngest webhook endpoint for background job triggers.

**Authorization**: Inngest signing key validation

**Not directly callable by users.**

---

## Testing the API

### Using cURL

```bash
# Get current user
curl -X GET https://socialflow.app/api/v1/users/me \
  -H "Authorization: Bearer <clerk_token>" \
  -H "Content-Type: application/json"

# Create a post
curl -X POST https://socialflow.app/api/v1/posts \
  -H "Authorization: Bearer <clerk_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "content": "Test post",
    "targetAccountIds": ["account-id-here"],
    "status": "draft"
  }'

# Generate AI content
curl -X POST https://socialflow.app/api/v1/ai/generate \
  -H "Authorization: Bearer <clerk_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "Product launch announcement",
    "platform": "twitter",
    "tone": "enthusiastic"
  }'
```

### Using Postman

Import the OpenAPI specification (coming soon) or manually configure requests with:
1. Base URL: `https://socialflow.app/api/v1`
2. Authorization: Bearer token from Clerk
3. Content-Type: `application/json`

---

## Versioning

The API is versioned via the URL path (`/api/v1`).

**Current Version**: v1

**Breaking Changes**: Will be released as new versions (v2, v3, etc.)

**Deprecation Policy**: 6 months notice before removing old versions

---

## Pagination

List endpoints support pagination with `limit` and `offset`:

```
GET /api/v1/posts?limit=20&offset=40
```

**Response includes pagination metadata**:
```json
{
  "pagination": {
    "total": 120,
    "limit": 20,
    "offset": 40,
    "hasMore": true
  }
}
```

---

## Timezone Handling

- All timestamps in API requests/responses are in **ISO 8601 UTC format**
- User's preferred timezone stored in user profile
- Frontend converts timestamps for display
- Backend always stores and operates in UTC

**Example**:
```json
{
  "scheduledAt": "2025-01-15T14:00:00Z"  // Always UTC
}
```

---

## Idempotency

Publishing endpoints support idempotency to prevent duplicate operations:

**Request**:
```bash
curl -X POST /api/v1/posts/:id/publish \
  -H "Idempotency-Key: unique-key-123"
```

**Behavior**:
- Same idempotency key within 24 hours returns cached response
- Prevents duplicate publishing if request is retried

---

## CORS

CORS is enabled for the frontend domain:

```
Access-Control-Allow-Origin: https://socialflow.app
Access-Control-Allow-Methods: GET, POST, PATCH, DELETE
Access-Control-Allow-Headers: Authorization, Content-Type
```

---

## Security Best Practices

1. **Never log or expose OAuth tokens** in API responses
2. **Always validate resource ownership** before operations
3. **Use HTTPS only** in production
4. **Validate all input** with Zod schemas
5. **Rate limit aggressively** to prevent abuse
6. **Log security events** (failed auth, suspicious patterns)

---

## Conclusion

This API provides a complete interface for social media management with:

✅ **Comprehensive CRUD operations** for posts and accounts  
✅ **AI-powered content generation** with multiple modes  
✅ **Reliable publishing** with detailed history  
✅ **OAuth integration** for multiple platforms  
✅ **Security-first design** with authentication and authorization  

All endpoints are designed to be intuitive, consistent, and production-ready.
