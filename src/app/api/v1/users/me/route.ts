import { NextRequest } from 'next/server';
import { apiError, apiSuccess, AppError, handleApiError } from '@/lib/api/response';
import { syncAuthenticatedUser } from '@/lib/auth/sync-user';
import { apiRateLimit } from '@/lib/rate-limit';
import { userService } from '@/lib/services/user.service';
import { updateUserSchema } from '@/lib/validators/user.validator';

async function checkRateLimit(userId: string) {
  if (!apiRateLimit) return;
  const result = await apiRateLimit.limit(`users:${userId}`);
  if (!result.success) {
    throw new AppError(
      'RATE_LIMIT_EXCEEDED',
      'Too many requests. Please try again shortly.'
    );
  }
}

export async function GET() {
  try {
    const user = await syncAuthenticatedUser();
    await checkRateLimit(user.id);

    return apiSuccess(user);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const currentUser = await syncAuthenticatedUser();
    await checkRateLimit(currentUser.id);

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return apiError('VALIDATION_ERROR', 'Request body must be valid JSON');
    }

    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return apiError(
        'VALIDATION_ERROR',
        'Invalid profile update payload',
        parsed.error.flatten().fieldErrors
      );
    }

    const updatedUser = await userService.updateUserProfile(
      currentUser.id,
      parsed.data,
      currentUser.id
    );

    return apiSuccess(updatedUser, {
      message: 'Profile updated successfully',
    });
  } catch (error) {
    return handleApiError(error);
  }
}
