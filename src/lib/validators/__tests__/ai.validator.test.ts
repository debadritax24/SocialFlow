import { describe, expect, it } from 'vitest';
import {
  adaptContentSchema,
  generateContentSchema,
  refineContentSchema,
} from '../ai.validator';

describe('ai.validator', () => {
  describe('generateContentSchema', () => {
    it('accepts valid generation payload with defaults', () => {
      const parsed = generateContentSchema.parse({
        topic: 'Launching our new SaaS dashboard',
        platform: 'twitter',
      });
      expect(parsed.tone).toBe('professional');
      expect(parsed.objective).toBe('engagement');
      expect(parsed.variations).toBe(3);
      expect(parsed.keywords).toEqual([]);
    });

    it('rejects short topic, unsupported platform, and excessive variations', () => {
      expect(() =>
        generateContentSchema.parse({ topic: 'hi', platform: 'twitter' })
      ).toThrow();

      expect(() =>
        generateContentSchema.parse({
          topic: 'Valid topic',
          platform: 'tiktok',
        })
      ).toThrow();

      expect(() =>
        generateContentSchema.parse({
          topic: 'Valid topic',
          platform: 'linkedin',
          variations: 10,
        })
      ).toThrow();
    });
  });

  describe('refineContentSchema', () => {
    it('requires tone when action is change_tone', () => {
      expect(() =>
        refineContentSchema.parse({
          content: 'Hello world',
          action: 'change_tone',
          platform: 'twitter',
        })
      ).toThrow();

      const valid = refineContentSchema.parse({
        content: 'Hello world',
        action: 'change_tone',
        platform: 'twitter',
        tone: 'casual',
      });
      expect(valid.tone).toBe('casual');
    });

    it('rejects targetLength exceeding the platform limit', () => {
      expect(() =>
        refineContentSchema.parse({
          content: 'Hello world',
          action: 'shorten',
          platform: 'twitter',
          targetLength: 500,
        })
      ).toThrow();
    });
  });

  describe('adaptContentSchema', () => {
    it('deduplicates platforms and requires at least one', () => {
      const parsed = adaptContentSchema.parse({
        content: 'Share our milestone update',
        platforms: ['twitter', 'twitter', 'linkedin'],
      });
      expect(parsed.platforms).toEqual(['twitter', 'linkedin']);

      expect(() =>
        adaptContentSchema.parse({
          content: 'Share our milestone update',
          platforms: [],
        })
      ).toThrow();
    });
  });
});
