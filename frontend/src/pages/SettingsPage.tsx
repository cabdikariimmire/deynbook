import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader, SubNavTabs } from '@/components/shared/PageHeader';
import { useGetSettingsQuery, useUpdateSettingsMutation } from '@/services/api';

export function SettingsPage() {
  const { t } = useTranslation();
  const { data: res, isLoading } = useGetSettingsQuery();
  const [updateSettings, { isLoading: saving }] = useUpdateSettingsMutation();

  const [form, setForm] = useState({
    businessName: '',
    phone: '',
    address: '',
    currency: 'USD',
    timezone: 'Africa/Mogadishu',
    defaultLanguage: 'so' as 'so' | 'en',
    receiptFooter: '',
    upcomingReminderDays: 3,
    somaliReminderTemplate: '',
    englishReminderTemplate: '',
  });

  const currencyLocked = res?.data.currencyLocked ?? false;

  useEffect(() => {
    if (res?.data) {
      const b = res.data.business;
      const s = res.data.settings;
      setForm({
        businessName: b.name,
        phone: b.phone,
        address: b.address || '',
        currency: b.currency,
        timezone: b.timezone,
        defaultLanguage: b.defaultLanguage,
        receiptFooter: s.receiptFooter || '',
        upcomingReminderDays: s.upcomingReminderDays ?? 3,
        somaliReminderTemplate: s.somaliReminderTemplate || '',
        englishReminderTemplate: s.englishReminderTemplate || '',
      });
    }
  }, [res]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: Record<string, unknown> = { ...form };
      if (currencyLocked) delete payload.currency;
      await updateSettings(payload).unwrap();
      toast.success('Business settings updated.');
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to save settings.');
    }
  };

  if (isLoading) return <Skeleton className="h-96 rounded-2xl" />;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.settings')}
        subtitle="Configure business identity, currency, timezone, receipt footer, and reminder templates."
      />

      <SubNavTabs
        items={[
          { to: '/settings', label: t('nav.settings') },
          { to: '/users', label: t('nav.users') },
          { to: '/activity-logs', label: t('nav.activityLogs') },
        ]}
      />

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle>Business Profile &amp; Localization</CardTitle>
            <CardDescription>Displayed on PDF statements, receipts, and reminders.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Business Name</Label>
                <Input
                  value={form.businessName}
                  onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Business Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Address</Label>
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  Currency
                  {currencyLocked && <Lock className="h-3.5 w-3.5 text-amber-500" />}
                </Label>
                <select
                  value={form.currency}
                  disabled={currencyLocked}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm disabled:opacity-60"
                >
                  <option value="USD">USD ($)</option>
                  <option value="SOS">SOS (Sh)</option>
                  <option value="KES">KES (KSh)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
                {currencyLocked && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    Locked after financial records exist to protect historical accuracy.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Timezone</Label>
                <select
                  value={form.timezone}
                  onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="Africa/Mogadishu">Africa/Mogadishu</option>
                  <option value="Africa/Nairobi">Africa/Nairobi</option>
                  <option value="Africa/Addis_Ababa">Africa/Addis_Ababa</option>
                  <option value="Asia/Dubai">Asia/Dubai</option>
                  <option value="UTC">UTC</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Default Language</Label>
                <select
                  value={form.defaultLanguage}
                  onChange={(e) =>
                    setForm({ ...form, defaultLanguage: e.target.value as 'so' | 'en' })
                  }
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="so">Somali (Default)</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Receipt &amp; Statement Footer</Label>
              <Input
                value={form.receiptFooter}
                onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Reminder Templates</CardTitle>
            <CardDescription>
              Available placeholders: {'{customerName}'}, {'{remainingBalance}'}, {'{businessName}'}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Somali Reminder Template</Label>
              <Textarea
                rows={4}
                value={form.somaliReminderTemplate}
                onChange={(e) => setForm({ ...form, somaliReminderTemplate: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>English Reminder Template</Label>
              <Textarea
                rows={4}
                value={form.englishReminderTemplate}
                onChange={(e) => setForm({ ...form, englishReminderTemplate: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving Settings...' : 'Save Settings'}
          </Button>
        </div>
      </form>
    </div>
  );
}
