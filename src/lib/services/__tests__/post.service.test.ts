import type { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { PostService } from '../post.service';

const POST_ID = '660e8400-e29b-41d4-a716-446655440001';
const TWITTER_ACCOUNT_ID = '550e8400-e29b-41d4-a716-446655440000';
const LINKEDIN_ACCOUNT_ID = '770e8400-e29b-41d4-a716-446655440002';

function makeRawPost(overrides: Record<string, unknown> = {}) {
  return {
    id: POST_ID,
    userId: 'user_123',
    content: 'Hello SocialFlow',
    mediaUrls: [],
    status: 'draft',
    scheduledAt: null,
    publishedAt: null,
    createdAt: new Date('2027-01-01T10:00:00Z'),
    updatedAt: new Date('2027-01-01T10:00:00Z'),
    postTargets: [],
    ...overrides,
  };
}

function createMockDb() {
  const tx = {
    postTarget: {
      deleteMany: vi.fn(),
      createMany: vi.fn(),
    },
    post: {
      update: vi.fn(),
    },
  };

  const db = {
    socialAccount: {
      findMany: vi.fn(),
    },
    post: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      delete: vi.fn(),
    },
    $transaction: vi.fn(async (callback: (client: typeof tx) => unknown) =>
      callback(tx)
    ),
    __tx: tx,
  };

  return db;
}

describe('PostService', () => {
  it('creates and retrieves a draft post without connected accounts', async () => {
    const mockDb = createMockDb();
    mockDb.post.create.mockResolvedValueOnce(makeRawPost());
    mockDb.post.findUnique.mockResolvedValueOnce(makeRawPost());

    const service = new PostService(mockDb as unknown as PrismaClient);
    const created = await service.createPost(
      'user_123',
      { content: 'Hello SocialFlow', status: 'draft' },
      'user_123'
    );
    expect(created.status).toBe('draft');
    expect(created.targets).toEqual([]);

    const fetched = await service.getPostById(POST_ID, 'user_123', 'user_123');
    expect(fetched.id).toBe(POST_ID);
  });

  it('rejects unauthenticated requests and cross-user ownership violations', async () => {
    const mockDb = createMockDb();
    const service = new PostService(mockDb as unknown as PrismaClient);

    await expect(
      service.createPost('user_123', { content: 'Test' }, '')
    ).rejects.toMatchObject({ code: 'UNAUTHENTICATED', statusCode: 401 });

    await expect(
      service.listPosts('user_123', {}, 'user_other')
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED', statusCode: 403 });

    mockDb.post.findUnique.mockResolvedValueOnce(
      makeRawPost({ userId: 'user_other' })
    );
    await expect(
      service.getPostById(POST_ID, 'user_123', 'user_123')
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED', statusCode: 403 });

    mockDb.post.findUnique.mockResolvedValueOnce(
      makeRawPost({ userId: 'user_other' })
    );
    await expect(
      service.deletePost(POST_ID, 'user_123', 'user_123')
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED', statusCode: 403 });
  });

  it('rejects missing, foreign-owned, or inactive connected accounts', async () => {
    const mockDb = createMockDb();
    const service = new PostService(mockDb as unknown as PrismaClient);

    mockDb.socialAccount.findMany.mockResolvedValueOnce([]);
    await expect(
      service.createPost(
        'user_123',
        { content: 'Hi', targetAccountIds: [TWITTER_ACCOUNT_ID] },
        'user_123'
      )
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', statusCode: 400 });

    mockDb.socialAccount.findMany.mockResolvedValueOnce([
      {
        id: TWITTER_ACCOUNT_ID,
        userId: 'user_other',
        platform: 'twitter',
        isActive: true,
      },
    ]);
    await expect(
      service.createPost(
        'user_123',
        { content: 'Hi', targetAccountIds: [TWITTER_ACCOUNT_ID] },
        'user_123'
      )
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED', statusCode: 403 });

    mockDb.socialAccount.findMany.mockResolvedValueOnce([
      {
        id: TWITTER_ACCOUNT_ID,
        userId: 'user_123',
        platform: 'twitter',
        isActive: false,
      },
    ]);
    await expect(
      service.createPost(
        'user_123',
        { content: 'Hi', targetAccountIds: [TWITTER_ACCOUNT_ID] },
        'user_123'
      )
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', statusCode: 400 });
  });

  it('enforces platform-specific character limits on create', async () => {
    const mockDb = createMockDb();
    mockDb.socialAccount.findMany.mockResolvedValueOnce([
      {
        id: TWITTER_ACCOUNT_ID,
        userId: 'user_123',
        platform: 'twitter',
        isActive: true,
      },
    ]);

    const service = new PostService(mockDb as unknown as PrismaClient);
    await expect(
      service.createPost(
        'user_123',
        {
          content: 'a'.repeat(300),
          targetAccountIds: [TWITTER_ACCOUNT_ID],
        },
        'user_123'
      )
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', statusCode: 400 });
  });

  it('lists posts with status/platform filtering, sorting, and pagination', async () => {
    const mockDb = createMockDb();
    mockDb.post.count.mockResolvedValueOnce(12);
    mockDb.post.findMany.mockResolvedValueOnce([
      makeRawPost({
        status: 'draft',
        postTargets: [
          {
            id: 'target_1',
            socialAccountId: LINKEDIN_ACCOUNT_ID,
            platformStatus: 'pending',
            externalPostId: null,
            externalPostUrl: null,
            errorMessage: null,
            publishedAt: null,
            socialAccount: {
              platform: 'linkedin',
              platformUsername: null,
              platformName: 'Jane Doe',
            },
          },
        ],
      }),
    ]);

    const service = new PostService(mockDb as unknown as PrismaClient);
    const result = await service.listDrafts(
      'user_123',
      { platform: 'linkedin', limit: 5, offset: 5, sort: 'createdAt' },
      'user_123'
    );

    expect(result.pagination).toEqual({
      total: 12,
      limit: 5,
      offset: 5,
      hasMore: true,
    });
    expect(mockDb.post.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'user_123',
          status: 'draft',
          postTargets: {
            some: {
              socialAccount: { platform: 'linkedin' },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
        take: 5,
        skip: 5,
      })
    );
  });

  it('updates content and replaces targets inside a transaction', async () => {
    const mockDb = createMockDb();
    mockDb.post.findUnique.mockResolvedValueOnce(makeRawPost());
    mockDb.socialAccount.findMany.mockResolvedValueOnce([
      {
        id: LINKEDIN_ACCOUNT_ID,
        userId: 'user_123',
        platform: 'linkedin',
        isActive: true,
      },
    ]);
    mockDb.__tx.post.update.mockResolvedValueOnce(
      makeRawPost({ content: 'Updated content' })
    );

    const service = new PostService(mockDb as unknown as PrismaClient);
    const updated = await service.updatePost(
      POST_ID,
      'user_123',
      { content: 'Updated content', targetAccountIds: [LINKEDIN_ACCOUNT_ID] },
      'user_123'
    );

    expect(updated.content).toBe('Updated content');
    expect(mockDb.__tx.postTarget.deleteMany).toHaveBeenCalledWith({
      where: { postId: POST_ID },
    });
    expect(mockDb.__tx.postTarget.createMany).toHaveBeenCalledTimes(1);
  });

  it('prevents editing published posts and supports deleting owned posts', async () => {
    const mockDb = createMockDb();
    mockDb.post.findUnique.mockResolvedValueOnce(
      makeRawPost({ status: 'published' })
    );

    const service = new PostService(mockDb as unknown as PrismaClient);
    await expect(
      service.updatePost(POST_ID, 'user_123', { content: 'Edit' }, 'user_123')
    ).rejects.toMatchObject({ code: 'CONFLICT', statusCode: 409 });

    mockDb.post.findUnique.mockResolvedValueOnce({
      id: POST_ID,
      userId: 'user_123',
    });
    mockDb.post.delete.mockResolvedValueOnce(makeRawPost());
    await expect(
      service.deletePost(POST_ID, 'user_123', 'user_123')
    ).resolves.toBeUndefined();
    expect(mockDb.post.delete).toHaveBeenCalledWith({ where: { id: POST_ID } });
  });
});
