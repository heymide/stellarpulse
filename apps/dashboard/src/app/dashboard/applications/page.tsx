'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { Plus, Key, Settings, Trash2, Edit, ExternalLink, ChevronDown, ChevronUp } from 'lucide-react';
import { cn, formatRelativeTime, getNetworkColor } from '@/lib/utils';
import { toast } from '@/components/ui/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const createAppSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  description: z.string().optional(),
  environment: z.enum(['DEVELOPMENT', 'PRODUCTION']),
});

type CreateAppForm = z.infer<typeof createAppSchema>;

export default function ApplicationsPage() {
  const [applications, setApplications] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<any | null>(null);
  const [showKeys, setShowKeys] = useState<string | null>(null);
  const [apiKeys, setApiKeys] = useState<any[]>([]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateAppForm>({
    resolver: zodResolver(createAppSchema),
    defaultValues: { environment: 'DEVELOPMENT' },
  });

  const fetchApplications = async (page = 1) => {
    try {
      setIsLoading(true);
      const res = await api.getApplications(page, 20);
      setApplications(res.data);
      setTotalPages(res.meta?.totalPages ?? 1);
      setCurrentPage(page);
    } catch (err: any) {
      toast({ title: 'Failed to load applications', description: err.response?.data?.error?.message, variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const onCreateSubmit = async (data: CreateAppForm) => {
    try {
      if (editingApp) {
        await api.updateApplication(editingApp.id, data);
        toast({ title: 'Application updated', variant: 'success' });
      } else {
        await api.createApplication(data);
        toast({ title: 'Application created', variant: 'success' });
      }
      setIsDialogOpen(false);
      setEditingApp(null);
      reset();
      fetchApplications(currentPage);
    } catch (err: any) {
      toast({ title: editingApp ? 'Update failed' : 'Create failed', description: err.response?.data?.error?.message, variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this application? This will also delete all API keys and subscriptions.')) return;
    try {
      await api.deleteApplication(id);
      toast({ title: 'Application deleted', variant: 'success' });
      fetchApplications(currentPage);
    } catch (err: any) {
      toast({ title: 'Delete failed', description: err.response?.data?.error?.message, variant: 'destructive' });
    }
  };

  const handleViewKeys = async (appId: string) => {
    if (showKeys === appId) {
      setShowKeys(null);
      return;
    }
    try {
      const res = await api.getApiKeys(appId);
      setApiKeys(res.data);
      setShowKeys(appId);
    } catch (err: any) {
      toast({ title: 'Failed to load API keys', description: err.response?.data?.error?.message, variant: 'destructive' });
    }
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const openCreateDialog = () => {
    setEditingApp(null);
    reset({ environment: 'DEVELOPMENT' });
    setIsDialogOpen(true);
  };

  const openEditDialog = (app: any) => {
    setEditingApp(app);
    reset({ name: app.name, description: app.description ?? '', environment: app.environment });
    setIsDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Applications</h1>
          <p className="text-muted-foreground">Manage your StellarPulse applications and API keys</p>
        </div>
        <Button onClick={openCreateDialog} className="gap-2">
          <Plus className="h-4 w-4" />
          New Application
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your Applications</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
          ) : applications.length === 0 ? (
            <div className="text-center py-12">
              <ExternalLink className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
              <h3 className="text-lg font-medium mb-2">No applications yet</h3>
              <p className="text-muted-foreground mb-4">Create your first application to start monitoring Stellar events</p>
              <Button onClick={openCreateDialog} className="gap-2">
                <Plus className="h-4 w-4" />
                Create Application
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Environment</TableHead>
                    <TableHead>API Keys</TableHead>
                    <TableHead>Subscriptions</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {applications.map((app) => (
                    <TableRow key={app.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{app.name}</p>
                          {app.description && <p className="text-sm text-muted-foreground">{app.description}</p>}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={app.environment === 'PRODUCTION' ? 'default' : 'secondary'}>
                          {app.environment}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm" onClick={() => handleViewKeys(app.id)} className="h-8 px-3 gap-1">
                          <Key className="h-3 w-3" />
                          {app._count?.apiKeys ?? 0}
                          {showKeys === app.id && <ChevronUp className="h-3 w-3" />}
                          {showKeys !== app.id && <ChevronDown className="h-3 w-3" />}
                        </Button>
                      </TableCell>
                      <TableCell>{app._count?.subscriptions ?? 0}</TableCell>
                      <TableCell>{formatRelativeTime(app.createdAt)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link href={`/dashboard/applications/${app.id}`}>
                            <Button variant="ghost" size="icon" aria-label="View details">
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          </Link>
                          <Button variant="ghost" size="icon" onClick={() => openEditDialog(app)} aria-label="Edit">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(app.id)} aria-label="Delete" className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {applications.flatMap(app => showKeys === app.id ? [{
                id: `keys-${app.id}`,
                app,
                keys: apiKeys
              }] : []).map(({ app, keys }) => (
                <TableRow key={`keys-${app.id}`}>
                  <TableCell colSpan={6} className="p-0">
                    <div className="bg-muted/50 p-4 border-t">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="font-medium">API Keys for {app.name}</h4>
                        <Button variant="ghost" size="sm" onClick={() => handleViewKeys(app.id)}>
                          Close
                        </Button>
                      </div>
                      {keys.length === 0 ? (
                        <p className="text-muted-foreground text-sm">No API keys yet</p>
                      ) : (
                        <div className="space-y-2">
                          {keys.map((key: any) => (
                            <div key={key.id} className="flex items-center justify-between p-3 bg-background rounded border">
                              <div>
                                <p className="font-mono text-sm">{key.keyPrefix}••••••••</p>
                                <p className="text-xs text-muted-foreground">
                                  Created {formatRelativeTime(key.createdAt)}
                                  {key.lastUsedAt && ` • Last used ${formatRelativeTime(key.lastUsedAt)}`}
                                  {key.revokedAt && ' • Revoked'}
                                  {key.expiresAt && ` • Expires ${formatRelativeTime(key.expiresAt)}`}
                                </p>
                              </div>
                              <Button variant="ghost" size="icon" onClick={async () => {
                                try {
                                  await api.deleteApiKey(app.id, key.id);
                                  toast({ title: 'API key revoked', variant: 'success' });
                                  handleViewKeys(app.id);
                                } catch (err: any) {
                                  toast({ title: 'Failed to revoke', description: err.response?.data?.error?.message, variant: 'destructive' });
                                }
                              }} disabled={!!key.revokedAt} aria-label="Revoke key">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                      <Button onClick={async () => {
                        const name = prompt('API key name:');
                        if (!name) return;
                        try {
                          const res = await api.createApiKey(app.id, { name });
                          toast({ title: 'API key created', description: `Key: ${res.data.key} (save this now!)`, variant: 'success' });
                          handleViewKeys(app.id);
                        } catch (err: any) {
                          toast({ title: 'Failed to create key', description: err.response?.data?.error?.message, variant: 'destructive' });
                        }
                      }} className="mt-3 gap-2" size="sm">
                        <Plus className="h-4 w-4" />
                        Create New Key
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </div>
          )}

          {!isLoading && applications.length > 0 && totalPages > 1 && (
            <div className="flex items-center justify-between mt-4">
              <p className="text-sm text-muted-foreground">
                Page {currentPage} of {totalPages}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => fetchApplications(currentPage - 1)} disabled={currentPage === 1}>
                  Previous
                </Button>
                <Button variant="outline" size="sm" onClick={() => fetchApplications(currentPage + 1)} disabled={currentPage === totalPages}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingApp ? 'Edit Application' : 'Create Application'}</DialogTitle>
            <DialogDescription>
              {editingApp ? 'Update your application details' : 'Create a new application to start monitoring Stellar events'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onCreateSubmit)} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="name" className="text-sm font-medium">Name</label>
              <Input id="name" {...register('name')} placeholder="My Stellar App" />
              {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <label htmlFor="description" className="text-sm font-medium">Description (optional)</label>
              <Input id="description" {...register('description')} placeholder="Monitor USDC payments on testnet" />
            </div>
            <div className="space-y-2">
              <label htmlFor="environment" className="text-sm font-medium">Environment</label>
              <Select onValueChange={v => register('environment').onChange({ target: { value: v } })} defaultValue="DEVELOPMENT">
                <SelectTrigger>
                  <SelectValue placeholder="Select environment" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DEVELOPMENT">Development (Testnet)</SelectItem>
                  <SelectItem value="PRODUCTION">Production (Mainnet)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setIsDialogOpen(false); setEditingApp(null); reset(); }}>
                Cancel
              </Button>
              <Button type="submit" className="gap-2">
                {editingApp ? 'Save Changes' : 'Create Application'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}