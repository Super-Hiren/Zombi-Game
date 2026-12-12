import crypto from 'node:crypto';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;

export function generateRandomRoomCode(): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    const idx = crypto.randomInt(0, ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET.charAt(idx);
  }
  return code;
}

export function normalizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '';
  }
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidRoomCode(code: string): boolean {
  return new RegExp(`^[A-Z0-9]{${ROOM_CODE_LENGTH}}$`).test(code);
}

/**
 * Sanitizes client-supplied display names on the server so unsafe markup,
 * control characters, and excessive lengths are rejected/cleaned.
 */
export function sanitizeDisplayName(rawName: unknown, fallbackNumber: number): string {
  if (typeof rawName !== 'string') {
    return `Survivor-${fallbackNumber}`;
  }

  const cleaned = rawName
    .replace(/[\u0000-\u001F\u007F<>`"'\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16);

  if (cleaned.length < 2) {
    return `Survivor-${fallbackNumber}`;
  }

  return cleaned;
}
