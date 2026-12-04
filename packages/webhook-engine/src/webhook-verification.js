"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_TOLERANCE_MS = void 0;
exports.createWebhookVerificationMiddleware = createWebhookVerificationMiddleware;
exports.generateWebhookHeaders = generateWebhookHeaders;
exports.verifyWebhookPayload = verifyWebhookPayload;
const shared_1 = require("@stellarpulse/shared");
exports.DEFAULT_TOLERANCE_MS = 5 * 60 * 1000;
function createWebhookVerificationMiddleware(config = { toleranceMs: exports.DEFAULT_TOLERANCE_MS }) {
    return (req, res, next) => {
        const signature = req.headers['x-stellarpulse-signature'];
        const timestamp = req.headers['x-stellarpulse-timestamp'];
        const deliveryId = req.headers['x-stellarpulse-delivery'];
        const eventId = req.headers['x-stellarpulse-event'];
        if (!signature) {
            res.status(401).json({ error: 'Missing signature header' });
            return;
        }
        if (!timestamp) {
            res.status(401).json({ error: 'Missing timestamp header' });
            return;
        }
        const now = Date.now();
        const requestTime = new Date(timestamp).getTime();
        if (Math.abs(now - requestTime) > config.toleranceMs) {
            res.status(401).json({ error: 'Request timestamp outside tolerance' });
            return;
        }
        const payload = JSON.stringify(req.body);
        const secret = process.env.WEBHOOK_VERIFICATION_SECRET ?? '';
        if (!(0, shared_1.verifySignature)(payload, secret, signature)) {
            res.status(401).json({ error: 'Invalid signature' });
            return;
        }
        req.stellarpulse = {
            deliveryId,
            eventId,
            timestamp: requestTime,
        };
        next();
    };
}
function generateWebhookHeaders(payload, secret) {
    const payloadString = JSON.stringify(payload);
    const signature = (0, shared_1.generateSignature)(payloadString, secret);
    const timestamp = new Date().toISOString();
    const deliveryId = `wh_${require('crypto').randomBytes(16).toString('hex')}`;
    const eventId = `evt_${require('crypto').randomBytes(16).toString('hex')}`;
    return {
        'Content-Type': 'application/json',
        'User-Agent': 'StellarPulse/1.0',
        'X-StellarPulse-Delivery': deliveryId,
        'X-StellarPulse-Event': eventId,
        'X-StellarPulse-Signature': signature,
        'X-StellarPulse-Timestamp': timestamp,
    };
}
function verifyWebhookPayload(payload, secret, signature) {
    const payloadString = JSON.stringify(payload);
    return (0, shared_1.verifySignature)(payloadString, secret, signature);
}
//# sourceMappingURL=webhook-verification.js.map