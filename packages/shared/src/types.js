"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StellarAssetIssuerSchema = exports.StellarAssetCodeSchema = exports.StellarContractIdSchema = exports.StellarTransactionHashSchema = exports.StellarAccountSchema = exports.ApiResponseSchema = exports.DeliveryQuerySchema = exports.EventQuerySchema = exports.PaginationSchema = exports.WebhookPayloadSchema = exports.CreateApiKeySchema = exports.CreateApplicationSchema = exports.UpdateSubscriptionSchema = exports.CreateSubscriptionSchema = exports.RetryPolicySchema = exports.SubscriptionFiltersSchema = exports.WorkerStatusEnumSchema = exports.WorkerTypeSchema = exports.EnvironmentSchema = exports.AttemptStatusSchema = exports.DeliveryStatusSchema = exports.EventStatusSchema = exports.EventTypeSchema = exports.NetworkSchema = void 0;
const zod_1 = require("zod");
exports.NetworkSchema = zod_1.z.enum(['TESTNET', 'MAINNET', 'FUTURENET']);
exports.EventTypeSchema = zod_1.z.enum([
    'ACCOUNT_ACTIVITY',
    'XLM_PAYMENT',
    'ASSET_TRANSFER',
    'TRANSACTION_STATUS',
    'SOROBAN_CONTRACT_EVENT',
    'SOROBAN_CONTRACT_INVOCATION',
]);
exports.EventStatusSchema = zod_1.z.enum([
    'OBSERVED',
    'INCLUDED',
    'SUCCESS',
    'FAILED',
    'FINALIZED',
]);
exports.DeliveryStatusSchema = zod_1.z.enum([
    'PENDING',
    'DELIVERED',
    'FAILED',
    'DEAD_LETTER',
]);
exports.AttemptStatusSchema = zod_1.z.enum([
    'SUCCESS',
    'FAILED',
    'TIMEOUT',
    'ERROR',
]);
exports.EnvironmentSchema = zod_1.z.enum(['DEVELOPMENT', 'PRODUCTION']);
exports.WorkerTypeSchema = zod_1.z.enum([
    'INDEXER_HORIZON',
    'INDEXER_SOROBAN_RPC',
    'EVENT_PROCESSOR',
    'WEBHOOK_DELIVERY',
    'RETRY_PROCESSOR',
]);
exports.WorkerStatusEnumSchema = zod_1.z.enum([
    'IDLE',
    'RUNNING',
    'PAUSED',
    'ERROR',
    'STOPPED',
]);
exports.SubscriptionFiltersSchema = zod_1.z.object({
    account: zod_1.z.string().optional(),
    assetCode: zod_1.z.string().optional(),
    assetIssuer: zod_1.z.string().optional(),
    contractId: zod_1.z.string().optional(),
    eventTopic: zod_1.z.string().optional(),
    transactionTypes: zod_1.z.array(zod_1.z.string()).optional(),
    successStatus: zod_1.z.boolean().optional(),
    minAmount: zod_1.z.string().optional(),
    maxAmount: zod_1.z.string().optional(),
});
exports.RetryPolicySchema = zod_1.z.object({
    maxAttempts: zod_1.z.number().int().positive().default(5),
    baseDelayMs: zod_1.z.number().int().positive().default(1000),
    maxDelayMs: zod_1.z.number().int().positive().default(300000),
    backoffMultiplier: zod_1.z.number().positive().default(2),
    retryableStatusCodes: zod_1.z.array(zod_1.z.number().int()).default([408, 429, 500, 502, 503, 504]),
});
exports.CreateSubscriptionSchema = zod_1.z.object({
    name: zod_1.z.string().min(1).max(255),
    description: zod_1.z.string().optional(),
    network: exports.NetworkSchema,
    eventType: exports.EventTypeSchema,
    filters: exports.SubscriptionFiltersSchema,
    webhookUrl: zod_1.z.string().url(),
    webhookSecret: zod_1.z.string().optional(),
    retryPolicy: exports.RetryPolicySchema.optional(),
});
exports.UpdateSubscriptionSchema = exports.CreateSubscriptionSchema.partial().omit({ network: true, eventType: true });
exports.CreateApplicationSchema = zod_1.z.object({
    name: zod_1.z.string().min(1).max(255),
    description: zod_1.z.string().optional(),
    environment: exports.EnvironmentSchema.default('DEVELOPMENT'),
});
exports.CreateApiKeySchema = zod_1.z.object({
    name: zod_1.z.string().min(1).max(255),
    expiresAt: zod_1.z.string().datetime().optional(),
});
exports.WebhookPayloadSchema = zod_1.z.object({
    eventId: zod_1.z.string(),
    eventType: exports.EventTypeSchema,
    network: exports.NetworkSchema,
    transactionHash: zod_1.z.string().optional(),
    ledgerSequence: zod_1.z.string(),
    sourceAccount: zod_1.z.string().optional(),
    assetCode: zod_1.z.string().optional(),
    assetIssuer: zod_1.z.string().optional(),
    contractId: zod_1.z.string().optional(),
    eventTopic: zod_1.z.string().optional(),
    timestamp: zod_1.z.string().datetime(),
    data: zod_1.z.record(zod_1.z.unknown()),
});
exports.PaginationSchema = zod_1.z.object({
    page: zod_1.z.coerce.number().int().positive().default(1),
    limit: zod_1.z.coerce.number().int().positive().max(100).default(20),
});
exports.EventQuerySchema = exports.PaginationSchema.extend({
    network: exports.NetworkSchema.optional(),
    eventType: exports.EventTypeSchema.optional(),
    account: zod_1.z.string().optional(),
    assetCode: zod_1.z.string().optional(),
    contractId: zod_1.z.string().optional(),
    status: exports.EventStatusSchema.optional(),
    fromLedger: zod_1.z.string().optional(),
    toLedger: zod_1.z.string().optional(),
    fromDate: zod_1.z.string().datetime().optional(),
    toDate: zod_1.z.string().datetime().optional(),
});
exports.DeliveryQuerySchema = exports.PaginationSchema.extend({
    subscriptionId: zod_1.z.string().optional(),
    status: exports.DeliveryStatusSchema.optional(),
    fromDate: zod_1.z.string().datetime().optional(),
    toDate: zod_1.z.string().datetime().optional(),
});
const ApiResponseSchema = (dataSchema) => zod_1.z.object({
    success: zod_1.z.boolean(),
    data: dataSchema.optional(),
    error: zod_1.z.object({
        code: zod_1.z.string(),
        message: zod_1.z.string(),
        details: zod_1.z.record(zod_1.z.unknown()).optional(),
    }).optional(),
    meta: zod_1.z.object({
        page: zod_1.z.number().optional(),
        limit: zod_1.z.number().optional(),
        total: zod_1.z.number().optional(),
        totalPages: zod_1.z.number().optional(),
    }).optional(),
});
exports.ApiResponseSchema = ApiResponseSchema;
exports.StellarAccountSchema = zod_1.z.string().regex(/^G[A-Z0-9]{55}$/);
exports.StellarTransactionHashSchema = zod_1.z.string().regex(/^[0-9a-f]{64}$/i);
exports.StellarContractIdSchema = zod_1.z.string().regex(/^C[A-Z0-9]{55}$/);
exports.StellarAssetCodeSchema = zod_1.z.string().regex(/^[A-Z0-9]{1,12}$/);
exports.StellarAssetIssuerSchema = exports.StellarAccountSchema;
//# sourceMappingURL=types.js.map