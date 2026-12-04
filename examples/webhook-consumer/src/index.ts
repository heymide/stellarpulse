import express from 'express';
import bodyParser from 'body-parser';
import { createHash, timingSafeEqual } from 'crypto';

const app = express();
const PORT = process.env.PORT ?? 3002;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET ?? '';

interface StellarPulseWebhook {
  eventId: string;
  eventType: string;
  network: string;
  transactionHash?: string;
  ledgerSequence: string;
  sourceAccount?: string;
  assetCode?: string;
  assetIssuer?: string;
  contractId?: string;
  eventTopic?: string;
  timestamp: string;
  data: Record<string, unknown>;
}

function verifySignature(payload: string, secret: string, signature: string): boolean {
  const expected = createHash('sha256').update(`${payload}.${secret}`).digest('hex');
  return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

app.use(bodyParser.json({
  verify: (req, _res, buf) => {
    (req as any).rawBody = buf.toString();
  }
}));

app.post('/webhooks/stellar', (req, res) => {
  const signature = req.headers['x-stellarpulse-signature'] as string;
  const deliveryId = req.headers['x-stellarpulse-delivery'] as string;
  const eventId = req.headers['x-stellarpulse-event'] as string;
  const timestamp = req.headers['x-stellarpulse-timestamp'] as string;

  console.log(`\n📩 Webhook received:`);
  console.log(`   Delivery ID: ${deliveryId}`);
  console.log(`   Event ID: ${eventId}`);
  console.log(`   Timestamp: ${timestamp}`);

  if (!signature) {
    console.log('   ❌ Missing signature header');
    return res.status(401).json({ error: 'Missing signature' });
  }

  if (!WEBHOOK_SECRET) {
    console.log('   ⚠️  No webhook secret configured, skipping verification');
  } else {
    const payload = (req as any).rawBody;
    if (!verifySignature(payload, WEBHOOK_SECRET, signature)) {
      console.log('   ❌ Invalid signature');
      return res.status(401).json({ error: 'Invalid signature' });
    }
    console.log('   ✅ Signature verified');
  }

  const event = req.body as StellarPulseWebhook;

  console.log(`   Event Type: ${event.eventType}`);
  console.log(`   Network: ${event.network}`);
  console.log(`   Ledger: ${event.ledgerSequence}`);
  console.log(`   Transaction: ${event.transactionHash ?? 'N/A'}`);
  console.log(`   Source Account: ${event.sourceAccount ?? 'N/A'}`);

  if (event.assetCode) {
    console.log(`   Asset: ${event.assetCode} (${event.assetIssuer ?? 'native'})`);
  }

  if (event.contractId) {
    console.log(`   Contract: ${event.contractId}`);
    console.log(`   Topic: ${event.eventTopic ?? 'N/A'}`);
  }

  console.log(`   Data:`, JSON.stringify(event.data, null, 2));

  switch (event.eventType) {
    case 'XLM_PAYMENT':
      handleXlmPayment(event);
      break;
    case 'ASSET_TRANSFER':
      handleAssetTransfer(event);
      break;
    case 'ACCOUNT_ACTIVITY':
      handleAccountActivity(event);
      break;
    case 'SOROBAN_CONTRACT_EVENT':
      handleSorobanEvent(event);
      break;
    case 'TRANSACTION_STATUS':
      handleTransactionStatus(event);
      break;
    default:
      console.log(`   ⚠️  Unknown event type: ${event.eventType}`);
  }

  res.json({ success: true, message: 'Webhook processed' });
});

function handleXlmPayment(event: StellarPulseWebhook): void {
  const { amount, from, to } = event.data;
  console.log(`   💰 XLM Payment: ${amount} XLM from ${from} to ${to}`);
}

function handleAssetTransfer(event: StellarPulseWebhook): void {
  const { amount, from, to, assetType } = event.data;
  console.log(`   💎 Asset Transfer: ${amount} ${event.assetCode} (${assetType}) from ${from} to ${to}`);
}

function handleAccountActivity(event: StellarPulseWebhook): void {
  const { operationType, operationIndex } = event.data;
  console.log(`   👤 Account Activity: ${operationType} (op ${operationIndex})`);
}

function handleSorobanEvent(event: StellarPulseWebhook): void {
  const { topic, value } = event.data;
  console.log(`   📋 Soroban Event: ${topic}`);
  console.log(`   Value:`, JSON.stringify(value, null, 2));
}

function handleTransactionStatus(event: StellarPulseWebhook): void {
  const { status } = event.data;
  console.log(`   📊 Transaction Status: ${status}`);
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`🚀 Webhook consumer listening on http://localhost:${PORT}`);
  console.log(`📍 Webhook endpoint: http://localhost:${PORT}/webhooks/stellar`);
  console.log(`🔐 Webhook secret: ${WEBHOOK_SECRET ? 'configured' : 'NOT SET (insecure!)'}`);
  console.log('\nTo test with ngrok:');
  console.log(`   ngrok http ${PORT}`);
  console.log('Then use the ngrok HTTPS URL as your webhook URL in StellarPulse');
});