import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';

const stats = [
  { label: 'Total Posts', value: '0' },
  { label: 'Scheduled Posts', value: '0' },
  { label: 'Connected Accounts', value: '0' },
];

export default async function DashboardPage() {
  const { userId } = await auth();
  if (!userId) {
    redirect('/sign-in');
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Phase 1 foundation is ready. Connect Supabase, Upstash Redis, and
          Clerk keys to begin building features.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
          >
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              {stat.label}
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
        <h2 className="text-lg font-semibold">Next Steps</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-600 dark:text-slate-400">
          <li>Copy <code>.env.example</code> to <code>.env.local</code> and add Supabase, Upstash Redis, and Clerk credentials.</li>
          <li>Run <code>pnpm db:migrate</code> to push the Prisma schema to Supabase PostgreSQL.</li>
          <li>Proceed to Phase 2: User profile sync &amp; <code>/api/v1/users/me</code>.</li>
        </ul>
      </div>
    </div>
  );
}
