import crypto from 'node:crypto';
import { AppError } from '@/lib/api/response';
import { decryptToken, encryptToken } from '@/lib/crypto/encryption';
import type { SupportedPlatform } from '@/lib/config/platforms';

export const OAUTH_COOKIE_NAME = 'socialflow_oauth_state';
export const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

export interface OAuthStatePayload {
  state: string;
  userId: string;
  platform: SupportedPlatform;
  codeVerifier?: string;
  createdAt: number;
}

export function generateOAuthState(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function generatePkcePair(): {
  codeVerifier: string;
  codeChallenge: string;
} {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');
  return { codeVerifier, codeChallenge };
}

export function validateOAuthState(
  expected: string,
  received: string
): boolean {
  if (!expected || !received) return false;
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(received, 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export function sealOAuthCookie(
  payload: OAuthStatePayload,
  keyHex?: string
): string {
  return encryptToken(JSON.stringify(payload), keyHex);
}

export function verifyOAuthCookie(
  cookieValue: string,
  keyHex?: string,
  nowMs: number = Date.now()
): OAuthStatePayload {
  let parsed: unknown;
  try {
    const json = decryptToken(cookieValue, keyHex);
    parsed = JSON.parse(json);
  } catch {
    throw new AppError(
      'VALIDATION_ERROR',
      'Invalid or corrupted OAuth session state. Please restart the connection flow.'
    );
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    typeof (parsed as Record<string, unknown>).state !== 'string' ||
    typeof (parsed as Record<string, unknown>).userId !== 'string' ||
    typeof (parsed as Record<string, unknown>).platform !== 'string' ||
    typeof (parsed as Record<string, unknown>).createdAt !== 'number'
  ) {
    throw new AppError(
      'VALIDATION_ERROR',
      'OAuth session state is malformed. Please restart the connection flow.'
    );
  }

  const payload = parsed as OAuthStatePayload;
  if (nowMs - payload.createdAt > OAUTH_STATE_TTL_MS) {
    throw new AppError(
      'VALIDATION_ERROR',
      'OAuth session expired. Please try connecting again.'
    );
  }

  return payload;
}
