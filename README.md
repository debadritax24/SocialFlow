# SocialFlow

**AI-Powered Social Media Management & Scheduling Platform**

SocialFlow is a production-grade SaaS application that centralizes social media content management, leverages AI for content creation, and automates scheduled publishing across multiple platforms.

---

## Problem Statement

Content creators, businesses, and individuals managing multiple social media accounts face:

- **Workflow fragmentation** across different platform interfaces
- **Repetitive manual work** adapting content for each platform
- **Inconsistent publishing schedules** due to manual coordination
- **Time zone confusion** and missed publication windows
- **No centralized visibility** into scheduled and published content

SocialFlow solves these problems by providing a unified dashboard for creating, scheduling, and publishing content with AI assistance.

---

## Core Features

### ✅ Centralized Dashboard
- Single interface for all social media accounts
- Unified post creation and management
- Calendar view of scheduled content

### 🤖 AI Content Assistant
- Generate posts from topics
- Rewrite and optimize existing content
- Adapt content for platform-specific requirements
- Respect character limits and formatting rules

### 🔗 OAuth Account Integration
- Secure connection to X (Twitter) and LinkedIn
- Encrypted token storage
- Automatic token refresh
- Easy account disconnection

### 📅 Smart Scheduling
- Schedule posts for future publication
- UTC storage with timezone-aware display
- Automated background publishing
- Retry logic for temporary failures

### 📊 Publishing History
- Track all published, pending, and failed posts
- Detailed error messages and retry history
- Publishing attempt logs

---

## Technology Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 16 (App Router) |
| **Frontend** | React 19, TypeScript |
| **Styling** | Tailwind CSS |
| **UI Components** | shadcn/ui |
| **Authentication** | Clerk |
| **Database** | PostgreSQL |
| **ORM** | Prisma |
| **AI Provider** | Google Gemini API |
| **Background Jobs** | Inngest |
| **Data Fetching** | TanStack Query (React Query) |
| **Validation** | Zod |
| **Calendar UI** | React Big Calendar |
| **Deployment** | Vercel |

---

## Architecture

SocialFlow follows a modular, layered architecture:

```
┌─────────────────────────────────────┐
│         Next.js Frontend            │
│  (Dashboard, Calendar, Post Editor) │
└─────────────┬───────────────────────┘
              │
┌─────────────▼───────────────────────┐
│          API Layer                  │
│   (Route Handlers, Validation)      │
└─────────────┬───────────────────────┘
              │
    ┌─────────┼─────────┬─────────────┐
    │         │         │             │
┌───▼───┐ ┌──▼──┐ ┌────▼────┐ ┌──────▼──────┐
│  Post │ │ AI  │ │ Account │ │  Scheduling │
│Service│ │Svc  │ │ Service │ │   Engine    │
└───┬───┘ └──┬──┘ └────┬────┘ └──────┬──────┘
    │        │         │              │
    │        │         │         ┌────▼────┐
    │        │         │         │ Inngest │
    │        │         │         │ Workers │
    │        │         │         └────┬────┘
    │        │         │              │
    └────────┴─────────┴──────────────┤
              │                       │
         ┌────▼────┐            ┌─────▼──────┐
         │PostgreSQL│            │  Provider  │
         │ (Prisma) │            │  Adapters  │
         └──────────┘            └─────┬──────┘
                                       │
                              ┌────────┴────────┐
                              │                 │
                         ┌────▼────┐      ┌────▼────┐
                         │ X (API) │      │LinkedIn │
                         └─────────┘      └─────────┘
```

For detailed architectural decisions, see [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

---

## Project Structure

```
socialflow/
├── app/                      # Next.js app directory
│   ├── (auth)/              # Authentication routes
│   ├── (dashboard)/         # Protected dashboard routes
│   ├── api/                 # API route handlers
│   └── layout.tsx
├── components/              # React components
│   ├── ui/                  # shadcn/ui components
│   ├── dashboard/           # Dashboard-specific components
│   └── shared/              # Shared components
├── lib/                     # Core business logic
│   ├── services/            # Business logic services
│   ├── adapters/            # Social media provider adapters
│   ├── db/                  # Database utilities
│   ├── ai/                  # AI service integration
│   └── utils/               # Utility functions
├── prisma/                  # Database schema and migrations
│   ├── schema.prisma
│   └── migrations/
├── inngest/                 # Background job definitions
│   ├── functions/           # Job handlers
│   └── client.ts
├── types/                   # TypeScript type definitions
├── docs/                    # Documentation
│   ├── PROBLEM_STATEMENT.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_SPECIFICATION.md
│   ├── IMPLEMENTATION_PLAN.md
│   └── SECURITY.md
├── tests/                   # Test files
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── public/                  # Static assets
├── .env.example             # Environment variable template
└── README.md
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- pnpm (recommended) or npm
- Clerk account (for authentication)
- Google AI API key (for Gemini)
- Inngest account (for background jobs)
- X (Twitter) Developer account with OAuth 2.0 credentials
- LinkedIn Developer account with OAuth 2.0 credentials

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd socialflow
   ```

2. **Install dependencies**
   ```bash
   pnpm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env.local
   ```
   
   Fill in the required values:
   - `DATABASE_URL`: PostgreSQL connection string
   - `CLERK_SECRET_KEY` and `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`: Clerk credentials
   - `GEMINI_API_KEY`: Google AI API key (optional: `GEMINI_MODEL`, `GEMINI_TIMEOUT_MS`)
   - `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY`: Inngest credentials
   - `TWITTER_CLIENT_ID`, `TWITTER_CLIENT_SECRET`, and `TWITTER_REDIRECT_URI`: X OAuth 2.0 (PKCE) credentials (scopes: `tweet.read`, `tweet.write`, `users.read`, `offline.access`)
   - `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, and `LINKEDIN_REDIRECT_URI`: LinkedIn OAuth 2.0 credentials (scopes: `openid`, `profile`, `email`, `w_member_social`)
   - `ENCRYPTION_KEY`: 32-byte hex string for token encryption

4. **Set up the database**
   ```bash
   pnpm prisma migrate dev
   pnpm prisma generate
   ```

5. **Run the development server**
   ```bash
   pnpm dev
   ```

6. **Start Inngest Dev Server** (in a separate terminal)
   ```bash
   pnpm inngest:dev
   ```

7. Open [http://localhost:3000](http://localhost:3000)

---

## Development Workflow

### Running Tests
```bash
# Run all tests
pnpm test

# Run unit tests
pnpm test:unit

# Run integration tests
pnpm test:integration

# Run with coverage
pnpm test:coverage
```

### Type Checking
```bash
pnpm type-check
```

### Linting
```bash
pnpm lint
pnpm lint:fix
```

### Database Operations
```bash
# Create a new migration
pnpm prisma migrate dev --name <migration-name>

# Reset database
pnpm prisma migrate reset

# Open Prisma Studio
pnpm prisma studio
```

---

## Deployment

### Vercel Deployment

1. **Push to GitHub**
   ```bash
   git push origin main
   ```

2. **Connect to Vercel**
   - Import the repository in Vercel
   - Configure environment variables
   - Deploy

3. **Set up PostgreSQL**
   - Provision a production PostgreSQL database (e.g., Vercel Postgres, Supabase, Railway)
   - Add `DATABASE_URL` to Vercel environment variables

4. **Configure Inngest**
   - Create a production Inngest environment
   - Add webhook URL to Vercel environment
   - Configure signing keys

5. **Run migrations**
   ```bash
   pnpm prisma migrate deploy
   ```

---

## Security Considerations

- OAuth tokens are encrypted at rest using AES-256-GCM
- All API endpoints enforce authentication and resource ownership
- Secrets are never exposed to the frontend
- CSRF protection through Clerk
- Rate limiting on AI and publishing endpoints
- Input validation with Zod schemas
- SQL injection prevention through Prisma
- XSS protection through React's default escaping

See [docs/SECURITY.md](./docs/SECURITY.md) for detailed security documentation.

---

## API Documentation

All API endpoints are documented in [docs/API_SPECIFICATION.md](./docs/API_SPECIFICATION.md).

Base URL: `/api/v1`

Key endpoints:
- `POST /api/v1/posts` - Create a post
- `POST /api/v1/ai/generate` - Generate content with AI
- `GET /api/v1/accounts` - List connected social accounts
- `GET /api/v1/calendar` - Retrieve scheduled posts
- `GET /api/v1/publishing/history` - View publishing history

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## Testing Strategy

- **Unit tests**: Service layer, utilities, validators
- **Integration tests**: API routes, database operations, OAuth flows
- **E2E tests**: Critical user flows (authentication, post creation, scheduling)
- **Manual testing**: Actual publishing to authorized test accounts

---

## Known Limitations

- Initial release supports X and LinkedIn only
- Media upload limited to images (no video support in v1)
- No engagement analytics (planned for v2)
- No team collaboration features
- Scheduling precision: ±2 minutes

---

## Roadmap

### Phase 1 (Current)
- ✅ Authentication and user management
- ✅ Post creation and drafts
- ✅ AI content generation
- ✅ X and LinkedIn OAuth
- ✅ Scheduling and automated publishing
- ✅ Calendar views
- ✅ Publishing history

### Phase 2 (Planned)
- Facebook and Instagram integration
- Video upload support
- Content templates
- Bulk scheduling
- CSV import
- Team workspaces

### Phase 3 (Future)
- Engagement analytics
- Comment monitoring
- Content recommendations
- A/B testing
- Competitor analysis

---

## License

This project is developed as part of an academic assignment. License TBD.

---

## Support

For questions or issues, please contact:
- **Developer**: [Your Name]
- **Email**: [Your Email]
- **GitHub Issues**: [Repository Issues URL]

---

## Acknowledgments

- Built with [Next.js](https://nextjs.org/)
- UI components from [shadcn/ui](https://ui.shadcn.com/)
- Authentication by [Clerk](https://clerk.com/)
- Background jobs by [Inngest](https://www.inngest.com/)
- AI powered by [Google Gemini](https://ai.google.dev/)

---

**Status**: 🚧 In Development

**Version**: 0.1.0

**Last Updated**: January 2025
