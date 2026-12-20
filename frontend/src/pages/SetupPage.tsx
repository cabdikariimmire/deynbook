import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { DeynBookLogo } from '@/components/shared/DeynBookLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSetupOwnerMutation } from '@/services/api';

export function SetupPage() {
  const navigate = useNavigate();
  const [setupOwner, { isLoading }] = useSetupOwnerMutation();

  const [form, setForm] = useState({
    businessName: '',
    businessPhone: '',
    businessAddress: '',
    currency: 'USD',
    timezone: 'Africa/Mogadishu',
    defaultLanguage: 'so' as 'so' | 'en',
    fullName: '',
    email: '',
    password: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setupOwner(form).unwrap();
      toast.success('DeynBook workspace initialized successfully.');
      navigate('/', { replace: true });
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Setup failed.');
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-xl space-y-6">
        <div className="flex flex-col items-center text-center">
          <DeynBookLogo darkText />
          <p className="mt-2 text-sm text-muted-foreground">
            Create your business profile and primary Owner account
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Initial Owner Setup</CardTitle>
            <CardDescription>
              Configure your business currency and timezone before recording financial transactions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Business Name *</Label>
                  <Input
                    value={form.businessName}
                    onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                    placeholder="e.g. Barwaaqo General Trading"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Business Phone *</Label>
                  <Input
                    value={form.businessPhone}
                    onChange={(e) => setForm({ ...form, businessPhone: e.target.value })}
                    placeholder="+252 61 500 0000"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Business Address</Label>
                <Input
                  value={form.businessAddress}
                  onChange={(e) => setForm({ ...form, businessAddress: e.target.value })}
                  placeholder="Mogadishu, Somalia"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label>Currency</Label>
                  <select
                    value={form.currency}
                    onChange={(e) => setForm({ ...form, currency: e.target.value })}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="SOS">SOS (Sh)</option>
                    <option value="KES">KES (KSh)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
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
                    <option value="so">Somali</option>
                    <option value="en">English</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-border pt-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Owner Account
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Owner Full Name *</Label>
                    <Input
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      placeholder="Abdirahman Hassan"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Owner Email *</Label>
                    <Input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="owner@business.so"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Password (min 8 chars) *</Label>
                  <Input
                    type="password"
                    minLength={8}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    required
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? 'Creating Workspace...' : 'Complete Owner Setup'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
