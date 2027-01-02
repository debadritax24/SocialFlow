import { Prisma, type PrismaClient } from '@prisma/client';
import { AppError } from '@/lib/api/response';
import {
  isSupportedPlatform,
  type SupportedPlatform,
} from '@/lib/config/platforms';
import { decryptToken, encryptToken } from '@/lib/crypto/encryption';
import { prisma } from '@/lib/db/prisma';
import { getOAuthProvider } from '@/lib/oauth/registry';
import type { OAuthProvider } from '@/lib/oauth/types';
import {
  accountIdSchema,
  updateAccountMetadataSchema,
} from '@/lib/validators/account.validator';
import type {
  ConnectAccountInput,
  ConnectionStatus,
  ListAccountsQuery,
  SocialAccountSummary,
  UpdateAccountMetadataInput,
} from '@/types/account.types';

const EXPIRING_SOON_WINDOW_MS = 24 * 60 * 60 * 1000;
const DISCONNECTED_TOKEN_SENTINEL = 'DISCONNECTED';

const SAFE_ACCOUNT_SELECT = {
  id: true,
  userId: true,
  platform: true,
  platformUserId: true,
  platformUsername: true,
  platformName: true,
  platformAvatarUrl: true,
  scope: true,
  isActive: true,
  tokenExpiresAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.SocialAccountSelect;

type SafeAccountRow = Prisma.SocialAccountGetPayload<{
  select: typeof SAFE_ACCOUNT_SELECT;
}>;

export function computeConnectionStatus(
  account: { isActive: boolean; tokenExpiresAt: Date | null },
  nowMs: number = Date.now()
): ConnectionStatus {
  if (!account.isActive) {
    return 'disconnected';
  }
  if (!account.tokenExpiresAt) {
    return 'connected';
  }
  const expiresAtMs = account.tokenExpiresAt.getTime();
  if (expiresAtMs <= nowMs) {
    return 'expired';
  }
  if (expiresAtMs - nowMs <= EXPIRING_SOON_WINDOW_MS) {
    return 'expiring_soon';
  }
  return 'connected';
}

function toSummary(row: SafeAccountRow): SocialAccountSummary {
  return {
    id: row.id,
    platform: row.platform,
    platformUserId: row.platformUserId,
    platformUsername: row.platformUsername,
    platformName: row.platformName,
    platformAvatarUrl: row.platformAvatarUrl,
    scope: row.scope,
    isActive: row.isActive,
    tokenExpiresAt: row.tokenExpiresAt,
    connectionStatus: computeConnectionStatus(row),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class AccountService {
  constructor(
    private readonly db: PrismaClient = prisma,
    private readonly providerFactory: (
      platform: SupportedPlatform
    ) => OAuthProvider = getOAuthProvider,
    private readonly encryptionKeyHex?: string
  ) {}

  private assertOwnership(targetUserId: string, actorUserId: string) {
    if (!actorUserId) {
      throw new AppError('UNAUTHENTICATED', 'Authentication is required');
    }
    if (targetUserId !== actorUserId) {
      throw new AppError(
        'UNAUTHORIZED',
        'You do not have permission to access this social account'
      );
    }
  }

  async connectAccount(
    userId: string,
    input: ConnectAccountInput,
    actorUserId: string = userId
  ): Promise<SocialAccountSummary> {
    this.assertOwnership(userId, actorUserId);

    const accessTokenEncrypted = encryptToken(
      input.accessToken,
      this.encryptionKeyHex
    );
    const refreshTokenEncrypted = input.refreshToken
      ? encryptToken(input.refreshToken, this.encryptionKeyHex)
      : null;

    const account = await this.db.socialAccount.upsert({
      where: {
        unique_user_platform_account: {
          userId,
          platform: input.platform,
          platformUserId: input.platformUserId,
        },
      },
      create: {
        userId,
        platform: input.platform,
        platformUserId: input.platformUserId,
        platformUsername: input.platformUsername ?? null,
        platformName: input.platformName ?? null,
        platformAvatarUrl: input.platformAvatarUrl ?? null,
        accessTokenEncrypted,
        refreshTokenEncrypted,
        tokenExpiresAt: input.tokenExpiresAt ?? null,
        scope: input.scope ?? null,
        isActive: true,
      },
      update: {
        platformUsername: input.platformUsername ?? null,
        platformName: input.platformName ?? null,
        platformAvatarUrl: input.platformAvatarUrl ?? null,
        accessTokenEncrypted,
        ...(refreshTokenEncrypted !== null ? { refreshTokenEncrypted } : {}),
        tokenExpiresAt: input.tokenExpiresAt ?? null,
        scope: input.scope ?? null,
        isActive: true,
      },
      select: SAFE_ACCOUNT_SELECT,
    });

    return toSummary(account);
  }

  async listAccounts(
    userId: string,
    query: ListAccountsQuery = {},
    actorUserId: string = userId
  ): Promise<SocialAccountSummary[]> {
    this.assertOwnership(userId, actorUserId);

    const rows = await this.db.socialAccount.findMany({
      where: {
        userId,
        ...(query.platform ? { platform: query.platform } : {}),
        ...(query.active !== undefined ? { isActive: query.active } : {}),
      },
      orderBy: { createdAt: 'desc' },
      select: SAFE_ACCOUNT_SELECT,
    });

    return rows.map(toSummary);
  }

  async getAccountById(
    accountId: string,
    userId: string,
    actorUserId: string = userId
  ): Promise<SocialAccountSummary> {
    this.assertOwnership(userId, actorUserId);
    const validId = accountIdSchema.parse(accountId);

    const row = await this.db.socialAccount.findUnique({
      where: { id: validId },
      select: SAFE_ACCOUNT_SELECT,
    });

    if (!row) {
      throw new AppError('NOT_FOUND', 'Social account not found');
    }

    if (row.userId !== userId) {
      throw new AppError(
        'UNAUTHORIZED',
        'You do not have permission to access this social account'
      );
    }

    return toSummary(row);
  }

  async updateAccountMetadata(
    accountId: string,
    userId: string,
    input: UpdateAccountMetadataInput,
    actorUserId: string = userId
  ): Promise<SocialAccountSummary> {
    this.assertOwnership(userId, actorUserId);
    const validId = accountIdSchema.parse(accountId);
    const parsed = updateAccountMetadataSchema.parse(input);

    const existing = await this.db.socialAccount.findUnique({
      where: { id: validId },
      select: { id: true, userId: true },
    });

    if (!existing) {
      throw new AppError('NOT_FOUND', 'Social account not found');
    }
    if (existing.userId !== userId) {
      throw new AppError(
        'UNAUTHORIZED',
        'You do not have permission to update this social account'
      );
    }

    const updated = await this.db.socialAccount.update({
      where: { id: validId },
      data: {
        ...(parsed.platformUsername !== undefined
          ? { platformUsername: parsed.platformUsername }
          : {}),
        ...(parsed.platformName !== undefined
          ? { platformName: parsed.platformName }
          : {}),
        ...(parsed.platformAvatarUrl !== undefined
          ? { platformAvatarUrl: parsed.platformAvatarUrl }
          : {}),
      },
      select: SAFE_ACCOUNT_SELECT,
    });

    return toSummary(updated);
  }

  async disconnectAccount(
    accountId: string,
    userId: string,
    actorUserId: string = userId
  ): Promise<void> {
    this.assertOwnership(userId, actorUserId);
    const validId = accountIdSchema.parse(accountId);

    const existing = await this.db.socialAccount.findUnique({
      where: { id: validId },
      select: { id: true, userId: true },
    });

    if (!existing) {
      throw new AppError('NOT_FOUND', 'Social account not found');
    }
    if (existing.userId !== userId) {
      throw new AppError(
        'UNAUTHORIZED',
        'You do not have permission to disconnect this social account'
      );
    }

    await this.db.socialAccount.update({
      where: { id: validId },
      data: {
        isActive: false,
        accessTokenEncrypted: DISCONNECTED_TOKEN_SENTINEL,
        refreshTokenEncrypted: null,
        tokenExpiresAt: null,
      },
    });
  }

  async refreshAccountToken(
    accountId: string,
    userId: string,
    actorUserId: string = userId
  ): Promise<SocialAccountSummary> {
    this.assertOwnership(userId, actorUserId);
    const validId = accountIdSchema.parse(accountId);

    const existing = await this.db.socialAccount.findUnique({
      where: { id: validId },
      select: {
        id: true,
        userId: true,
        platform: true,
        isActive: true,
        refreshTokenEncrypted: true,
      },
    });

    if (!existing) {
      throw new AppError('NOT_FOUND', 'Social account not found');
    }
    if (existing.userId !== userId) {
      throw new AppError(
        'UNAUTHORIZED',
        'You do not have permission to refresh this social account'
      );
    }
    if (!existing.isActive) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Account is disconnected. Please reconnect it via OAuth.'
      );
    }
    if (!isSupportedPlatform(existing.platform)) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Unsupported social media platform.'
      );
    }

    const provider = this.providerFactory(existing.platform);
    if (!provider.supportsRefresh || !provider.refreshAccessToken) {
      throw new AppError(
        'VALIDATION_ERROR',
        `${existing.platform} does not support automatic token refresh. Please reconnect your account.`
      );
    }

    if (!existing.refreshTokenEncrypted) {
      throw new AppError(
        'VALIDATION_ERROR',
        'No refresh token is stored for this account. Please reconnect via OAuth.'
      );
    }

    const refreshToken = decryptToken(
      existing.refreshTokenEncrypted,
      this.encryptionKeyHex
    );

    const refreshed = await provider.refreshAccessToken(refreshToken);

    const accessTokenEncrypted = encryptToken(
      refreshed.accessToken,
      this.encryptionKeyHex
    );
    const refreshTokenEncrypted = refreshed.refreshToken
      ? encryptToken(refreshed.refreshToken, this.encryptionKeyHex)
      : existing.refreshTokenEncrypted;

    const updated = await this.db.socialAccount.update({
      where: { id: validId },
      data: {
        accessTokenEncrypted,
        refreshTokenEncrypted,
        tokenExpiresAt: refreshed.expiresAt ?? null,
        ...(refreshed.scope !== undefined ? { scope: refreshed.scope } : {}),
        isActive: true,
      },
      select: SAFE_ACCOUNT_SELECT,
    });

    return toSummary(updated);
  }
}

export const accountService = new AccountService();
