'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Trash2 } from 'lucide-react';
import {
  getPlatformLabel,
  getStrictestCharacterLimit,
  GLOBAL_MAX_CONTENT_LENGTH,
  PLATFORM_CONFIG,
  validateContentForPlatforms,
} from '@/lib/config/platforms';
import { AiAssistantPanel } from '@/components/ai/ai-assistant-panel';
import { DeletePostDialog } from '@/components/posts/delete-post-dialog';
import { PostStatusBadge } from '@/components/posts/post-status-badge';
import type { PostSummary, SelectableSocialAccount } from '@/types/post.types';

interface PostEditorProps {
  mode: 'create' | 'edit';
  initialPost?: PostSummary;
  accounts: SelectableSocialAccount[];
}

function toDatetimeLocalValue(iso: string | Date | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function PostEditor({ mode, initialPost, accounts }: PostEditorProps) {
  const router = useRouter();
  const [content, setContent] = useState(initialPost?.content ?? '');
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>(
    initialPost?.targets.map((target) => target.socialAccountId) ?? []
  );
  const [status, setStatus] = useState<'draft' | 'scheduled'>(
    initialPost?.status === 'scheduled' ? 'scheduled' : 'draft'
  );
  const [scheduledLocal, setScheduledLocal] = useState(
    toDatetimeLocalValue(initialPost?.scheduledAt ?? null)
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const selectedPlatforms = useMemo(() => {
    const accountMap = new Map(accounts.map((account) => [account.id, account]));
    return selectedAccountIds
      .map((id) => accountMap.get(id)?.platform)
      .filter((platform): platform is string => Boolean(platform));
  }, [accounts, selectedAccountIds]);

  const charLimit = useMemo(
    () => getStrictestCharacterLimit(selectedPlatforms),
    [selectedPlatforms]
  );

  const platformCheck = useMemo(
    () => validateContentForPlatforms(content, selectedPlatforms),
    [content, selectedPlatforms]
  );

  const isOverLimit =
    content.length > charLimit || content.length > GLOBAL_MAX_CONTENT_LENGTH;

  function toggleAccount(accountId: string) {
    setSelectedAccountIds((prev) =>
      prev.includes(accountId)
        ? prev.filter((id) => id !== accountId)
        : [...prev, accountId]
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedContent = content.trim();
    if (!trimmedContent) {
      setErrorMessage('Post content cannot be empty.');
      return;
    }

    if (!platformCheck.valid) {
      const details = platformCheck.violations
        .map(
          (v) =>
            `${v.label}: ${v.actualLength}/${v.maxLength} characters`
        )
        .join(', ');
      setErrorMessage(`Content exceeds platform limits (${details}).`);
      return;
    }

    if (status === 'scheduled') {
      if (selectedAccountIds.length === 0) {
        setErrorMessage(
          'Select at least one connected account to schedule this post.'
        );
        return;
      }
      if (!scheduledLocal) {
        setErrorMessage('Choose a date and time to schedule this post.');
        return;
      }
      const scheduledDate = new Date(scheduledLocal);
      if (Number.isNaN(scheduledDate.getTime()) || scheduledDate <= new Date()) {
        setErrorMessage('Scheduled time must be in the future.');
        return;
      }
    }

    setIsSaving(true);
    try {
      const payload = {
        content: trimmedContent,
        targetAccountIds: selectedAccountIds,
        status,
        scheduledAt:
          status === 'scheduled' && scheduledLocal
            ? new Date(scheduledLocal).toISOString()
            : null,
      };

      const url =
        mode === 'create'
          ? '/api/v1/posts'
          : `/api/v1/posts/${initialPost?.id}`;
      const method = mode === 'create' ? 'POST' : 'PATCH';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = (await response.json()) as {
        success: boolean;
        data?: PostSummary;
        error?: { message?: string };
      };

      if (!response.ok || !result.success) {
        setErrorMessage(
          result.error?.message ?? 'Failed to save post. Please try again.'
        );
        return;
      }

      if (mode === 'create' && result.data) {
        router.push(`/posts/${result.data.id}/edit?created=1`);
        router.refresh();
        return;
      }

      setSuccessMessage('Post saved successfully.');
      router.refresh();
    } catch {
      setErrorMessage('Network error while saving post. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!initialPost) return;
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      const response = await fetch(`/api/v1/posts/${initialPost.id}`, {
        method: 'DELETE',
      });
      const result = (await response.json()) as {
        success: boolean;
        error?: { message?: string };
      };

      if (!response.ok || !result.success) {
        setErrorMessage(result.error?.message ?? 'Failed to delete post.');
        setShowDeleteDialog(false);
        return;
      }

      router.push('/posts');
      router.refresh();
    } catch {
      setErrorMessage('Network error while deleting post.');
      setShowDeleteDialog(false);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">
              {mode === 'create' ? 'Create Post' : 'Edit Post'}
            </h1>
            {initialPost ? <PostStatusBadge status={initialPost.status} /> : null}
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Save drafts now or prepare posts for scheduling once accounts are
            connected.
          </p>
        </div>
        <Link
          href="/posts"
          className="text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          Back to Posts
        </Link>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {successMessage ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
            <label
              htmlFor="post-content"
              className="block text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              Post Content
            </label>
            <textarea
              id="post-content"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              rows={8}
              placeholder="Write your social media post..."
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap gap-3 text-slate-500 dark:text-slate-400">
                {Object.values(PLATFORM_CONFIG).map((rule) => (
                  <span key={rule.id}>
                    {rule.label}: max {rule.maxContentLength}
                  </span>
                ))}
              </div>
              <span
                className={
                  isOverLimit
                    ? 'font-medium text-red-600 dark:text-red-400'
                    : 'text-slate-500 dark:text-slate-400'
                }
              >
                {content.length} / {charLimit}
              </span>
            </div>
          </div>

          <AiAssistantPanel
            editorContent={content}
            onUseContent={(text) => {
              setContent(text);
              setErrorMessage(null);
              setSuccessMessage(
                'AI draft transferred into the editor. Review and save when ready.'
              );
            }}
          />
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
            <h2 className="text-sm font-semibold">Target Accounts</h2>
            {accounts.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                No active social accounts connected yet. You can still save this
                post as a draft and assign accounts after connecting OAuth in
                Phase 5.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {accounts.map((account) => {
                  const checked = selectedAccountIds.includes(account.id);
                  const display = account.platformUsername
                    ? `@${account.platformUsername}`
                    : (account.platformName ?? account.id);

                  return (
                    <li key={account.id}>
                      <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 p-2.5 text-sm hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAccount(account.id)}
                          className="h-4 w-4 rounded border-slate-300"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{display}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {getPlatformLabel(account.platform)}
                          </p>
                        </div>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
            <h2 className="text-sm font-semibold">Status &amp; Schedule</h2>
            <div className="mt-3 space-y-3">
              <div>
                <label
                  htmlFor="post-status"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Status
                </label>
                <select
                  id="post-status"
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as 'draft' | 'scheduled')
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="draft">Draft</option>
                  <option value="scheduled">Scheduled</option>
                </select>
              </div>

              {status === 'scheduled' ? (
                <div>
                  <label
                    htmlFor="post-scheduled-at"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    Scheduled date &amp; time
                  </label>
                  <input
                    id="post-scheduled-at"
                    type="datetime-local"
                    value={scheduledLocal}
                    onChange={(event) => setScheduledLocal(event.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="submit"
              disabled={isSaving || isOverLimit}
              className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
            >
              {isSaving
                ? 'Saving...'
                : mode === 'create'
                  ? status === 'scheduled'
                    ? 'Save Scheduled Post'
                    : 'Save Draft'
                  : 'Save Changes'}
            </button>

            {mode === 'edit' && initialPost ? (
              <button
                type="button"
                onClick={() => setShowDeleteDialog(true)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-red-200 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <Trash2 className="h-4 w-4" />
                Delete Post
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {initialPost ? (
        <DeletePostDialog
          open={showDeleteDialog}
          isDeleting={isDeleting}
          postPreview={initialPost.content}
          onCancel={() => setShowDeleteDialog(false)}
          onConfirm={handleDelete}
        />
      ) : null}
    </form>
  );
}
