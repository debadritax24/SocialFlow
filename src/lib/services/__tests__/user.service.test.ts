import { Prisma, type PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/lib/api/response';
import { UserService } from '../user.service';

const baseUser = {
  id: 'user_123',
  email: 'jane@example.com',
  name: 'Jane Doe',
  avatarUrl: 'https://img.clerk.com/avatar.png',
  subscriptionPlan: 'free',
  timezone: 'UTC',
  createdAt: new Date('2025-01-01T00:00:00Z'),
  updatedAt: new Date('2025-01-01T00:00:00Z'),
};

function createMockDb() {
  return {
    user: {
      upsert: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    post: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
    socialAccount: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
  };
}

describe('UserService', () => {
  it('upserts a synced Clerk user without overwriting user-managed settings', async () => {
    const mockDb = createMockDb();
    mockDb.user.upsert.mockResolvedValue(baseUser);

    const service = new UserService(mockDb as unknown as PrismaClient);
    const result = await service.findOrCreateUser({
      clerkUserId: 'user_123',
      email: 'jane@example.com',
      name: 'Jane Doe',
      avatarUrl: 'https://img.clerk.com/avatar.png',
    });

    expect(result).toEqual(baseUser);
    expect(mockDb.user.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'user_123' },
        update: {
          email: 'jane@example.com',
          name: 'Jane Doe',
          avatarUrl: 'https://img.clerk.com/avatar.png',
        },
      })
    );
  });

  it('retrieves a user profile for the owning user and throws NOT_FOUND when missing', async () => {
    const mockDb = createMockDb();
    mockDb.user.findUnique.mockResolvedValueOnce(baseUser);
    mockDb.user.findUnique.mockResolvedValueOnce(null);

    const service = new UserService(mockDb as unknown as PrismaClient);
    await expect(service.getUserProfile('user_123', 'user_123')).resolves.toEqual(
      baseUser
    );
    await expect(service.getUserProfile('user_123', 'user_123')).rejects.toThrow(
      AppError
    );
  });

  it('enforces ownership validation across read, update, delete, and dashboard queries', async () => {
    const mockDb = createMockDb();
    const service = new UserService(mockDb as unknown as PrismaClient);

    await expect(service.getUserProfile('user_123', 'user_other')).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      statusCode: 403,
    });
    await expect(
      service.updateUserProfile('user_123', { name: 'Hack' }, 'user_other')
    ).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      statusCode: 403,
    });
    await expect(service.deleteUser('user_123', 'user_other')).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      statusCode: 403,
    });
    await expect(
      service.getDashboardOverview('user_123', 'user_other')
    ).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      statusCode: 403,
    });
    expect(mockDb.user.findUnique).not.toHaveBeenCalled();
  });

  it('updates allowed profile fields and maps Prisma P2025 to NOT_FOUND', async () => {
    const mockDb = createMockDb();
    mockDb.user.update.mockResolvedValueOnce({
      ...baseUser,
      timezone: 'America/New_York',
    });

    const service = new UserService(mockDb as unknown as PrismaClient);
    const updated = await service.updateUserProfile(
      'user_123',
      { timezone: 'America/New_York' },
      'user_123'
    );
    expect(updated.timezone).toBe('America/New_York');

    mockDb.user.update.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Missing record', {
        code: 'P2025',
        clientVersion: '6.19.3',
      })
    );

    await expect(
      service.updateUserProfile('user_123', { name: 'Jane' }, 'user_123')
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
      statusCode: 404,
    });
  });

  it('deletes the owning user and maps missing records to NOT_FOUND', async () => {
    const mockDb = createMockDb();
    mockDb.user.delete.mockResolvedValueOnce(baseUser);

    const service = new UserService(mockDb as unknown as PrismaClient);
    await expect(service.deleteUser('user_123', 'user_123')).resolves.toBeUndefined();
    expect(mockDb.user.delete).toHaveBeenCalledWith({ where: { id: 'user_123' } });

    mockDb.user.delete.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Missing record', {
        code: 'P2025',
        clientVersion: '6.19.3',
      })
    );
    await expect(service.deleteUser('user_123', 'user_123')).rejects.toMatchObject({
      code: 'NOT_FOUND',
      statusCode: 404,
    });
  });

  it('returns live dashboard stats, recent posts, and safe account projections', async () => {
    const mockDb = createMockDb();
    mockDb.post.count
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(5);
    mockDb.socialAccount.count.mockResolvedValueOnce(2);
    mockDb.post.findMany.mockResolvedValueOnce([
      {
        id: 'post_1',
        content: 'Launch day post!',
        status: 'scheduled',
        scheduledAt: new Date('2027-01-10T10:00:00Z'),
        publishedAt: null,
        createdAt: new Date('2027-01-01T10:00:00Z'),
        postTargets: [
          {
            id: 'target_1',
            platformStatus: 'pending',
            socialAccount: {
              platform: 'twitter',
              platformUsername: 'janesmith',
              platformName: 'Jane Smith',
            },
          },
        ],
      },
    ]);
    mockDb.socialAccount.findMany.mockResolvedValueOnce([
      {
        id: 'acct_1',
        platform: 'twitter',
        platformUserId: '999',
        platformUsername: 'janesmith',
        platformName: 'Jane Smith',
        platformAvatarUrl: null,
        isActive: true,
        tokenExpiresAt: null,
        createdAt: new Date('2027-01-01T00:00:00Z'),
      },
    ]);

    const service = new UserService(mockDb as unknown as PrismaClient);
    const overview = await service.getDashboardOverview('user_123', 'user_123');

    expect(overview.stats).toEqual({
      totalPosts: 10,
      scheduledPosts: 3,
      publishedPosts: 5,
      connectedAccounts: 2,
    });
    expect(overview.recentPosts[0]?.targets[0]?.platform).toBe('twitter');
    expect(overview.accounts[0]?.platformUsername).toBe('janesmith');

    const accountQueryArgs = mockDb.socialAccount.findMany.mock.calls[0]?.[0];
    expect(accountQueryArgs?.select).not.toHaveProperty('accessTokenEncrypted');
    expect(accountQueryArgs?.select).not.toHaveProperty('refreshTokenEncrypted');
  });
});
