import { z } from 'zod';

export const NetworkSchema = z.enum(['TESTNET', 'MAINNET', 'FUTURENET']);
export const Network = NetworkSchema.enum;
export type Network = z.infer<typeof NetworkSchema>;

export const EventTypeSchema = z.enum([
  'ACCOUNT_ACTIVITY',
  'XLM_PAYMENT',
  'ASSET_TRANSFER',
  'TRANSACTION_STATUS',
  'SOROBAN_CONTRACT_EVENT',
  'SOROBAN_CONTRACT_INVOCATION',
]);
export const EventType = EventTypeSchema.enum;
export type EventType = z.infer<typeof EventTypeSchema>;

export const EventStatusSchema = z.enum([
  'OBSERVED',
  'INCLUDED',
  'SUCCESS',
  'FAILED',
  'FINALIZED',
]);
export const EventStatus = EventStatusSchema.enum;
export type EventStatus = z.infer<typeof EventStatusSchema>;

export const DeliveryStatusSchema = z.enum([
  'PENDING',
  'DELIVERED',
  'FAILED',
  'DEAD_LETTER',
]);
export const DeliveryStatus = DeliveryStatusSchema.enum;
export type DeliveryStatus = z.infer<typeof DeliveryStatusSchema>;

export const AttemptStatusSchema = z.enum([
  'SUCCESS',
  'FAILED',
  'TIMEOUT',
  'ERROR',
]);
export const AttemptStatus = AttemptStatusSchema.enum;
export type AttemptStatus = z.infer<typeof AttemptStatusSchema>;

export const EnvironmentSchema = z.enum(['DEVELOPMENT', 'PRODUCTION']);
export const Environment = EnvironmentSchema.enum;
export type Environment = z.infer<typeof EnvironmentSchema>;

export const WorkerTypeSchema = z.enum([
  'INDEXER_HORIZON',
  'INDEXER_SOROBAN_RPC',
  'EVENT_PROCESSOR',
  'WEBHOOK_DELIVERY',
  'RETRY_PROCESSOR',
]);
export const WorkerType = WorkerTypeSchema.enum;
export type WorkerType = z.infer<typeof WorkerTypeSchema>;

export const WorkerStatusEnumSchema = z.enum([
  'IDLE',
  'RUNNING',
  'PAUSED',
  'ERROR',
  'STOPPED',
]);
export const WorkerStatusEnum = WorkerStatusEnumSchema.enum;
export type WorkerStatusEnum = z.infer<typeof WorkerStatusEnumSchema>;

export const SubscriptionFiltersSchema = z.object({
  account: z.string().optional(),
  assetCode: z.string().optional(),
  assetIssuer: z.string().optional(),
  contractId: z.string().optional(),
  eventTopic: z.string().optional(),
  transactionTypes: z.array(z.string()).optional(),
  successStatus: z.boolean().optional(),
  minAmount: z.string().optional(),
  maxAmount: z.string().optional(),
});
export type SubscriptionFilters = z.infer<typeof SubscriptionFiltersSchema>;

export const RetryPolicySchema = z.object({
  maxAttempts: z.number().int().positive().default(5),
  baseDelayMs: z.number().int().positive().default(1000),
  maxDelayMs: z.number().int().positive().default(300000),
  backoffMultiplier: z.number().positive().default(2),
  retryableStatusCodes: z.array(z.number().int()).default([408, 429, 500, 502, 503, 504]),
});
export type RetryPolicy = z.infer<typeof RetryPolicySchema>;

export const CreateSubscriptionSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  network: NetworkSchema,
  eventType: EventTypeSchema,
  filters: SubscriptionFiltersSchema,
  webhookUrl: z.string().url(),
  webhookSecret: z.string().optional(),
  retryPolicy: RetryPolicySchema.optional(),
});
export type CreateSubscriptionInput = z.infer<typeof CreateSubscriptionSchema>;

export const UpdateSubscriptionSchema = CreateSubscriptionSchema.partial().omit({ network: true, eventType: true });
export type UpdateSubscriptionInput = z.infer<typeof UpdateSubscriptionSchema>;

export const CreateApplicationSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  environment: EnvironmentSchema.default('DEVELOPMENT'),
});
export type CreateApplicationInput = z.infer<typeof CreateApplicationSchema>;

export const CreateApiKeySchema = z.object({
  name: z.string().min(1).max(255),
  expiresAt: z.string().datetime().optional(),
});
export type CreateApiKeyInput = z.infer<typeof CreateApiKeySchema>;

export const WebhookPayloadSchema = z.object({
  eventId: z.string(),
  eventType: EventTypeSchema,
  network: NetworkSchema,
  transactionHash: z.string().optional(),
  ledgerSequence: z.string(),
  sourceAccount: z.string().optional(),
  assetCode: z.string().optional(),
  assetIssuer: z.string().optional(),
  contractId: z.string().optional(),
  eventTopic: z.string().optional(),
  timestamp: z.string().datetime(),
  data: z.record(z.unknown()),
});
export type WebhookPayload = z.infer<typeof WebhookPayloadSchema>;

export interface IndexedEventData {
  eventId: string;
  network: Network;
  eventType: EventType;
  ledgerSequence: bigint;
  transactionHash?: string | null;
  sourceAccount?: string | null;
  assetCode?: string | null;
  assetIssuer?: string | null;
  contractId?: string | null;
  eventTopic?: string | null;
  eventData: Record<string, unknown>;
  status: EventStatus;
  rawData?: Record<string, unknown>;
  createdAt: Date;
}

export const PaginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});
export type Pagination = z.infer<typeof PaginationSchema>;

export const EventQuerySchema = PaginationSchema.extend({
  network: NetworkSchema.optional(),
  eventType: EventTypeSchema.optional(),
  account: z.string().optional(),
  assetCode: z.string().optional(),
  contractId: z.string().optional(),
  status: EventStatusSchema.optional(),
  fromLedger: z.string().optional(),
  toLedger: z.string().optional(),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
});
export type EventQuery = z.infer<typeof EventQuerySchema>;

export const DeliveryQuerySchema = PaginationSchema.extend({
  subscriptionId: z.string().optional(),
  status: DeliveryStatusSchema.optional(),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
});
export type DeliveryQuery = z.infer<typeof DeliveryQuerySchema>;

export const ApiResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.boolean(),
    data: dataSchema.optional(),
    error: z.object({
      code: z.string(),
      message: z.string(),
      details: z.record(z.unknown()).optional(),
    }).optional(),
    meta: z.object({
      page: z.number().optional(),
      limit: z.number().optional(),
      total: z.number().optional(),
      totalPages: z.number().optional(),
    }).optional(),
  });

export type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
};

export const StellarAccountSchema = z.string().regex(/^G[A-Z0-9]{55}$/);
export const StellarTransactionHashSchema = z.string().regex(/^[0-9a-f]{64}$/i);
export const StellarContractIdSchema = z.string().regex(/^C[A-Z0-9]{55}$/);
export const StellarAssetCodeSchema = z.string().regex(/^[A-Z0-9]{1,12}$/);
export const StellarAssetIssuerSchema = StellarAccountSchema;