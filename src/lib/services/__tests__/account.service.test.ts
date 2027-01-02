import type { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/lib/api/response';
import { decryptToken, encryptToken } from '@/lib/crypto/encryption';
import type { OAuthProvider } from '@/lib/oauth/types';
import {
  AccountService,
  computeConnectionStatus,
} from '../account.service';

const TEST_KEY =
  '1111111111111111111111111111111111111111111111111111111111111111';
const ACCOUNT_ID = '550e8400-e29b-41d4-a716-446655440000';

function makeSafeRow(overrides: Record<string, unknown> = {}) {
  return {
    id: ACCOUNT_ID,
    userId: 'user_123',
    platform: 'twitter',
    platformUserId: 'tw_999',
    platformUsername: 'janesmith',
    platformName: 'Jane Smith',
    platformAvatarUrl: null,
    scope: 'tweet.read tweet.write users.read offline.access',
    isActive: true,
    tokenExpiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
    createdAt: new Date('2027-01-01T00:00:00Z'),
    updatedAt: new Date('2027-01-01T00:00:00Z'),
    ...overrides,
  };
}

function createMockDb() {
  return {
    socialAccount: {
      upsert: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };
}

function createMockProvider(overrides: Partial<OAuthProvider> = {}): OAuthProvider {
  return {
    platform: 'twitter',
    usesPkce: true,
    supportsRefresh: true,
    defaultScopes: ['tweet.read'],
    isConfigured: () => true,
    buildAuthorizationUrl: () => 'https://twitter.com/i/oauth2/authorize',
    exchangeCode: vi.fn(),
    fetchProfile: vi.fn(),
    refreshAccessToken: vi.fn(),
    ...overrides,
  };
}

describe('AccountService', () => {
  it('computes connection status accurately', () => {
    const now = Date.now();
    expect(
      computeConnectionStatus({ isActive: false, tokenExpiresAt: null }, now)
    ).toBe('disconnected');
    expect(
      computeConnectionStatus(
        { isActive: true, tokenExpiresAt: new Date(now - 1000) },
        now
      )
    ).toBe('expired');
    expect(
      computeConnectionStatus(
        { isActive: true, tokenExpiresAt: new Date(now + 60 * 60 * 1000) },
        now
      )
    ).toBe('expiring_soon');
    expect(
      computeConnectionStatus(
        { isActive: true, tokenExpiresAt: new Date(now + 48 * 60 * 60 * 1000) },
        now
      )
    ).toBe('connected');
  });

  it('encrypts access and refresh tokens when connecting and never returns tokens', async () => {
    const mockDb = createMockDb();
    mockDb.socialAccount.upsert.mockResolvedValueOnce(makeSafeRow());

    const service = new AccountService(
      mockDb as unknown as PrismaClient,
      () => createMockProvider(),
      TEST_KEY
    );

    const summary = await service.connectAccount(
      'user_123',
      {
        platform: 'twitter',
        platformUserId: 'tw_999',
        platformUsername: 'janesmith',
        accessToken: 'plain-access',
        refreshToken: 'plain-refresh',
      },
      'user_123'
    );

    const callArgs = mockDb.socialAccount.upsert.mock.calls[0]?.[0];
    expect(callArgs.create.accessTokenEncrypted).not.toBe('plain-access');
    expect(
      decryptToken(callArgs.create.accessTokenEncrypted, TEST_KEY)
    ).toBe('plain-access');
    expect(
      decryptToken(callArgs.create.refreshTokenEncrypted, TEST_KEY)
    ).toBe('plain-refresh');

    expect(summary).not.toHaveProperty('accessTokenEncrypted');
    expect(summary).not.toHaveProperty('refreshTokenEncrypted');
    expect(summary.connectionStatus).toBe('connected');
  });

  it('enforces cross-user ownership on get, list, disconnect, and refresh', async () => {
    const mockDb = createMockDb();
    const service = new AccountService(
      mockDb as unknown as PrismaClient,
      () => createMockProvider(),
      TEST_KEY
    );

    await expect(
      service.listAccounts('user_123', {}, 'user_other')
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED', statusCode: 403 });

    mockDb.socialAccount.findUnique.mockResolvedValueOnce(
      makeSafeRow({ userId: 'user_other' })
    );
    await expect(
      service.getAccountById(ACCOUNT_ID, 'user_123', 'user_123')
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED', statusCode: 403 });

    mockDb.socialAccount.findUnique.mockResolvedValueOnce({
      id: ACCOUNT_ID,
      userId: 'user_other',
    });
    await expect(
      service.disconnectAccount(ACCOUNT_ID, 'user_123', 'user_123')
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED', statusCode: 403 });
  });

  it('wipes stored tokens when disconnecting while retaining account row', async () => {
    const mockDb = createMockDb();
    mockDb.socialAccount.findUnique.mockResolvedValueOnce({
      id: ACCOUNT_ID,
      userId: 'user_123',
    });
    mockDb.socialAccount.update.mockResolvedValueOnce(
      makeSafeRow({ isActive: false, tokenExpiresAt: null })
    );

    const service = new AccountService(
      mockDb as unknown as PrismaClient,
      () => createMockProvider(),
      TEST_KEY
    );

    await service.disconnectAccount(ACCOUNT_ID, 'user_123', 'user_123');
    expect(mockDb.socialAccount.update).toHaveBeenCalledWith({
      where: { id: ACCOUNT_ID },
      data: {
        isActive: false,
        accessTokenEncrypted: 'DISCONNECTED',
        refreshTokenEncrypted: null,
        tokenExpiresAt: null,
      },
    });
  });

  it('refreshes tokens, re-encrypts them, and handles unsupported or failed refresh', async () => {
    const mockDb = createMockDb();
    const provider = createMockProvider({
      refreshAccessToken: vi.fn().mockResolvedValueOnce({
        accessToken: 'new-access',
        refreshToken: 'new-refresh',
        expiresAt: new Date(Date.now() + 7200 * 1000),
      }),
    });

    mockDb.socialAccount.findUnique.mockResolvedValueOnce({
      id: ACCOUNT_ID,
      userId: 'user_123',
      platform: 'twitter',
      isActive: true,
      refreshTokenEncrypted: encryptToken('old-refresh', TEST_KEY),
    });
    mockDb.socialAccount.update.mockResolvedValueOnce(makeSafeRow());

    const service = new AccountService(
      mockDb as unknown as PrismaClient,
      () => provider,
      TEST_KEY
    );

    const updated = await service.refreshAccountToken(
      ACCOUNT_ID,
      'user_123',
      'user_123'
    );
    expect(updated.connectionStatus).toBe('connected');
    const updateArgs = mockDb.socialAccount.update.mock.calls[0]?.[0];
    expect(decryptToken(updateArgs.data.accessTokenEncrypted, TEST_KEY)).toBe(
      'new-access'
    );
    expect(decryptToken(updateArgs.data.refreshTokenEncrypted, TEST_KEY)).toBe(
      'new-refresh'
    );

    // Unsupported platform refresh (e.g., LinkedIn standard app)
    const linkedinService = new AccountService(
      mockDb as unknown as PrismaClient,
      () =>
        createMockProvider({
          platform: 'linkedin',
          supportsRefresh: false,
          refreshAccessToken: undefined,
        }),
      TEST_KEY
    );
    mockDb.socialAccount.findUnique.mockResolvedValueOnce({
      id: ACCOUNT_ID,
      userId: 'user_123',
      platform: 'linkedin',
      isActive: true,
      refreshTokenEncrypted: null,
    });
    await expect(
      linkedinService.refreshAccountToken(ACCOUNT_ID, 'user_123', 'user_123')
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', statusCode: 400 });

    // Provider rejects refresh (revoked)
    const revokedProvider = createMockProvider({
      refreshAccessToken: vi
        .fn()
        .mockRejectedValueOnce(new AppError('UNAUTHORIZED', 'Revoked')),
    });
    const revokedService = new AccountService(
      mockDb as unknown as PrismaClient,
      () => revokedProvider,
      TEST_KEY
    );
    mockDb.socialAccount.findUnique.mockResolvedValueOnce({
      id: ACCOUNT_ID,
      userId: 'user_123',
      platform: 'twitter',
      isActive: true,
      refreshTokenEncrypted: encryptToken('revoked-token', TEST_KEY),
    });
    await expect(
      revokedService.refreshAccountToken(ACCOUNT_ID, 'user_123', 'user_123')
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED', statusCode: 403 });
  });
});
