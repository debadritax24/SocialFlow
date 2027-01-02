'use client';

interface DisconnectAccountDialogProps {
  open: boolean;
  isDisconnecting: boolean;
  accountLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DisconnectAccountDialog({
  open,
  isDisconnecting,
  accountLabel,
  onCancel,
  onConfirm,
}: DisconnectAccountDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="disconnect-account-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg dark:border-slate-800 dark:bg-slate-950">
        <h2 id="disconnect-account-title" className="text-lg font-semibold">
          Disconnect account?
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Stored OAuth tokens for <strong>{accountLabel}</strong> will be wiped
          immediately and the account will be marked disconnected. Existing post
          history will be retained.
        </p>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDisconnecting}
            className="rounded-md border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDisconnecting}
            className="rounded-md bg-red-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
          >
            {isDisconnecting ? 'Disconnecting...' : 'Disconnect'}
          </button>
        </div>
      </div>
    </div>
  );
}
