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

export function PostStatusBadge({ status }: { status: string }) {
  const styleClass = STATUS_STYLES[status] ?? STATUS_STYLES.draft;

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${styleClass}`}
    >
      {status}
    </span>
  );
}
