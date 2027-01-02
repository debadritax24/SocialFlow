import { AppError } from '@/lib/api/response';
import type {
  OAuthProfileResult,
  OAuthProvider,
  OAuthTokenResult,
} from '@/lib/oauth/types';

const LINKEDIN_AUTH_URL = 'https://www.linkedin.com/oauth/v2/authorization';
const LINKEDIN_TOKEN_URL = 'https://www.linkedin.com/oauth/v2/accessToken';
const LINKEDIN_USERINFO_URL = 'https://api.linkedin.com/v2/userinfo';

const DEFAULT_SCOPES = ['openid', 'profile', 'email', 'w_member_social'];

export interface LinkedInOAuthConfig {
  clientId?: string;
  clientSecret?: string;
  redirectUri?: string;
}

export class LinkedInOAuthProvider implements OAuthProvider {
  public readonly platform = 'linkedin' as const;
  public readonly usesPkce = false;
  public readonly supportsRefresh = false;
  public readonly defaultScopes = DEFAULT_SCOPES;

  private readonly clientId?: string;
  private readonly clientSecret?: string;
  private readonly redirectUri?: string;

  constructor(config: LinkedInOAuthConfig = {}) {
    this.clientId = config.clientId ?? process.env.LINKEDIN_CLIENT_ID;
    this.clientSecret =
      config.clientSecret ?? process.env.LINKEDIN_CLIENT_SECRET;
    this.redirectUri =
      config.redirectUri ??
      process.env.LINKEDIN_REDIRECT_URI ??
      (process.env.NEXT_PUBLIC_APP_URL
        ? `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/accounts/linkedin/callback`
        : undefined);
  }

  isConfigured(): boolean {
    return Boolean(this.clientId && this.clientSecret && this.redirectUri);
  }

  private assertConfigured() {
    if (!this.isConfigured()) {
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'LinkedIn OAuth is not configured on the server.'
      );
    }
  }

  buildAuthorizationUrl(params: { state: string }): string {
    this.assertConfigured();

    const url = new URL(LINKEDIN_AUTH_URL);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', this.clientId!);
    url.searchParams.set('redirect_uri', this.redirectUri!);
    url.searchParams.set('scope', this.defaultScopes.join(' '));
    url.searchParams.set('state', params.state);
    return url.toString();
  }

  async exchangeCode(params: { code: string }): Promise<OAuthTokenResult> {
    this.assertConfigured();

    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code: params.code,
      redirect_uri: this.redirectUri!,
      client_id: this.clientId!,
      client_secret: this.clientSecret!,
    });

    const response = await fetch(LINKEDIN_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    if (!response.ok) {
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'Failed to exchange authorization code with LinkedIn.'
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
        'LinkedIn did not return a valid access token.'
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
    const response = await fetch(LINKEDIN_USERINFO_URL, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'Failed to load LinkedIn account profile.'
      );
    }

    const data = (await response.json()) as {
      sub?: string;
      name?: string;
      picture?: string;
    };

    if (!data.sub) {
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'LinkedIn returned an incomplete user profile.'
      );
    }

    return {
      platformUserId: data.sub,
      platformUsername: null,
      platformName: data.name ?? null,
      platformAvatarUrl: data.picture ?? null,
    };
  }
}
