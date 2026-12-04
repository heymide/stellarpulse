import { z } from 'zod';
export declare const NetworkSchema: z.ZodEnum<["TESTNET", "MAINNET", "FUTURENET"]>;
export type Network = z.infer<typeof NetworkSchema>;
export declare const EventTypeSchema: z.ZodEnum<["ACCOUNT_ACTIVITY", "XLM_PAYMENT", "ASSET_TRANSFER", "TRANSACTION_STATUS", "SOROBAN_CONTRACT_EVENT", "SOROBAN_CONTRACT_INVOCATION"]>;
export type EventType = z.infer<typeof EventTypeSchema>;
export declare const EventStatusSchema: z.ZodEnum<["OBSERVED", "INCLUDED", "SUCCESS", "FAILED", "FINALIZED"]>;
export type EventStatus = z.infer<typeof EventStatusSchema>;
export declare const DeliveryStatusSchema: z.ZodEnum<["PENDING", "DELIVERED", "FAILED", "DEAD_LETTER"]>;
export type DeliveryStatus = z.infer<typeof DeliveryStatusSchema>;
export declare const AttemptStatusSchema: z.ZodEnum<["SUCCESS", "FAILED", "TIMEOUT", "ERROR"]>;
export type AttemptStatus = z.infer<typeof AttemptStatusSchema>;
export declare const EnvironmentSchema: z.ZodEnum<["DEVELOPMENT", "PRODUCTION"]>;
export type Environment = z.infer<typeof EnvironmentSchema>;
export declare const WorkerTypeSchema: z.ZodEnum<["INDEXER_HORIZON", "INDEXER_SOROBAN_RPC", "EVENT_PROCESSOR", "WEBHOOK_DELIVERY", "RETRY_PROCESSOR"]>;
export type WorkerType = z.infer<typeof WorkerTypeSchema>;
export declare const WorkerStatusEnumSchema: z.ZodEnum<["IDLE", "RUNNING", "PAUSED", "ERROR", "STOPPED"]>;
export type WorkerStatusEnum = z.infer<typeof WorkerStatusEnumSchema>;
export declare const SubscriptionFiltersSchema: z.ZodObject<{
    account: z.ZodOptional<z.ZodString>;
    assetCode: z.ZodOptional<z.ZodString>;
    assetIssuer: z.ZodOptional<z.ZodString>;
    contractId: z.ZodOptional<z.ZodString>;
    eventTopic: z.ZodOptional<z.ZodString>;
    transactionTypes: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    successStatus: z.ZodOptional<z.ZodBoolean>;
    minAmount: z.ZodOptional<z.ZodString>;
    maxAmount: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    account?: string | undefined;
    assetCode?: string | undefined;
    assetIssuer?: string | undefined;
    contractId?: string | undefined;
    eventTopic?: string | undefined;
    transactionTypes?: string[] | undefined;
    successStatus?: boolean | undefined;
    minAmount?: string | undefined;
    maxAmount?: string | undefined;
}, {
    account?: string | undefined;
    assetCode?: string | undefined;
    assetIssuer?: string | undefined;
    contractId?: string | undefined;
    eventTopic?: string | undefined;
    transactionTypes?: string[] | undefined;
    successStatus?: boolean | undefined;
    minAmount?: string | undefined;
    maxAmount?: string | undefined;
}>;
export type SubscriptionFilters = z.infer<typeof SubscriptionFiltersSchema>;
export declare const RetryPolicySchema: z.ZodObject<{
    maxAttempts: z.ZodDefault<z.ZodNumber>;
    baseDelayMs: z.ZodDefault<z.ZodNumber>;
    maxDelayMs: z.ZodDefault<z.ZodNumber>;
    backoffMultiplier: z.ZodDefault<z.ZodNumber>;
    retryableStatusCodes: z.ZodDefault<z.ZodArray<z.ZodNumber, "many">>;
}, "strip", z.ZodTypeAny, {
    maxAttempts: number;
    baseDelayMs: number;
    maxDelayMs: number;
    backoffMultiplier: number;
    retryableStatusCodes: number[];
}, {
    maxAttempts?: number | undefined;
    baseDelayMs?: number | undefined;
    maxDelayMs?: number | undefined;
    backoffMultiplier?: number | undefined;
    retryableStatusCodes?: number[] | undefined;
}>;
export type RetryPolicy = z.infer<typeof RetryPolicySchema>;
export declare const CreateSubscriptionSchema: z.ZodObject<{
    name: z.ZodString;
    description: z.ZodOptional<z.ZodString>;
    network: z.ZodEnum<["TESTNET", "MAINNET", "FUTURENET"]>;
    eventType: z.ZodEnum<["ACCOUNT_ACTIVITY", "XLM_PAYMENT", "ASSET_TRANSFER", "TRANSACTION_STATUS", "SOROBAN_CONTRACT_EVENT", "SOROBAN_CONTRACT_INVOCATION"]>;
    filters: z.ZodObject<{
        account: z.ZodOptional<z.ZodString>;
        assetCode: z.ZodOptional<z.ZodString>;
        assetIssuer: z.ZodOptional<z.ZodString>;
        contractId: z.ZodOptional<z.ZodString>;
        eventTopic: z.ZodOptional<z.ZodString>;
        transactionTypes: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        successStatus: z.ZodOptional<z.ZodBoolean>;
        minAmount: z.ZodOptional<z.ZodString>;
        maxAmount: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        account?: string | undefined;
        assetCode?: string | undefined;
        assetIssuer?: string | undefined;
        contractId?: string | undefined;
        eventTopic?: string | undefined;
        transactionTypes?: string[] | undefined;
        successStatus?: boolean | undefined;
        minAmount?: string | undefined;
        maxAmount?: string | undefined;
    }, {
        account?: string | undefined;
        assetCode?: string | undefined;
        assetIssuer?: string | undefined;
        contractId?: string | undefined;
        eventTopic?: string | undefined;
        transactionTypes?: string[] | undefined;
        successStatus?: boolean | undefined;
        minAmount?: string | undefined;
        maxAmount?: string | undefined;
    }>;
    webhookUrl: z.ZodString;
    webhookSecret: z.ZodOptional<z.ZodString>;
    retryPolicy: z.ZodOptional<z.ZodObject<{
        maxAttempts: z.ZodDefault<z.ZodNumber>;
        baseDelayMs: z.ZodDefault<z.ZodNumber>;
        maxDelayMs: z.ZodDefault<z.ZodNumber>;
        backoffMultiplier: z.ZodDefault<z.ZodNumber>;
        retryableStatusCodes: z.ZodDefault<z.ZodArray<z.ZodNumber, "many">>;
    }, "strip", z.ZodTypeAny, {
        maxAttempts: number;
        baseDelayMs: number;
        maxDelayMs: number;
        backoffMultiplier: number;
        retryableStatusCodes: number[];
    }, {
        maxAttempts?: number | undefined;
        baseDelayMs?: number | undefined;
        maxDelayMs?: number | undefined;
        backoffMultiplier?: number | undefined;
        retryableStatusCodes?: number[] | undefined;
    }>>;
}, "strip", z.ZodTypeAny, {
    name: string;
    network: "TESTNET" | "MAINNET" | "FUTURENET";
    eventType: "ACCOUNT_ACTIVITY" | "XLM_PAYMENT" | "ASSET_TRANSFER" | "TRANSACTION_STATUS" | "SOROBAN_CONTRACT_EVENT" | "SOROBAN_CONTRACT_INVOCATION";
    filters: {
        account?: string | undefined;
        assetCode?: string | undefined;
        assetIssuer?: string | undefined;
        contractId?: string | undefined;
        eventTopic?: string | undefined;
        transactionTypes?: string[] | undefined;
        successStatus?: boolean | undefined;
        minAmount?: string | undefined;
        maxAmount?: string | undefined;
    };
    webhookUrl: string;
    description?: string | undefined;
    webhookSecret?: string | undefined;
    retryPolicy?: {
        maxAttempts: number;
        baseDelayMs: number;
        maxDelayMs: number;
        backoffMultiplier: number;
        retryableStatusCodes: number[];
    } | undefined;
}, {
    name: string;
    network: "TESTNET" | "MAINNET" | "FUTURENET";
    eventType: "ACCOUNT_ACTIVITY" | "XLM_PAYMENT" | "ASSET_TRANSFER" | "TRANSACTION_STATUS" | "SOROBAN_CONTRACT_EVENT" | "SOROBAN_CONTRACT_INVOCATION";
    filters: {
        account?: string | undefined;
        assetCode?: string | undefined;
        assetIssuer?: string | undefined;
        contractId?: string | undefined;
        eventTopic?: string | undefined;
        transactionTypes?: string[] | undefined;
        successStatus?: boolean | undefined;
        minAmount?: string | undefined;
        maxAmount?: string | undefined;
    };
    webhookUrl: string;
    description?: string | undefined;
    webhookSecret?: string | undefined;
    retryPolicy?: {
        maxAttempts?: number | undefined;
        baseDelayMs?: number | undefined;
        maxDelayMs?: number | undefined;
        backoffMultiplier?: number | undefined;
        retryableStatusCodes?: number[] | undefined;
    } | undefined;
}>;
export type CreateSubscriptionInput = z.infer<typeof CreateSubscriptionSchema>;
export declare const UpdateSubscriptionSchema: z.ZodObject<Omit<{
    name: z.ZodOptional<z.ZodString>;
    description: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    network: z.ZodOptional<z.ZodEnum<["TESTNET", "MAINNET", "FUTURENET"]>>;
    eventType: z.ZodOptional<z.ZodEnum<["ACCOUNT_ACTIVITY", "XLM_PAYMENT", "ASSET_TRANSFER", "TRANSACTION_STATUS", "SOROBAN_CONTRACT_EVENT", "SOROBAN_CONTRACT_INVOCATION"]>>;
    filters: z.ZodOptional<z.ZodObject<{
        account: z.ZodOptional<z.ZodString>;
        assetCode: z.ZodOptional<z.ZodString>;
        assetIssuer: z.ZodOptional<z.ZodString>;
        contractId: z.ZodOptional<z.ZodString>;
        eventTopic: z.ZodOptional<z.ZodString>;
        transactionTypes: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        successStatus: z.ZodOptional<z.ZodBoolean>;
        minAmount: z.ZodOptional<z.ZodString>;
        maxAmount: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        account?: string | undefined;
        assetCode?: string | undefined;
        assetIssuer?: string | undefined;
        contractId?: string | undefined;
        eventTopic?: string | undefined;
        transactionTypes?: string[] | undefined;
        successStatus?: boolean | undefined;
        minAmount?: string | undefined;
        maxAmount?: string | undefined;
    }, {
        account?: string | undefined;
        assetCode?: string | undefined;
        assetIssuer?: string | undefined;
        contractId?: string | undefined;
        eventTopic?: string | undefined;
        transactionTypes?: string[] | undefined;
        successStatus?: boolean | undefined;
        minAmount?: string | undefined;
        maxAmount?: string | undefined;
    }>>;
    webhookUrl: z.ZodOptional<z.ZodString>;
    webhookSecret: z.ZodOptional<z.ZodOptional<z.ZodString>>;
    retryPolicy: z.ZodOptional<z.ZodOptional<z.ZodObject<{
        maxAttempts: z.ZodDefault<z.ZodNumber>;
        baseDelayMs: z.ZodDefault<z.ZodNumber>;
        maxDelayMs: z.ZodDefault<z.ZodNumber>;
        backoffMultiplier: z.ZodDefault<z.ZodNumber>;
        retryableStatusCodes: z.ZodDefault<z.ZodArray<z.ZodNumber, "many">>;
    }, "strip", z.ZodTypeAny, {
        maxAttempts: number;
        baseDelayMs: number;
        maxDelayMs: number;
        backoffMultiplier: number;
        retryableStatusCodes: number[];
    }, {
        maxAttempts?: number | undefined;
        baseDelayMs?: number | undefined;
        maxDelayMs?: number | undefined;
        backoffMultiplier?: number | undefined;
        retryableStatusCodes?: number[] | undefined;
    }>>>;
}, "network" | "eventType">, "strip", z.ZodTypeAny, {
    name?: string | undefined;
    description?: string | undefined;
    filters?: {
        account?: string | undefined;
        assetCode?: string | undefined;
        assetIssuer?: string | undefined;
        contractId?: string | undefined;
        eventTopic?: string | undefined;
        transactionTypes?: string[] | undefined;
        successStatus?: boolean | undefined;
        minAmount?: string | undefined;
        maxAmount?: string | undefined;
    } | undefined;
    webhookUrl?: string | undefined;
    webhookSecret?: string | undefined;
    retryPolicy?: {
        maxAttempts: number;
        baseDelayMs: number;
        maxDelayMs: number;
        backoffMultiplier: number;
        retryableStatusCodes: number[];
    } | undefined;
}, {
    name?: string | undefined;
    description?: string | undefined;
    filters?: {
        account?: string | undefined;
        assetCode?: string | undefined;
        assetIssuer?: string | undefined;
        contractId?: string | undefined;
        eventTopic?: string | undefined;
        transactionTypes?: string[] | undefined;
        successStatus?: boolean | undefined;
        minAmount?: string | undefined;
        maxAmount?: string | undefined;
    } | undefined;
    webhookUrl?: string | undefined;
    webhookSecret?: string | undefined;
    retryPolicy?: {
        maxAttempts?: number | undefined;
        baseDelayMs?: number | undefined;
        maxDelayMs?: number | undefined;
        backoffMultiplier?: number | undefined;
        retryableStatusCodes?: number[] | undefined;
    } | undefined;
}>;
export type UpdateSubscriptionInput = z.infer<typeof UpdateSubscriptionSchema>;
export declare const CreateApplicationSchema: z.ZodObject<{
    name: z.ZodString;
    description: z.ZodOptional<z.ZodString>;
    environment: z.ZodDefault<z.ZodEnum<["DEVELOPMENT", "PRODUCTION"]>>;
}, "strip", z.ZodTypeAny, {
    name: string;
    environment: "DEVELOPMENT" | "PRODUCTION";
    description?: string | undefined;
}, {
    name: string;
    description?: string | undefined;
    environment?: "DEVELOPMENT" | "PRODUCTION" | undefined;
}>;
export type CreateApplicationInput = z.infer<typeof CreateApplicationSchema>;
export declare const CreateApiKeySchema: z.ZodObject<{
    name: z.ZodString;
    expiresAt: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    name: string;
    expiresAt?: string | undefined;
}, {
    name: string;
    expiresAt?: string | undefined;
}>;
export type CreateApiKeyInput = z.infer<typeof CreateApiKeySchema>;
export declare const WebhookPayloadSchema: z.ZodObject<{
    eventId: z.ZodString;
    eventType: z.ZodEnum<["ACCOUNT_ACTIVITY", "XLM_PAYMENT", "ASSET_TRANSFER", "TRANSACTION_STATUS", "SOROBAN_CONTRACT_EVENT", "SOROBAN_CONTRACT_INVOCATION"]>;
    network: z.ZodEnum<["TESTNET", "MAINNET", "FUTURENET"]>;
    transactionHash: z.ZodOptional<z.ZodString>;
    ledgerSequence: z.ZodString;
    sourceAccount: z.ZodOptional<z.ZodString>;
    assetCode: z.ZodOptional<z.ZodString>;
    assetIssuer: z.ZodOptional<z.ZodString>;
    contractId: z.ZodOptional<z.ZodString>;
    eventTopic: z.ZodOptional<z.ZodString>;
    timestamp: z.ZodString;
    data: z.ZodRecord<z.ZodString, z.ZodUnknown>;
}, "strip", z.ZodTypeAny, {
    network: "TESTNET" | "MAINNET" | "FUTURENET";
    eventType: "ACCOUNT_ACTIVITY" | "XLM_PAYMENT" | "ASSET_TRANSFER" | "TRANSACTION_STATUS" | "SOROBAN_CONTRACT_EVENT" | "SOROBAN_CONTRACT_INVOCATION";
    eventId: string;
    ledgerSequence: string;
    timestamp: string;
    data: Record<string, unknown>;
    assetCode?: string | undefined;
    assetIssuer?: string | undefined;
    contractId?: string | undefined;
    eventTopic?: string | undefined;
    transactionHash?: string | undefined;
    sourceAccount?: string | undefined;
}, {
    network: "TESTNET" | "MAINNET" | "FUTURENET";
    eventType: "ACCOUNT_ACTIVITY" | "XLM_PAYMENT" | "ASSET_TRANSFER" | "TRANSACTION_STATUS" | "SOROBAN_CONTRACT_EVENT" | "SOROBAN_CONTRACT_INVOCATION";
    eventId: string;
    ledgerSequence: string;
    timestamp: string;
    data: Record<string, unknown>;
    assetCode?: string | undefined;
    assetIssuer?: string | undefined;
    contractId?: string | undefined;
    eventTopic?: string | undefined;
    transactionHash?: string | undefined;
    sourceAccount?: string | undefined;
}>;
export type WebhookPayload = z.infer<typeof WebhookPayloadSchema>;
export declare const PaginationSchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    page: number;
    limit: number;
}, {
    page?: number | undefined;
    limit?: number | undefined;
}>;
export type Pagination = z.infer<typeof PaginationSchema>;
export declare const EventQuerySchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
} & {
    network: z.ZodOptional<z.ZodEnum<["TESTNET", "MAINNET", "FUTURENET"]>>;
    eventType: z.ZodOptional<z.ZodEnum<["ACCOUNT_ACTIVITY", "XLM_PAYMENT", "ASSET_TRANSFER", "TRANSACTION_STATUS", "SOROBAN_CONTRACT_EVENT", "SOROBAN_CONTRACT_INVOCATION"]>>;
    account: z.ZodOptional<z.ZodString>;
    assetCode: z.ZodOptional<z.ZodString>;
    contractId: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodEnum<["OBSERVED", "INCLUDED", "SUCCESS", "FAILED", "FINALIZED"]>>;
    fromLedger: z.ZodOptional<z.ZodString>;
    toLedger: z.ZodOptional<z.ZodString>;
    fromDate: z.ZodOptional<z.ZodString>;
    toDate: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    page: number;
    limit: number;
    status?: "OBSERVED" | "INCLUDED" | "SUCCESS" | "FAILED" | "FINALIZED" | undefined;
    account?: string | undefined;
    assetCode?: string | undefined;
    contractId?: string | undefined;
    network?: "TESTNET" | "MAINNET" | "FUTURENET" | undefined;
    eventType?: "ACCOUNT_ACTIVITY" | "XLM_PAYMENT" | "ASSET_TRANSFER" | "TRANSACTION_STATUS" | "SOROBAN_CONTRACT_EVENT" | "SOROBAN_CONTRACT_INVOCATION" | undefined;
    fromLedger?: string | undefined;
    toLedger?: string | undefined;
    fromDate?: string | undefined;
    toDate?: string | undefined;
}, {
    status?: "OBSERVED" | "INCLUDED" | "SUCCESS" | "FAILED" | "FINALIZED" | undefined;
    account?: string | undefined;
    assetCode?: string | undefined;
    contractId?: string | undefined;
    network?: "TESTNET" | "MAINNET" | "FUTURENET" | undefined;
    eventType?: "ACCOUNT_ACTIVITY" | "XLM_PAYMENT" | "ASSET_TRANSFER" | "TRANSACTION_STATUS" | "SOROBAN_CONTRACT_EVENT" | "SOROBAN_CONTRACT_INVOCATION" | undefined;
    page?: number | undefined;
    limit?: number | undefined;
    fromLedger?: string | undefined;
    toLedger?: string | undefined;
    fromDate?: string | undefined;
    toDate?: string | undefined;
}>;
export type EventQuery = z.infer<typeof EventQuerySchema>;
export declare const DeliveryQuerySchema: z.ZodObject<{
    page: z.ZodDefault<z.ZodNumber>;
    limit: z.ZodDefault<z.ZodNumber>;
} & {
    subscriptionId: z.ZodOptional<z.ZodString>;
    status: z.ZodOptional<z.ZodEnum<["PENDING", "DELIVERED", "FAILED", "DEAD_LETTER"]>>;
    fromDate: z.ZodOptional<z.ZodString>;
    toDate: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    page: number;
    limit: number;
    status?: "FAILED" | "PENDING" | "DELIVERED" | "DEAD_LETTER" | undefined;
    fromDate?: string | undefined;
    toDate?: string | undefined;
    subscriptionId?: string | undefined;
}, {
    status?: "FAILED" | "PENDING" | "DELIVERED" | "DEAD_LETTER" | undefined;
    page?: number | undefined;
    limit?: number | undefined;
    fromDate?: string | undefined;
    toDate?: string | undefined;
    subscriptionId?: string | undefined;
}>;
export type DeliveryQuery = z.infer<typeof DeliveryQuerySchema>;
export declare const ApiResponseSchema: <T extends z.ZodTypeAny>(dataSchema: T) => z.ZodObject<{
    success: z.ZodBoolean;
    data: z.ZodOptional<T>;
    error: z.ZodOptional<z.ZodObject<{
        code: z.ZodString;
        message: z.ZodString;
        details: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, "strip", z.ZodTypeAny, {
        code: string;
        message: string;
        details?: Record<string, unknown> | undefined;
    }, {
        code: string;
        message: string;
        details?: Record<string, unknown> | undefined;
    }>>;
    meta: z.ZodOptional<z.ZodObject<{
        page: z.ZodOptional<z.ZodNumber>;
        limit: z.ZodOptional<z.ZodNumber>;
        total: z.ZodOptional<z.ZodNumber>;
        totalPages: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        page?: number | undefined;
        limit?: number | undefined;
        total?: number | undefined;
        totalPages?: number | undefined;
    }, {
        page?: number | undefined;
        limit?: number | undefined;
        total?: number | undefined;
        totalPages?: number | undefined;
    }>>;
}, "strip", z.ZodTypeAny, z.objectUtil.addQuestionMarks<z.baseObjectOutputType<{
    success: z.ZodBoolean;
    data: z.ZodOptional<T>;
    error: z.ZodOptional<z.ZodObject<{
        code: z.ZodString;
        message: z.ZodString;
        details: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, "strip", z.ZodTypeAny, {
        code: string;
        message: string;
        details?: Record<string, unknown> | undefined;
    }, {
        code: string;
        message: string;
        details?: Record<string, unknown> | undefined;
    }>>;
    meta: z.ZodOptional<z.ZodObject<{
        page: z.ZodOptional<z.ZodNumber>;
        limit: z.ZodOptional<z.ZodNumber>;
        total: z.ZodOptional<z.ZodNumber>;
        totalPages: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        page?: number | undefined;
        limit?: number | undefined;
        total?: number | undefined;
        totalPages?: number | undefined;
    }, {
        page?: number | undefined;
        limit?: number | undefined;
        total?: number | undefined;
        totalPages?: number | undefined;
    }>>;
}>, any> extends infer T_1 ? { [k in keyof T_1]: T_1[k]; } : never, z.baseObjectInputType<{
    success: z.ZodBoolean;
    data: z.ZodOptional<T>;
    error: z.ZodOptional<z.ZodObject<{
        code: z.ZodString;
        message: z.ZodString;
        details: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, "strip", z.ZodTypeAny, {
        code: string;
        message: string;
        details?: Record<string, unknown> | undefined;
    }, {
        code: string;
        message: string;
        details?: Record<string, unknown> | undefined;
    }>>;
    meta: z.ZodOptional<z.ZodObject<{
        page: z.ZodOptional<z.ZodNumber>;
        limit: z.ZodOptional<z.ZodNumber>;
        total: z.ZodOptional<z.ZodNumber>;
        totalPages: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        page?: number | undefined;
        limit?: number | undefined;
        total?: number | undefined;
        totalPages?: number | undefined;
    }, {
        page?: number | undefined;
        limit?: number | undefined;
        total?: number | undefined;
        totalPages?: number | undefined;
    }>>;
}> extends infer T_2 ? { [k_1 in keyof T_2]: T_2[k_1]; } : never>;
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
export declare const StellarAccountSchema: z.ZodString;
export declare const StellarTransactionHashSchema: z.ZodString;
export declare const StellarContractIdSchema: z.ZodString;
export declare const StellarAssetCodeSchema: z.ZodString;
export declare const StellarAssetIssuerSchema: z.ZodString;
//# sourceMappingURL=types.d.ts.map