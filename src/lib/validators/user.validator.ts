import { z } from 'zod';

export function isValidTimezone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

export const syncUserSchema = z.object({
  clerkUserId: z.string().trim().min(1, 'Clerk user ID is required'),
  email: z.string().trim().email('A valid email address is required'),
  name: z
    .string()
    .trim()
    .min(1, 'Name cannot be empty')
    .max(100, 'Name must be 100 characters or fewer')
    .nullable()
    .optional(),
  avatarUrl: z
    .string()
    .trim()
    .url('Avatar URL must be a valid URL')
    .refine(
      (value) => value.startsWith('https://') || value.startsWith('http://'),
      'Avatar URL must use http or https protocol'
    )
    .nullable()
    .optional(),
});

export const updateUserSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Name cannot be empty')
      .max(100, 'Name must be 100 characters or fewer')
      .nullable()
      .optional(),
    avatarUrl: z
      .string()
      .trim()
      .url('Avatar URL must be a valid URL')
      .refine(
        (value) => value.startsWith('https://') || value.startsWith('http://'),
        'Avatar URL must use http or https protocol'
      )
      .nullable()
      .optional(),
    timezone: z
      .string()
      .trim()
      .min(1, 'Timezone cannot be empty')
      .max(64, 'Timezone identifier is too long')
      .refine(isValidTimezone, 'Must be a valid IANA timezone identifier')
      .optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.name !== undefined ||
      data.avatarUrl !== undefined ||
      data.timezone !== undefined,
    {
      message: 'At least one updatable field (name, avatarUrl, timezone) is required',
    }
  );
