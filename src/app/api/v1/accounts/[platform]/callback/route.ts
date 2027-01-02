import { NextRequest, NextResponse } from 'next/server';
import { AppError } from '@/lib/api/response';
import { syncAuthenticatedUser } from '@/lib/auth/sync-user';
import { getOAuthProvider } from '@/lib/oauth/registry';
import {
  OAUTH_COOKIE_NAME,
  validateOAuthState,
  verifyOAuthCookie,
} from '@/lib/oauth/state';
import { accountService } from '@/lib/services/account.service';
import { oauthPlatformSchema } from '@/lib/validators/account.validator';

interface RouteContext {
  params: Promise<{ platform: string }>;
}

function redirectToAccounts(
  req: NextRequest,
  params: Record<string, string>
): NextResponse {
  const url = new URL('/accounts', req.nextUrl.origin);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  const response = NextResponse.redirect(url);
  response.cookies.delete({
    name: OAUTH_COOKIE_NAME,
    path: '/api/v1/accounts',
  });
  return response;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const { platform: rawPlatform } = await context.params;
  const parsedPlatform = oauthPlatformSchema.safeParse(rawPlatform);
  if (!parsedPlatform.success) {
    return redirectToAccounts(req, { error: 'unsupported_platform' });
  }
  const platform = parsedPlatform.data;

  try {
    const user = await syncAuthenticatedUser();

    const oauthError = req.nextUrl.searchParams.get('error');
    if (oauthError) {
      return redirectToAccounts(req, {
        error: oauthError === 'access_denied' ? 'cancelled' : 'provider_error',
        platform,
      });
    }

    const code = req.nextUrl.searchParams.get('code');
    const state = req.nextUrl.searchParams.get('state');
    const cookieValue = req.cookies.get(OAUTH_COOKIE_NAME)?.value;

    if (!code || !state || !cookieValue) {
      return redirectToAccounts(req, {
        error: 'invalid_callback',
        platform,
      });
    }

    const sealed = verifyOAuthCookie(cookieValue);
    if (
      !validateOAuthState(sealed.state, state) ||
      sealed.userId !== user.id ||
      sealed.platform !== platform
    ) {
      return redirectToAccounts(req, {
        error: 'invalid_state',
        platform,
      });
    }

    const provider = getOAuthProvider(platform);
    const tokenResult = await provider.exchangeCode({
      code,
      codeVerifier: sealed.codeVerifier,
    });
    const profile = await provider.fetchProfile(tokenResult.accessToken);

    await accountService.connectAccount(
      user.id,
      {
        platform,
        platformUserId: profile.platformUserId,
        platformUsername: profile.platformUsername,
        platformName: profile.platformName,
        platformAvatarUrl: profile.platformAvatarUrl,
        accessToken: tokenResult.accessToken,
        refreshToken: tokenResult.refreshToken ?? null,
        tokenExpiresAt: tokenResult.expiresAt ?? null,
        scope: tokenResult.scope ?? null,
      },
      user.id
    );

    return redirectToAccounts(req, {
      status: 'connected',
      platform,
    });
  } catch (error) {
    if (error instanceof AppError && error.code === 'UNAUTHENTICATED') {
      const signInUrl = new URL('/sign-in', req.nextUrl.origin);
      return NextResponse.redirect(signInUrl);
    }
    return redirectToAccounts(req, {
      error: 'connection_failed',
      platform,
    });
  }
}
