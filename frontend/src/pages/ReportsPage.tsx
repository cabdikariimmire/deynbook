import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { format, subDays } from 'date-fns';
import { BarChart3, Download, FileSpreadsheet, Printer, Receipt } from 'lucide-react';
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
import { useGetExpensesQuery, useGetMeQuery, useGetReportsOverviewQuery } from '@/services/api';
import { formatMoney } from '@/utils/money';
import type { Granularity } from '@/types';

export function ReportsPage() {
  const { t, i18n } = useTranslation();
  const isSo = i18n.language === 'so';
  const { data: meRes } = useGetMeQuery();
  const currency = meRes?.data.business?.currency ?? 'USD';
  const minorDigits = meRes?.data.business?.minorUnitDigits ?? 2;

  const [from, setFrom] = useState(() => format(subDays(new Date(), 89), 'yyyy-MM-dd'));
  const [to, setTo] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [granularity, setGranularity] = useState<Granularity>('monthly');
  const [activeTab, setActiveTab] = useState('overview');

  const { data: res, isLoading } = useGetReportsOverviewQuery({ from, to, granularity });
  const { data: expRes } = useGetExpensesQuery({ from, to });
  const report = res?.data;

  const expensesMinor = expRes?.data?.summary?.periodTotalMinor ?? 0;
  const collectionsMinor = report?.summary?.totalCollectionsMinor ?? 0;
  const netCashMinor = collectionsMinor - expensesMinor;

  const exportParams = `reportType=${activeTab}&from=${from}&to=${to}&granularity=${granularity}`;

  return (
    <div className="space-y-3.5 sm:space-y-5">
      {/* Compact Header + Export Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 no-print">
        <h2 className="font-heading text-lg sm:text-2xl font-bold text-foreground">
          {t('nav.reports')}
        </h2>
        <div className="grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2">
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
      </div>

      {/* Compact Date Range & Grouping Card */}
      <Card className="p-3 sm:p-4 space-y-2.5 no-print">
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <div>
            <label className="text-[11px] font-medium text-muted-foreground block mb-1">
              {isSo ? 'Laga bilaabo' : 'From'}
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
              {isSo ? 'Ilaa taariikhda' : 'To'}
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
              className={`rounded-lg py-1.5 text-[11px] sm:text-xs font-semibold transition-colors ${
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
          {/* 3 Primary KPI Cards in 1 Row + Slim Expenses/Net Cash & Overdue Strips */}
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-amber-500">
                <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-muted-foreground truncate">
                  {t('customers.balance')}
                </p>
                <p className="mt-1 font-heading text-sm sm:text-xl font-bold tabular-nums truncate">
                  {formatMoney(report.summary.totalOutstandingMinor, currency, minorDigits)}
                </p>
              </Card>
              <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-primary">
                <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-muted-foreground truncate">
                  {t('customers.paid')}
                </p>
                <p className="mt-1 font-heading text-sm sm:text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 truncate">
                  {formatMoney(collectionsMinor, currency, minorDigits)}
                </p>
              </Card>
              <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-red-500">
                <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-muted-foreground truncate">
                  {t('nav.expenses')}
                </p>
                <p className="mt-1 font-heading text-sm sm:text-xl font-bold tabular-nums text-destructive truncate">
                  {formatMoney(expensesMinor, currency, minorDigits)}
                </p>
              </Card>
            </div>

            {/* Net Cash & Overdue 2-col Compact Strip */}
            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/expenses"
                className="flex items-center justify-between rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 px-3 py-2 text-xs"
              >
                <span className="font-semibold text-emerald-800 dark:text-emerald-300 truncate flex items-center gap-1">
                  <Receipt className="h-3.5 w-3.5 shrink-0" />
                  {isSo ? 'Saafi (Net)' : 'Net Cash'}
                </span>
                <span
                  className={`font-heading text-xs sm:text-sm font-bold tabular-nums ${
                    netCashMinor >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive'
                  }`}
                >
                  {formatMoney(netCashMinor, currency, minorDigits)}
                </span>
              </Link>
              <div className="flex items-center justify-between rounded-xl border border-red-200/80 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/20 px-3 py-2 text-xs">
                <span className="font-semibold text-red-700 dark:text-red-300 truncate">
                  {t('nav.overdue')}
                </span>
                <span className="font-heading text-xs sm:text-sm font-bold tabular-nums text-destructive">
                  {formatMoney(report.summary.totalOverdueMinor, currency, minorDigits)}
                </span>
              </div>
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <div className="no-print">
              <TabsList className="grid grid-cols-4 w-full h-auto p-1">
                <TabsTrigger value="overview" className="text-[11px] sm:text-xs py-1.5 px-1 truncate">
                  {isSo ? 'Shaxda' : 'Chart'}
                </TabsTrigger>
                <TabsTrigger value="outstanding" className="text-[11px] sm:text-xs py-1.5 px-1 truncate">
                  {t('customers.balance')}
                </TabsTrigger>
                <TabsTrigger value="payment-methods" className="text-[11px] sm:text-xs py-1.5 px-1 truncate">
                  {t('profile.method')}
                </TabsTrigger>
                <TabsTrigger value="aging" className="text-[11px] sm:text-xs py-1.5 px-1 truncate">
                  {t('nav.overdue')}
                </TabsTrigger>
              </TabsList>
            </div>

            {/* TAB 1: CHART */}
            <TabsContent value="overview">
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
                      <p className="text-xs sm:text-sm font-medium text-foreground">
                        {isSo ? 'Xog muddadan ma jirto' : 'No period data available'}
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
                        <XAxis
                          dataKey="period"
                          tick={{ fontSize: 10 }}
                          tickFormatter={(v: string) => (v && v.length === 10 ? v.slice(5) : v)}
                        />
                        <YAxis tick={{ fontSize: 10 }} width={36} />
                        <Tooltip />
                        <Bar dataKey="Debt" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="Collections" fill="#059669" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* TAB 2: OUTSTANDING BALANCES */}
            <TabsContent value="outstanding">
              <Card className="overflow-hidden">
                {report.outstandingCustomers.length === 0 ? (
                  <p className="p-6 text-center text-sm text-muted-foreground">
                    {isSo ? 'Cid deyn lagu leeyahay ma jirto.' : 'No outstanding balances.'}
                  </p>
                ) : (
                  <>
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                          <tr>
                            <th className="px-4 py-3">{t('nav.customersShort')}</th>
                            <th className="px-4 py-3">{t('customers.phone')}</th>
                            <th className="px-4 py-3 text-right">{t('customers.debt')}</th>
                            <th className="px-4 py-3 text-right">{t('customers.paid')}</th>
                            <th className="px-4 py-3 text-right">{t('customers.balance')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {report.outstandingCustomers.map((c: any) => (
                            <tr key={c.id} className="hover:bg-accent/40">
                              <td className="px-4 py-3 font-medium">
                                <Link to={`/customers/${c.id}`} className="hover:text-primary">
                                  {c.fullName}
                                </Link>{' '}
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

                    {/* Mobile Cards */}
                    <div className="md:hidden divide-y divide-border">
                      {report.outstandingCustomers.map((c: any) => (
                        <Link
                          key={c.id}
                          to={`/customers/${c.id}`}
                          className="flex items-center justify-between gap-2 p-3.5 hover:bg-accent/40"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-foreground truncate">{c.fullName}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {c.phone} • {t('customers.paid')}:{' '}
                              <span className="text-emerald-600 font-medium">
                                {formatMoney(c.totalPaidMinor, currency, minorDigits)}
                              </span>
                            </p>
                          </div>
                          <span className="font-bold tabular-nums text-sm text-foreground shrink-0">
                            {formatMoney(c.outstandingBalanceMinor, currency, minorDigits)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </>
                )}
              </Card>
            </TabsContent>

            {/* TAB 3: PAYMENT METHODS */}
            <TabsContent value="payment-methods">
              <Card className="overflow-hidden">
                {report.paymentMethods.length === 0 ? (
                  <p className="p-6 text-center text-sm text-muted-foreground">
                    {isSo ? 'Lacag-bixin muddadan ma jirto.' : 'No payments in this period.'}
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {report.paymentMethods.map((m: any) => (
                      <div key={m.method} className="flex items-center justify-between p-3.5 text-sm">
                        <div>
                          <p className="font-semibold text-foreground">{m.method.replace('_', ' ')}</p>
                          <p className="text-xs text-muted-foreground">
                            {m.count} {isSo ? 'bixin' : 'payment(s)'}
                          </p>
                        </div>
                        <span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                          {formatMoney(m.amountMinor, currency, minorDigits)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </TabsContent>

            {/* TAB 4: DEBT AGING */}
            <TabsContent value="aging">
              <Card className="overflow-hidden">
                <div className="divide-y divide-border">
                  {report.aging.buckets.map((b: any) => (
                    <div key={b.key} className="flex items-center justify-between gap-2 p-3.5 text-sm">
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">{b.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {b.debtCount} {t('customers.debt').toLowerCase()} • {b.customerCount}{' '}
                          {t('nav.customersShort').toLowerCase()}
                        </p>
                      </div>
                      <span className="font-bold tabular-nums text-foreground shrink-0">
                        {formatMoney(b.remainingAmountMinor, currency, minorDigits)}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
