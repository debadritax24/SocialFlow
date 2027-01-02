import { z } from 'zod';
import {
  CREATABLE_POST_STATUSES,
  GLOBAL_MAX_CONTENT_LENGTH,
  GLOBAL_MAX_MEDIA_ITEMS,
  POST_STATUSES,
  SUPPORTED_PLATFORMS,
} from '@/lib/config/platforms';

export const postIdSchema = z.string().uuid('Invalid post ID format');

export const mediaItemSchema = z.object({
  url: z
    .string()
    .trim()
    .url('Media URL must be a valid URL')
    .refine(
      (value) => value.startsWith('https://') || value.startsWith('http://'),
      'Media URL must use http or https protocol'
    ),
  type: z
    .string()
    .trim()
    .min(1, 'Media type is required')
    .max(100, 'Media type is too long'),
  alt: z
    .string()
    .trim()
    .max(200, 'Alt text must be 200 characters or fewer')
    .optional(),
});

const uniqueTargetAccountIdsSchema = z
  .array(z.string().uuid('Each target account ID must be a valid UUID'))
  .max(20, 'A post can target at most 20 accounts')
  .transform((ids) => Array.from(new Set(ids)));

export const createPostSchema = z
  .object({
    content: z
      .string()
      .trim()
      .min(1, 'Post content cannot be empty')
      .max(
        GLOBAL_MAX_CONTENT_LENGTH,
        `Post content must be ${GLOBAL_MAX_CONTENT_LENGTH} characters or fewer`
      ),
    mediaUrls: z
      .array(mediaItemSchema)
      .max(
        GLOBAL_MAX_MEDIA_ITEMS,
        `A post can include at most ${GLOBAL_MAX_MEDIA_ITEMS} media items`
      )
      .optional()
      .default([]),
    targetAccountIds: uniqueTargetAccountIdsSchema.optional().default([]),
    status: z.enum(CREATABLE_POST_STATUSES).optional().default('draft'),
    scheduledAt: z
      .string()
      .datetime({ message: 'scheduledAt must be a valid ISO 8601 datetime' })
      .nullable()
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.status === 'scheduled') {
      if (!data.scheduledAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['scheduledAt'],
          message: 'scheduledAt is required when status is scheduled',
        });
      } else if (new Date(data.scheduledAt).getTime() <= Date.now()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['scheduledAt'],
          message: 'scheduledAt must be in the future',
        });
      }

      if (data.targetAccountIds.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['targetAccountIds'],
          message:
            'At least one target account is required when scheduling a post',
        });
      }
    }
  });

export const updatePostSchema = z
  .object({
    content: z
      .string()
      .trim()
      .min(1, 'Post content cannot be empty')
      .max(
        GLOBAL_MAX_CONTENT_LENGTH,
        `Post content must be ${GLOBAL_MAX_CONTENT_LENGTH} characters or fewer`
      )
      .optional(),
    mediaUrls: z
      .array(mediaItemSchema)
      .max(
        GLOBAL_MAX_MEDIA_ITEMS,
        `A post can include at most ${GLOBAL_MAX_MEDIA_ITEMS} media items`
      )
      .optional(),
    targetAccountIds: uniqueTargetAccountIdsSchema.optional(),
    status: z.enum(['draft', 'scheduled', 'cancelled']).optional(),
    scheduledAt: z
      .string()
      .datetime({ message: 'scheduledAt must be a valid ISO 8601 datetime' })
      .nullable()
      .optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.content !== undefined ||
      data.mediaUrls !== undefined ||
      data.targetAccountIds !== undefined ||
      data.status !== undefined ||
      data.scheduledAt !== undefined,
    {
      message: 'At least one field must be provided to update a post',
    }
  );

export const POST_SORT_OPTIONS = [
  'createdAt',
  '-createdAt',
  'updatedAt',
  '-updatedAt',
  'scheduledAt',
  '-scheduledAt',
  'publishedAt',
  '-publishedAt',
] as const;

export const listPostsQuerySchema = z.object({
  status: z.enum(POST_STATUSES).optional(),
  platform: z.enum(SUPPORTED_PLATFORMS).optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'limit must be at least 1')
    .max(100, 'limit must be 100 or fewer')
    .optional()
    .default(20),
  offset: z.coerce
    .number()
    .int()
    .min(0, 'offset cannot be negative')
    .optional()
    .default(0),
  sort: z.enum(POST_SORT_OPTIONS).optional().default('-createdAt'),
});
