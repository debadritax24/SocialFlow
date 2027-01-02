import { NextRequest, NextResponse } from 'next/server';
import { apiError, AppError, handleApiError } from '@/lib/api/response';
import { syncAuthenticatedUser } from '@/lib/auth/sync-user';
import { getOAuthProvider } from '@/lib/oauth/registry';
import {
  generateOAuthState,
  generatePkcePair,
  OAUTH_COOKIE_NAME,
  OAUTH_STATE_TTL_MS,
  sealOAuthCookie,
} from '@/lib/oauth/state';
import { oauthPlatformSchema } from '@/lib/validators/account.validator';

interface RouteContext {
  params: Promise<{ platform: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const user = await syncAuthenticatedUser();

    const { platform: rawPlatform } = await context.params;
    const parsedPlatform = oauthPlatformSchema.safeParse(rawPlatform);
    if (!parsedPlatform.success) {
      return apiError(
        'VALIDATION_ERROR',
        'Unsupported OAuth platform. Supported platforms: twitter, linkedin'
      );
    }

    const platform = parsedPlatform.data;
    const provider = getOAuthProvider(platform);

    if (!provider.isConfigured()) {
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        `${platform} OAuth is not configured on the server yet.`
      );
    }

    const state = generateOAuthState();
    const pkce = provider.usesPkce ? generatePkcePair() : undefined;

    const sealedCookie = sealOAuthCookie({
      state,
      userId: user.id,
      platform,
      codeVerifier: pkce?.codeVerifier,
      createdAt: Date.now(),
    });

    const authorizationUrl = provider.buildAuthorizationUrl({
      state,
      codeChallenge: pkce?.codeChallenge,
    });

    if (req.nextUrl.searchParams.get('format') === 'json') {
      const jsonResponse = NextResponse.json({
        success: true,
        data: { authorizationUrl },
      });
      jsonResponse.cookies.set(OAUTH_COOKIE_NAME, sealedCookie, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/api/v1/accounts',
        maxAge: Math.floor(OAUTH_STATE_TTL_MS / 1000),
      });
      return jsonResponse;
    }

    const response = NextResponse.redirect(authorizationUrl);
    response.cookies.set(OAUTH_COOKIE_NAME, sealedCookie, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/api/v1/accounts',
      maxAge: Math.floor(OAUTH_STATE_TTL_MS / 1000),
    });
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
