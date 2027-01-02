'use client';

interface DeletePostDialogProps {
  open: boolean;
  isDeleting: boolean;
  postPreview: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeletePostDialog({
  open,
  isDeleting,
  postPreview,
  onCancel,
  onConfirm,
}: DeletePostDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-post-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg dark:border-slate-800 dark:bg-slate-950">
        <h2 id="delete-post-title" className="text-lg font-semibold">
          Delete post?
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          This action cannot be undone. The selected post will be permanently
          removed.
        </p>
        <p className="mt-3 line-clamp-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-900 dark:text-slate-300">
          {postPreview}
        </p>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="rounded-md border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="rounded-md bg-red-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
          >
            {isDeleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
