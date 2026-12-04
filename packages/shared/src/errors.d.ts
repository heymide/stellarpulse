export declare class AppError extends Error {
    readonly code: string;
    readonly statusCode: number;
    readonly details?: Record<string, unknown> | undefined;
    constructor(code: string, message: string, statusCode?: number, details?: Record<string, unknown> | undefined);
}
export declare class ValidationError extends AppError {
    constructor(message: string, details?: Record<string, unknown>);
}
export declare class AuthenticationError extends AppError {
    constructor(message?: string);
}
export declare class AuthorizationError extends AppError {
    constructor(message?: string);
}
export declare class NotFoundError extends AppError {
    constructor(resource: string, id?: string);
}
export declare class ConflictError extends AppError {
    constructor(message: string);
}
export declare class RateLimitError extends AppError {
    readonly retryAfter?: number | undefined;
    constructor(message?: string, retryAfter?: number | undefined);
}
export declare class ExternalServiceError extends AppError {
    readonly originalError?: Error | undefined;
    constructor(service: string, message: string, originalError?: Error | undefined);
}
export declare class WebhookDeliveryError extends AppError {
    readonly deliveryId: string;
    readonly attemptNumber: number;
    readonly isRetryable: boolean;
    constructor(message: string, deliveryId: string, attemptNumber: number, isRetryable?: boolean);
}
export declare class StellarSDKError extends AppError {
    readonly originalError?: Error | undefined;
    constructor(operation: string, message: string, originalError?: Error | undefined);
}
export declare function isAppError(error: unknown): error is AppError;
export declare function isRetryableError(error: unknown): boolean;
//# sourceMappingURL=errors.d.ts.map