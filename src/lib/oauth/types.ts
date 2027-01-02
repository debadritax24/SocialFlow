import type { SupportedPlatform } from '@/lib/config/platforms';

export interface OAuthTokenResult {
  accessToken: string;
  refreshToken?: string | null;
  expiresAt?: Date | null;
  scope?: string | null;
}

export interface OAuthProfileResult {
  platformUserId: string;
  platformUsername: string | null;
  platformName: string | null;
  platformAvatarUrl: string | null;
}

export interface OAuthProvider {
  readonly platform: SupportedPlatform;
  readonly usesPkce: boolean;
  readonly supportsRefresh: boolean;
  readonly defaultScopes: string[];
  isConfigured(): boolean;
  buildAuthorizationUrl(params: {
    state: string;
    codeChallenge?: string;
  }): string;
  exchangeCode(params: {
    code: string;
    codeVerifier?: string;
  }): Promise<OAuthTokenResult>;
  fetchProfile(accessToken: string): Promise<OAuthProfileResult>;
  refreshAccessToken?(refreshToken: string): Promise<OAuthTokenResult>;
}
