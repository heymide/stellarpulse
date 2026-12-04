'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { DashboardLayout } from '@/components/dashboard-layout';

export default function DashboardLayoutWrapper({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    if (!api.isAuthenticated()) {
      router.push('/login');
    }
  }, [router]);

  return <DashboardLayout>{children}</DashboardLayout>;
}