import { Request, Response, NextFunction } from 'express';
export interface WebhookVerificationConfig {
    toleranceMs: number;
}
export declare const DEFAULT_TOLERANCE_MS: number;
export declare function createWebhookVerificationMiddleware(config?: WebhookVerificationConfig): (req: Request, res: Response, next: NextFunction) => void;
export declare function generateWebhookHeaders(payload: object, secret: string): Record<string, string>;
export declare function verifyWebhookPayload(payload: object, secret: string, signature: string): boolean;
export interface VerifiedWebhookRequest extends Request {
    stellarpulse: {
        deliveryId: string | undefined;
        eventId: string | undefined;
        timestamp: number;
    };
}
//# sourceMappingURL=webhook-verification.d.ts.map