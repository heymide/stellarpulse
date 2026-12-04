import axios from 'axios';
import 'dotenv/config';

const API_URL = process.env.STELLARPULSE_API_URL ?? 'http://localhost:3001/api/v1';
const API_KEY = process.env.STELLARPULSE_API_KEY ?? '';
const CONTRACT_ID = process.env.SOROBAN_CONTRACT_ID ?? 'CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX';

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

async function createSorobanSubscription() {
  console.log('🔧 Creating Soroban contract event subscription...');

  const response = await axios.post<ApiResponse<any>>(
    `${API_URL}/subscriptions`,
    {
      name: `Soroban Events: ${CONTRACT_ID}`,
      description: `Monitor all events from contract ${CONTRACT_ID}`,
      network: 'TESTNET',
      eventType: 'SOROBAN_CONTRACT_EVENT',
      filters: {
        contractId: CONTRACT_ID,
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

  console.log('✅ Soroban subscription created:', response.data.data.id);
  return response.data.data;
}

async function createSorobanInvocationSubscription() {
  console.log('🔧 Creating Soroban contract invocation subscription...');

  const response = await axios.post<ApiResponse<any>>(
    `${API_URL}/subscriptions`,
    {
      name: `Soroban Invocations: ${CONTRACT_ID}`,
      description: `Monitor all invocations of contract ${CONTRACT_ID}`,
      network: 'TESTNET',
      eventType: 'SOROBAN_CONTRACT_INVOCATION',
      filters: {
        contractId: CONTRACT_ID,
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

  console.log('✅ Soroban invocation subscription created:', response.data.data.id);
  return response.data.data;
}

async function listSorobanEvents() {
  console.log('\n📋 Fetching recent Soroban events...');

  const [eventsRes, invocationsRes] = await Promise.all([
    axios.get<ApiResponse<any>>(`${API_URL}/events`, {
      params: {
        contractId: CONTRACT_ID,
        eventType: 'SOROBAN_CONTRACT_EVENT',
        limit: 10,
        network: 'TESTNET',
      },
      headers: { 'X-API-Key': API_KEY },
    }),
    axios.get<ApiResponse<any>>(`${API_URL}/events`, {
      params: {
        contractId: CONTRACT_ID,
        eventType: 'SOROBAN_CONTRACT_INVOCATION',
        limit: 10,
        network: 'TESTNET',
      },
      headers: { 'X-API-Key': API_KEY },
    }),
  ]);

  console.log(`Contract Events: ${eventsRes.data.meta?.total ?? 0} total`);
  for (const event of eventsRes.data.data) {
    console.log(`  - [${event.eventTopic}] Ledger ${event.ledgerSequence} | ${event.transactionHash?.slice(0, 16)}...`);
  }

  console.log(`Contract Invocations: ${invocationsRes.data.meta?.total ?? 0} total`);
  for (const event of invocationsRes.data.data) {
    console.log(`  - [${event.eventData.functionName ?? 'unknown'}] Ledger ${event.ledgerSequence} | ${event.transactionHash?.slice(0, 16)}...`);
  }
}

async function main() {
  console.log('🚀 StellarPulse Soroban Events Example');
  console.log('======================================\n');
  console.log(`Monitoring contract: ${CONTRACT_ID}`);
  console.log(`API URL: ${API_URL}\n`);

  if (!API_KEY) {
    console.error('❌ STELLARPULSE_API_KEY environment variable required');
    process.exit(1);
  }

  if (CONTRACT_ID.startsWith('CXXXXXXXX')) {
    console.error('❌ SOROBAN_CONTRACT_ID environment variable required');
    console.log('   Deploy a test contract and set its ID');
    console.log('   Example: export SOROBAN_CONTRACT_ID=CABC123...');
    process.exit(1);
  }

  try {
    // Create subscriptions
    await createSorobanSubscription();
    await createSorobanInvocationSubscription();

    // List recent events
    await listSorobanEvents();

    console.log('\n✨ Setup complete!');
    console.log('   - Subscriptions created for contract events and invocations');
    console.log('   - Webhook will receive real-time Soroban events');
    console.log('\n📝 Next steps:');
    console.log('   1. Run a webhook consumer (see examples/webhook-consumer)');
    console.log('   2. Invoke the contract on Testnet');
    console.log('   3. Watch events arrive in real-time!');

  } catch (error: any) {
    console.error('\n❌ Error:', error.response?.data?.error?.message ?? error.message);
    process.exit(1);
  }
}

main();