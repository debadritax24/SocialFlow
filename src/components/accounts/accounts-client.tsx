'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { format } from 'date-fns';
import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Unlink,
} from 'lucide-react';
import {
  PLATFORM_CONFIG,
  type SupportedPlatform,
} from '@/lib/config/platforms';
import { DisconnectAccountDialog } from '@/components/accounts/disconnect-account-dialog';
import type {
  ConnectionStatus,
  SocialAccountSummary,
} from '@/types/account.types';

const STATUS_BADGE_STYLES: Record<ConnectionStatus, string> = {
  connected:
    'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  expiring_soon:
    'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  expired: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
  disconnected:
    'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
};

const STATUS_LABELS: Record<ConnectionStatus, string> = {
  connected: 'Connected',
  expiring_soon: 'Expiring soon',
  expired: 'Expired',
  disconnected: 'Disconnected',
};

const ERROR_MESSAGES: Record<string, string> = {
  cancelled: 'OAuth connection was cancelled before completing authorization.',
  invalid_state:
    'Security check failed (invalid OAuth state). Please try connecting again.',
  invalid_callback:
    'Invalid OAuth callback parameters received. Please restart the connection.',
  provider_error:
    'The social provider returned an error during authorization.',
  connection_failed:
    'Could not complete the account connection. Check server credentials and try again.',
  unsupported_platform: 'Unsupported social platform requested.',
};

interface AccountsClientProps {
  initialAccounts: SocialAccountSummary[];
  providerConfigured: Record<SupportedPlatform, boolean>;
}

const PROVIDER_CARDS: Array<{
  platform: SupportedPlatform;
  description: string;
  scopesNote: string;
  supportsRefresh: boolean;
}> = [
  {
    platform: 'twitter',
    description:
      'Connect your X account via OAuth 2.0 with PKCE to prepare posts within the 280-character limit.',
    scopesNote: 'Scopes: tweet.read, tweet.write, users.read, offline.access',
    supportsRefresh: true,
  },
  {
    platform: 'linkedin',
    description:
      'Connect your LinkedIn profile via OAuth 2.0 to prepare long-form updates up to 3,000 characters.',
    scopesNote: 'Scopes: openid, profile, email, w_member_social',
    supportsRefresh: false,
  },
];

export function AccountsClient({
  initialAccounts,
  providerConfigured,
}: AccountsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [accounts, setAccounts] =
    useState<SocialAccountSummary[]>(initialAccounts);
  const [errorMessage, setErrorMessage] = useState<string | null>(() => {
    const err = searchParams.get('error');
    return err ? (ERROR_MESSAGES[err] ?? 'Failed to connect account.') : null;
  });
  const [successMessage, setSuccessMessage] = useState<string | null>(() => {
    const status = searchParams.get('status');
    const platform = searchParams.get('platform');
    if (status === 'connected' && platform) {
      return `Successfully connected ${platform === 'twitter' ? 'X (Twitter)' : 'LinkedIn'} account.`;
    }
    return null;
  });
  const [busyAccountId, setBusyAccountId] = useState<string | null>(null);
  const [accountToDisconnect, setAccountToDisconnect] =
    useState<SocialAccountSummary | null>(null);

  async function reloadAccounts() {
    const response = await fetch('/api/v1/accounts');
    const result = (await response.json()) as {
      success: boolean;
      data?: { accounts: SocialAccountSummary[] };
    };
    if (response.ok && result.success && result.data) {
      setAccounts(result.data.accounts);
    }
  }

  async function handleRefresh(account: SocialAccountSummary) {
    setErrorMessage(null);
    setSuccessMessage(null);
    setBusyAccountId(account.id);
    try {
      const response = await fetch(`/api/v1/accounts/${account.id}/refresh`, {
        method: 'POST',
      });
      const result = (await response.json()) as {
        success: boolean;
        error?: { message?: string };
      };
      if (!response.ok || !result.success) {
        setErrorMessage(
          result.error?.message ?? 'Failed to refresh account credentials.'
        );
        return;
      }
      await reloadAccounts();
      setSuccessMessage('Account credentials refreshed successfully.');
      router.refresh();
    } catch {
      setErrorMessage('Network error while refreshing account credentials.');
    } finally {
      setBusyAccountId(null);
    }
  }

  async function handleConfirmDisconnect() {
    if (!accountToDisconnect) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setBusyAccountId(accountToDisconnect.id);
    try {
      const response = await fetch(
        `/api/v1/accounts/${accountToDisconnect.id}`,
        { method: 'DELETE' }
      );
      const result = (await response.json()) as {
        success: boolean;
        error?: { message?: string };
      };
      if (!response.ok || !result.success) {
        setErrorMessage(
          result.error?.message ?? 'Failed to disconnect account.'
        );
        return;
      }
      setAccountToDisconnect(null);
      await reloadAccounts();
      setSuccessMessage('Account disconnected successfully.');
      router.refresh();
    } catch {
      setErrorMessage('Network error while disconnecting account.');
    } finally {
      setBusyAccountId(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Connected Accounts</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Securely link your X (Twitter) and LinkedIn accounts using OAuth 2.0.
          Tokens are encrypted at rest with AES-256-GCM and never exposed to the
          browser.
        </p>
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

      <div className="grid gap-4 md:grid-cols-2">
        {PROVIDER_CARDS.map((card) => {
          const rule = PLATFORM_CONFIG[card.platform];
          const isConfigured = providerConfigured[card.platform];
          const platformAccounts = accounts.filter(
            (account) => account.platform === card.platform
          );

          return (
            <section
              key={card.platform}
              className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">{rule.label}</h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {card.description}
                  </p>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {card.scopesNote}
                  </p>
                </div>
                {isConfigured ? (
                  <a
                    href={`/api/v1/accounts/${card.platform}/connect`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
                  >
                    Connect
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Not configured
                  </span>
                )}
              </div>

              <div className="mt-5 flex-1 border-t border-slate-100 pt-4 dark:border-slate-800">
                {platformAccounts.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isConfigured
                      ? `No ${rule.label} accounts connected yet.`
                      : `Add ${card.platform === 'twitter' ? 'TWITTER' : 'LINKEDIN'}_CLIENT_ID, CLIENT_SECRET, and ENCRYPTION_KEY to .env to enable OAuth.`}
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {platformAccounts.map((account) => {
                      const label = account.platformUsername
                        ? `@${account.platformUsername}`
                        : (account.platformName ?? account.platformUserId);
                      const isBusy = busyAccountId === account.id;
                      const needsReconnect =
                        account.connectionStatus === 'expired' ||
                        account.connectionStatus === 'disconnected';

                      return (
                        <li
                          key={account.id}
                          className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">
                                {label}
                              </p>
                              {account.tokenExpiresAt ? (
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  Expires{' '}
                                  {format(
                                    new Date(account.tokenExpiresAt),
                                    'MMM d, yyyy'
                                  )}
                                </p>
                              ) : null}
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE_STYLES[account.connectionStatus]}`}
                            >
                              {STATUS_LABELS[account.connectionStatus]}
                            </span>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            {needsReconnect && isConfigured ? (
                              <a
                                href={`/api/v1/accounts/${card.platform}/connect`}
                                className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                              >
                                Reconnect
                              </a>
                            ) : null}

                            {card.supportsRefresh && account.isActive ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRefresh(account)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
                              >
                                <RefreshCw className="h-3 w-3" />
                                Refresh
                              </button>
                            ) : null}

                            {account.isActive ? (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setAccountToDisconnect(account)}
                                className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                              >
                                <Unlink className="h-3 w-3" />
                                Disconnect
                              </button>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <DisconnectAccountDialog
        open={Boolean(accountToDisconnect)}
        isDisconnecting={busyAccountId === accountToDisconnect?.id}
        accountLabel={
          accountToDisconnect?.platformUsername
            ? `@${accountToDisconnect.platformUsername}`
            : (accountToDisconnect?.platformName ??
              accountToDisconnect?.platform ??
              'account')
        }
        onCancel={() => setAccountToDisconnect(null)}
        onConfirm={handleConfirmDisconnect}
      />
    </div>
  );
}
