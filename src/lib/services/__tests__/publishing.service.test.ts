import type { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { PublishingError, type SocialMediaAdapter } from '@/lib/adapters/base.adapter';
import { encryptToken } from '@/lib/crypto/encryption';
import { PublishingService } from '../publishing.service';

const TEST_KEY =
  '2222222222222222222222222222222222222222222222222222222222222222';
const POST_ID = '660e8400-e29b-41d4-a716-446655440001';

function createMockDb() {
  return {
    post: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    postTarget: {
      update: vi.fn(),
    },
    publishingAttempt: {
      create: vi.fn(),
    },
    socialAccount: {
      findUnique: vi.fn(),
    },
  };
}

function makeAdapter(publishImpl: SocialMediaAdapter['publish']): SocialMediaAdapter {
  return {
    platform: 'twitter',
    getCharacterLimit: () => 280,
    validateContent: () => ({ valid: true }),
    publish: publishImpl,
  };
}

describe('PublishingService', () => {
  it('skips already-published targets idempotently', async () => {
    const db = createMockDb();
    db.post.findUnique.mockResolvedValueOnce({
      id: POST_ID,
      userId: 'user_123',
      content: 'Already out',
      status: 'published',
      postTargets: [
        {
          id: 't1',
          platformStatus: 'published',
          socialAccount: {
            id: 'a1',
            userId: 'user_123',
            platform: 'twitter',
            platformUserId: '1',
            platformUsername: 'jane',
            isActive: true,
            tokenExpiresAt: null,
            accessTokenEncrypted: encryptToken('tok', TEST_KEY),
            refreshTokenEncrypted: null,
          },
          publishingAttempts: [],
        },
      ],
    });

    const publishSpy = vi.fn();
    const service = new PublishingService(
      db as unknown as PrismaClient,
      () => makeAdapter(publishSpy),
      vi.fn(),
      TEST_KEY
    );

    const summary = await service.publishPost(POST_ID);
    expect(summary).toEqual({
      postId: POST_ID,
      finalStatus: 'published',
      publishedCount: 1,
      failedCount: 0,
      skippedCount: 1,
    });
    expect(publishSpy).not.toHaveBeenCalled();
  });

  it('publishes pending targets, logs attempts without tokens, and marks post published', async () => {
    const db = createMockDb();
    db.post.findUnique.mockResolvedValueOnce({
      id: POST_ID,
      userId: 'user_123',
      content: 'Shipped Phase 6!',
      status: 'scheduled',
      postTargets: [
        {
          id: 't1',
          platformStatus: 'pending',
          socialAccount: {
            id: 'a1',
            userId: 'user_123',
            platform: 'twitter',
            platformUserId: '1',
            platformUsername: 'jane',
            isActive: true,
            tokenExpiresAt: null,
            accessTokenEncrypted: encryptToken('secret-access', TEST_KEY),
            refreshTokenEncrypted: null,
          },
          publishingAttempts: [],
        },
      ],
    });

    const publishSpy = vi.fn().mockResolvedValueOnce({
      externalPostId: 'tw_1',
      externalPostUrl: 'https://x.com/jane/status/tw_1',
    });

    const service = new PublishingService(
      db as unknown as PrismaClient,
      () => makeAdapter(publishSpy),
      vi.fn(),
      TEST_KEY
    );

    const summary = await service.publishPost(POST_ID);
    expect(summary.finalStatus).toBe('published');
    expect(publishSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        content: 'Shipped Phase 6!',
        accessToken: 'secret-access',
      })
    );
    const attemptData = db.publishingAttempt.create.mock.calls[0]?.[0]?.data;
    expect(attemptData.status).toBe('success');
    expect(JSON.stringify(attemptData)).not.toContain('secret-access');
  });

  it('rethrows retryable failures so Inngest retries automatically', async () => {
    const db = createMockDb();
    db.post.findUnique.mockResolvedValueOnce({
      id: POST_ID,
      userId: 'user_123',
      content: 'Rate limited',
      status: 'scheduled',
      postTargets: [
        {
          id: 't1',
          platformStatus: 'pending',
          socialAccount: {
            id: 'a1',
            userId: 'user_123',
            platform: 'twitter',
            platformUserId: '1',
            platformUsername: 'jane',
            isActive: true,
            tokenExpiresAt: null,
            accessTokenEncrypted: encryptToken('tok', TEST_KEY),
            refreshTokenEncrypted: null,
          },
          publishingAttempts: [],
        },
      ],
    });

    const service = new PublishingService(
      db as unknown as PrismaClient,
      () =>
        makeAdapter(async () => {
          throw new PublishingError('Rate limit', {
            retryable: true,
            httpStatusCode: 429,
            errorCode: 'RATE_LIMIT_EXCEEDED',
          });
        }),
      vi.fn(),
      TEST_KEY
    );

    await expect(service.publishPost(POST_ID)).rejects.toMatchObject({
      retryable: true,
      httpStatusCode: 429,
    });
    expect(db.publishingAttempt.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'failed_retryable',
          httpStatusCode: 429,
        }),
      })
    );
  });

  it('marks disconnected target accounts as permanently failed', async () => {
    const db = createMockDb();
    db.post.findUnique.mockResolvedValueOnce({
      id: POST_ID,
      userId: 'user_123',
      content: 'Disconnected account',
      status: 'scheduled',
      postTargets: [
        {
          id: 't1',
          platformStatus: 'pending',
          socialAccount: {
            id: 'a1',
            userId: 'user_123',
            platform: 'twitter',
            platformUserId: '1',
            platformUsername: 'jane',
            isActive: false,
            tokenExpiresAt: null,
            accessTokenEncrypted: 'DISCONNECTED',
            refreshTokenEncrypted: null,
          },
          publishingAttempts: [],
        },
      ],
    });

    const service = new PublishingService(
      db as unknown as PrismaClient,
      () => makeAdapter(vi.fn()),
      vi.fn(),
      TEST_KEY
    );

    const summary = await service.publishPost(POST_ID);
    expect(summary.finalStatus).toBe('failed');
    expect(summary.failedCount).toBe(1);
    expect(db.publishingAttempt.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'failed_permanent',
          errorCode: 'ACCOUNT_DISCONNECTED',
        }),
      })
    );
  });
});
