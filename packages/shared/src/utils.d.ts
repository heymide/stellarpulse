export declare function generateApiKey(): {
    key: string;
    prefix: string;
    hash: string;
};
export declare function generateTestApiKey(): {
    key: string;
    prefix: string;
    hash: string;
};
export declare function hashApiKey(key: string): string;
export declare function verifyApiKey(key: string, hash: string): boolean;
export declare function generateWebhookSecret(): string;
export declare function generateDeliveryId(): string;
export declare function generateEventId(): string;
export declare function generateSignature(payload: string, secret: string): string;
export declare function verifySignature(payload: string, secret: string, signature: string): boolean;
export declare function calculateNextRetry(attempt: number, baseDelayMs: number, maxDelayMs: number, multiplier: number): number;
export declare function isPrivateIp(ip: string): boolean;
export declare function resolveAndValidateUrl(url: string): Promise<{
    hostname: string;
    ip: string;
    isAllowed: boolean;
}>;
export declare function sanitizeError(error: unknown): Record<string, unknown>;
export declare function parseLedgerSequence(sequence: string | number | bigint): bigint;
export declare function formatLedgerSequence(sequence: bigint): string;
export declare function sleep(ms: number): Promise<void>;
export declare function retryWithBackoff<T>(fn: () => Promise<T>, maxAttempts: number, baseDelayMs: number, maxDelayMs: number, multiplier: number, isRetryable: (error: unknown) => boolean): Promise<T>;
export declare function chunkArray<T>(array: T[], size: number): T[][];
export declare function omit<T extends Record<string, unknown>, K extends keyof T>(obj: T, keys: K[]): Omit<T, K>;
export declare function pick<T extends Record<string, unknown>, K extends keyof T>(obj: T, keys: K[]): Pick<T, K>;
//# sourceMappingURL=utils.d.ts.map