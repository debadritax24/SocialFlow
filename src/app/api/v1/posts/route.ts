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
  createPostSchema,
  listPostsQuerySchema,
} from '@/lib/validators/post.validator';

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

export async function GET(req: NextRequest) {
  try {
    const user = await syncAuthenticatedUser();
    await checkRateLimit(user.id);

    const searchParams = req.nextUrl.searchParams;
    const rawQuery = {
      status: searchParams.get('status') ?? undefined,
      platform: searchParams.get('platform') ?? undefined,
      limit: searchParams.get('limit') ?? undefined,
      offset: searchParams.get('offset') ?? undefined,
      sort: searchParams.get('sort') ?? undefined,
    };

    const parsed = listPostsQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      return apiError(
        'VALIDATION_ERROR',
        'Invalid query parameters',
        parsed.error.flatten().fieldErrors
      );
    }

    const result = await postService.listPosts(user.id, parsed.data, user.id);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await syncAuthenticatedUser();
    await checkRateLimit(user.id);

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError('VALIDATION_ERROR', 'Request body must be valid JSON');
    }

    const parsed = createPostSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        'VALIDATION_ERROR',
        'Invalid post payload',
        parsed.error.flatten().fieldErrors
      );
    }

    const post = await postService.createPost(user.id, parsed.data, user.id);
    return apiSuccess(post, {
      status: 201,
      message: 'Post created successfully',
    });
  } catch (error) {
    return handleApiError(error);
  }
}
