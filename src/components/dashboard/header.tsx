import { UserButton } from '@clerk/nextjs';

export function Header() {
  return (
    <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6 dark:border-slate-800 dark:bg-slate-950">
      <div className="text-sm font-medium text-slate-600 md:hidden dark:text-slate-400">
        SocialFlow
      </div>
      <div className="hidden md:block" />
      <div className="flex items-center gap-4">
        <UserButton afterSignOutUrl="/" />
      </div>
    </header>
  );
}
