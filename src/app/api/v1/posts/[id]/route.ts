import { NextRequest } from 'next/server';
import {
  apiError,
  apiSuccess,
  AppError,
  handleApiError,
} from '@/lib/api/response';
import { syncAuthenticatedUser } from '@/lib/auth/sync-user';
import { apiRateLimit } from '@/lib/rate-limit';
import { postService } from '@/lib/services/post.service';
import {
  postIdSchema,
  updatePostSchema,
} from '@/lib/validators/post.validator';

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function checkRateLimit(userId: string) {
  if (!apiRateLimit) return;
  const result = await apiRateLimit.limit(`posts:${userId}`);
  if (!result.success) {
    throw new AppError(
      'RATE_LIMIT_EXCEEDED',
      'Too many requests. Please try again shortly.'
    );
  }
}

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const user = await syncAuthenticatedUser();
    await checkRateLimit(user.id);

    const { id } = await context.params;
    const parsedId = postIdSchema.safeParse(id);
    if (!parsedId.success) {
      return apiError('VALIDATION_ERROR', 'Invalid post ID format');
    }

    const post = await postService.getPostById(parsedId.data, user.id, user.id);
    return apiSuccess(post);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const user = await syncAuthenticatedUser();
    await checkRateLimit(user.id);

    const { id } = await context.params;
    const parsedId = postIdSchema.safeParse(id);
    if (!parsedId.success) {
      return apiError('VALIDATION_ERROR', 'Invalid post ID format');
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError('VALIDATION_ERROR', 'Request body must be valid JSON');
    }

    const parsedBody = updatePostSchema.safeParse(body);
    if (!parsedBody.success) {
      return apiError(
        'VALIDATION_ERROR',
        'Invalid post update payload',
        parsedBody.error.flatten().fieldErrors
      );
    }

    const updated = await postService.updatePost(
      parsedId.data,
      user.id,
      parsedBody.data,
      user.id
    );
    return apiSuccess(updated, {
      message: 'Post updated successfully',
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const user = await syncAuthenticatedUser();
    await checkRateLimit(user.id);

    const { id } = await context.params;
    const parsedId = postIdSchema.safeParse(id);
    if (!parsedId.success) {
      return apiError('VALIDATION_ERROR', 'Invalid post ID format');
    }

    await postService.deletePost(parsedId.data, user.id, user.id);
    return apiSuccess({ deleted: true }, { message: 'Post deleted successfully' });
  } catch (error) {
    return handleApiError(error);
  }
}
