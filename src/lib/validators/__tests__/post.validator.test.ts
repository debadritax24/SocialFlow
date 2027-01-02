import { describe, expect, it } from 'vitest';
import {
  getStrictestCharacterLimit,
  validateContentForPlatforms,
} from '@/lib/config/platforms';
import {
  createPostSchema,
  listPostsQuerySchema,
  postIdSchema,
  updatePostSchema,
} from '../post.validator';

const VALID_ACCOUNT_ID = '550e8400-e29b-41d4-a716-446655440000';

describe('platform rules & post.validator', () => {
  describe('platform character limits', () => {
    it('enforces strictest character limit across selected platforms', () => {
      expect(getStrictestCharacterLimit([])).toBe(3000);
      expect(getStrictestCharacterLimit(['linkedin'])).toBe(3000);
      expect(getStrictestCharacterLimit(['twitter', 'linkedin'])).toBe(280);
    });

    it('detects platform-specific character violations', () => {
      const text = 'a'.repeat(300);
      const result = validateContentForPlatforms(text, ['twitter', 'linkedin']);
      expect(result.valid).toBe(false);
      expect(result.violations).toHaveLength(1);
      expect(result.violations[0]?.platform).toBe('twitter');
    });
  });

  describe('createPostSchema', () => {
    it('allows creating a draft without target accounts or scheduledAt', () => {
      const parsed = createPostSchema.parse({
        content: '  Draft post content  ',
      });
      expect(parsed.content).toBe('Draft post content');
      expect(parsed.status).toBe('draft');
      expect(parsed.targetAccountIds).toEqual([]);
      expect(parsed.mediaUrls).toEqual([]);
    });

    it('deduplicates targetAccountIds', () => {
      const parsed = createPostSchema.parse({
        content: 'Hello world',
        targetAccountIds: [VALID_ACCOUNT_ID, VALID_ACCOUNT_ID],
      });
      expect(parsed.targetAccountIds).toEqual([VALID_ACCOUNT_ID]);
    });

    it('rejects empty content and content above global max', () => {
      expect(() => createPostSchema.parse({ content: '   ' })).toThrow();
      expect(() =>
        createPostSchema.parse({ content: 'x'.repeat(3001) })
      ).toThrow();
    });

    it('requires future scheduledAt and targetAccountIds when scheduling', () => {
      const futureIso = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      const pastIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();

      expect(() =>
        createPostSchema.parse({
          content: 'Scheduled post',
          status: 'scheduled',
        })
      ).toThrow();

      expect(() =>
        createPostSchema.parse({
          content: 'Scheduled post',
          status: 'scheduled',
          scheduledAt: pastIso,
          targetAccountIds: [VALID_ACCOUNT_ID],
        })
      ).toThrow();

      expect(() =>
        createPostSchema.parse({
          content: 'Scheduled post',
          status: 'scheduled',
          scheduledAt: futureIso,
          targetAccountIds: [],
        })
      ).toThrow();

      const valid = createPostSchema.parse({
        content: 'Scheduled post',
        status: 'scheduled',
        scheduledAt: futureIso,
        targetAccountIds: [VALID_ACCOUNT_ID],
      });
      expect(valid.status).toBe('scheduled');
    });

    it('rejects unsupported statuses and unknown fields', () => {
      expect(() =>
        createPostSchema.parse({
          content: 'Hello',
          status: 'published',
        })
      ).toThrow();

      expect(() =>
        createPostSchema.parse({
          content: 'Hello',
          userId: 'spoofed_user',
        })
      ).toThrow();
    });
  });

  describe('updatePostSchema', () => {
    it('rejects empty update payloads and accepts valid partial updates', () => {
      expect(() => updatePostSchema.parse({})).toThrow();
      expect(
        updatePostSchema.parse({ content: 'Updated draft' })
      ).toEqual({ content: 'Updated draft' });
    });
  });

  describe('listPostsQuerySchema & postIdSchema', () => {
    it('applies defaults and validates pagination, platform, and sort', () => {
      const defaults = listPostsQuerySchema.parse({});
      expect(defaults).toEqual({
        limit: 20,
        offset: 0,
        sort: '-createdAt',
      });

      const filtered = listPostsQuerySchema.parse({
        status: 'draft',
        platform: 'twitter',
        limit: '10',
        offset: '20',
        sort: 'scheduledAt',
      });
      expect(filtered).toEqual({
        status: 'draft',
        platform: 'twitter',
        limit: 10,
        offset: 20,
        sort: 'scheduledAt',
      });

      expect(() => listPostsQuerySchema.parse({ limit: 500 })).toThrow();
      expect(() => listPostsQuerySchema.parse({ sort: 'dropTable' })).toThrow();
      expect(() => postIdSchema.parse('not-a-uuid')).toThrow();
    });
  });
});
