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

async function checkRateLimit(userId: string) {
  if (!apiRateLimit) return;
  const result = await apiRateLimit.limit(`accounts:${userId}`);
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
    const parsedId = accountIdSchema.safeParse(id);
    if (!parsedId.success) {
      return apiError('VALIDATION_ERROR', 'Invalid account ID format');
    }

    const account = await accountService.getAccountById(
      parsedId.data,
      user.id,
      user.id
    );
    return apiSuccess(account);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const user = await syncAuthenticatedUser();
    await checkRateLimit(user.id);

    const { id } = await context.params;
    const parsedId = accountIdSchema.safeParse(id);
    if (!parsedId.success) {
      return apiError('VALIDATION_ERROR', 'Invalid account ID format');
    }

    await accountService.disconnectAccount(parsedId.data, user.id, user.id);
    return apiSuccess(
      { disconnected: true },
      { message: 'Account disconnected successfully' }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
