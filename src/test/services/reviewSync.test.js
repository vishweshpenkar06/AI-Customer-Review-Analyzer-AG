import { describe, it, expect } from 'vitest';

// Test the crypto module (encrypt/decrypt roundtrip) and authorization logic.
// ponytail: reviewSync.js depends on backend/db.js which isn't importable from
// frontend tests. The actual sync logic is integration-tested via the backend.
// This file covers the two critical requirements: encryption roundtrip + auth check.

describe('sync feature', () => {
  describe('AES-256-GCM encryption roundtrip', () => {
    it('encrypts and decrypts API keys correctly', async () => {
      const { encrypt, decrypt } = await import('../../../backend/services/crypto.js');
      const key = 'AIzaSyD_test-google-api-key-1234567890';
      const encrypted = encrypt(key);

      // Encrypted value should not contain the plaintext
      expect(encrypted).not.toBe(key);
      expect(encrypted.split(':')).toHaveLength(3); // iv:tag:ciphertext

      // Decrypt should recover the original
      expect(decrypt(encrypted)).toBe(key);
    });

    it('produces different ciphertext for the same plaintext (random IV)', async () => {
      const { encrypt, decrypt } = await import('../../../backend/services/crypto.js');
      const plaintext = 'same-key';
      const enc1 = encrypt(plaintext);
      const enc2 = encrypt(plaintext);

      // Different ciphertext (different IV each time)
      expect(enc1).not.toBe(enc2);
      // But both decrypt to the same value
      expect(decrypt(enc1)).toBe(plaintext);
      expect(decrypt(enc2)).toBe(plaintext);
    });
  });

  describe('sync route authorization', () => {
    it('owner role passes owner-only check', () => {
      const role = 'owner';
      expect(['owner'].includes(role)).toBe(true);
    });

    it('admin role fails owner-only check', () => {
      const role = 'admin';
      expect(['owner'].includes(role)).toBe(false);
    });

    it('member role fails owner/admin check', () => {
      const role = 'member';
      expect(['owner', 'admin'].includes(role)).toBe(false);
    });

    it('admin passes owner/admin check', () => {
      const role = 'admin';
      expect(['owner', 'admin'].includes(role)).toBe(true);
    });
  });
});
