import type { SupportedPlatform } from '@/lib/config/platforms';
import { LinkedInOAuthProvider } from '@/lib/oauth/linkedin.oauth';
import { TwitterOAuthProvider } from '@/lib/oauth/twitter.oauth';
import type { OAuthProvider } from '@/lib/oauth/types';

export function getOAuthProvider(platform: SupportedPlatform): OAuthProvider {
  switch (platform) {
    case 'twitter':
      return new TwitterOAuthProvider();
    case 'linkedin':
      return new LinkedInOAuthProvider();
  }
}

export function getOAuthConfigurationStatus(): Record<
  SupportedPlatform,
  boolean
> {
  return {
    twitter: new TwitterOAuthProvider().isConfigured(),
    linkedin: new LinkedInOAuthProvider().isConfigured(),
  };
}
