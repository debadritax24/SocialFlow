export default function PostsLoading() {
  return (
    <div
      className="mx-auto max-w-6xl animate-pulse space-y-6"
      aria-busy="true"
      aria-label="Loading posts"
    >
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-8 w-32 rounded-md bg-slate-200 dark:bg-slate-800" />
          <div className="h-4 w-64 rounded-md bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="h-9 w-28 rounded-md bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="h-14 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950" />
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="h-24 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
          />
        ))}
      </div>
    </div>
  );
}
