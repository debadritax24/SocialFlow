export const SUPPORTED_PLATFORMS = ['twitter', 'linkedin'] as const;
export type SupportedPlatform = (typeof SUPPORTED_PLATFORMS)[number];

export interface PlatformRule {
  id: SupportedPlatform;
  label: string;
  maxContentLength: number;
  maxMediaItems: number;
}

export const PLATFORM_CONFIG: Record<SupportedPlatform, PlatformRule> = {
  twitter: {
    id: 'twitter',
    label: 'X (Twitter)',
    maxContentLength: 280,
    maxMediaItems: 4,
  },
  linkedin: {
    id: 'linkedin',
    label: 'LinkedIn',
    maxContentLength: 3000,
    maxMediaItems: 4,
  },
};

export const POST_STATUSES = [
  'draft',
  'scheduled',
  'publishing',
  'published',
  'failed',
  'cancelled',
] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export const CREATABLE_POST_STATUSES = ['draft', 'scheduled'] as const;
export type CreatablePostStatus = (typeof CREATABLE_POST_STATUSES)[number];

export const EDITABLE_POST_STATUSES: ReadonlyArray<PostStatus> = [
  'draft',
  'scheduled',
  'failed',
];

export const GLOBAL_MAX_CONTENT_LENGTH = Math.max(
  ...Object.values(PLATFORM_CONFIG).map((rule) => rule.maxContentLength)
);

export const GLOBAL_MAX_MEDIA_ITEMS = Math.max(
  ...Object.values(PLATFORM_CONFIG).map((rule) => rule.maxMediaItems)
);

export function isSupportedPlatform(value: string): value is SupportedPlatform {
  return (SUPPORTED_PLATFORMS as readonly string[]).includes(value);
}

export function getPlatformLabel(platform: string): string {
  if (isSupportedPlatform(platform)) {
    return PLATFORM_CONFIG[platform].label;
  }
  return platform;
}

export function getStrictestCharacterLimit(platforms: string[]): number {
  const limits = platforms
    .filter(isSupportedPlatform)
    .map((platform) => PLATFORM_CONFIG[platform].maxContentLength);

  if (limits.length === 0) {
    return GLOBAL_MAX_CONTENT_LENGTH;
  }

  return Math.min(...limits);
}

export interface PlatformContentValidationResult {
  valid: boolean;
  violations: Array<{
    platform: SupportedPlatform;
    label: string;
    maxLength: number;
    actualLength: number;
  }>;
}

export function validateContentForPlatforms(
  content: string,
  platforms: string[]
): PlatformContentValidationResult {
  const actualLength = content.length;
  const uniquePlatforms = Array.from(
    new Set(platforms.filter(isSupportedPlatform))
  );

  const violations = uniquePlatforms
    .map((platform) => PLATFORM_CONFIG[platform])
    .filter((rule) => actualLength > rule.maxContentLength)
    .map((rule) => ({
      platform: rule.id,
      label: rule.label,
      maxLength: rule.maxContentLength,
      actualLength,
    }));

  return {
    valid: violations.length === 0,
    violations,
  };
}
