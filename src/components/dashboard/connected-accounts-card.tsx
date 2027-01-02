import Link from 'next/link';
import { ArrowRight, Share2 } from 'lucide-react';
import type { ConnectedAccountSummary } from '@/types/user.types';

const PLATFORM_LABELS: Record<string, string> = {
  twitter: 'X (Twitter)',
  linkedin: 'LinkedIn',
};

interface ConnectedAccountsCardProps {
  accounts: ConnectedAccountSummary[];
}

export function ConnectedAccountsCard({
  accounts,
}: ConnectedAccountsCardProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Connected Accounts</h2>
        <Link
          href="/accounts"
          className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          Manage
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {accounts.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 px-6 py-10 text-center dark:border-slate-800">
          <Share2 className="h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm font-medium">No accounts connected</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Connect your X or LinkedIn profile to enable automated publishing.
          </p>
          <Link
            href="/accounts"
            className="mt-4 inline-flex items-center rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            Connect Account
          </Link>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {accounts.map((account) => {
            const label =
              PLATFORM_LABELS[account.platform] ?? account.platform;
            const handle = account.platformUsername
              ? `@${account.platformUsername}`
              : (account.platformName ?? account.platformUserId);

            return (
              <li
                key={account.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {handle}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {label}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    account.isActive
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {account.isActive ? 'Active' : 'Inactive'}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
