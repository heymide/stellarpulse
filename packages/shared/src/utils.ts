import { createHash, randomBytes, timingSafeEqual } from 'crypto';

export function generateApiKey(): { key: string; prefix: string; hash: string } {
  const prefix = 'sk_live_';
  const randomPart = randomBytes(32).toString('base64url');
  const key = `${prefix}${randomPart}`;
  const hash = hashApiKey(key);
  return { key, prefix: prefix.slice(0, -1), hash };
}

export function generateTestApiKey(): { key: string; prefix: string; hash: string } {
  const prefix = 'sk_test_';
  const randomPart = randomBytes(32).toString('base64url');
  const key = `${prefix}${randomPart}`;
  const hash = hashApiKey(key);
  return { key, prefix: prefix.slice(0, -1), hash };
}

export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

export function verifyApiKey(key: string, hash: string): boolean {
  const computedHash = hashApiKey(key);
  return timingSafeEqual(Buffer.from(computedHash), Buffer.from(hash));
}

export function generateWebhookSecret(): string {
  return randomBytes(32).toString('hex');
}

export function generateDeliveryId(): string {
  return `wh_${randomBytes(16).toString('hex')}`;
}

export function generateEventId(): string {
  return `evt_${randomBytes(16).toString('hex')}`;
}

export function generateSignature(payload: string, secret: string): string {
  return createHash('sha256').update(`${payload}.${secret}`).digest('hex');
}

export function verifySignature(payload: string, secret: string, signature: string): boolean {
  const expected = generateSignature(payload, secret);
  return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

export function calculateNextRetry(attempt: number, baseDelayMs: number, maxDelayMs: number, multiplier: number): number {
  const delay = Math.min(baseDelayMs * Math.pow(multiplier, attempt), maxDelayMs);
  const jitter = delay * 0.1 * Math.random();
  return Math.floor(delay + jitter);
}

export function isPrivateIp(ip: string): boolean {
  const privateRanges = [
    /^10\./,
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
    /^192\.168\./,
    /^127\./,
    /^169\.254\./,
    /^::1$/,
    /^fe80::/,
    /^fc00::/,
    /^fd00::/,
  ];
  return privateRanges.some(range => range.test(ip));
}

export async function resolveAndValidateUrl(url: string): Promise<{ hostname: string; ip: string; isAllowed: boolean }> {
  const parsed = new URL(url);

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return { hostname: parsed.hostname, ip: '', isAllowed: false };
  }

  try {
    const { default: dns } = await import('dns/promises');
    const addresses = await dns.resolve4(parsed.hostname);
    const ip = addresses[0];

    const isAllowed = !isPrivateIp(ip) &&
      ip !== '169.254.169.254' &&
      !ip.startsWith('100.64.');

    return { hostname: parsed.hostname, ip, isAllowed };
  } catch {
    return { hostname: parsed.hostname, ip: '', isAllowed: false };
  }
}

export function sanitizeError(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
    };
  }
  return { message: String(error) };
}

export function parseLedgerSequence(sequence: string | number | bigint): bigint {
  return BigInt(sequence);
}

export function formatLedgerSequence(sequence: bigint): string {
  return sequence.toString();
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxAttempts: number,
  baseDelayMs: number,
  maxDelayMs: number,
  multiplier: number,
  isRetryable: (error: unknown) => boolean
): Promise<T> {
  return new Promise(async (resolve, reject) => {
    let lastError: unknown;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const result = await fn();
        resolve(result);
        return;
      } catch (error) {
        lastError = error;

        if (attempt === maxAttempts - 1 || !isRetryable(error)) {
          reject(error);
          return;
        }

        const delay = calculateNextRetry(attempt, baseDelayMs, maxDelayMs, multiplier);
        await sleep(delay);
      }
    }

    reject(lastError);
  });
}

export function chunkArray<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

export function omit<T extends Record<string, unknown>, K extends keyof T>(
  obj: T,
  keys: K[]
): Omit<T, K> {
  const result = { ...obj };
  for (const key of keys) {
    delete result[key];
  }
  return result;
}

export function pick<T extends Record<string, unknown>, K extends keyof T>(
  obj: T,
  keys: K[]
): Pick<T, K> {
  const result = {} as Pick<T, K>;
  for (const key of keys) {
    if (key in obj) {
      result[key] = obj[key];
    }
  }
  return result;
}