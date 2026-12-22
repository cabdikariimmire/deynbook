import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { format, subDays } from 'date-fns';
import { BarChart3, Download, FileSpreadsheet, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader } from '@/components/shared/PageHeader';
import { useGetMeQuery, useGetReportsOverviewQuery } from '@/services/api';
import { formatMoney } from '@/utils/money';
import type { Granularity } from '@/types';

export function ReportsPage() {
  const { t } = useTranslation();
  const { data: meRes } = useGetMeQuery();
  const currency = meRes?.data.business?.currency ?? 'USD';
  const minorDigits = meRes?.data.business?.minorUnitDigits ?? 2;

  const [from, setFrom] = useState(() => format(subDays(new Date(), 89), 'yyyy-MM-dd'));
  const [to, setTo] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [granularity, setGranularity] = useState<Granularity>('monthly');
  const [activeTab, setActiveTab] = useState('overview');

  const { data: res, isLoading } = useGetReportsOverviewQuery({ from, to, granularity });
  const report = res?.data;

  const exportParams = `reportType=${activeTab}&from=${from}&to=${to}&granularity=${granularity}`;

  return (
    <div className="space-y-4">
      <div className="no-print">
        <PageHeader
          title={t('nav.reports')}
          subtitle={t('dashboard.debtVsPayment')}
          actions={
            <div className="grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
              <Button variant="outline" size="sm" className="h-8 px-2 text-xs" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t('actions.print')}</span>
              </Button>
              <Button variant="outline" size="sm" className="h-8 px-2 text-xs" asChild>
                <a href={`/api/v1/reports/export.xlsx?${exportParams}`} target="_blank" rel="noreferrer">
                  <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Excel</span>
                </a>
              </Button>
              <Button size="sm" className="h-8 px-2 text-xs" asChild>
                <a href={`/api/v1/reports/export.pdf?${exportParams}`} target="_blank" rel="noreferrer">
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">PDF</span>
                </a>
              </Button>
            </div>
          }
        />
      </div>

      {/* Compact Date Range & Grouping Controls */}
      <Card className="p-3 sm:p-4 space-y-2.5 no-print">
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <div>
            <label className="text-[11px] font-medium text-muted-foreground block mb-1">
              {t('profile.date')} (From)
            </label>
            <Input
              type="date"
              className="h-9 text-xs sm:text-sm"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-muted-foreground block mb-1">
              {t('profile.date')} (To)
            </label>
            <Input
              type="date"
              className="h-9 text-xs sm:text-sm"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
        </div>
        <div className="grid grid-cols-4 rounded-xl border border-border bg-secondary/50 p-0.5">
          {(['daily', 'weekly', 'monthly', 'yearly'] as Granularity[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGranularity(g)}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                granularity === g
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t(`dashboard.${g}`)}
            </button>
          ))}
        </div>
      </Card>

      {isLoading || !report ? (
        <Skeleton className="h-72 rounded-2xl" />
      ) : (
        <>
          {/* Summary Strip — 3 Cards in ONE row (mobile + desktop) + Overdue Strip */}
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-blue-500">
                <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-muted-foreground truncate">
                  {t('nav.debts')}
                </p>
                <p className="mt-1 font-heading text-sm sm:text-xl font-bold tabular-nums truncate">
                  {formatMoney(report.summary.totalDebtIssuedMinor, currency, minorDigits)}
                </p>
              </Card>
              <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-primary">
                <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-muted-foreground truncate">
                  {t('customers.paid')}
                </p>
                <p className="mt-1 font-heading text-sm sm:text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 truncate">
                  {formatMoney(report.summary.totalCollectionsMinor, currency, minorDigits)}
                </p>
              </Card>
              <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-amber-500">
                <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-muted-foreground truncate">
                  {t('customers.balance')}
                </p>
                <p className="mt-1 font-heading text-sm sm:text-xl font-bold tabular-nums truncate">
                  {formatMoney(report.summary.totalOutstandingMinor, currency, minorDigits)}
                </p>
              </Card>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-red-200/80 dark:border-red-900/60 bg-red-50/50 dark:bg-red-950/20 px-3.5 py-2 text-xs">
              <span className="font-semibold text-red-700 dark:text-red-300">
                {t('dashboard.overdueBalance')}
              </span>
              <span className="font-heading text-sm font-bold tabular-nums text-destructive">
                {formatMoney(report.summary.totalOverdueMinor, currency, minorDigits)}
              </span>
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <div className="overflow-x-auto no-print -mx-1 px-1">
              <TabsList className="w-max min-w-full justify-start">
                <TabsTrigger value="overview">{t('dashboard.debtVsPayment')}</TabsTrigger>
                <TabsTrigger value="aging">{t('nav.overdue')}</TabsTrigger>
                <TabsTrigger value="payment-methods">{t('profile.method')}</TabsTrigger>
                <TabsTrigger value="outstanding">{t('customers.balance')}</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="overview" className="space-y-4">
              <Card>
                <CardHeader className="p-3.5 sm:p-5 pb-2">
                  <CardTitle className="text-sm sm:text-base">
                    {t('dashboard.debtVsPayment')} ({t(`dashboard.${granularity}`)})
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-2 sm:p-5 pt-1 h-56 sm:h-72">
                  {report.periods.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-secondary/20 text-center px-4">
                      <BarChart3 className="h-8 w-8 text-muted-foreground/50 mb-2" />
                      <p className="text-sm font-medium text-foreground">No period data available</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Issue debts or record payments within this date range to generate charts.
                      </p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={report.periods.map((p: any) => ({
                          period: p.period,
                          Debt: p.debtMinor / 10 ** minorDigits,
                          Collections: p.paymentMinor / 10 ** minorDigits,
                        }))}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                        <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="Debt" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="Collections" fill="#059669" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="aging">
              <Card className="overflow-hidden">
                <CardHeader>
                  <CardTitle>Debt Aging Breakdown (As of {report.aging.asOfDate})</CardTitle>
                </CardHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">Aging Group</th>
                        <th className="px-4 py-3 text-right">Debts</th>
                        <th className="px-4 py-3 text-right">Customers</th>
                        <th className="px-4 py-3 text-right">Remaining Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {report.aging.buckets.map((b: any) => (
                        <tr key={b.key}>
                          <td className="px-4 py-3 font-medium">{b.label}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{b.debtCount}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{b.customerCount}</td>
                          <td className="px-4 py-3 text-right tabular-nums font-bold">
                            {formatMoney(b.remainingAmountMinor, currency, minorDigits)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="payment-methods">
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">Payment Method</th>
                        <th className="px-4 py-3 text-right">Transactions</th>
                        <th className="px-4 py-3 text-right">Total Collected</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {report.paymentMethods.map((m: any) => (
                        <tr key={m.method}>
                          <td className="px-4 py-3 font-medium">{m.method.replace('_', ' ')}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{m.count}</td>
                          <td className="px-4 py-3 text-right tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                            {formatMoney(m.amountMinor, currency, minorDigits)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="outstanding">
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Phone</th>
                        <th className="px-4 py-3 text-right">Total Debt</th>
                        <th className="px-4 py-3 text-right">Total Paid</th>
                        <th className="px-4 py-3 text-right">Outstanding</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {report.outstandingCustomers.map((c: any) => (
                        <tr key={c.id}>
                          <td className="px-4 py-3 font-medium">
                            {c.fullName}{' '}
                            <span className="font-mono text-xs text-muted-foreground">
                              ({c.customerCode})
                            </span>
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">{c.phone}</td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {formatMoney(c.totalDebtMinor, currency, minorDigits)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-emerald-600">
                            {formatMoney(c.totalPaidMinor, currency, minorDigits)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums font-bold">
                            {formatMoney(c.outstandingBalanceMinor, currency, minorDigits)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
