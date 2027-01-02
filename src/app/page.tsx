import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { ArrowRight, Calendar, Sparkles, Share2 } from 'lucide-react';

export default async function HomePage() {
  const { userId } = await auth();
  if (userId) {
    redirect('/dashboard');
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 to-white dark:from-slate-950 dark:to-slate-900">
      <header className="border-b border-slate-200 dark:border-slate-800">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <span className="text-xl font-bold tracking-tight">SocialFlow</span>
          <div className="flex items-center gap-3">
            <Link
              href="/sign-in"
              className="rounded-md px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-6 py-24 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-slate-50">
          AI-Powered Social Media Management &amp; Scheduling
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600 dark:text-slate-400">
          Centralize your content workflow, generate platform-tailored posts with
          Gemini AI, and automate publishing to X and LinkedIn from one
          dashboard.
        </p>
        <div className="mt-10 flex items-center justify-center gap-4">
          <Link
            href="/sign-up"
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-6 py-3 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            Start scheduling
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/sign-in"
            className="rounded-md border border-slate-300 px-6 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Sign in
          </Link>
        </div>

        <div className="mt-20 grid gap-6 text-left sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <Sparkles className="h-5 w-5 text-slate-900 dark:text-slate-100" />
            <h2 className="mt-4 font-semibold">AI Content Assistant</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Generate, rewrite, shorten, and adapt posts for X and LinkedIn.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <Calendar className="h-5 w-5 text-slate-900 dark:text-slate-100" />
            <h2 className="mt-4 font-semibold">Smart Scheduling</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Schedule in UTC with timezone-aware views and reliable retries.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <Share2 className="h-5 w-5 text-slate-900 dark:text-slate-100" />
            <h2 className="mt-4 font-semibold">Secure OAuth</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              AES-256-GCM encrypted tokens with automatic refresh support.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
