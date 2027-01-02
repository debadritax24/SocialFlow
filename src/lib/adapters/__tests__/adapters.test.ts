import { afterEach, describe, expect, it, vi } from 'vitest';
import { LinkedInAdapter } from '../linkedin/publisher';
import { TwitterAdapter } from '../twitter/publisher';

describe('Social media publishing adapters', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates X and LinkedIn character limits', () => {
    const twitter = new TwitterAdapter();
    const linkedin = new LinkedInAdapter();

    expect(twitter.getCharacterLimit()).toBe(280);
    expect(twitter.validateContent('').valid).toBe(false);
    expect(twitter.validateContent('a'.repeat(281)).valid).toBe(false);
    expect(twitter.validateContent('Hello X!').valid).toBe(true);

    expect(linkedin.getCharacterLimit()).toBe(3000);
    expect(linkedin.validateContent('a'.repeat(3001)).valid).toBe(false);
    expect(linkedin.validateContent('Hello LinkedIn!').valid).toBe(true);
  });

  it('publishes to X and classifies 429 as retryable and 401 as permanent', async () => {
    const twitter = new TwitterAdapter();

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ data: { id: 'tweet_123' } }), {
        status: 201,
      })
    );
    const result = await twitter.publish({
      content: 'Launch day!',
      accessToken: 'tok_x',
      platformUserId: '1',
      platformUsername: 'socialflow',
    });
    expect(result).toEqual({
      externalPostId: 'tweet_123',
      externalPostUrl: 'https://x.com/socialflow/status/tweet_123',
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('rate limited', { status: 429 })
    );
    await expect(
      twitter.publish({
        content: 'Retry me',
        accessToken: 'tok_x',
        platformUserId: '1',
      })
    ).rejects.toMatchObject({
      retryable: true,
      httpStatusCode: 429,
      errorCode: 'RATE_LIMIT_EXCEEDED',
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('unauthorized', { status: 401 })
    );
    await expect(
      twitter.publish({
        content: 'Auth fail',
        accessToken: 'tok_x',
        platformUserId: '1',
      })
    ).rejects.toMatchObject({
      retryable: false,
      httpStatusCode: 401,
      errorCode: 'AUTH_EXPIRED',
    });
  });

  it('publishes to LinkedIn using x-restli-id header', async () => {
    const linkedin = new LinkedInAdapter();

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(null, {
        status: 201,
        headers: { 'x-restli-id': 'urn:li:share:999' },
      })
    );

    const result = await linkedin.publish({
      content: 'Hello LinkedIn network!',
      accessToken: 'tok_li',
      platformUserId: 'person_abc',
    });
    expect(result).toEqual({
      externalPostId: 'urn:li:share:999',
      externalPostUrl: 'https://www.linkedin.com/feed/update/urn:li:share:999/',
    });
  });
});
