import { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  apiError,
  apiSuccess,
  AppError,
  handleApiError,
} from '@/lib/api/response';
import { syncAuthenticatedUser } from '@/lib/auth/sync-user';
import { apiRateLimit } from '@/lib/rate-limit';
import { schedulingService } from '@/lib/services/scheduling.service';
import { postIdSchema } from '@/lib/validators/post.validator';

const scheduleBodySchema = z
  .object({
    scheduledAt: z
      .string()
      .datetime({ message: 'scheduledAt must be a valid ISO 8601 datetime' }),
  })
  .strict();

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const user = await syncAuthenticatedUser();

    if (apiRateLimit) {
      const limit = await apiRateLimit.limit(`schedule:${user.id}`);
      if (!limit.success) {
        throw new AppError(
          'RATE_LIMIT_EXCEEDED',
          'Too many scheduling requests. Please try again shortly.'
        );
      }
    }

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

    const parsedBody = scheduleBodySchema.safeParse(body);
    if (!parsedBody.success) {
      return apiError(
        'VALIDATION_ERROR',
        'Invalid schedule payload',
        parsedBody.error.flatten().fieldErrors
      );
    }

    const scheduled = await schedulingService.schedulePost(
      parsedId.data,
      user.id,
      parsedBody.data.scheduledAt,
      user.id
    );

    return apiSuccess(scheduled, {
      message: 'Post scheduled successfully',
    });
  } catch (error) {
    return handleApiError(error);
  }
}
