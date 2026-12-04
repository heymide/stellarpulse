'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ChevronLeft, ChevronRight, RotateCcw, Eye, AlertCircle, CheckCircle, Clock, X, Search } from 'lucide-react';
import { cn, formatRelativeTime, getStatusColor } from '@/lib/utils';
import { toast } from '@/components/ui/use-toast';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

const deliveryQuerySchema = z.object({
  page: z.number().default(1),
  limit: z.number().default(20),
  subscriptionId: z.string().optional(),
  status: z.string().optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
});

type DeliveryQuery = z.infer<typeof deliveryQuerySchema>;

export default function DeliveriesPage() {
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedDelivery, setSelectedDelivery] = useState<any | null>(null);
  const [filters, setFilters] = useState<DeliveryQuery>({
    page: 1,
    limit: 20,
  });
  const [subscriptions, setSubscriptions] = useState<any[]>([]);

  const {
    register,
    handleSubmit,
    watch,
    reset: resetForm,
    setValue,
  } = useForm<DeliveryQuery>({
    resolver: zodResolver(deliveryQuerySchema),
    defaultValues: { page: 1, limit: 20 },
  });

  const fetchDeliveries = async (params: DeliveryQuery) => {
    try {
      setIsLoading(true);
      const res = await api.getDeliveries(params);
      setDeliveries(res.data);
      setTotalPages(res.meta?.totalPages ?? 1);
      setTotal(res.meta?.total ?? 0);
      setCurrentPage(res.meta?.page ?? 1);
    } catch (err: any) {
      toast({ title: 'Failed to load deliveries', description: err.response?.data?.error?.message, variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchSubscriptions = async () => {
    try {
      const res = await api.getSubscriptions(1, 100);
      setSubscriptions(res.data);
    } catch (err: any) {
      console.error('Failed to load subscriptions:', err);
    }
  };

  const handleSearch = (data: DeliveryQuery) => {
    const cleanParams = Object.fromEntries(
      Object.entries(data).filter(([, v]) => v !== undefined && v !== '')
    ) as DeliveryQuery;
    setFilters(cleanParams);
    fetchDeliveries({ ...cleanParams, page: 1 });
  };

  const clearFilters = () => {
    resetForm({ page: 1, limit: 20 });
    setFilters({ page: 1, limit: 20 });
    fetchDeliveries({ page: 1, limit: 20 });
  };

  const handleRetry = async (deliveryId: string) => {
    try {
      await api.retryDelivery(deliveryId);
      toast({ title: 'Retry queued', variant: 'success' });
      fetchDeliveries(filters);
    } catch (err: any) {
      toast({ title: 'Retry failed', description: err.response?.data?.error?.message, variant: 'destructive' });
    }
  };

  const hasActiveFilters = Object.entries(filters).some(
    ([k, v]) => k !== 'page' && k !== 'limit' && v !== undefined && v !== ''
  );

  useEffect(() => {
    fetchDeliveries(filters);
    fetchSubscriptions();
  }, []);

  const STATUS_LABELS: Record<string, string> = {
    PENDING: 'Pending',
    DELIVERED: 'Delivered',
    FAILED: 'Failed',
    DEAD_LETTER: 'Dead Letter',
  };

  const ATTEMPT_STATUS_LABELS: Record<string, string> = {
    SUCCESS: 'Success',
    FAILED: 'Failed',
    TIMEOUT: 'Timeout',
    ERROR: 'Error',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Webhook Deliveries</h1>
          <p className="text-muted-foreground">Monitor and retry webhook deliveries</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Filters
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1">
                <X className="h-3 w-3" />
                Clear
              </Button>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(handleSearch)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-2">
                <label htmlFor="subscriptionId" className="text-sm font-medium">Subscription</label>
                <Select onValueChange={v => setValue('subscriptionId', v || undefined)} defaultValue="">
                  <SelectTrigger><SelectValue placeholder="All subscriptions" /></SelectTrigger>
                  <SelectContent>
                    {subscriptions.map((sub: any) => (
                      <SelectItem key={sub.id} value={sub.id}>{sub.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label htmlFor="status" className="text-sm font-medium">Status</label>
                <Select onValueChange={v => setValue('status', v || undefined)} defaultValue="">
                  <SelectTrigger><SelectValue placeholder="All statuses" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PENDING">Pending</SelectItem>
                    <SelectItem value="DELIVERED">Delivered</SelectItem>
                    <SelectItem value="FAILED">Failed</SelectItem>
                    <SelectItem value="DEAD_LETTER">Dead Letter</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label htmlFor="fromDate" className="text-sm font-medium">From Date</label>
                <input
                  id="fromDate"
                  type="datetime-local"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  {...register('fromDate')}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="toDate" className="text-sm font-medium">To Date</label>
                <input
                  id="toDate"
                  type="datetime-local"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  {...register('toDate')}
                />
              </div>
            </div>

            <div className="flex gap-2">
              <Button type="submit" className="gap-2">
                <Search className="h-4 w-4" />
                Search
              </Button>
              {hasActiveFilters && (
                <Button type="button" variant="outline" onClick={clearFilters} className="gap-1">
                  <X className="h-3 w-3" />
                  Clear Filters
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Tabs defaultValue="all" className="w-full">
        <TabsList>
          <TabsTrigger value="all">All ({total})</TabsTrigger>
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="delivered">Delivered</TabsTrigger>
          <TabsTrigger value="failed">Failed</TabsTrigger>
          <TabsTrigger value="dead_letter">Dead Letter</TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          <Card>
            <CardContent className="pt-0">
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                </div>
              ) : deliveries.length === 0 ? (
                <div className="text-center py-12">
                  <Clock className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <h3 className="text-lg font-medium mb-2">No deliveries yet</h3>
                  <p className="text-muted-foreground">Create subscriptions to start receiving webhook deliveries</p>
                </div>
              ) : (
                <div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Delivery ID</TableHead>
                        <TableHead>Subscription</TableHead>
                        <TableHead>Event</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Attempts</TableHead>
                        <TableHead>Last Attempt</TableHead>
                        <TableHead>Response</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {deliveries.map((delivery) => (
                        <TableRow key={delivery.id}>
                          <TableCell>
                            <code className="text-xs font-mono">{delivery.deliveryId}</code>
                          </TableCell>
                          <TableCell>
                            <div>
                              <p className="font-medium">{delivery.subscription?.name ?? 'Unknown'}</p>
                              <p className="text-xs text-muted-foreground">{delivery.subscription?.eventType}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <code className="text-xs">{delivery.event?.eventId?.slice(0, 16)}...</code>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={cn(getStatusColor(delivery.status))}>
                              {STATUS_LABELS[delivery.status] ?? delivery.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <span className="font-mono">{delivery.attempts}/{delivery.maxAttempts}</span>
                          </TableCell>
                          <TableCell>
                            {delivery.lastAttemptAt ? formatRelativeTime(delivery.lastAttemptAt) : '-'}
                          </TableCell>
                          <TableCell>
                            {delivery.responseCode ? (
                              <span className={cn(delivery.responseCode >= 200 && delivery.responseCode < 300 ? 'text-green-600' : 'text-red-600')}>
                                HTTP {delivery.responseCode}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button variant="ghost" size="icon" onClick={() => setSelectedDelivery(delivery)} aria-label="View details">
                                <Eye className="h-4 w-4" />
                              </Button>
                              {(delivery.status === 'FAILED' || delivery.status === 'DEAD_LETTER') && (
                                <Button variant="ghost" size="sm" onClick={() => handleRetry(delivery.id)} className="gap-1" disabled={isLoading}>
                                  <RotateCcw className="h-3 w-3" />
                                  Retry
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  {totalPages > 1 && (
                    <div className="flex items-center justify-between mt-4 pt-4 border-t">
                      <p className="text-sm text-muted-foreground">
                        Page {currentPage} of {totalPages} • {total.toLocaleString()} total
                      </p>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => fetchDeliveries({ ...filters, page: currentPage - 1 })} disabled={currentPage === 1}>
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => fetchDeliveries({ ...filters, page: currentPage + 1 })} disabled={currentPage === totalPages}>
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pending">
          <Card>
            <CardContent className="pt-0">
              {deliveries.filter(d => d.status === 'PENDING').length === 0 ? (
                <div className="text-center py-12">
                  <CheckCircle className="h-12 w-12 mx-auto text-green-500 mb-4" />
                  <h3 className="text-lg font-medium mb-2">No pending deliveries</h3>
                </div>
              ) : (
                <div className="space-y-2 p-4">
                  {deliveries.filter(d => d.status === 'PENDING').map((delivery) => (
                    <div key={delivery.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <Clock className="h-5 w-5 text-yellow-500" />
                        <div>
                          <p className="font-medium">{delivery.subscription?.name}</p>
                          <p className="text-sm text-muted-foreground">Attempt {delivery.attempts}/{delivery.maxAttempts} • {formatRelativeTime(delivery.createdAt)}</p>
                        </div>
                      </div>
                      <Badge variant="outline" className={cn(getStatusColor(delivery.status))}>Pending</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="delivered">
          <Card>
            <CardContent className="pt-0">
              {deliveries.filter(d => d.status === 'DELIVERED').length === 0 ? (
                <div className="text-center py-12">
                  <Clock className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <h3 className="text-lg font-medium mb-2">No successful deliveries yet</h3>
                </div>
              ) : (
                <div className="space-y-2 p-4 max-h-96 overflow-y-auto">
                  {deliveries.filter(d => d.status === 'DELIVERED').slice(0, 20).map((delivery) => (
                    <div key={delivery.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <CheckCircle className="h-5 w-5 text-green-500" />
                        <div>
                          <p className="font-medium">{delivery.subscription?.name}</p>
                          <p className="text-sm text-muted-foreground">HTTP {delivery.responseCode} • {formatRelativeTime(delivery.completedAt ?? delivery.lastAttemptAt ?? delivery.createdAt)}</p>
                        </div>
                      </div>
                      <Badge variant="success">Delivered</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="failed">
          <Card>
            <CardContent className="pt-0">
              {deliveries.filter(d => d.status === 'FAILED').length === 0 ? (
                <div className="text-center py-12">
                  <CheckCircle className="h-12 w-12 mx-auto text-green-500 mb-4" />
                  <h3 className="text-lg font-medium mb-2">No failed deliveries</h3>
                </div>
              ) : (
                <div className="space-y-2 p-4 max-h-96 overflow-y-auto">
                  {deliveries.filter(d => d.status === 'FAILED').map((delivery) => (
                    <div key={delivery.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <AlertCircle className="h-5 w-5 text-red-500" />
                        <div>
                          <p className="font-medium">{delivery.subscription?.name}</p>
                          <p className="text-sm text-muted-foreground">Attempt {delivery.attempts}/{delivery.maxAttempts} • {delivery.errorMessage ?? 'Unknown error'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="destructive">Failed</Badge>
                        <Button variant="ghost" size="sm" onClick={() => handleRetry(delivery.id)} className="gap-1">
                          <RotateCcw className="h-3 w-3" />
                          Retry
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dead_letter">
          <Card>
            <CardContent className="pt-0">
              {deliveries.filter(d => d.status === 'DEAD_LETTER').length === 0 ? (
                <div className="text-center py-12">
                  <CheckCircle className="h-12 w-12 mx-auto text-green-500 mb-4" />
                  <h3 className="text-lg font-medium mb-2">No dead letter deliveries</h3>
                </div>
              ) : (
                <div className="space-y-2 p-4 max-h-96 overflow-y-auto">
                  {deliveries.filter(d => d.status === 'DEAD_LETTER').map((delivery) => (
                    <div key={delivery.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <AlertCircle className="h-5 w-5 text-red-500" />
                        <div>
                          <p className="font-medium">{delivery.subscription?.name}</p>
                          <p className="text-sm text-muted-foreground">Exhausted retries • {delivery.errorMessage ?? 'Unknown error'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="destructive">Dead Letter</Badge>
                        <Button variant="ghost" size="sm" onClick={() => handleRetry(delivery.id)} className="gap-1">
                          <RotateCcw className="h-3 w-3" />
                          Retry
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {selectedDelivery && (
        <Dialog open={!!selectedDelivery} onOpenChange={open => !open && setSelectedDelivery(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Delivery Details</DialogTitle>
              <DialogDescription>Delivery ID: {selectedDelivery.deliveryId}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 p-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Subscription</p>
                  <p className="font-medium">{selectedDelivery.subscription?.name ?? 'Unknown'}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Event</p>
                  <p className="font-mono text-xs">{selectedDelivery.event?.eventId}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Status</p>
                  <Badge variant="outline" className={cn(getStatusColor(selectedDelivery.status))}>
                    {STATUS_LABELS[selectedDelivery.status] ?? selectedDelivery.status}
                  </Badge>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">URL</p>
                  <p className="font-mono text-xs break-all">{selectedDelivery.url}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Attempts</p>
                  <p>{selectedDelivery.attempts}/{selectedDelivery.maxAttempts}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Response Code</p>
                  <p>{selectedDelivery.responseCode ? `HTTP ${selectedDelivery.responseCode}` : 'N/A'}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Created</p>
                  <p>{new Date(selectedDelivery.createdAt).toISOString()}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Completed</p>
                  <p>{selectedDelivery.completedAt ? new Date(selectedDelivery.completedAt).toISOString() : 'N/A'}</p>
                </div>
              </div>

              <div className="border-t pt-4">
                <p className="text-sm font-medium mb-2">Payload</p>
                <pre className="bg-muted p-4 rounded overflow-x-auto text-xs max-h-64">
                  {JSON.stringify(selectedDelivery.payload, null, 2)}
                </pre>
              </div>

              {selectedDelivery.attempts_log && selectedDelivery.attempts_log.length > 0 && (
                <div className="border-t pt-4">
                  <p className="text-sm font-medium mb-2">Attempt History</p>
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {selectedDelivery.attempts_log.map((attempt: any) => (
                      <div key={attempt.id} className="p-3 bg-muted/50 rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium">Attempt #{attempt.attemptNumber}</span>
                          <Badge variant="outline" className={cn(getStatusColor(attempt.status))}>
                            {ATTEMPT_STATUS_LABELS[attempt.status] ?? attempt.status}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div className="space-y-1">
                            <p className="text-muted-foreground">Response Code</p>
                            <p>{attempt.responseCode ? `HTTP ${attempt.responseCode}` : 'N/A'}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-muted-foreground">Duration</p>
                            <p>{attempt.durationMs}ms</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-muted-foreground">Error</p>
                            <p className="text-destructive">{attempt.errorMessage ?? 'N/A'}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-muted-foreground">Time</p>
                            <p>{new Date(attempt.createdAt).toISOString()}</p>
                          </div>
                        </div>
                        {attempt.responseBody && (
                          <details className="mt-2">
                            <summary className="text-sm text-muted-foreground cursor-pointer">Response Body</summary>
                            <pre className="bg-background p-2 rounded mt-1 text-xs overflow-x-auto">{attempt.responseBody}</pre>
                          </details>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}