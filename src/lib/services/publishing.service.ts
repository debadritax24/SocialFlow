import type { PrismaClient } from '@prisma/client';
import { PublishingError, type SocialMediaAdapter } from '@/lib/adapters/base.adapter';
import { getPublishingAdapter } from '@/lib/adapters/registry';
import { AppError } from '@/lib/api/response';
import {
  isSupportedPlatform,
  type SupportedPlatform,
} from '@/lib/config/platforms';
import { decryptToken } from '@/lib/crypto/encryption';
import { prisma } from '@/lib/db/prisma';
import { accountService } from '@/lib/services/account.service';

export interface PublishPostSummary {
  postId: string;
  finalStatus: 'published' | 'failed' | 'publishing';
  publishedCount: number;
  failedCount: number;
  skippedCount: number;
}

export type TokenRefresher = (
  accountId: string,
  userId: string
) => Promise<void>;

export class PublishingService {
  constructor(
    private readonly db: PrismaClient = prisma,
    private readonly adapterFactory: (
      platform: SupportedPlatform
    ) => SocialMediaAdapter = getPublishingAdapter,
    private readonly refreshToken: TokenRefresher = async (accountId, userId) => {
      await accountService.refreshAccountToken(accountId, userId, userId);
    },
    private readonly encryptionKeyHex?: string
  ) {}

  async publishPost(postId: string): Promise<PublishPostSummary> {
    const post = await this.db.post.findUnique({
      where: { id: postId },
      select: {
        id: true,
        userId: true,
        content: true,
        status: true,
        postTargets: {
          select: {
            id: true,
            platformStatus: true,
            socialAccount: {
              select: {
                id: true,
                userId: true,
                platform: true,
                platformUserId: true,
                platformUsername: true,
                isActive: true,
                tokenExpiresAt: true,
                accessTokenEncrypted: true,
                refreshTokenEncrypted: true,
              },
            },
            publishingAttempts: {
              select: { id: true },
            },
          },
        },
      },
    });

    if (!post) {
      throw new AppError('NOT_FOUND', 'Post not found');
    }

    if (post.postTargets.length === 0) {
      await this.db.post.update({
        where: { id: post.id },
        data: { status: 'failed' },
      });
      throw new AppError(
        'VALIDATION_ERROR',
        'Cannot publish a post without any target social accounts'
      );
    }

    const alreadyPublished = post.postTargets.filter(
      (target) => target.platformStatus === 'published'
    );
    if (alreadyPublished.length === post.postTargets.length) {
      return {
        postId: post.id,
        finalStatus: 'published',
        publishedCount: alreadyPublished.length,
        failedCount: 0,
        skippedCount: alreadyPublished.length,
      };
    }

    await this.db.post.update({
      where: { id: post.id },
      data: { status: 'publishing' },
    });

    let publishedCount = alreadyPublished.length;
    let failedCount = 0;
    const skippedCount = alreadyPublished.length;
    let sawRetryableFailure = false;
    let lastRetryableError: PublishingError | null = null;

    for (const target of post.postTargets) {
      if (target.platformStatus === 'published') {
        continue;
      }

      const attemptNumber = target.publishingAttempts.length + 1;
      const account = target.socialAccount;

      if (!account.isActive || !isSupportedPlatform(account.platform)) {
        failedCount += 1;
        await this.recordFailure({
          postTargetId: target.id,
          attemptNumber,
          retryable: false,
          errorCode: account.isActive ? 'UNSUPPORTED_PLATFORM' : 'ACCOUNT_DISCONNECTED',
          errorMessage: account.isActive
            ? 'Unsupported social platform.'
            : 'Target social account is disconnected.',
        });
        continue;
      }

      let accessTokenEncrypted = account.accessTokenEncrypted;
      const isExpired =
        account.tokenExpiresAt !== null &&
        account.tokenExpiresAt.getTime() <= Date.now();

      if (isExpired && account.refreshTokenEncrypted) {
        try {
          await this.refreshToken(account.id, post.userId);
          const refreshedRow = await this.db.socialAccount.findUnique({
            where: { id: account.id },
            select: { accessTokenEncrypted: true },
          });
          if (refreshedRow) {
            accessTokenEncrypted = refreshedRow.accessTokenEncrypted;
          }
        } catch {
          failedCount += 1;
          await this.recordFailure({
            postTargetId: target.id,
            attemptNumber,
            retryable: false,
            errorCode: 'TOKEN_REFRESH_FAILED',
            errorMessage: 'Access token expired and automatic refresh failed. Please reconnect the account.',
          });
          continue;
        }
      }

      try {
        const accessToken = decryptToken(
          accessTokenEncrypted,
          this.encryptionKeyHex
        );
        const adapter = this.adapterFactory(account.platform);
        const result = await adapter.publish({
          content: post.content,
          accessToken,
          platformUserId: account.platformUserId,
          platformUsername: account.platformUsername,
        });

        await this.db.publishingAttempt.create({
          data: {
            postTargetId: target.id,
            attemptNumber,
            status: 'success',
            httpStatusCode: 201,
          },
        });

        await this.db.postTarget.update({
          where: { id: target.id },
          data: {
            platformStatus: 'published',
            externalPostId: result.externalPostId,
            externalPostUrl: result.externalPostUrl,
            errorMessage: null,
            publishedAt: new Date(),
          },
        });
        publishedCount += 1;
      } catch (error) {
        const isPubErr = error instanceof PublishingError;
        const retryable = isPubErr ? error.retryable : true;
        const errorCode = isPubErr ? error.errorCode : 'PUBLISH_ERROR';
        const errorMessage = isPubErr
          ? error.message
          : 'Unexpected error while publishing to social platform.';
        const httpStatusCode = isPubErr ? error.httpStatusCode : undefined;

        await this.recordFailure({
          postTargetId: target.id,
          attemptNumber,
          retryable,
          httpStatusCode,
          errorCode,
          errorMessage,
        });

        failedCount += 1;
        if (retryable) {
          sawRetryableFailure = true;
          lastRetryableError = isPubErr
            ? error
            : new PublishingError(errorMessage, { retryable: true });
        }
      }
    }

    const finalStatus: 'published' | 'failed' | 'publishing' =
      publishedCount === post.postTargets.length
        ? 'published'
        : sawRetryableFailure
          ? 'publishing'
          : 'failed';

    await this.db.post.update({
      where: { id: post.id },
      data: {
        status: finalStatus,
        ...(finalStatus === 'published' ? { publishedAt: new Date() } : {}),
      },
    });

    if (sawRetryableFailure && lastRetryableError) {
      throw lastRetryableError;
    }

    return {
      postId: post.id,
      finalStatus,
      publishedCount,
      failedCount,
      skippedCount,
    };
  }

  private async recordFailure(params: {
    postTargetId: string;
    attemptNumber: number;
    retryable: boolean;
    httpStatusCode?: number;
    errorCode?: string;
    errorMessage: string;
  }) {
    await this.db.publishingAttempt.create({
      data: {
        postTargetId: params.postTargetId,
        attemptNumber: params.attemptNumber,
        status: params.retryable ? 'failed_retryable' : 'failed_permanent',
        httpStatusCode: params.httpStatusCode ?? null,
        errorCode: params.errorCode ?? null,
        errorMessage: params.errorMessage,
      },
    });

    await this.db.postTarget.update({
      where: { id: params.postTargetId },
      data: {
        platformStatus: 'failed',
        errorMessage: params.errorMessage,
      },
    });
  }
}

export const publishingService = new PublishingService();
