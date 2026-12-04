'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { Plus, Activity, Pause, Play, Trash2, Edit, ChevronDown, ChevronUp, Filter, X } from 'lucide-react';
import { cn, formatRelativeTime, getStatusColor, getNetworkColor } from '@/lib/utils';
import { toast } from '@/components/ui/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

const createSubSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  description: z.string().optional(),
  network: z.enum(['TESTNET', 'MAINNET', 'FUTURENET']),
  eventType: z.enum(['ACCOUNT_ACTIVITY', 'XLM_PAYMENT', 'ASSET_TRANSFER', 'TRANSACTION_STATUS', 'SOROBAN_CONTRACT_EVENT', 'SOROBAN_CONTRACT_INVOCATION']),
  filters: z.object({
    account: z.string().optional(),
    assetCode: z.string().optional(),
    assetIssuer: z.string().optional(),
    contractId: z.string().optional(),
    eventTopic: z.string().optional(),
    transactionTypes: z.array(z.string()).optional(),
    successStatus: z.boolean().optional(),
    minAmount: z.string().optional(),
    maxAmount: z.string().optional(),
  }),
  webhookUrl: z.string().url('Valid webhook URL required'),
  webhookSecret: z.string().optional(),
  retryPolicy: z.object({
    maxAttempts: z.number().default(5),
    baseDelayMs: z.number().default(1000),
    maxDelayMs: z.number().default(300000),
    backoffMultiplier: z.number().default(2),
  }).optional(),
});

type CreateSubForm = z.infer<typeof createSubSchema>;

const EVENT_TYPE_LABELS: Record<string, string> = {
  ACCOUNT_ACTIVITY: 'Account Activity',
  XLM_PAYMENT: 'XLM Payment',
  ASSET_TRANSFER: 'Asset Transfer',
  TRANSACTION_STATUS: 'Transaction Status',
  SOROBAN_CONTRACT_EVENT: 'Soroban Contract Event',
  SOROBAN_CONTRACT_INVOCATION: 'Soroban Contract Invocation',
};

export default function SubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState('all');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateSubForm>({
    resolver: zodResolver(createSubSchema),
    defaultValues: {
      network: 'TESTNET',
      eventType: 'ASSET_TRANSFER',
      filters: {},
      retryPolicy: { maxAttempts: 5, baseDelayMs: 1000, maxDelayMs: 300000, backoffMultiplier: 2 },
    },
  });

  const selectedEventType = watch('eventType');

  const fetchSubscriptions = async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await api.getSubscriptions(page, 20);
      setSubscriptions(res.data);
      setTotalPages(res.meta?.totalPages ?? 1);
      setCurrentPage(page);
    } catch (err: any) {
      toast({ title: 'Failed to load subscriptions', description: err.response?.data?.error?.message, variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const onCreateSubmit = async (data: CreateSubForm) => {
    try {
      if (editingSub) {
        await api.updateSubscription(editingSub.id, data);
        toast({ title: 'Subscription updated', variant: 'success' });
      } else {
        await api.createSubscription(data);
        toast({ title: 'Subscription created', variant: 'success' });
      }
      setIsDialogOpen(false);
      setEditingSub(null);
      reset({ network: 'TESTNET', eventType: 'ASSET_TRANSFER', filters: {}, retryPolicy: { maxAttempts: 5, baseDelayMs: 1000, maxDelayMs: 300000, backoffMultiplier: 2 } });
      fetchSubscriptions(currentPage);
    } catch (err: any) {
      toast({ title: editingSub ? 'Update failed' : 'Create failed', description: err.response?.data?.error?.message, variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this subscription?')) return;
    try {
      await api.deleteSubscription(id);
      toast({ title: 'Subscription deleted', variant: 'success' });
      fetchSubscriptions(currentPage);
    } catch (err: any) {
      toast({ title: 'Delete failed', description: err.response?.data?.error?.message, variant: 'destructive' });
    }
  };

  const handleToggleActive = async (sub: any) => {
    try {
      if (sub.isActive) {
        await api.deactivateSubscription(sub.id);
        toast({ title: 'Subscription deactivated', variant: 'success' });
      } else {
        await api.activateSubscription(sub.id);
        toast({ title: 'Subscription activated', variant: 'success' });
      }
      fetchSubscriptions(currentPage);
    } catch (err: any) {
      toast({ title: 'Failed to toggle', description: err.response?.data?.error?.message, variant: 'destructive' });
    }
  };

  const openCreateDialog = () => {
    setEditingSub(null);
    reset({ network: 'TESTNET', eventType: 'ASSET_TRANSFER', filters: {}, retryPolicy: { maxAttempts: 5, baseDelayMs: 1000, maxDelayMs: 300000, backoffMultiplier: 2 } });
    setIsDialogOpen(true);
  };

  const openEditDialog = (sub: any) => {
    setEditingSub(sub);
    reset({
      name: sub.name,
      description: sub.description ?? '',
      network: sub.network,
      eventType: sub.eventType,
      filters: sub.filters,
      webhookUrl: sub.webhookUrl,
      webhookSecret: '',
      retryPolicy: sub.retryPolicy,
    });
    setIsDialogOpen(true);
  };

  const filteredSubscriptions = subscriptions.filter(sub => {
    if (activeTab === 'active') return sub.isActive;
    if (activeTab === 'inactive') return !sub.isActive;
    return true;
  });

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const renderFilters = (filters: any) => {
    if (!filters || Object.keys(filters).length === 0) return <span className="text-muted-foreground">No filters</span>;
    return (
      <div className="flex flex-wrap gap-1">
        {Object.entries(filters).map(([key, value]) => (
          value && <Badge key={key} variant="outline" className="text-xs">{key}: {String(value)}</Badge>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Subscriptions</h1>
          <p className="text-muted-foreground">Configure event subscriptions and webhook endpoints</p>
        </div>
        <Button onClick={openCreateDialog} className="gap-2">
          <Plus className="h-4 w-4" />
          New Subscription
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="inactive">Inactive</TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          <Card>
            <CardContent className="pt-0">
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
                </div>
              ) : filteredSubscriptions.length === 0 ? (
                <div className="text-center py-12">
                  <Activity className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                  <h3 className="text-lg font-medium mb-2">No subscriptions yet</h3>
                  <p className="text-muted-foreground mb-4">Create a subscription to start receiving webhook notifications</p>
                  <Button onClick={openCreateDialog} className="gap-2">
                    <Plus className="h-4 w-4" />
                    Create Subscription
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Network</TableHead>
                        <TableHead>Filters</TableHead>
                        <TableHead>Webhook</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Created</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredSubscriptions.map((sub) => (
                        <TableRow key={sub.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{sub.name}</p>
                              {sub.description && <p className="text-sm text-muted-foreground">{sub.description}</p>}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{EVENT_TYPE_LABELS[sub.eventType] ?? sub.eventType}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={cn(getNetworkColor(sub.network))}>
                              {sub.network}
                            </Badge>
                          </TableCell>
                          <TableCell>{renderFilters(sub.filters)}</TableCell>
                          <TableCell>
                            <div className="max-w-[200px] truncate font-mono text-sm">{sub.webhookUrl}</div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={sub.isActive ? 'success' : 'secondary'}>
                              {sub.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          </TableCell>
                          <TableCell>{formatRelativeTime(sub.createdAt)}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button variant="ghost" size="icon" onClick={() => handleToggleActive(sub)} aria-label={sub.isActive ? 'Deactivate' : 'Activate'}>
                                {sub.isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => openEditDialog(sub)} aria-label="Edit">
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDelete(sub.id)} aria-label="Delete" className="text-destructive hover:text-destructive">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  {!isLoading && totalPages > 1 && (
                    <div className="flex items-center justify-between mt-4 pt-4 border-t">
                      <p className="text-sm text-muted-foreground">Page {currentPage} of {totalPages}</p>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => fetchSubscriptions(currentPage - 1)} disabled={currentPage === 1}>Previous</Button>
                        <Button variant="outline" size="sm" onClick={() => fetchSubscriptions(currentPage + 1)} disabled={currentPage === totalPages}>Next</Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingSub ? 'Edit Subscription' : 'Create Subscription'}</DialogTitle>
            <DialogDescription>
              {editingSub ? 'Update your subscription configuration' : 'Create a new event subscription to receive webhook notifications'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onCreateSubmit)} className="space-y-4 p-4">
            <div className="space-y-2">
              <label htmlFor="name" className="text-sm font-medium">Name</label>
              <Input id="name" {...register('name')} placeholder="USDC Payment Monitoring" />
              {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <label htmlFor="description" className="text-sm font-medium">Description (optional)</label>
              <Input id="description" {...register('description')} placeholder="Monitor USDC transfers on testnet" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="network" className="text-sm font-medium">Network</label>
                <Select onValueChange={v => register('network').onChange({ target: { value: v } })} defaultValue="TESTNET">
                  <SelectTrigger><SelectValue placeholder="Select network" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TESTNET">Testnet</SelectItem>
                    <SelectItem value="MAINNET">Mainnet</SelectItem>
                    <SelectItem value="FUTURENET">Futurenet</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label htmlFor="eventType" className="text-sm font-medium">Event Type</label>
                <Select onValueChange={v => { register('eventType').onChange({ target: { value: v } }); setValue('filters', {}); }} defaultValue="ASSET_TRANSFER">
                  <SelectTrigger><SelectValue placeholder="Select event type" /></SelectTrigger>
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
            </div>

            <div className="space-y-2 border-t pt-4">
              <label className="text-sm font-medium">Filters</label>
              <div className="grid grid-cols-2 gap-4">
                {selectedEventType === 'ACCOUNT_ACTIVITY' || selectedEventType === 'XLM_PAYMENT' || selectedEventType === 'ASSET_TRANSFER' || selectedEventType === 'TRANSACTION_STATUS' ? (
                  <>
                    <div className="space-y-2">
                      <label htmlFor="account" className="text-sm font-medium">Account (optional)</label>
                      <Input id="account" placeholder="G..." {...register('filters.account')} />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="assetCode" className="text-sm font-medium">Asset Code (optional)</label>
                      <Input id="assetCode" placeholder="USDC" {...register('filters.assetCode')} />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="assetIssuer" className="text-sm font-medium">Asset Issuer (optional)</label>
                      <Input id="assetIssuer" placeholder="G..." {...register('filters.assetIssuer')} />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="successStatus" className="text-sm font-medium">Success Status (optional)</label>
                      <Select onValueChange={v => setValue('filters.successStatus', v === 'true')} defaultValue="">
                        <SelectTrigger><SelectValue placeholder="Any" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="true">Success only</SelectItem>
                          <SelectItem value="false">Failed only</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                ) : selectedEventType === 'SOROBAN_CONTRACT_EVENT' || selectedEventType === 'SOROBAN_CONTRACT_INVOCATION' ? (
                  <>
                    <div className="space-y-2">
                      <label htmlFor="contractId" className="text-sm font-medium">Contract ID</label>
                      <Input id="contractId" placeholder="C..." {...register('filters.contractId')} />
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="eventTopic" className="text-sm font-medium">Event Topic (optional)</label>
                      <Input id="eventTopic" placeholder="transfer" {...register('filters.eventTopic')} />
                    </div>
                  </>
                ) : null}
              </div>
            </div>

            <div className="space-y-2 border-t pt-4">
              <label htmlFor="webhookUrl" className="text-sm font-medium">Webhook URL</label>
              <Input id="webhookUrl" type="url" placeholder="https://your-app.com/webhooks/stellar" {...register('webhookUrl')} />
              {errors.webhookUrl && <p className="text-sm text-destructive">{errors.webhookUrl.message}</p>}
              <p className="text-xs text-muted-foreground">Must be a valid HTTPS URL. Private IPs and localhost are blocked.</p>
            </div>

            <div className="space-y-2 border-t pt-4">
              <label htmlFor="webhookSecret" className="text-sm font-medium">Webhook Secret (optional)</label>
              <Input id="webhookSecret" type="password" placeholder="Auto-generated if empty" {...register('webhookSecret')} />
              <p className="text-xs text-muted-foreground">Used for HMAC-SHA256 signature verification. Auto-generated if not provided.</p>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setIsDialogOpen(false); setEditingSub(null); reset({ network: 'TESTNET', eventType: 'ASSET_TRANSFER', filters: {}, retryPolicy: { maxAttempts: 5, baseDelayMs: 1000, maxDelayMs: 300000, backoffMultiplier: 2 } }); }}>
                Cancel
              </Button>
              <Button type="submit" className="gap-2">
                {editingSub ? 'Save Changes' : 'Create Subscription'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}