import { NextRequest } from 'next/server';
import {
  apiError,
  apiSuccess,
  AppError,
  handleApiError,
} from '@/lib/api/response';
import { syncAuthenticatedUser } from '@/lib/auth/sync-user';
import { aiRateLimit } from '@/lib/rate-limit';
import { aiService } from '@/lib/services/ai.service';
import { generateContentSchema } from '@/lib/validators/ai.validator';

const MAX_BODY_BYTES = 16_384;

async function enforceAiRateLimit(userId: string) {
  if (!aiRateLimit) return;
  const result = await aiRateLimit.limit(`ai:${userId}`);
  if (!result.success) {
    throw new AppError(
      'RATE_LIMIT_EXCEEDED',
      'AI generation rate limit exceeded. Please try again later.'
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await syncAuthenticatedUser();
    await enforceAiRateLimit(user.id);

    const contentLength = Number(req.headers.get('content-length') ?? 0);
    if (contentLength > MAX_BODY_BYTES) {
      return apiError('VALIDATION_ERROR', 'Request payload is too large');
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError('VALIDATION_ERROR', 'Request body must be valid JSON');
    }

    const parsed = generateContentSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        'VALIDATION_ERROR',
        'Invalid AI generation payload',
        parsed.error.flatten().fieldErrors
      );
    }

    const result = await aiService.generateContent(
      user.id,
      parsed.data,
      user.id
    );
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
