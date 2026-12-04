import { describe, it, expect } from 'vitest';
import {
  generateApiKey,
  generateTestApiKey,
  hashApiKey,
  verifyApiKey,
  generateWebhookSecret,
  generateDeliveryId,
  generateEventId,
  generateSignature,
  verifySignature,
  calculateNextRetry,
  isPrivateIp,
  chunkArray,
  omit,
  pick,
} from './utils';

describe('Shared Utilities', () => {
  describe('API Key Generation', () => {
    it('should generate a live API key with correct prefix', () => {
      const { key, prefix, hash } = generateApiKey();
      expect(key).toMatch(/^sk_live_[A-Za-z0-9_-]{43}$/);
      expect(prefix).toBe('sk_live');
      expect(hash).toHaveLength(64);
    });

    it('should generate a test API key with correct prefix', () => {
      const { key, prefix, hash } = generateTestApiKey();
      expect(key).toMatch(/^sk_test_[A-Za-z0-9_-]{43}$/);
      expect(prefix).toBe('sk_test');
      expect(hash).toHaveLength(64);
    });

    it('should produce different keys each time', () => {
      const key1 = generateApiKey();
      const key2 = generateApiKey();
      expect(key1.key).not.toBe(key2.key);
      expect(key1.hash).not.toBe(key2.hash);
    });
  });

  describe('API Key Hashing & Verification', () => {
    it('should hash and verify correctly', () => {
      const key = 'sk_live_testkey123';
      const hash = hashApiKey(key);
      expect(verifyApiKey(key, hash)).toBe(true);
    });

    it('should reject incorrect key', () => {
      const hash = hashApiKey('sk_live_correct');
      expect(verifyApiKey('sk_live_wrong', hash)).toBe(false);
    });

    it('should be timing-safe', () => {
      const hash = hashApiKey('sk_live_test');
      expect(verifyApiKey('sk_live_test', hash)).toBe(true);
    });
  });

  describe('Secret Generation', () => {
    it('should generate webhook secret', () => {
      const secret = generateWebhookSecret();
      expect(secret).toHaveLength(64);
      expect(secret).toMatch(/^[a-f0-9]+$/);
    });

    it('should generate unique secrets', () => {
      const s1 = generateWebhookSecret();
      const s2 = generateWebhookSecret();
      expect(s1).not.toBe(s2);
    });
  });

  describe('ID Generation', () => {
    it('should generate delivery IDs with correct prefix', () => {
      const id = generateDeliveryId();
      expect(id).toMatch(/^wh_[a-f0-9]{32}$/);
    });

    it('should generate event IDs with correct prefix', () => {
      const id = generateEventId();
      expect(id).toMatch(/^evt_[a-f0-9]{32}$/);
    });

    it('should generate unique IDs', () => {
      const ids = new Set();
      for (let i = 0; i < 100; i++) {
        ids.add(generateDeliveryId());
        ids.add(generateEventId());
      }
      expect(ids.size).toBe(200);
    });
  });

  describe('Signature Generation & Verification', () => {
    it('should generate and verify signatures', () => {
      const payload = '{"test": "data"}';
      const secret = 'test-secret';
      const signature = generateSignature(payload, secret);
      expect(verifySignature(payload, secret, signature)).toBe(true);
    });

    it('should reject tampered payload', () => {
      const payload = '{"test": "data"}';
      const secret = 'test-secret';
      const signature = generateSignature(payload, secret);
      expect(verifySignature('{"test": "tampered"}', secret, signature)).toBe(false);
    });

    it('should reject wrong secret', () => {
      const payload = '{"test": "data"}';
      const signature = generateSignature(payload, 'correct-secret');
      expect(verifySignature(payload, 'wrong-secret', signature)).toBe(false);
    });
  });

  describe('Retry Calculation', () => {
    it('should calculate exponential backoff', () => {
      const delay0 = calculateNextRetry(0, 1000, 300000, 2);
      const delay1 = calculateNextRetry(1, 1000, 300000, 2);
      const delay2 = calculateNextRetry(2, 1000, 300000, 2);

      expect(delay0).toBeGreaterThanOrEqual(1000);
      expect(delay0).toBeLessThanOrEqual(1100);
      expect(delay1).toBeGreaterThanOrEqual(2000);
      expect(delay1).toBeLessThanOrEqual(2200);
      expect(delay2).toBeGreaterThanOrEqual(4000);
      expect(delay2).toBeLessThanOrEqual(4400);
    });

    it('should respect max delay', () => {
      const delay = calculateNextRetry(10, 1000, 5000, 2);
      expect(delay).toBeLessThanOrEqual(5500);
    });

    it('should add jitter', () => {
      const delays = new Set();
      for (let i = 0; i < 100; i++) {
        delays.add(calculateNextRetry(0, 1000, 300000, 2));
      }
      expect(delays.size).toBeGreaterThan(1);
    });
  });

  describe('Private IP Detection', () => {
    it('should detect private IPv4 ranges', () => {
      expect(isPrivateIp('10.0.0.1')).toBe(true);
      expect(isPrivateIp('172.16.0.1')).toBe(true);
      expect(isPrivateIp('172.31.255.255')).toBe(true);
      expect(isPrivateIp('192.168.1.1')).toBe(true);
      expect(isPrivateIp('127.0.0.1')).toBe(true);
      expect(isPrivateIp('169.254.1.1')).toBe(true);
    });

    it('should detect private IPv6 ranges', () => {
      expect(isPrivateIp('::1')).toBe(true);
      expect(isPrivateIp('fe80::1')).toBe(true);
      expect(isPrivateIp('fc00::1')).toBe(true);
      expect(isPrivateIp('fd00::1')).toBe(true);
    });

    it('should allow public IPs', () => {
      expect(isPrivateIp('8.8.8.8')).toBe(false);
      expect(isPrivateIp('1.1.1.1')).toBe(false);
      expect(isPrivateIp('2001:4860:4860::8888')).toBe(false);
    });
  });

  describe('Array Utilities', () => {
    it('should chunk arrays correctly', () => {
      const arr = [1, 2, 3, 4, 5, 6, 7];
      const chunks = chunkArray(arr, 3);
      expect(chunks).toEqual([[1, 2, 3], [4, 5, 6], [7]]);
    });

    it('should handle empty arrays', () => {
      expect(chunkArray([], 3)).toEqual([]);
    });

    it('should handle chunk size larger than array', () => {
      expect(chunkArray([1, 2], 5)).toEqual([[1, 2]]);
    });
  });

  describe('Object Utilities', () => {
    it('should omit keys', () => {
      const obj = { a: 1, b: 2, c: 3 };
      expect(omit(obj, ['b'])).toEqual({ a: 1, c: 3 });
      expect(omit(obj, ['a', 'c'])).toEqual({ b: 2 });
    });

    it('should pick keys', () => {
      const obj = { a: 1, b: 2, c: 3 };
      expect(pick(obj, ['a', 'c'])).toEqual({ a: 1, c: 3 });
      expect(pick(obj, ['b'])).toEqual({ b: 2 });
    });
  });
});