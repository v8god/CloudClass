/**
 * CloudClass Password Hashing & Verification Service
 * Uses bcryptjs to salt and hash passwords (10 rounds). Plaintext is never stored.
 */

import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 10;

export function hashPassword(plaintext: string): string {
  if (!plaintext || plaintext.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }
  return bcrypt.hashSync(plaintext, SALT_ROUNDS);
}

export function verifyPassword(plaintext: string, hash: string): boolean {
  if (!plaintext || !hash) return false;
  try {
    return bcrypt.compareSync(plaintext, hash);
  } catch {
    return false;
  }
}

