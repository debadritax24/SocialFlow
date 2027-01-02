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
import { listAccountsQuerySchema } from '@/lib/validators/account.validator';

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

export async function GET(req: NextRequest) {
  try {
    const user = await syncAuthenticatedUser();
    await checkRateLimit(user.id);

    const searchParams = req.nextUrl.searchParams;
    const parsed = listAccountsQuerySchema.safeParse({
      platform: searchParams.get('platform') ?? undefined,
      active: searchParams.get('active') ?? undefined,
    });

    if (!parsed.success) {
      return apiError(
        'VALIDATION_ERROR',
        'Invalid query parameters',
        parsed.error.flatten().fieldErrors
      );
    }

    const accounts = await accountService.listAccounts(
      user.id,
      parsed.data,
      user.id
    );
    return apiSuccess({ accounts });
  } catch (error) {
    return handleApiError(error);
  }
}
