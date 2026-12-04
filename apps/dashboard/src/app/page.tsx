'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowRight, Shield, Zap, Globe, Database, Bell } from 'lucide-react';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    if (api.isAuthenticated()) {
      router.push('/dashboard');
    }
  }, [router]);

  const features = [
    { icon: Shield, title: 'Real-time Monitoring', description: 'Monitor Stellar blockchain events in real-time with Horizon and Soroban RPC integration' },
    { icon: Zap, title: 'Webhook Delivery', description: 'Reliable webhook delivery with HMAC signatures, exponential backoff, and dead-letter queues' },
    { icon: Globe, title: 'Multi-Network Support', description: 'Support for Testnet, Mainnet, and Futurenet with network-specific configurations' },
    { icon: Database, title: 'Event Indexing', description: 'Efficient event indexing with cursor-based checkpointing and historical backfilling' },
    { icon: Bell, title: 'Flexible Subscriptions', description: 'Create subscriptions with filters for accounts, assets, contracts, and transaction types' },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="h-8 w-8 text-primary" />
            <span className="text-xl font-bold">StellarPulse</span>
          </div>
          <nav className="flex items-center gap-4">
            <Link href="/login">
              <Button variant="ghost">Sign In</Button>
            </Link>
            <Link href="/register">
              <Button>Get Started</Button>
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="container mx-auto px-4 py-20 text-center">
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-6">
            Real-time Stellar Blockchain
            <br />
            <span className="text-primary">Event Monitoring</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10">
            Build reliable webhook infrastructure for Stellar blockchain events.
            Monitor payments, asset transfers, Soroban contracts, and more — without building your own indexer.
          </p>
          <div className="flex items-center justify-center gap-4">
            <Link href="/register">
              <Button size="lg" className="gap-2">
                Start Free
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/docs">
              <Button size="lg" variant="outline">View Documentation</Button>
            </Link>
          </div>
        </section>

        <section className="container mx-auto px-4 py-20">
          <div className="grid md:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <Card key={index} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <feature.icon className="h-10 w-10 text-primary mb-2" />
                  <CardTitle>{feature.title}</CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        <section className="container mx-auto px-4 py-20 bg-muted/50 rounded-lg mx-4">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-3xl font-bold mb-4">Built for Developers</h2>
            <p className="text-muted-foreground mb-8">
              Simple REST API, TypeScript SDK, and a beautiful dashboard to manage your event subscriptions.
            </p>
            <pre className="text-left bg-background p-6 rounded-lg border overflow-x-auto text-sm">
{`// Create a subscription for USDC payments
const subscription = await client.subscriptions.create({
  name: "USDC Payment Monitoring",
  network: "TESTNET",
  eventType: "ASSET_TRANSFER",
  filters: { assetCode: "USDC" },
  webhookUrl: "https://your-app.com/webhooks/stellar"
});`}
            </pre>
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p>StellarPulse - Open source Stellar blockchain event infrastructure</p>
        </div>
      </footer>
    </div>
  );
}