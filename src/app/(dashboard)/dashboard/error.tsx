'use client';

import { useEffect } from 'react';
import { AlertCircle } from 'lucide-react';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Dashboard error:', error);
  }, [error]);

  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-red-200 bg-white p-8 text-center dark:border-red-900/60 dark:bg-slate-950">
      <AlertCircle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
      <h1 className="mt-4 text-lg font-semibold">
        Unable to load dashboard
      </h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        We couldn&apos;t load your profile or dashboard data right now. Verify
        your database and authentication configuration, then try again.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-5 inline-flex items-center rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
      >
        Try again
      </button>
    </div>
  );
}
