import { Suspense } from 'react';
import { syncAuthenticatedUser } from '@/lib/auth/sync-user';
import { getOAuthConfigurationStatus } from '@/lib/oauth/registry';
import { accountService } from '@/lib/services/account.service';
import { AccountsClient } from '@/components/accounts/accounts-client';

export const dynamic = 'force-dynamic';

export default async function AccountsPage() {
  const user = await syncAuthenticatedUser();
  const initialAccounts = await accountService.listAccounts(
    user.id,
    {},
    user.id
  );
  const providerConfigured = getOAuthConfigurationStatus();

  return (
    <Suspense fallback={null}>
      <AccountsClient
        initialAccounts={initialAccounts}
        providerConfigured={providerConfigured}
      />
    </Suspense>
  );
}
