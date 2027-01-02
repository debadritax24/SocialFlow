import { NextRequest } from 'next/server';
import {
  apiError,
  apiSuccess,
  AppError,
  handleApiError,
} from '@/lib/api/response';
import { syncAuthenticatedUser } from '@/lib/auth/sync-user';
import { apiRateLimit } from '@/lib/rate-limit';
import { accountService } from '@/lib/services/account.service';
import { accountIdSchema } from '@/lib/validators/account.validator';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_req: NextRequest, context: RouteContext) {
  try {
    const user = await syncAuthenticatedUser();

    if (apiRateLimit) {
      const limitResult = await apiRateLimit.limit(`accounts-refresh:${user.id}`);
      if (!limitResult.success) {
        throw new AppError(
          'RATE_LIMIT_EXCEEDED',
          'Too many refresh attempts. Please try again shortly.'
        );
      }
    }

    const { id } = await context.params;
    const parsedId = accountIdSchema.safeParse(id);
    if (!parsedId.success) {
      return apiError('VALIDATION_ERROR', 'Invalid account ID format');
    }

    const updated = await accountService.refreshAccountToken(
      parsedId.data,
      user.id,
      user.id
    );
    return apiSuccess(updated, {
      message: 'Account credentials refreshed successfully',
    });
  } catch (error) {
    return handleApiError(error);
  }
}
