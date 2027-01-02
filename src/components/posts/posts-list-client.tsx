'use client';

import Link from 'next/link';
import { format } from 'date-fns';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  getPlatformLabel,
  POST_STATUSES,
  SUPPORTED_PLATFORMS,
} from '@/lib/config/platforms';
import { DeletePostDialog } from '@/components/posts/delete-post-dialog';
import { PostStatusBadge } from '@/components/posts/post-status-badge';
import type { PaginatedPosts, PostSummary } from '@/types/post.types';

const PAGE_LIMIT = 10;

interface PostsListClientProps {
  initialData: PaginatedPosts;
}

export function PostsListClient({ initialData }: PostsListClientProps) {
  const [data, setData] = useState<PaginatedPosts>(initialData);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [platformFilter, setPlatformFilter] = useState<string>('');
  const [sort, setSort] = useState<string>('-createdAt');
  const [offset, setOffset] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [postToDelete, setPostToDelete] = useState<PostSummary | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const hasMounted = useRef(false);

  const fetchPosts = useCallback(
    async (params: {
      status: string;
      platform: string;
      sort: string;
      offset: number;
    }) => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const query = new URLSearchParams({
          limit: String(PAGE_LIMIT),
          offset: String(params.offset),
          sort: params.sort,
        });
        if (params.status) query.set('status', params.status);
        if (params.platform) query.set('platform', params.platform);

        const response = await fetch(`/api/v1/posts?${query.toString()}`);
        const result = (await response.json()) as {
          success: boolean;
          data?: PaginatedPosts;
          error?: { message?: string };
        };

        if (!response.ok || !result.success || !result.data) {
          setErrorMessage(
            result.error?.message ?? 'Failed to load posts. Please try again.'
          );
          return;
        }

        setData(result.data);
      } catch {
        setErrorMessage('Network error while loading posts. Please try again.');
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      return;
    }
    void fetchPosts({
      status: statusFilter,
      platform: platformFilter,
      sort,
      offset,
    });
  }, [fetchPosts, statusFilter, platformFilter, sort, offset]);

  async function handleConfirmDelete() {
    if (!postToDelete) return;
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      const response = await fetch(`/api/v1/posts/${postToDelete.id}`, {
        method: 'DELETE',
      });
      const result = (await response.json()) as {
        success: boolean;
        error?: { message?: string };
      };

      if (!response.ok || !result.success) {
        setErrorMessage(result.error?.message ?? 'Failed to delete post.');
        return;
      }

      setPostToDelete(null);
      await fetchPosts({
        status: statusFilter,
        platform: platformFilter,
        sort,
        offset,
      });
    } catch {
      setErrorMessage('Network error while deleting post.');
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Posts</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Create, organize, and manage your drafts and scheduled posts.
          </p>
        </div>
        <Link
          href="/posts/new"
          className="inline-flex items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
        >
          <Plus className="h-4 w-4" />
          New Post
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setOffset(0);
          }}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="">All statuses</option>
          {POST_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by platform"
          value={platformFilter}
          onChange={(event) => {
            setPlatformFilter(event.target.value);
            setOffset(0);
          }}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="">All platforms</option>
          {SUPPORTED_PLATFORMS.map((platform) => (
            <option key={platform} value={platform}>
              {getPlatformLabel(platform)}
            </option>
          ))}
        </select>

        <select
          aria-label="Sort posts"
          value={sort}
          onChange={(event) => {
            setSort(event.target.value);
            setOffset(0);
          }}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="-createdAt">Newest first</option>
          <option value="createdAt">Oldest first</option>
          <option value="-updatedAt">Recently updated</option>
          <option value="scheduledAt">Scheduled (soonest)</option>
          <option value="-scheduledAt">Scheduled (latest)</option>
        </select>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() =>
              void fetchPosts({
                status: statusFilter,
                platform: platformFilter,
                sort,
                offset,
              })
            }
            className="text-xs font-medium underline"
          >
            Retry
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading posts">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
            />
          ))}
        </div>
      ) : data.posts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-950">
          <FileText className="h-10 w-10 text-slate-400" />
          <h2 className="mt-4 text-base font-semibold">No posts found</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {statusFilter || platformFilter
              ? 'Try clearing your filters or create a new post.'
              : 'Get started by creating your first draft post.'}
          </p>
          <Link
            href="/posts/new"
            className="mt-5 inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            <Plus className="h-4 w-4" />
            Create Post
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {data.posts.map((post) => {
            const platforms = Array.from(
              new Set(post.targets.map((target) => getPlatformLabel(target.platform)))
            );
            const dateValue =
              post.publishedAt ?? post.scheduledAt ?? post.createdAt;
            const dateLabel = post.publishedAt
              ? 'Published'
              : post.scheduledAt
                ? 'Scheduled'
                : 'Created';

            return (
              <article
                key={post.id}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <PostStatusBadge status={post.status} />
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {dateLabel} {format(new Date(dateValue), 'MMM d, yyyy')}
                      </span>
                      {platforms.length > 0 ? (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          · {platforms.join(', ')}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2.5 whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-200">
                      {post.content}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Link
                      href={`/posts/${post.id}/edit`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => setPostToDelete(post)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {data.pagination.total > 0 ? (
        <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
          <span>
            Showing {data.pagination.offset + 1}–
            {data.pagination.offset + data.posts.length} of{' '}
            {data.pagination.total}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={offset === 0 || isLoading}
              onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_LIMIT))}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={!data.pagination.hasMore || isLoading}
              onClick={() => setOffset((prev) => prev + PAGE_LIMIT)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Next
            </button>
          </div>
        </div>
      ) : null}

      <DeletePostDialog
        open={Boolean(postToDelete)}
        isDeleting={isDeleting}
        postPreview={postToDelete?.content ?? ''}
        onCancel={() => setPostToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
