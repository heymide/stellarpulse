'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Search, Filter, X, ChevronLeft, ChevronRight, Download, Eye } from 'lucide-react';
import { cn, formatRelativeTime, getStatusColor, getNetworkColor, formatAddress, formatAmount } from '@/lib/utils';
import { toast } from '@/components/ui/use-toast';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

const eventQuerySchema = z.object({
  page: z.number().default(1),
  limit: z.number().default(20),
  network: z.string().optional(),
  eventType: z.string().optional(),
  account: z.string().optional(),
  assetCode: z.string().optional(),
  contractId: z.string().optional(),
  status: z.string().optional(),
  fromLedger: z.string().optional(),
  toLedger: z.string().optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
});

type EventQuery = z.infer<typeof eventQuerySchema>;

export default function EventsPage() {
  const [events, setEvents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedEvent, setSelectedEvent] = useState<any | null>(null);
  const [filters, setFilters] = useState<EventQuery>({
    page: 1,
    limit: 20,
  });

  const {
    register,
    handleSubmit,
    watch,
    reset: resetForm,
    setValue,
  } = useForm<EventQuery>({
    resolver: zodResolver(eventQuerySchema),
    defaultValues: { page: 1, limit: 20 },
  });

  const fetchEvents = async (params: EventQuery) => {
    try {
      setIsLoading(true);
      const res = await api.getEvents(params);
      setEvents(res.data);
      setTotalPages(res.meta?.totalPages ?? 1);
      setTotal(res.meta?.total ?? 0);
      setCurrentPage(res.meta?.page ?? 1);
    } catch (err: any) {
      toast({ title: 'Failed to load events', description: err.response?.data?.error?.message, variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (data: EventQuery) => {
    const cleanParams = Object.fromEntries(
      Object.entries(data).filter(([, v]) => v !== undefined && v !== '')
    ) as EventQuery;
    setFilters(cleanParams);
    fetchEvents({ ...cleanParams, page: 1 });
  };

  const clearFilters = () => {
    resetForm({ page: 1, limit: 20 });
    setFilters({ page: 1, limit: 20 });
    fetchEvents({ page: 1, limit: 20 });
  };

  const hasActiveFilters = Object.entries(filters).some(
    ([k, v]) => k !== 'page' && k !== 'limit' && v !== undefined && v !== ''
  );

  useEffect(() => {
    fetchEvents(filters);
  }, []);

  const EVENT_TYPE_LABELS: Record<string, string> = {
    ACCOUNT_ACTIVITY: 'Account Activity',
    XLM_PAYMENT: 'XLM Payment',
    ASSET_TRANSFER: 'Asset Transfer',
    TRANSACTION_STATUS: 'Transaction Status',
    SOROBAN_CONTRACT_EVENT: 'Soroban Contract Event',
    SOROBAN_CONTRACT_INVOCATION: 'Soroban Contract Invocation',
  };

  const STATUS_LABELS: Record<string, string> = {
    OBSERVED: 'Observed',
    INCLUDED: 'Included',
    SUCCESS: 'Success',
    FAILED: 'Failed',
    FINALIZED: 'Finalized',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Events</h1>
          <p className="text-muted-foreground">Browse and filter indexed Stellar blockchain events</p>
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
                <label htmlFor="network" className="text-sm font-medium">Network</label>
                <Select onValueChange={v => setValue('network', v || undefined)} defaultValue="">
                  <SelectTrigger><SelectValue placeholder="All networks" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TESTNET">Testnet</SelectItem>
                    <SelectItem value="MAINNET">Mainnet</SelectItem>
                    <SelectItem value="FUTURENET">Futurenet</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label htmlFor="eventType" className="text-sm font-medium">Event Type</label>
                <Select onValueChange={v => setValue('eventType', v || undefined)} defaultValue="">
                  <SelectTrigger><SelectValue placeholder="All types" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACCOUNT_ACTIVITY">Account Activity</SelectItem>
                    <SelectItem value="XLM_PAYMENT">XLM Payment</SelectItem>
                    <SelectItem value="ASSET_TRANSFER">Asset Transfer</SelectItem>
                    <SelectItem value="TRANSACTION_STATUS">Transaction Status</SelectItem>
                    <SelectItem value="SOROBAN_CONTRACT_EVENT">Soroban Contract Event</SelectItem>
                    <SelectItem value="SOROBAN_CONTRACT_INVOCATION">Soroban Contract Invocation</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label htmlFor="status" className="text-sm font-medium">Status</label>
                <Select onValueChange={v => setValue('status', v || undefined)} defaultValue="">
                  <SelectTrigger><SelectValue placeholder="All statuses" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="OBSERVED">Observed</SelectItem>
                    <SelectItem value="INCLUDED">Included</SelectItem>
                    <SelectItem value="SUCCESS">Success</SelectItem>
                    <SelectItem value="FAILED">Failed</SelectItem>
                    <SelectItem value="FINALIZED">Finalized</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label htmlFor="assetCode" className="text-sm font-medium">Asset Code</label>
                <Input id="assetCode" placeholder="USDC" {...register('assetCode')} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-2">
                <label htmlFor="account" className="text-sm font-medium">Account</label>
                <Input id="account" placeholder="G..." {...register('account')} />
              </div>
              <div className="space-y-2">
                <label htmlFor="contractId" className="text-sm font-medium">Contract ID</label>
                <Input id="contractId" placeholder="C..." {...register('contractId')} />
              </div>
              <div className="space-y-2">
                <label htmlFor="fromLedger" className="text-sm font-medium">From Ledger</label>
                <Input id="fromLedger" type="number" placeholder="1000000" {...register('fromLedger')} />
              </div>
              <div className="space-y-2">
                <label htmlFor="toLedger" className="text-sm font-medium">To Ledger</label>
                <Input id="toLedger" type="number" placeholder="2000000" {...register('toLedger')} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="fromDate" className="text-sm font-medium">From Date</label>
                <Input id="fromDate" type="datetime-local" {...register('fromDate')} />
              </div>
              <div className="space-y-2">
                <label htmlFor="toDate" className="text-sm font-medium">To Date</label>
                <Input id="toDate" type="datetime-local" {...register('toDate')} />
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

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Events ({total.toLocaleString()})</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : events.length === 0 ? (
            <div className="text-center py-12">
              <Search className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
              <h3 className="text-lg font-medium mb-2">No events found</h3>
              <p className="text-muted-foreground">Try adjusting your filters or create a subscription to start indexing events</p>
            </div>
          ) : (
            <div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Event ID</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Network</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Ledger</TableHead>
                    <TableHead>Account</TableHead>
                    <TableHead>Asset</TableHead>
                    <TableHead>Tx Hash</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.map((event) => (
                    <TableRow key={event.eventId}>
                      <TableCell>
                        <code className="text-xs font-mono">{event.eventId}</code>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{EVENT_TYPE_LABELS[event.eventType] ?? event.eventType}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cn(getNetworkColor(event.network))}>
                          {event.network}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cn(getStatusColor(event.status))}>
                          {STATUS_LABELS[event.status] ?? event.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-sm">{event.ledgerSequence}</TableCell>
                      <TableCell>
                        {event.sourceAccount ? (
                          <code className="text-xs">{formatAddress(event.sourceAccount)}</code>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {event.assetCode ? (
                          <span className="font-mono text-sm">
                            {event.assetCode}{event.assetIssuer ? ` (${formatAddress(event.assetIssuer)})` : ''}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {event.transactionHash ? (
                          <code className="text-xs">{event.transactionHash.slice(0, 16)}...</code>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>{formatRelativeTime(event.createdAt)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => setSelectedEvent(event)} aria-label="View details">
                          <Eye className="h-4 w-4" />
                        </Button>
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
                    <Button variant="outline" size="sm" onClick={() => fetchEvents({ ...filters, page: currentPage - 1 })} disabled={currentPage === 1}>
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => fetchEvents({ ...filters, page: currentPage + 1 })} disabled={currentPage === totalPages}>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {selectedEvent && (
        <Dialog open={!!selectedEvent} onOpenChange={open => !open && setSelectedEvent(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Event Details</DialogTitle>
              <DialogDescription>Event ID: {selectedEvent.eventId}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 p-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Event Type</p>
                  <p className="font-medium">{EVENT_TYPE_LABELS[selectedEvent.eventType] ?? selectedEvent.eventType}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Network</p>
                  <Badge variant="outline" className={cn(getNetworkColor(selectedEvent.network))}>{selectedEvent.network}</Badge>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Status</p>
                  <Badge variant="outline" className={cn(getStatusColor(selectedEvent.status))}>{STATUS_LABELS[selectedEvent.status] ?? selectedEvent.status}</Badge>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Ledger</p>
                  <p className="font-mono">{selectedEvent.ledgerSequence}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Transaction Hash</p>
                  <p className="font-mono text-xs break-all">{selectedEvent.transactionHash ?? 'N/A'}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Source Account</p>
                  <p className="font-mono text-xs break-all">{selectedEvent.sourceAccount ?? 'N/A'}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Asset</p>
                  <p>{selectedEvent.assetCode ? `${selectedEvent.assetCode} (${selectedEvent.assetIssuer ?? 'native'})` : 'N/A'}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Contract ID</p>
                  <p className="font-mono text-xs break-all">{selectedEvent.contractId ?? 'N/A'}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Event Topic</p>
                  <p>{selectedEvent.eventTopic ?? 'N/A'}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Timestamp</p>
                  <p>{new Date(selectedEvent.createdAt).toISOString()}</p>
                </div>
              </div>

              <div className="border-t pt-4">
                <p className="text-sm font-medium mb-2">Event Data</p>
                <pre className="bg-muted p-4 rounded overflow-x-auto text-xs max-h-96">
                  {JSON.stringify(selectedEvent.eventData, null, 2)}
                </pre>
              </div>

              <div className="border-t pt-4">
                <p className="text-sm font-medium mb-2">Raw Data</p>
                <pre className="bg-muted p-4 rounded overflow-x-auto text-xs max-h-96">
                  {JSON.stringify(selectedEvent.rawData, null, 2)}
                </pre>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}