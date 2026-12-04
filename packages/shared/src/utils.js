"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateApiKey = generateApiKey;
exports.generateTestApiKey = generateTestApiKey;
exports.hashApiKey = hashApiKey;
exports.verifyApiKey = verifyApiKey;
exports.generateWebhookSecret = generateWebhookSecret;
exports.generateDeliveryId = generateDeliveryId;
exports.generateEventId = generateEventId;
exports.generateSignature = generateSignature;
exports.verifySignature = verifySignature;
exports.calculateNextRetry = calculateNextRetry;
exports.isPrivateIp = isPrivateIp;
exports.resolveAndValidateUrl = resolveAndValidateUrl;
exports.sanitizeError = sanitizeError;
exports.parseLedgerSequence = parseLedgerSequence;
exports.formatLedgerSequence = formatLedgerSequence;
exports.sleep = sleep;
exports.retryWithBackoff = retryWithBackoff;
exports.chunkArray = chunkArray;
exports.omit = omit;
exports.pick = pick;
const crypto_1 = require("crypto");
function generateApiKey() {
    const prefix = 'sk_live_';
    const randomPart = (0, crypto_1.randomBytes)(32).toString('base64url');
    const key = `${prefix}${randomPart}`;
    const hash = hashApiKey(key);
    return { key, prefix: prefix.slice(0, -1), hash };
}
function generateTestApiKey() {
    const prefix = 'sk_test_';
    const randomPart = (0, crypto_1.randomBytes)(32).toString('base64url');
    const key = `${prefix}${randomPart}`;
    const hash = hashApiKey(key);
    return { key, prefix: prefix.slice(0, -1), hash };
}
function hashApiKey(key) {
    return (0, crypto_1.createHash)('sha256').update(key).digest('hex');
}
function verifyApiKey(key, hash) {
    const computedHash = hashApiKey(key);
    return (0, crypto_1.timingSafeEqual)(Buffer.from(computedHash), Buffer.from(hash));
}
function generateWebhookSecret() {
    return (0, crypto_1.randomBytes)(32).toString('hex');
}
function generateDeliveryId() {
    return `wh_${(0, crypto_1.randomBytes)(16).toString('hex')}`;
}
function generateEventId() {
    return `evt_${(0, crypto_1.randomBytes)(16).toString('hex')}`;
}
function generateSignature(payload, secret) {
    return (0, crypto_1.createHash)('sha256').update(`${payload}.${secret}`).digest('hex');
}
function verifySignature(payload, secret, signature) {
    const expected = generateSignature(payload, secret);
    return (0, crypto_1.timingSafeEqual)(Buffer.from(expected), Buffer.from(signature));
}
function calculateNextRetry(attempt, baseDelayMs, maxDelayMs, multiplier) {
    const delay = Math.min(baseDelayMs * Math.pow(multiplier, attempt), maxDelayMs);
    const jitter = delay * 0.1 * Math.random();
    return Math.floor(delay + jitter);
}
function isPrivateIp(ip) {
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
async function resolveAndValidateUrl(url) {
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
    }
    catch {
        return { hostname: parsed.hostname, ip: '', isAllowed: false };
    }
}
function sanitizeError(error) {
    if (error instanceof Error) {
        return {
            name: error.name,
            message: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
        };
    }
    return { message: String(error) };
}
function parseLedgerSequence(sequence) {
    return BigInt(sequence);
}
function formatLedgerSequence(sequence) {
    return sequence.toString();
}
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
function retryWithBackoff(fn, maxAttempts, baseDelayMs, maxDelayMs, multiplier, isRetryable) {
    return new Promise(async (resolve, reject) => {
        let lastError;
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            try {
                const result = await fn();
                resolve(result);
                return;
            }
            catch (error) {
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
function chunkArray(array, size) {
    const chunks = [];
    for (let i = 0; i < array.length; i += size) {
        chunks.push(array.slice(i, i + size));
    }
    return chunks;
}
function omit(obj, keys) {
    const result = { ...obj };
    for (const key of keys) {
        delete result[key];
    }
    return result;
}
function pick(obj, keys) {
    const result = {};
    for (const key of keys) {
        if (key in obj) {
            result[key] = obj[key];
        }
    }
    return result;
}
//# sourceMappingURL=utils.js.map