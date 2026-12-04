export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 500,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super('VALIDATION_ERROR', message, 400, details);
    this.name = 'ValidationError';
  }
}

export class AuthenticationError extends AppError {
  constructor(message: string = 'Authentication required') {
    super('AUTHENTICATION_ERROR', message, 401);
    this.name = 'AuthenticationError';
  }
}

export class AuthorizationError extends AppError {
  constructor(message: string = 'Insufficient permissions') {
    super('AUTHORIZATION_ERROR', message, 403);
    this.name = 'AuthorizationError';
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    super('NOT_FOUND', `${resource}${id ? ` (${id})` : ''} not found`, 404);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super('CONFLICT', message, 409);
    this.name = 'ConflictError';
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = 'Rate limit exceeded', public readonly retryAfter?: number) {
    super('RATE_LIMIT_EXCEEDED', message, 429);
    this.name = 'RateLimitError';
  }
}

export class ExternalServiceError extends AppError {
  constructor(service: string, message: string, public readonly originalError?: Error) {
    super('EXTERNAL_SERVICE_ERROR', `${service}: ${message}`, 502, { service });
    this.name = 'ExternalServiceError';
  }
}

export class WebhookDeliveryError extends AppError {
  constructor(
    message: string,
    public readonly deliveryId: string,
    public readonly attemptNumber: number,
    public readonly isRetryable: boolean = true
  ) {
    super('WEBHOOK_DELIVERY_ERROR', message, 500);
    this.name = 'WebhookDeliveryError';
  }
}

export class StellarSDKError extends AppError {
  constructor(operation: string, message: string, public readonly originalError?: Error) {
    super('STELLAR_SDK_ERROR', `Stellar SDK error during ${operation}: ${message}`, 502);
    this.name = 'StellarSDKError';
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function isRetryableError(error: unknown): boolean {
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