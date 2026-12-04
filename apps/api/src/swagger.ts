import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { Express } from 'express';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'StellarPulse API',
      version: '0.1.0',
      description: 'Real-time Stellar blockchain event indexing, monitoring and webhook infrastructure',
      contact: {
        name: 'StellarPulse',
        url: 'https://github.com/stellarpulse/stellarpulse',
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT',
      },
    },
    servers: [
      {
        url: 'http://localhost:3001/api/v1',
        description: 'Development server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
        apiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'X-API-Key',
        },
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            error: {
              type: 'object',
              properties: {
                code: { type: 'string' },
                message: { type: 'string' },
                details: { type: 'object' },
              },
            },
          },
        },
        User: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            email: { type: 'string' },
            name: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        Application: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            description: { type: 'string' },
            environment: { type: 'string', enum: ['DEVELOPMENT', 'PRODUCTION'] },
            userId: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        ApiKey: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            keyPrefix: { type: 'string' },
            key: { type: 'string' },
            lastUsedAt: { type: 'string', format: 'date-time', nullable: true },
            revokedAt: { type: 'string', format: 'date-time', nullable: true },
            expiresAt: { type: 'string', format: 'date-time', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        Subscription: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            description: { type: 'string' },
            network: { type: 'string', enum: ['TESTNET', 'MAINNET', 'FUTURENET'] },
            eventType: { type: 'string', enum: ['ACCOUNT_ACTIVITY', 'XLM_PAYMENT', 'ASSET_TRANSFER', 'TRANSACTION_STATUS', 'SOROBAN_CONTRACT_EVENT', 'SOROBAN_CONTRACT_INVOCATION'] },
            filters: { type: 'object' },
            webhookUrl: { type: 'string', format: 'uri' },
            isActive: { type: 'boolean' },
            retryPolicy: { type: 'object' },
            applicationId: { type: 'string' },
            userId: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        IndexedEvent: {
          type: 'object',
          properties: {
            eventId: { type: 'string' },
            network: { type: 'string', enum: ['TESTNET', 'MAINNET', 'FUTURENET'] },
            eventType: { type: 'string', enum: ['ACCOUNT_ACTIVITY', 'XLM_PAYMENT', 'ASSET_TRANSFER', 'TRANSACTION_STATUS', 'SOROBAN_CONTRACT_EVENT', 'SOROBAN_CONTRACT_INVOCATION'] },
            ledgerSequence: { type: 'string' },
            transactionHash: { type: 'string', nullable: true },
            sourceAccount: { type: 'string', nullable: true },
            assetCode: { type: 'string', nullable: true },
            assetIssuer: { type: 'string', nullable: true },
            contractId: { type: 'string', nullable: true },
            eventTopic: { type: 'string', nullable: true },
            eventData: { type: 'object' },
            status: { type: 'string', enum: ['OBSERVED', 'INCLUDED', 'SUCCESS', 'FAILED', 'FINALIZED'] },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        WebhookDelivery: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            deliveryId: { type: 'string' },
            subscriptionId: { type: 'string' },
            eventId: { type: 'string' },
            url: { type: 'string' },
            payload: { type: 'object' },
            signature: { type: 'string', nullable: true },
            status: { type: 'string', enum: ['PENDING', 'DELIVERED', 'FAILED', 'DEAD_LETTER'] },
            attempts: { type: 'integer' },
            maxAttempts: { type: 'integer' },
            nextRetryAt: { type: 'string', format: 'date-time', nullable: true },
            lastAttemptAt: { type: 'string', format: 'date-time', nullable: true },
            completedAt: { type: 'string', format: 'date-time', nullable: true },
            errorMessage: { type: 'string', nullable: true },
            responseCode: { type: 'integer', nullable: true },
            responseBody: { type: 'string', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }, { apiKeyAuth: [] }],
    tags: [
      { name: 'Authentication', description: 'User authentication and session management' },
      { name: 'Applications', description: 'Application management' },
      { name: 'API Keys', description: 'API key management' },
      { name: 'Subscriptions', description: 'Event subscription management' },
      { name: 'Events', description: 'Indexed blockchain events' },
      { name: 'Deliveries', description: 'Webhook delivery management' },
      { name: 'Health', description: 'System health checks' },
    ],
  },
  apis: ['./src/routes/*.ts'],
};

const specs = swaggerJsdoc(options);

export function setupSwagger(app: Express): void {
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(specs, {
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: 'StellarPulse API Documentation',
  }));

  app.get('/api/docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(specs);
  });
}