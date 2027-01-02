import { describe, expect, it } from 'vitest';
import {
  generateOAuthState,
  generatePkcePair,
  OAUTH_STATE_TTL_MS,
  sealOAuthCookie,
  validateOAuthState,
  verifyOAuthCookie,
} from '../state';

const TEST_KEY =
  'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789';

describe('OAuth state & PKCE utilities', () => {
  it('generates PKCE verifier and challenge and validates state', () => {
    const state = generateOAuthState();
    const { codeVerifier, codeChallenge } = generatePkcePair();

    expect(state.length).toBeGreaterThan(20);
    expect(codeVerifier).not.toBe(codeChallenge);
    expect(validateOAuthState(state, state)).toBe(true);
    expect(validateOAuthState(state, 'wrong-state')).toBe(false);
    expect(validateOAuthState(state, '')).toBe(false);
  });

  it('seals, verifies, and rejects expired or tampered OAuth cookies', () => {
    const now = Date.now();
    const cookie = sealOAuthCookie(
      {
        state: 'state_123',
        userId: 'user_abc',
        platform: 'twitter',
        codeVerifier: 'verifier_xyz',
        createdAt: now,
      },
      TEST_KEY
    );

    const verified = verifyOAuthCookie(cookie, TEST_KEY, now + 1000);
    expect(verified.state).toBe('state_123');
    expect(verified.userId).toBe('user_abc');
    expect(verified.platform).toBe('twitter');

    expect(() =>
      verifyOAuthCookie(cookie, TEST_KEY, now + OAUTH_STATE_TTL_MS + 1)
    ).toThrow();

    expect(() => verifyOAuthCookie(`${cookie}tamper`, TEST_KEY, now)).toThrow();
  });
});
