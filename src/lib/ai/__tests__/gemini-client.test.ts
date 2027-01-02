import { describe, expect, it } from 'vitest';
import {
  extractJsonString,
  GeminiProvider,
  parseTimeoutMs,
} from '../gemini-client';

describe('gemini-client', () => {
  it('strips markdown JSON code fences cleanly', () => {
    expect(extractJsonString('```json\n{"variations":["hi"]}\n```')).toBe(
      '{"variations":["hi"]}'
    );
    expect(extractJsonString('  {"ok":true}  ')).toBe('{"ok":true}');
  });

  it('clamps invalid timeout env values to the safe default', () => {
    expect(parseTimeoutMs(undefined)).toBe(25_000);
    expect(parseTimeoutMs('abc')).toBe(25_000);
    expect(parseTimeoutMs('100')).toBe(25_000);
    expect(parseTimeoutMs('15000')).toBe(15_000);
  });

  it('throws a safe SERVICE_UNAVAILABLE error when API key is missing', async () => {
    const provider = new GeminiProvider({ apiKey: '' });
    await expect(provider.generateJson('hello')).rejects.toMatchObject({
      code: 'SERVICE_UNAVAILABLE',
      statusCode: 503,
    });
  });
});
