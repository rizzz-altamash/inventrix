'use client';

import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Bell } from 'lucide-react';
import Button from '@/components/ui/Button';
import { Switch } from '@/components/ui/Input';
import { Card, PageHeader } from '@/components/ui/Surface';
import Layout from '../../../components/Layout/Layout';
import toast from 'react-hot-toast';

export default function NotificationSettings() {
  const workspaceFetch = useWorkspaceFetch();
  const { data: session } = useSession();
  const [receiveLowStockAlerts, setReceiveLowStockAlerts] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (session?.user?.preferences) {
      setReceiveLowStockAlerts(session.user.preferences.receiveLowStockAlerts);
    }
  }, [session]);

  const handleSave = async () => {
    setIsLoading(true);
    try {
      const response = await workspaceFetch('/api/user-preferences', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ receiveLowStockAlerts }),
      });

      if (response.ok) {
        toast.success('Preferences saved successfully');
      } else {
        toast.error('Failed to save preferences');
      }
    } catch (error) {
      toast.error('An error occurred while saving preferences');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Layout>
      <div className="mx-auto max-w-3xl space-y-5">
        <PageHeader title="Notifications" description="Manage email preferences for your account." />
        <Card className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="mb-1 flex items-center gap-2 font-semibold text-heading"><Bell size={17} aria-hidden />Low stock alerts</h2>
            <p id="stock-alert-help" className="text-sm text-secondary">
              Request email alerts when stock reaches or falls below the minimum.
            </p>
          </div>
          <Switch label="Low Stock Alerts" aria-describedby="stock-alert-help" checked={receiveLowStockAlerts}
            onChange={(e) => setReceiveLowStockAlerts(e.target.checked)} />
        </Card>
        <Button className="w-full sm:w-auto" onClick={handleSave} loading={isLoading}>
          {isLoading ? 'Saving...' : 'Save Preferences'}
        </Button>
      </div>
    </Layout>
  );
}