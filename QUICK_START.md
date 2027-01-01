# Quick Start Guide - Begin Phase 1

This guide will help you start implementing SocialFlow after completing Phase 0 (documentation).

---

## Prerequisites Checklist

Before starting Phase 1, ensure you have:

### Development Tools
- [ ] **Node.js 18+** installed (`node --version`)
- [ ] **pnpm** installed (`npm install -g pnpm`)
- [ ] **PostgreSQL 14+** installed and running
- [ ] **Git** installed and configured
- [ ] **Code editor** (VS Code recommended)

### Accounts and API Keys
- [ ] **Clerk account** (sign up at [clerk.com](https://clerk.com))
- [ ] **Google AI account** for Gemini API (get key at [ai.google.dev](https://ai.google.dev))
- [ ] **Inngest account** (sign up at [inngest.com](https://www.inngest.com))
- [ ] **X (Twitter) Developer account** (apply at [developer.twitter.com](https://developer.twitter.com))
- [ ] **LinkedIn Developer account** (apply at [developer.linkedin.com](https://developer.linkedin.com))

**Note**: OAuth approvals may take time. Apply for X and LinkedIn developer access immediately.

---

## Step 1: Initialize Next.js Project

```bash
cd /home/tushardevx01/Documents/SocialFlow

# Create Next.js app
npx create-next-app@latest . --typescript --tailwind --app --src-dir --import-alias "@/*"
# When prompted:
# - Use TypeScript: Yes
# - Use ESLint: Yes
# - Use Tailwind CSS: Yes
# - Use `src/` directory: Yes
# - Use App Router: Yes
# - Customize default import alias: No (use @/*)

# Install dependencies
pnpm install
```

---

## Step 2: Install Core Dependencies

```bash
# Database
pnpm add @prisma/client
pnpm add -D prisma

# Authentication
pnpm add @clerk/nextjs

# Data fetching and state
pnpm add @tanstack/react-query

# Validation
pnpm add zod

# Background jobs
pnpm add inngest

# AI
pnpm add @google/generative-ai

# UI utilities
pnpm add class-variance-authority clsx tailwind-merge lucide-react

# Date handling
pnpm add date-fns

# Dev dependencies
pnpm add -D @types/node eslint-config-next prettier
```

---

## Step 3: Initialize shadcn/ui

```bash
# Initialize shadcn/ui
npx shadcn-ui@latest init

# When prompted, choose:
# Style: Default
# Base color: Slate
# CSS variables: Yes

# Install initial components
npx shadcn-ui@latest add button
npx shadcn-ui@latest add card
npx shadcn-ui@latest add input
npx shadcn-ui@latest add textarea
npx shadcn-ui@latest add select
npx shadcn-ui@latest add dialog
npx shadcn-ui@latest add dropdown-menu
npx shadcn-ui@latest add toast
npx shadcn-ui@latest add avatar
npx shadcn-ui@latest add badge
```

---

## Step 4: Set Up Environment Variables

```bash
# Copy example env file
cp .env.example .env.local

# Edit .env.local with your actual values
nano .env.local  # or use your preferred editor
```

### Required Values

#### 1. Database
```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/socialflow?schema=public"
```

#### 2. Clerk (create application at clerk.com)
```env
CLERK_SECRET_KEY="sk_test_..."
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
```

#### 3. Gemini API (get key at ai.google.dev)
```env
GEMINI_API_KEY="your_actual_key"
```

#### 4. Inngest (create account at inngest.com)
```env
INNGEST_EVENT_KEY="your_event_key"
INNGEST_SIGNING_KEY="your_signing_key"
```

#### 5. Encryption Key (generate new one)
```bash
openssl rand -hex 32
```
Copy the output to:
```env
ENCRYPTION_KEY="<paste_generated_key_here>"
```

#### 6. OAuth (leave blank for now, fill in when approved)
```env
TWITTER_CLIENT_ID=""
TWITTER_CLIENT_SECRET=""
LINKEDIN_CLIENT_ID=""
LINKEDIN_CLIENT_SECRET=""
```

---

## Step 5: Initialize Prisma

```bash
# Initialize Prisma
npx prisma init

# This creates:
# - prisma/schema.prisma
# - .env (if it doesn't exist)

# Copy the complete schema from docs/DATABASE_SCHEMA.md
# Replace the contents of prisma/schema.prisma
```

### Quick Copy-Paste Schema

```bash
# Copy schema from docs
cat > prisma/schema.prisma << 'EOF'
# Paste the full Prisma schema from docs/DATABASE_SCHEMA.md
EOF
```

Or manually open `docs/DATABASE_SCHEMA.md` and copy the Prisma schema section into `prisma/schema.prisma`.

---

## Step 6: Create Database and Run Migrations

```bash
# Create PostgreSQL database
createdb socialflow

# Or using psql:
psql -U postgres
CREATE DATABASE socialflow;
\q

# Generate Prisma Client
npx prisma generate

# Run initial migration
npx prisma migrate dev --name init

# Verify migration succeeded
npx prisma studio
# Opens Prisma Studio in browser - check that tables exist
```

---

## Step 7: Configure Clerk

### Create Clerk Application

1. Go to [clerk.com](https://clerk.com)
2. Sign up / sign in
3. Create new application: "SocialFlow"
4. Choose authentication methods: Email + Password
5. Copy API keys to `.env.local`

### Configure Clerk in Next.js

Create `src/middleware.ts`:

```typescript
import { clerkMiddleware } from '@clerk/nextjs/server';

export default clerkMiddleware();

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
```

Update `src/app/layout.tsx`:

```typescript
import { ClerkProvider } from '@clerk/nextjs';
import './globals.css';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}
```

---

## Step 8: Create Basic Project Structure

```bash
# Create directories
mkdir -p src/app/\(auth\)/sign-in/\[\[...sign-in\]\]
mkdir -p src/app/\(auth\)/sign-up/\[\[...sign-up\]\]
mkdir -p src/app/\(dashboard\)/dashboard
mkdir -p src/app/api/v1
mkdir -p src/components/dashboard
mkdir -p src/components/ui
mkdir -p src/lib/services
mkdir -p src/lib/adapters
mkdir -p src/lib/db
mkdir -p src/lib/crypto
mkdir -p src/lib/utils
mkdir -p src/types
mkdir -p inngest/functions
```

---

## Step 9: Create Prisma Client Singleton

Create `src/lib/db/prisma.ts`:

```typescript
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
```

---

## Step 10: Create Authentication Pages

### Sign In Page

Create `src/app/(auth)/sign-in/[[...sign-in]]/page.tsx`:

```typescript
import { SignIn } from '@clerk/nextjs';

export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <SignIn />
    </div>
  );
}
```

### Sign Up Page

Create `src/app/(auth)/sign-up/[[...sign-up]]/page.tsx`:

```typescript
import { SignUp } from '@clerk/nextjs';

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <SignUp />
    </div>
  );
}
```

---

## Step 11: Create Basic Dashboard Layout

Create `src/app/(dashboard)/layout.tsx`:

```typescript
import { auth } from '@clerk/nextjs';
import { redirect } from 'next/navigation';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userId } = await auth();

  if (!userId) {
    redirect('/sign-in');
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        {/* Sidebar - implement in Phase 1 */}
        <aside className="w-64 bg-white border-r">
          <div className="p-4">
            <h1 className="text-xl font-bold">SocialFlow</h1>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 p-8">{children}</main>
      </div>
    </div>
  );
}
```

Create `src/app/(dashboard)/dashboard/page.tsx`:

```typescript
import { auth, currentUser } from '@clerk/nextjs';

export default async function DashboardPage() {
  const { userId } = await auth();
  const user = await currentUser();

  return (
    <div>
      <h1 className="text-3xl font-bold mb-4">Dashboard</h1>
      <p>Welcome, {user?.firstName || 'User'}!</p>
      <p className="text-gray-600">User ID: {userId}</p>
    </div>
  );
}
```

---

## Step 12: Test the Foundation

```bash
# Run the development server
pnpm dev

# Open browser to http://localhost:3000
```

### Test Checklist

- [ ] Home page loads
- [ ] Navigate to `/sign-up` - sign up page renders
- [ ] Create a test account
- [ ] Redirected to `/dashboard` after sign up
- [ ] Dashboard shows welcome message with your name
- [ ] Navigate to `/sign-in` - sign in page renders
- [ ] Sign out and sign back in

---

## Step 13: Initialize Git Repository

```bash
# Initialize git (if not already done)
git init

# Add all files
git add .

# Initial commit
git commit -m "Initial commit: Phase 0 documentation and Phase 1 foundation"

# Optional: Create GitHub repository and push
# git remote add origin <your-repo-url>
# git branch -M main
# git push -u origin main
```

---

## Step 14: Verify Everything Works

### Verification Checklist

- [ ] `pnpm dev` starts without errors
- [ ] No TypeScript compilation errors
- [ ] Database connection works (check Prisma Studio)
- [ ] Clerk authentication works (sign up/in/out)
- [ ] Dashboard route is protected (redirects if not authenticated)
- [ ] No console errors in browser

---

## Next Steps - Phase 1 Continued

After completing the foundation setup above, proceed with:

1. **User Service Implementation**
   - Create `src/lib/services/user.service.ts`
   - Implement user CRUD operations
   - Sync Clerk users with database

2. **User API Routes**
   - `GET /api/v1/users/me`
   - `PATCH /api/v1/users/me`

3. **Dashboard Components**
   - Sidebar with navigation
   - Header with user menu
   - Stats cards
   - Recent activity

Refer to `docs/IMPLEMENTATION_PLAN.md` for detailed Phase 1 tasks.

---

## Troubleshooting

### Database Connection Issues

**Error**: `Can't reach database server`

**Solution**:
```bash
# Check if PostgreSQL is running
pg_ctl status

# Start PostgreSQL (macOS)
brew services start postgresql

# Start PostgreSQL (Linux)
sudo systemctl start postgresql

# Verify connection
psql -U postgres -l
```

### Clerk Configuration Issues

**Error**: `Clerk publishable key not found`

**Solution**:
- Verify `.env.local` has `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- Restart dev server after adding environment variables
- Check Clerk dashboard for correct keys

### Prisma Migration Issues

**Error**: `Migration failed`

**Solution**:
```bash
# Reset database and migrations
npx prisma migrate reset

# Rerun migrations
npx prisma migrate dev --name init
```

### Port Already in Use

**Error**: `Port 3000 is already in use`

**Solution**:
```bash
# Find and kill process
lsof -ti:3000 | xargs kill -9

# Or use a different port
pnpm dev -- -p 3001
```

---

## Helpful Commands

```bash
# Development
pnpm dev                    # Start dev server
pnpm build                  # Build for production
pnpm start                  # Start production server

# Database
npx prisma studio           # Open Prisma Studio
npx prisma migrate dev      # Create and apply migration
npx prisma generate         # Regenerate Prisma Client
npx prisma db push          # Push schema without migration (dev only)

# Code Quality
pnpm lint                   # Run ESLint
pnpm type-check            # Run TypeScript compiler
```

---

## Resources

- **Next.js Docs**: https://nextjs.org/docs
- **Clerk Docs**: https://clerk.com/docs
- **Prisma Docs**: https://www.prisma.io/docs
- **Tailwind Docs**: https://tailwindcss.com/docs
- **shadcn/ui Docs**: https://ui.shadcn.com/

---

## Support

If you encounter issues:

1. Check `docs/IMPLEMENTATION_PLAN.md` for detailed guidance
2. Review `docs/ARCHITECTURE.md` for design decisions
3. Consult official documentation for each technology
4. Search GitHub issues for similar problems
5. Ask for help in weekly check-ins

---

**Status**: Ready to begin Phase 1 implementation 🚀

**Time Estimate**: 1 week for Phase 1 foundation

**Next Milestone**: Complete user management and basic dashboard
