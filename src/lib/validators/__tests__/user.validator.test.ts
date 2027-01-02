import { describe, expect, it } from 'vitest';
import {
  isValidTimezone,
  syncUserSchema,
  updateUserSchema,
} from '../user.validator';

describe('user.validator', () => {
  describe('isValidTimezone', () => {
    it('accepts valid IANA timezones', () => {
      expect(isValidTimezone('UTC')).toBe(true);
      expect(isValidTimezone('America/New_York')).toBe(true);
      expect(isValidTimezone('Asia/Kolkata')).toBe(true);
    });

    it('rejects invalid timezone strings', () => {
      expect(isValidTimezone('Not/A_Timezone')).toBe(false);
      expect(isValidTimezone('')).toBe(false);
    });
  });

  describe('syncUserSchema', () => {
    it('accepts valid Clerk sync input', () => {
      const parsed = syncUserSchema.parse({
        clerkUserId: 'user_123',
        email: 'jane@example.com',
        name: 'Jane Doe',
        avatarUrl: 'https://img.clerk.com/avatar.png',
      });
      expect(parsed.clerkUserId).toBe('user_123');
      expect(parsed.email).toBe('jane@example.com');
    });

    it('rejects invalid email and non-http avatar URLs', () => {
      expect(() =>
        syncUserSchema.parse({
          clerkUserId: 'user_123',
          email: 'not-an-email',
        })
      ).toThrow();

      expect(() =>
        syncUserSchema.parse({
          clerkUserId: 'user_123',
          email: 'jane@example.com',
          avatarUrl: 'javascript:alert(1)',
        })
      ).toThrow();
    });
  });

  describe('updateUserSchema', () => {
    it('accepts partial updates with valid fields', () => {
      const parsed = updateUserSchema.parse({
        name: '  Jane Updated  ',
        timezone: 'Europe/London',
      });
      expect(parsed).toEqual({
        name: 'Jane Updated',
        timezone: 'Europe/London',
      });
    });

    it('rejects empty payloads and unknown fields', () => {
      expect(() => updateUserSchema.parse({})).toThrow();
      expect(() =>
        updateUserSchema.parse({
          name: 'Jane',
          subscriptionPlan: 'enterprise',
        })
      ).toThrow();
    });

    it('rejects invalid timezone identifiers', () => {
      expect(() =>
        updateUserSchema.parse({ timezone: 'Mars/Olympus_Mons' })
      ).toThrow();
    });
  });
});
