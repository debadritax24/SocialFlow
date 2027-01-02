import type { SupportedPlatform } from '@/lib/config/platforms';
import type { SocialMediaAdapter } from '@/lib/adapters/base.adapter';
import { LinkedInAdapter } from '@/lib/adapters/linkedin/publisher';
import { TwitterAdapter } from '@/lib/adapters/twitter/publisher';

export function getPublishingAdapter(
  platform: SupportedPlatform
): SocialMediaAdapter {
  switch (platform) {
    case 'twitter':
      return new TwitterAdapter();
    case 'linkedin':
      return new LinkedInAdapter();
  }
}
