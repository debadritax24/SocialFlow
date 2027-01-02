import Link from 'next/link';
import { Calendar, CheckCircle2, FileText, Share2 } from 'lucide-react';
import { syncAuthenticatedUser } from '@/lib/auth/sync-user';
import { userService } from '@/lib/services/user.service';
import { ConnectedAccountsCard } from '@/components/dashboard/connected-accounts-card';
import { RecentPostsCard } from '@/components/dashboard/recent-posts-card';
import { StatsCard } from '@/components/dashboard/stats-card';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const user = await syncAuthenticatedUser();
  const overview = await userService.getDashboardOverview(user.id, user.id);

  const displayName = user.name ?? user.email;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Welcome back, {displayName}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Plan: <span className="capitalize">{user.subscriptionPlan}</span> ·
            Timezone: {user.timezone}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/posts"
            className="inline-flex items-center rounded-md bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            New Post
          </Link>
          <Link
            href="/accounts"
            className="inline-flex items-center rounded-md border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Connect Account
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          label="Total Posts"
          value={overview.stats.totalPosts}
          description="Drafts, scheduled, and published"
          icon={FileText}
        />
        <StatsCard
          label="Scheduled Posts"
          value={overview.stats.scheduledPosts}
          description="Queued for publishing"
          icon={Calendar}
        />
        <StatsCard
          label="Published Posts"
          value={overview.stats.publishedPosts}
          description="Successfully published"
          icon={CheckCircle2}
        />
        <StatsCard
          label="Connected Accounts"
          value={overview.stats.connectedAccounts}
          description="Active social integrations"
          icon={Share2}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RecentPostsCard posts={overview.recentPosts} />
        </div>
        <ConnectedAccountsCard accounts={overview.accounts} />
      </div>
    </div>
  );
}
