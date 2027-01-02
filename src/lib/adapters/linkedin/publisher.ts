import { PLATFORM_CONFIG } from '@/lib/config/platforms';
import {
  isRetryableHttpStatus,
  PublishingError,
  type AdapterValidationResult,
  type PublishParams,
  type PublishResult,
  type SocialMediaAdapter,
} from '@/lib/adapters/base.adapter';

const LINKEDIN_UGC_POSTS_URL = 'https://api.linkedin.com/v2/ugcPosts';

export class LinkedInAdapter implements SocialMediaAdapter {
  public readonly platform = 'linkedin' as const;

  getCharacterLimit(): number {
    return PLATFORM_CONFIG.linkedin.maxContentLength;
  }

  validateContent(content: string): AdapterValidationResult {
    const trimmed = content.trim();
    if (!trimmed) {
      return { valid: false, message: 'Post content cannot be empty.' };
    }
    if (trimmed.length > this.getCharacterLimit()) {
      return {
        valid: false,
        message: `Post exceeds LinkedIn character limit of ${this.getCharacterLimit()}.`,
      };
    }
    return { valid: true };
  }

  async publish(params: PublishParams): Promise<PublishResult> {
    const validation = this.validateContent(params.content);
    if (!validation.valid) {
      throw new PublishingError(
        validation.message ?? 'Invalid LinkedIn content',
        {
          retryable: false,
          errorCode: 'INVALID_CONTENT',
        }
      );
    }

    const response = await fetch(LINKEDIN_UGC_POSTS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
      },
      body: JSON.stringify({
        author: `urn:li:person:${params.platformUserId}`,
        lifecycleState: 'PUBLISHED',
        specificContent: {
          'com.linkedin.ugc.ShareContent': {
            shareCommentary: {
              text: params.content,
            },
            shareMediaCategory: 'NONE',
          },
        },
        visibility: {
          'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
        },
      }),
    });

    if (!response.ok) {
      throw new PublishingError(
        `LinkedIn publishing failed with HTTP ${response.status}`,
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

    const restliId = response.headers.get('x-restli-id');
    const body = !restliId
      ? ((await response.json().catch(() => ({}))) as { id?: string })
      : {};
    const externalPostId = restliId ?? body.id;

    if (!externalPostId) {
      throw new PublishingError(
        'LinkedIn did not return a published post ID.',
        {
          retryable: true,
          httpStatusCode: response.status,
          errorCode: 'MALFORMED_RESPONSE',
        }
      );
    }

    return {
      externalPostId,
      externalPostUrl: `https://www.linkedin.com/feed/update/${externalPostId}/`,
    };
  }
}
