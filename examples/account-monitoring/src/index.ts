import axios from 'axios';
import WebSocket from 'ws';
import 'dotenv/config';

const API_URL = process.env.STELLARPULSE_API_URL ?? 'http://localhost:3001/api/v1';
const API_KEY = process.env.STELLARPULSE_API_KEY ?? '';
const ACCOUNT_TO_MONITOR = process.env.STELLAR_ACCOUNT ?? 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

async function createSubscription() {
  console.log('🔧 Creating account monitoring subscription...');

  const response = await axios.post<ApiResponse<any>>(
    `${API_URL}/subscriptions`,
    {
      name: `Account Monitor: ${ACCOUNT_TO_MONITOR}`,
      description: `Monitor all activity for account ${ACCOUNT_TO_MONITOR}`,
      network: 'TESTNET',
      eventType: 'ACCOUNT_ACTIVITY',
      filters: {
        account: ACCOUNT_TO_MONITOR,
      },
      webhookUrl: `${process.env.WEBHOOK_URL ?? 'https://your-ngrok-url.ngrok-free.app'}/webhooks/stellar`,
    },
    {
      headers: {
        'X-API-Key': API_KEY,
        'Content-Type': 'application/json',
      },
    }
  );

  if (!response.data.success) {
    throw new Error(`Failed to create subscription: ${response.data.error?.message}`);
  }

  console.log('✅ Subscription created:', response.data.data.id);
  return response.data.data;
}

async function listEvents() {
  console.log('\n📋 Fetching recent events...');

  const response = await axios.get<ApiResponse<any>>(`${API_URL}/events`, {
    params: {
      account: ACCOUNT_TO_MONITOR,
      limit: 10,
      network: 'TESTNET',
    },
    headers: {
      'X-API-Key': API_KEY,
    },
  });

  if (!response.data.success) {
    throw new Error(`Failed to fetch events: ${response.data.error?.message}`);
  }

  console.log(`Found ${response.data.meta?.total ?? 0} total events`);
  console.log('Recent events:');

  for (const event of response.data.data) {
    console.log(`  - [${event.eventType}] Ledger ${event.ledgerSequence} | ${event.status} | ${event.transactionHash?.slice(0, 16)}...`);
  }

  return response.data.data;
}

async function testWebhook() {
  console.log('\n🧪 Testing webhook delivery...');

  const response = await axios.post<ApiResponse<any>>(
    `${API_URL}/subscriptions/test-webhook`,
    {},
    {
      headers: {
        'X-API-Key': API_KEY,
      },
    }
  );

  console.log('Test webhook result:', response.data);
}

async function main() {
  console.log('🚀 StellarPulse Account Monitoring Example');
  console.log('==========================================\n');
  console.log(`Monitoring account: ${ACCOUNT_TO_MONITOR}`);
  console.log(`API URL: ${API_URL}\n`);

  if (!API_KEY) {
    console.error('❌ STELLARPULSE_API_KEY environment variable required');
    console.log('   Get your API key from the StellarPulse dashboard');
    process.exit(1);
  }

  try {
    // Create subscription
    await createSubscription();

    // List recent events
    await listEvents();

    console.log('\n✨ Setup complete!');
    console.log('   - Subscription created for account monitoring');
    console.log('   - Webhook will receive real-time events');
    console.log('   - Check your webhook consumer for incoming events');
    console.log('\n📝 Next steps:');
    console.log('   1. Run a webhook consumer (see examples/webhook-consumer)');
    console.log('   2. Send a test transaction to the monitored account');
    console.log('   3. Watch events arrive in real-time!');

  } catch (error: any) {
    console.error('\n❌ Error:', error.response?.data?.error?.message ?? error.message);
    process.exit(1);
  }
}

main();