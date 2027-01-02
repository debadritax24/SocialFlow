import crypto from 'node:crypto';
import { AppError } from '@/lib/api/response';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const KEY_HEX_LENGTH = 64;

function resolveEncryptionKey(keyHex?: string): Buffer {
  const raw = (keyHex ?? process.env.ENCRYPTION_KEY ?? '').trim();
  if (!/^[0-9a-fA-F]{64}$/.test(raw) || raw.length !== KEY_HEX_LENGTH) {
    throw new AppError(
      'SERVICE_UNAVAILABLE',
      'Token encryption is not properly configured on the server.'
    );
  }
  return Buffer.from(raw, 'hex');
}

export function encryptToken(plaintext: string, keyHex?: string): string {
  if (!plaintext) {
    throw new AppError('VALIDATION_ERROR', 'Cannot encrypt an empty token');
  }
  const key = resolveEncryptionKey(keyHex);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptToken(ciphertext: string, keyHex?: string): string {
  const parts = ciphertext.split(':');
  if (parts.length !== 3) {
    throw new AppError(
      'INTERNAL_ERROR',
      'Stored token format is invalid and cannot be decrypted.'
    );
  }

  const [ivHex, authTagHex, encryptedHex] = parts;
  if (
    !ivHex ||
    !authTagHex ||
    !encryptedHex ||
    !/^[0-9a-fA-F]+$/.test(ivHex) ||
    !/^[0-9a-fA-F]+$/.test(authTagHex) ||
    !/^[0-9a-fA-F]+$/.test(encryptedHex) ||
    ivHex.length !== IV_LENGTH * 2 ||
    authTagHex.length !== 32 ||
    encryptedHex.length % 2 !== 0
  ) {
    throw new AppError(
      'INTERNAL_ERROR',
      'Stored token payload is incomplete or malformed.'
    );
  }

  const key = resolveEncryptionKey(keyHex);
  try {
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const encrypted = Buffer.from(encryptedHex, 'hex');

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    throw new AppError(
      'INTERNAL_ERROR',
      'Failed to decrypt stored credential.'
    );
  }
}
