import { z } from 'zod';
import { SUPPORTED_PLATFORMS } from '@/lib/config/platforms';

export const accountIdSchema = z.string().uuid('Invalid account ID format');

export const oauthPlatformSchema = z.enum(SUPPORTED_PLATFORMS);

export const listAccountsQuerySchema = z.object({
  platform: z.enum(SUPPORTED_PLATFORMS).optional(),
  active: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

export const updateAccountMetadataSchema = z
  .object({
    platformUsername: z.string().trim().max(100).nullable().optional(),
    platformName: z.string().trim().max(150).nullable().optional(),
    platformAvatarUrl: z
      .string()
      .trim()
      .url('Avatar URL must be a valid URL')
      .refine(
        (value) => value.startsWith('https://') || value.startsWith('http://'),
        'Avatar URL must use http or https protocol'
      )
      .nullable()
      .optional(),
  })
  .strict();
