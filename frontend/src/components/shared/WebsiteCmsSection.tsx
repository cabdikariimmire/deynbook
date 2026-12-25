import { useEffect, useState } from 'react';
import { ExternalLink, Globe, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useGetSiteContentQuery, useUpdateSiteContentMutation } from '@/services/api';

export function WebsiteCmsSection() {
  const { data: res, isLoading } = useGetSiteContentQuery();
  const [updateSiteContent, { isLoading: saving }] = useUpdateSiteContentMutation();

  const [form, setForm] = useState<any>(null);

  useEffect(() => {
    if (res?.data && !form) {
      setForm(JSON.parse(JSON.stringify(res.data)));
    }
  }, [res, form]);

  if (isLoading || !form) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  const updatePlan = (idx: number, patch: Record<string, any>) => {
    setForm((prev: any) => ({
      ...prev,
      plans: prev.plans.map((p: any, i: number) => (i === idx ? { ...p, ...patch } : p)),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateSiteContent(form).unwrap();
      toast.success('Website content & pricing updated live!');
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to save website settings.');
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold text-foreground flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary" />
            Website CMS (Maamulka Website-ka)
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Beddel qoraallada website-ka, lambarka WhatsApp ee iibka, 1-Month Free Trial, iyo qiimaha xirmooyinka — isla markiiba way ka muuqanayaan online-ka.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" asChild>
            <a href="/welcome" target="_blank" rel="noreferrer">
              <ExternalLink className="h-4 w-4" />
              Preview Website
            </a>
          </Button>
          <Button type="submit" size="sm" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>

      {/* Contact & Brand */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Brand &amp; Sales Contact</CardTitle>
          <CardDescription>
            WhatsApp sales number appears on the website so shops can message you directly.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <Label>Brand Name</Label>
            <Input
              value={form.brandName || ''}
              onChange={(e) => setForm({ ...form, brandName: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label>Sales WhatsApp Number</Label>
            <Input
              placeholder="+252615000000"
              value={form.whatsappPhone || ''}
              onChange={(e) => setForm({ ...form, whatsappPhone: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label>Support Email</Label>
            <Input
              value={form.supportEmail || ''}
              onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Hero Section Copy */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Hero Section (Somali &amp; English)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2.5 rounded-xl border border-border p-3.5">
              <p className="text-xs font-bold text-primary uppercase">Af-Soomaali (SO)</p>
              <div className="space-y-1">
                <Label className="text-xs">Top Badge</Label>
                <Input
                  value={form.heroBadgeSo || ''}
                  onChange={(e) => setForm({ ...form, heroBadgeSo: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Headline Part 1</Label>
                <Input
                  value={form.heroTitle1So || ''}
                  onChange={(e) => setForm({ ...form, heroTitle1So: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Headline Highlight (Green)</Label>
                <Input
                  value={form.heroTitle2So || ''}
                  onChange={(e) => setForm({ ...form, heroTitle2So: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Hero Description</Label>
                <Textarea
                  rows={3}
                  value={form.heroDescSo || ''}
                  onChange={(e) => setForm({ ...form, heroDescSo: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2.5 rounded-xl border border-border p-3.5">
              <p className="text-xs font-bold text-blue-600 uppercase">English (EN)</p>
              <div className="space-y-1">
                <Label className="text-xs">Top Badge</Label>
                <Input
                  value={form.heroBadgeEn || ''}
                  onChange={(e) => setForm({ ...form, heroBadgeEn: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Headline Part 1</Label>
                <Input
                  value={form.heroTitle1En || ''}
                  onChange={(e) => setForm({ ...form, heroTitle1En: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Headline Highlight (Green)</Label>
                <Input
                  value={form.heroTitle2En || ''}
                  onChange={(e) => setForm({ ...form, heroTitle2En: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Hero Description</Label>
                <Textarea
                  rows={3}
                  value={form.heroDescEn || ''}
                  onChange={(e) => setForm({ ...form, heroDescEn: e.target.value })}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 1-Month Free Trial Banner Settings */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">1-Month Free Trial Card (Tijaabo Bilaash ah)</CardTitle>
              <CardDescription>
                Shown right inside the Pricing section so new shops can try for 30 days free.
              </CardDescription>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.showTrialCard)}
                onChange={(e) => setForm({ ...form, showTrialCard: e.target.checked })}
                className="h-4 w-4 rounded border-border text-primary"
              />
              Show Trial Card
            </label>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="text-xs">Trial Title (SO)</Label>
            <Input
              value={form.trialTitleSo || ''}
              onChange={(e) => setForm({ ...form, trialTitleSo: e.target.value })}
            />
            <Label className="text-xs">Trial Description (SO)</Label>
            <Textarea
              rows={2}
              value={form.trialDescSo || ''}
              onChange={(e) => setForm({ ...form, trialDescSo: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs">Trial Title (EN)</Label>
            <Input
              value={form.trialTitleEn || ''}
              onChange={(e) => setForm({ ...form, trialTitleEn: e.target.value })}
            />
            <Label className="text-xs">Trial Description (EN)</Label>
            <Textarea
              rows={2}
              value={form.trialDescEn || ''}
              onChange={(e) => setForm({ ...form, trialDescEn: e.target.value })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Pricing Header & 4 Paid Plans */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pricing Header &amp; 4 Subscription Plans</CardTitle>
          <CardDescription>
            Adjust monthly/yearly prices, discount badges (50% OFF), and limits displayed on the public website.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Promo Pill (SO)</Label>
              <Input
                value={form.pricingPromoSo || ''}
                onChange={(e) => setForm({ ...form, pricingPromoSo: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Promo Pill (EN)</Label>
              <Input
                value={form.pricingPromoEn || ''}
                onChange={(e) => setForm({ ...form, pricingPromoEn: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(form.plans || []).map((p: any, idx: number) => (
              <div key={p.id || idx} className="rounded-2xl border border-border p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-heading text-sm font-bold text-foreground">
                    {p.name} ({p.id})
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(p.highlighted)}
                      onChange={(e) => updatePlan(idx, { highlighted: e.target.checked })}
                      className="h-3.5 w-3.5"
                    />
                    Popular Highlight
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-[11px]">Old Price / Mo</Label>
                    <Input
                      className="h-8 text-xs"
                      value={p.oldPriceMo || ''}
                      onChange={(e) => updatePlan(idx, { oldPriceMo: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">New Price / Mo</Label>
                    <Input
                      className="h-8 text-xs font-bold"
                      value={p.priceMo || ''}
                      onChange={(e) => updatePlan(idx, { priceMo: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Old Price / Yr</Label>
                    <Input
                      className="h-8 text-xs"
                      value={p.oldPriceYr || ''}
                      onChange={(e) => updatePlan(idx, { oldPriceYr: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">New Price / Yr</Label>
                    <Input
                      className="h-8 text-xs font-bold"
                      value={p.priceYr || ''}
                      onChange={(e) => updatePlan(idx, { priceYr: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-[11px]">Limits (SO)</Label>
                    <Input
                      className="h-8 text-xs"
                      value={p.limitsSo || ''}
                      onChange={(e) => updatePlan(idx, { limitsSo: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Discount Badge</Label>
                    <Input
                      className="h-8 text-xs"
                      value={p.discountBadge || ''}
                      onChange={(e) => updatePlan(idx, { discountBadge: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={saving} className="px-8">
          <Save className="h-4 w-4" />
          {saving ? 'Saving Website...' : 'Save Website Changes'}
        </Button>
      </div>
    </form>
  );
}
