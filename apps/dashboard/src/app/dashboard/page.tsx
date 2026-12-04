'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Plus, Zap, Activity, History, Bell, TrendingUp, CheckCircle, AlertCircle, Clock } from 'lucide-react';
import { cn, formatRelativeTime, getStatusColor, getNetworkColor } from '@/lib/utils';

interface Stats {
  totalApplications: number;
  totalSubscriptions: number;
  activeSubscriptions: number;
  totalEvents: number;
  totalDeliveries: number;
  successfulDeliveries: number;
  failedDeliveries: number;
  recentEvents: any[];
  recentDeliveries: any[];
}

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = async () => {
    try {
      setIsLoading(true);
      const [appsRes, subsRes, eventsRes, deliveriesRes, eventStatsRes, deliveryStatsRes] = await Promise.all([
        api.getApplications(1, 1),
        api.getSubscriptions(1, 1),
        api.getEvents({ limit: 5 }),
        api.getDeliveries({ limit: 5 }),
        api.getEventStats(),
        api.getDeliveryStats(),
      ]);

      setStats({
        totalApplications: appsRes.meta?.total ?? 0,
        totalSubscriptions: subsRes.meta?.total ?? 0,
        activeSubscriptions: subsRes.data?.filter((s: any) => s.isActive).length ?? 0,
        totalEvents: eventStatsRes.data?.total ?? 0,
        totalDeliveries: deliveryStatsRes.data?.total ?? 0,
        successfulDeliveries: deliveryStatsRes.data?.byStatus?.find((s: any) => s.status === 'DELIVERED')?._count?.status ?? 0,
        failedDeliveries: deliveryStatsRes.data?.byStatus?.find((s: any) => s.status === 'DEAD_LETTER')?._count?.status ?? 0,
        recentEvents: eventsRes.data ?? [],
        recentDeliveries: deliveriesRes.data ?? [],
      });
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.error?.message ?? 'Failed to load dashboard');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
        <h2 className="text-xl font-semibold mb-2">Failed to load dashboard</h2>
        <p className="text-muted-foreground mb-4">{error}</p>
        <Button onClick={fetchStats}>Retry</Button>
      </div>
    );
  }

  const statCards = [
    { title: 'Applications', value: stats!.totalApplications, icon: Zap, color: 'text-primary', href: '/dashboard/applications' },
    { title: 'Subscriptions', value: stats!.totalSubscriptions, icon: Activity, color: 'text-blue-500', href: '/dashboard/subscriptions', subValue: `${stats!.activeSubscriptions} active` },
    { title: 'Events Indexed', value: stats!.totalEvents, icon: History, color: 'text-green-500', href: '/dashboard/events' },
    { title: 'Webhooks Delivered', value: stats!.successfulDeliveries, icon: CheckCircle, color: 'text-emerald-500', href: '/dashboard/deliveries', subValue: `${stats!.failedDeliveries} failed` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">Overview of your Stellar event monitoring</p>
        </div>
        <Link href="/dashboard/applications/new">
          <Button className="gap-2">
            <Plus className="h-4 w-4" />
            New Application
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value.toLocaleString()}</div>
              {stat.subValue && <p className="text-xs text-muted-foreground">{stat.subValue}</p>}
              <Link href={stat.href} className="text-primary text-sm hover:underline mt-2 inline-block">
                View details →
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              Recent Events
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats!.recentEvents.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <History className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No events yet</p>
                <p className="text-sm">Create a subscription to start receiving events</p>
              </div>
            ) : (
              <div className="space-y-3">
                {stats!.recentEvents.map((event: any) => (
                  <div key={event.eventId} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className={cn('px-2 py-1 rounded text-xs font-medium', getStatusColor(event.status))}>
                        {event.status}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{event.eventType}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatRelativeTime(event.createdAt)} • Ledger {event.ledgerSequence}
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className={cn(getNetworkColor(event.network))}>
                      {event.network}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
            <Link href="/dashboard/events" className="text-primary text-sm hover:underline mt-4 inline-block">
              View all events →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Recent Deliveries
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats!.recentDeliveries.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Bell className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No deliveries yet</p>
                <p className="text-sm">Webhook deliveries will appear here</p>
              </div>
            ) : (
              <div className="space-y-3">
                {stats!.recentDeliveries.map((delivery: any) => (
                  <div key={delivery.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className={cn('px-2 py-1 rounded text-xs font-medium', getStatusColor(delivery.status))}>
                        {delivery.status}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{delivery.subscription?.name ?? 'Unknown'}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatRelativeTime(delivery.createdAt)} • Attempt {delivery.attempts}
                        </p>
                      </div>
                    </div>
                    {delivery.status === 'FAILED' || delivery.status === 'DEAD_LETTER' ? (
                      <Button variant="ghost" size="sm" onClick={() => api.retryDelivery(delivery.id).then(() => fetchStats())}>
                        Retry
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
            <Link href="/dashboard/deliveries" className="text-primary text-sm hover:underline mt-4 inline-block">
              View all deliveries →
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}