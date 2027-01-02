export default function AccountsLoading() {
  return (
    <div
      className="mx-auto max-w-6xl animate-pulse space-y-6"
      aria-busy="true"
      aria-label="Loading connected accounts"
    >
      <div className="space-y-2">
        <div className="h-8 w-56 rounded-md bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-96 rounded-md bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-56 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950" />
        <div className="h-56 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950" />
      </div>
    </div>
  );
}
