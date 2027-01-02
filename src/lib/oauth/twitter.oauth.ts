import { AppError } from '@/lib/api/response';
import type {
  OAuthProfileResult,
  OAuthProvider,
  OAuthTokenResult,
} from '@/lib/oauth/types';

const TWITTER_AUTH_URL = 'https://twitter.com/i/oauth2/authorize';
const TWITTER_TOKEN_URL = 'https://api.twitter.com/2/oauth2/token';
const TWITTER_USER_URL =
  'https://api.twitter.com/2/users/me?user.fields=profile_image_url,name,username';

const DEFAULT_SCOPES = [
  'tweet.read',
  'tweet.write',
  'users.read',
  'offline.access',
];

export interface TwitterOAuthConfig {
  clientId?: string;
  clientSecret?: string;
  redirectUri?: string;
}

export class TwitterOAuthProvider implements OAuthProvider {
  public readonly platform = 'twitter' as const;
  public readonly usesPkce = true;
  public readonly supportsRefresh = true;
  public readonly defaultScopes = DEFAULT_SCOPES;

  private readonly clientId?: string;
  private readonly clientSecret?: string;
  private readonly redirectUri?: string;

  constructor(config: TwitterOAuthConfig = {}) {
    this.clientId = config.clientId ?? process.env.TWITTER_CLIENT_ID;
    this.clientSecret =
      config.clientSecret ?? process.env.TWITTER_CLIENT_SECRET;
    this.redirectUri =
      config.redirectUri ??
      process.env.TWITTER_REDIRECT_URI ??
      (process.env.NEXT_PUBLIC_APP_URL
        ? `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/accounts/twitter/callback`
        : undefined);
  }

  isConfigured(): boolean {
    return Boolean(this.clientId && this.clientSecret && this.redirectUri);
  }

  private assertConfigured() {
    if (!this.isConfigured()) {
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'X (Twitter) OAuth is not configured on the server.'
      );
    }
  }

  private getBasicAuthHeader(): string {
    const credentials = `${this.clientId}:${this.clientSecret}`;
    return `Basic ${Buffer.from(credentials).toString('base64')}`;
  }

  buildAuthorizationUrl(params: {
    state: string;
    codeChallenge?: string;
  }): string {
    this.assertConfigured();
    if (!params.codeChallenge) {
      throw new AppError(
        'INTERNAL_ERROR',
        'PKCE code challenge is required for X OAuth.'
      );
    }

    const url = new URL(TWITTER_AUTH_URL);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', this.clientId!);
    url.searchParams.set('redirect_uri', this.redirectUri!);
    url.searchParams.set('scope', this.defaultScopes.join(' '));
    url.searchParams.set('state', params.state);
    url.searchParams.set('code_challenge', params.codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');
    return url.toString();
  }

  async exchangeCode(params: {
    code: string;
    codeVerifier?: string;
  }): Promise<OAuthTokenResult> {
    this.assertConfigured();
    if (!params.codeVerifier) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Missing PKCE code verifier for X OAuth callback.'
      );
    }

    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code: params.code,
      redirect_uri: this.redirectUri!,
      code_verifier: params.codeVerifier,
    });

    const response = await fetch(TWITTER_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: this.getBasicAuthHeader(),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    if (!response.ok) {
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'Failed to exchange authorization code with X.'
      );
    }

    const data = (await response.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
    };

    if (!data.access_token) {
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'X did not return a valid access token.'
      );
    }

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresAt:
        typeof data.expires_in === 'number'
          ? new Date(Date.now() + data.expires_in * 1000)
          : null,
      scope: data.scope ?? null,
    };
  }

  async fetchProfile(accessToken: string): Promise<OAuthProfileResult> {
    const response = await fetch(TWITTER_USER_URL, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'Failed to load X account profile.'
      );
    }

    const payload = (await response.json()) as {
      data?: {
        id?: string;
        username?: string;
        name?: string;
        profile_image_url?: string;
      };
    };

    if (!payload.data?.id) {
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'X returned an incomplete user profile.'
      );
    }

    return {
      platformUserId: payload.data.id,
      platformUsername: payload.data.username ?? null,
      platformName: payload.data.name ?? null,
      platformAvatarUrl: payload.data.profile_image_url ?? null,
    };
  }

  async refreshAccessToken(refreshToken: string): Promise<OAuthTokenResult> {
    this.assertConfigured();

    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });

    const response = await fetch(TWITTER_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: this.getBasicAuthHeader(),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    if (!response.ok) {
      throw new AppError(
        'UNAUTHORIZED',
        'X authorization expired or was revoked. Please reconnect your account.'
      );
    }

    const data = (await response.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
    };

    if (!data.access_token) {
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'X did not return a refreshed access token.'
      );
    }

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? refreshToken,
      expiresAt:
        typeof data.expires_in === 'number'
          ? new Date(Date.now() + data.expires_in * 1000)
          : null,
      scope: data.scope ?? null,
    };
  }
}
