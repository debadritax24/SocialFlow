import Link from 'next/link';
import { format } from 'date-fns';
import { FileText, ArrowRight } from 'lucide-react';
import type { RecentPostSummary } from '@/types/user.types';

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  scheduled:
    'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  publishing:
    'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  published:
    'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  failed: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
  cancelled:
    'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
};

interface RecentPostsCardProps {
  posts: RecentPostSummary[];
}

export function RecentPostsCard({ posts }: RecentPostsCardProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Recent Posts</h2>
        <Link
          href="/posts"
          className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          View all
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {posts.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 px-6 py-10 text-center dark:border-slate-800">
          <FileText className="h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm font-medium">No posts yet</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Create your first draft or scheduled post to see activity here.
          </p>
          <Link
            href="/posts"
            className="mt-4 inline-flex items-center rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            Go to Posts
          </Link>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {posts.map((post) => {
            const statusClass =
              STATUS_STYLES[post.status] ?? STATUS_STYLES.draft;
            const dateValue = post.publishedAt ?? post.scheduledAt ?? post.createdAt;
            const dateLabel = post.publishedAt
              ? 'Published'
              : post.scheduledAt
                ? 'Scheduled'
                : 'Created';
            const platforms = Array.from(
              new Set(post.targets.map((target) => target.platform))
            );

            return (
              <li key={post.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-4">
                  <p className="line-clamp-2 text-sm text-slate-800 dark:text-slate-200">
                    {post.content}
                  </p>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${statusClass}`}
                  >
                    {post.status}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {dateLabel} {format(new Date(dateValue), 'MMM d, yyyy')}
                  </span>
                  {platforms.length > 0 ? (
                    <span className="capitalize">
                      Targets: {platforms.join(', ')}
                    </span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
