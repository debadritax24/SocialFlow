import { NextRequest } from 'next/server';
import {
  apiError,
  apiSuccess,
  AppError,
  handleApiError,
} from '@/lib/api/response';
import { syncAuthenticatedUser } from '@/lib/auth/sync-user';
import { publishRateLimit } from '@/lib/rate-limit';
import { postService } from '@/lib/services/post.service';
import { schedulingService } from '@/lib/services/scheduling.service';
import { postIdSchema } from '@/lib/validators/post.validator';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_req: NextRequest, context: RouteContext) {
  try {
    const user = await syncAuthenticatedUser();

    if (publishRateLimit) {
      const limit = await publishRateLimit.limit(`publish:${user.id}`);
      if (!limit.success) {
        throw new AppError(
          'RATE_LIMIT_EXCEEDED',
          'Publishing rate limit exceeded. Please try again later.'
        );
      }
    }

    const { id } = await context.params;
    const parsedId = postIdSchema.safeParse(id);
    if (!parsedId.success) {
      return apiError('VALIDATION_ERROR', 'Invalid post ID format');
    }

    const post = await postService.getPostById(parsedId.data, user.id, user.id);
    if (post.status === 'published') {
      throw new AppError('CONFLICT', 'Post has already been published');
    }
    if (post.targets.length === 0) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Select at least one connected target account before publishing'
      );
    }

    await schedulingService.triggerPublishing(post.id);

    return apiSuccess(
      { postId: post.id, queued: true },
      { status: 202, message: 'Post queued for publishing' }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
