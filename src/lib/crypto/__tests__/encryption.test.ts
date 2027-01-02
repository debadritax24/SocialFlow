import { describe, expect, it } from 'vitest';
import { decryptToken, encryptToken } from '../encryption';

const TEST_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('AES-256-GCM token encryption', () => {
  it('encrypts and decrypts tokens round-trip with unique IVs', () => {
    const token = 'oauth-secret-access-token-123';
    const first = encryptToken(token, TEST_KEY);
    const second = encryptToken(token, TEST_KEY);

    expect(first).not.toBe(token);
    expect(first).not.toBe(second);
    expect(decryptToken(first, TEST_KEY)).toBe(token);
    expect(decryptToken(second, TEST_KEY)).toBe(token);
  });

  it('rejects tampered ciphertext or auth tag', () => {
    const encrypted = encryptToken('secret-token', TEST_KEY);
    const [iv, tag, data] = encrypted.split(':');
    const tampered = `${iv}:${tag}:${data!.slice(0, -1)}${data!.endsWith('a') ? 'b' : 'a'}`;

    expect(() => decryptToken(tampered, TEST_KEY)).toThrow();
  });

  it('rejects missing or invalid encryption key', () => {
    expect(() => encryptToken('token', 'short-key')).toThrow();
    expect(() => encryptToken('token', '')).toThrow();
  });
});
