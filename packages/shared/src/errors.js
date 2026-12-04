"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StellarSDKError = exports.WebhookDeliveryError = exports.ExternalServiceError = exports.RateLimitError = exports.ConflictError = exports.NotFoundError = exports.AuthorizationError = exports.AuthenticationError = exports.ValidationError = exports.AppError = void 0;
exports.isAppError = isAppError;
exports.isRetryableError = isRetryableError;
class AppError extends Error {
    code;
    statusCode;
    details;
    constructor(code, message, statusCode = 500, details) {
        super(message);
        this.code = code;
        this.statusCode = statusCode;
        this.details = details;
        this.name = 'AppError';
        Error.captureStackTrace(this, this.constructor);
    }
}
exports.AppError = AppError;
class ValidationError extends AppError {
    constructor(message, details) {
        super('VALIDATION_ERROR', message, 400, details);
        this.name = 'ValidationError';
    }
}
exports.ValidationError = ValidationError;
class AuthenticationError extends AppError {
    constructor(message = 'Authentication required') {
        super('AUTHENTICATION_ERROR', message, 401);
        this.name = 'AuthenticationError';
    }
}
exports.AuthenticationError = AuthenticationError;
class AuthorizationError extends AppError {
    constructor(message = 'Insufficient permissions') {
        super('AUTHORIZATION_ERROR', message, 403);
        this.name = 'AuthorizationError';
    }
}
exports.AuthorizationError = AuthorizationError;
class NotFoundError extends AppError {
    constructor(resource, id) {
        super('NOT_FOUND', `${resource}${id ? ` (${id})` : ''} not found`, 404);
        this.name = 'NotFoundError';
    }
}
exports.NotFoundError = NotFoundError;
class ConflictError extends AppError {
    constructor(message) {
        super('CONFLICT', message, 409);
        this.name = 'ConflictError';
    }
}
exports.ConflictError = ConflictError;
class RateLimitError extends AppError {
    retryAfter;
    constructor(message = 'Rate limit exceeded', retryAfter) {
        super('RATE_LIMIT_EXCEEDED', message, 429);
        this.retryAfter = retryAfter;
        this.name = 'RateLimitError';
    }
}
exports.RateLimitError = RateLimitError;
class ExternalServiceError extends AppError {
    originalError;
    constructor(service, message, originalError) {
        super('EXTERNAL_SERVICE_ERROR', `${service}: ${message}`, 502, { service });
        this.originalError = originalError;
        this.name = 'ExternalServiceError';
    }
}
exports.ExternalServiceError = ExternalServiceError;
class WebhookDeliveryError extends AppError {
    deliveryId;
    attemptNumber;
    isRetryable;
    constructor(message, deliveryId, attemptNumber, isRetryable = true) {
        super('WEBHOOK_DELIVERY_ERROR', message, 500);
        this.deliveryId = deliveryId;
        this.attemptNumber = attemptNumber;
        this.isRetryable = isRetryable;
        this.name = 'WebhookDeliveryError';
    }
}
exports.WebhookDeliveryError = WebhookDeliveryError;
class StellarSDKError extends AppError {
    originalError;
    constructor(operation, message, originalError) {
        super('STELLAR_SDK_ERROR', `Stellar SDK error during ${operation}: ${message}`, 502);
        this.originalError = originalError;
        this.name = 'StellarSDKError';
    }
}
exports.StellarSDKError = StellarSDKError;
function isAppError(error) {
    return error instanceof AppError;
}
function isRetryableError(error) {
    if (error instanceof WebhookDeliveryError) {
        return error.isRetryable;
    }
    if (error instanceof ExternalServiceError) {
        return true;
    }
    if (error instanceof RateLimitError) {
        return true;
    }
    return false;
}
//# sourceMappingURL=errors.js.map