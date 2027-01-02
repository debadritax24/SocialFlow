import { z } from 'zod';
import {
  GLOBAL_MAX_CONTENT_LENGTH,
  PLATFORM_CONFIG,
  SUPPORTED_PLATFORMS,
} from '@/lib/config/platforms';
import {
  AI_OBJECTIVES,
  AI_REFINEMENT_ACTIONS,
  AI_TONES,
} from '@/types/ai.types';

export const generateContentSchema = z
  .object({
    topic: z
      .string()
      .trim()
      .min(3, 'Topic must be at least 3 characters')
      .max(1000, 'Topic must be 1000 characters or fewer'),
    platform: z.enum(SUPPORTED_PLATFORMS),
    tone: z.enum(AI_TONES).optional().default('professional'),
    audience: z
      .string()
      .trim()
      .max(200, 'Audience must be 200 characters or fewer')
      .optional(),
    objective: z.enum(AI_OBJECTIVES).optional().default('engagement'),
    keywords: z
      .array(
        z
          .string()
          .trim()
          .min(1, 'Keyword cannot be empty')
          .max(40, 'Each keyword must be 40 characters or fewer')
      )
      .max(10, 'Provide at most 10 keywords')
      .optional()
      .default([]),
    context: z
      .string()
      .trim()
      .max(1000, 'Context must be 1000 characters or fewer')
      .optional(),
    variations: z.coerce
      .number()
      .int()
      .min(1, 'Generate at least 1 variation')
      .max(4, 'Generate at most 4 variations')
      .optional()
      .default(3),
  })
  .strict();

export const refineContentSchema = z
  .object({
    content: z
      .string()
      .trim()
      .min(1, 'Content cannot be empty')
      .max(
        GLOBAL_MAX_CONTENT_LENGTH,
        `Content must be ${GLOBAL_MAX_CONTENT_LENGTH} characters or fewer`
      ),
    action: z.enum(AI_REFINEMENT_ACTIONS),
    platform: z.enum(SUPPORTED_PLATFORMS),
    tone: z.enum(AI_TONES).optional(),
    targetLength: z.coerce
      .number()
      .int()
      .min(20, 'targetLength must be at least 20 characters')
      .max(GLOBAL_MAX_CONTENT_LENGTH)
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.action === 'change_tone' && !data.tone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['tone'],
        message: 'tone is required when action is change_tone',
      });
    }

    const platformMax = PLATFORM_CONFIG[data.platform].maxContentLength;
    if (data.targetLength !== undefined && data.targetLength > platformMax) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['targetLength'],
        message: `targetLength cannot exceed ${platformMax} characters for ${PLATFORM_CONFIG[data.platform].label}`,
      });
    }
  });

export const adaptContentSchema = z
  .object({
    content: z
      .string()
      .trim()
      .min(1, 'Content cannot be empty')
      .max(
        GLOBAL_MAX_CONTENT_LENGTH,
        `Content must be ${GLOBAL_MAX_CONTENT_LENGTH} characters or fewer`
      ),
    platforms: z
      .array(z.enum(SUPPORTED_PLATFORMS))
      .min(1, 'Select at least one target platform')
      .max(10, 'Too many platform entries provided')
      .transform((platforms) => Array.from(new Set(platforms))),
    tone: z.enum(AI_TONES).optional(),
    audience: z
      .string()
      .trim()
      .max(200, 'Audience must be 200 characters or fewer')
      .optional(),
    objective: z.enum(AI_OBJECTIVES).optional(),
  })
  .strict();

export const providerGenerateOutputSchema = z.object({
  variations: z
    .array(z.string().trim().min(1))
    .min(1, 'Provider returned no variations')
    .max(4),
});

export const providerRefineOutputSchema = z.object({
  results: z
    .array(z.string().trim().min(1))
    .min(1, 'Provider returned no refined results')
    .max(5),
});

export const providerAdaptOutputSchema = z.object({
  adaptations: z
    .array(
      z.object({
        platform: z.enum(SUPPORTED_PLATFORMS),
        content: z.string().trim().min(1),
      })
    )
    .min(1),
});
