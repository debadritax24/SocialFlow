import { PLATFORM_CONFIG } from '@/lib/config/platforms';
import {
  isRetryableHttpStatus,
  PublishingError,
  type AdapterValidationResult,
  type PublishParams,
  type PublishResult,
  type SocialMediaAdapter,
} from '@/lib/adapters/base.adapter';

const TWITTER_TWEETS_URL = 'https://api.twitter.com/2/tweets';

export class TwitterAdapter implements SocialMediaAdapter {
  public readonly platform = 'twitter' as const;

  getCharacterLimit(): number {
    return PLATFORM_CONFIG.twitter.maxContentLength;
  }

  validateContent(content: string): AdapterValidationResult {
    const trimmed = content.trim();
    if (!trimmed) {
      return { valid: false, message: 'Post content cannot be empty.' };
    }
    if (trimmed.length > this.getCharacterLimit()) {
      return {
        valid: false,
        message: `Post exceeds X character limit of ${this.getCharacterLimit()}.`,
      };
    }
    return { valid: true };
  }

  async publish(params: PublishParams): Promise<PublishResult> {
    const validation = this.validateContent(params.content);
    if (!validation.valid) {
      throw new PublishingError(validation.message ?? 'Invalid X content', {
        retryable: false,
        errorCode: 'INVALID_CONTENT',
      });
    }

    const response = await fetch(TWITTER_TWEETS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: params.content }),
    });

    if (!response.ok) {
      throw new PublishingError(
        `X publishing failed with HTTP ${response.status}`,
        {
          retryable: isRetryableHttpStatus(response.status),
          httpStatusCode: response.status,
          errorCode:
            response.status === 429
              ? 'RATE_LIMIT_EXCEEDED'
              : response.status === 401
                ? 'AUTH_EXPIRED'
                : 'PLATFORM_ERROR',
        }
      );
    }

    const payload = (await response.json()) as { data?: { id?: string } };
    const tweetId = payload.data?.id;
    if (!tweetId) {
      throw new PublishingError('X did not return a published tweet ID.', {
        retryable: true,
        httpStatusCode: response.status,
        errorCode: 'MALFORMED_RESPONSE',
      });
    }

    const externalPostUrl = params.platformUsername
      ? `https://x.com/${params.platformUsername}/status/${tweetId}`
      : null;

    return {
      externalPostId: tweetId,
      externalPostUrl,
    };
  }
}
