import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CalendarClock,
  CreditCard,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { format, subDays } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { DebtFormDialog } from '@/components/forms/DebtFormDialog';
import { PaymentFormDialog } from '@/components/forms/PaymentFormDialog';
import { ReceiptDialog } from '@/components/forms/ReceiptDialog';
import { useGetDashboardSummaryQuery, useGetMeQuery } from '@/services/api';
import { formatMoney } from '@/utils/money';
import type { Granularity } from '@/types';

const DONUT_COLORS = ['#16A34A', '#F59E0B', '#EF4444'];

function MiniSparkline({ values, color }: { values: number[]; color: string }) {
  if (!values || values.length < 2) return null;
  const max = Math.max(...values);
  if (max <= 0) return null; // Never draw an ugly flat line when all values are 0
  const w = 68;
  const h = 24;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - (v / max) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export function DashboardPage() {
  const { t } = useTranslation();
  const { data: meRes } = useGetMeQuery();
  const user = meRes?.data.user;

  const [rangePreset, setRangePreset] = useState<'7d' | '30d' | '90d' | '365d'>('30d');
  const [granularity, setGranularity] = useState<Granularity>('daily');
  const [debtOpen, setDebtOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  const dateRange = useMemo(() => {
    const now = new Date();
    const to = format(now, 'yyyy-MM-dd');
    const days = rangePreset === '7d' ? 6 : rangePreset === '30d' ? 29 : rangePreset === '90d' ? 89 : 364;
    const from = format(subDays(now, days), 'yyyy-MM-dd');
    return { from, to };
  }, [rangePreset]);

  const { data: dashRes, isLoading } = useGetDashboardSummaryQuery({
    from: dateRange.from,
    to: dateRange.to,
    granularity,
  });

  const dash = dashRes?.data;
  const currency = dash?.period?.currency ?? meRes?.data.business?.currency ?? 'USD';
  const minorDigits = dash?.period?.minorUnitDigits ?? meRes?.data.business?.minorUnitDigits ?? 2;

  const donutData = dash
    ? [
        { name: t('dashboard.paid'), value: dash.debtStatusDistribution.paid.count },
        { name: t('dashboard.partial'), value: dash.debtStatusDistribution.partial.count },
        { name: t('dashboard.unpaid'), value: dash.debtStatusDistribution.unpaid.count },
      ]
    : [];

  const totalDonutCount = donutData.reduce((s, d) => s + d.value, 0);
  const hasChartActivity = (dash?.chartSeries ?? []).some(
    (pt: any) => pt.debtMinor > 0 || pt.paymentMinor > 0
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Row 1: Compact greeting, period pills & primary actions */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-heading text-lg sm:text-2xl font-bold text-foreground truncate">
              {t('dashboard.greeting')}, {user?.fullName?.split(' ')[0] ?? 'Owner'}
            </h2>
            <p className="text-[11px] sm:text-sm text-muted-foreground">
              {format(new Date(), 'EEE, MMM d, yyyy')}
            </p>
          </div>
          <div className="inline-flex lg:hidden rounded-xl border border-border bg-card p-0.5 shrink-0">
            {(['7d', '30d', '90d', '365d'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setRangePreset(preset);
                  if (preset === '365d') setGranularity('monthly');
                  else if (preset === '90d') setGranularity('weekly');
                  else setGranularity('daily');
                }}
                className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                  rangePreset === preset
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {preset === '365d' ? '1Y' : preset.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="hidden lg:inline-flex rounded-xl border border-border bg-card p-1">
            {(['7d', '30d', '90d', '365d'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setRangePreset(preset);
                  if (preset === '365d') setGranularity('monthly');
                  else if (preset === '90d') setGranularity('weekly');
                  else setGranularity('daily');
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  rangePreset === preset
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {preset.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <Button variant="outline" size="sm" className="h-9 text-xs sm:text-sm" onClick={() => setDebtOpen(true)}>
              <Plus className="h-4 w-4 shrink-0" />
              <span className="truncate">{t('actions.addDebt')}</span>
            </Button>
            <Button size="sm" className="h-9 text-xs sm:text-sm" onClick={() => setPaymentOpen(true)}>
              <CreditCard className="h-4 w-4 shrink-0" />
              <span className="truncate">{t('actions.recordPayment')}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Row 2: 3 Primary Financial KPI Cards in ONE row (mobile + desktop) + Overdue Strip */}
      {isLoading || !dash ? (
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 sm:h-32 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {[
              {
                title: t('dashboard.totalDebtIssued'),
                shortTitle: t('nav.debts'),
                amount: dash.cards.totalDebtIssued.amountMinor,
                sub: `${dash.cards.totalDebtIssued.count} ${t('customers.debt').toLowerCase()}`,
                changePct: dash.cards.totalDebtIssued.changePct,
                pill: rangePreset.toUpperCase(),
                icon: BookOpen,
                topAccent: 'border-t-blue-500',
                iconBg: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400',
                spark: dash.cards.totalDebtIssued.sparkline,
                sparkColor: '#3B82F6',
              },
              {
                title: t('dashboard.totalPaymentsReceived'),
                shortTitle: t('customers.paid'),
                amount: dash.cards.totalPaymentsReceived.amountMinor,
                sub: `${dash.cards.totalPaymentsReceived.count} ${t('customers.paid').toLowerCase()}`,
                changePct: dash.cards.totalPaymentsReceived.changePct,
                pill: rangePreset.toUpperCase(),
                icon: CreditCard,
                topAccent: 'border-t-primary',
                iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
                spark: dash.cards.totalPaymentsReceived.sparkline,
                sparkColor: '#059669',
              },
              {
                title: t('dashboard.outstandingBalance'),
                shortTitle: t('customers.balance'),
                amount: dash.cards.outstandingBalance.amountMinor,
                sub: `${dash.cards.outstandingBalance.customerCount} ${t('nav.customersShort').toLowerCase()}`,
                changePct: dash.cards.outstandingBalance.changePct,
                pill: 'Today',
                icon: Wallet,
                topAccent: 'border-t-amber-500',
                iconBg: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
                spark: null,
                sparkColor: '#F59E0B',
              },
            ].map((card, idx) => {
              const Icon = card.icon;
              const showTrend = card.changePct !== null && card.changePct !== 0;
              const positiveChange = (card.changePct ?? 0) > 0;
              return (
                <motion.div
                  key={card.title}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, delay: idx * 0.03 }}
                >
                  <Card className={`h-full border-t-[3px] ${card.topAccent} hover:shadow-elevated transition-shadow`}>
                    <CardContent className="p-2.5 sm:p-5 flex flex-col justify-between h-full gap-2 sm:gap-3">
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="min-w-0">
                          <p className="text-[10px] sm:text-xs font-medium text-muted-foreground truncate">
                            <span className="sm:hidden">{card.shortTitle}</span>
                            <span className="hidden sm:inline">{card.title}</span>
                          </p>
                          <p className="mt-1 font-heading text-sm sm:text-2xl font-bold tabular-nums text-foreground truncate">
                            {formatMoney(card.amount, currency, minorDigits)}
                          </p>
                        </div>
                        <div
                          className={`hidden sm:flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${card.iconBg}`}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-1 text-[10px] sm:text-xs pt-1.5 sm:pt-2 border-t border-border/60">
                        <span className="text-muted-foreground truncate">{card.sub}</span>
                        <div className="hidden sm:flex items-center gap-2 shrink-0">
                          {card.spark && <MiniSparkline values={card.spark} color={card.sparkColor} />}
                          {showTrend ? (
                            <span
                              className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${
                                positiveChange
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-red-600 dark:text-red-400'
                              }`}
                            >
                              {positiveChange ? (
                                <TrendingUp className="h-3.5 w-3.5" />
                              ) : (
                                <TrendingDown className="h-3.5 w-3.5" />
                              )}
                              {positiveChange ? '+' : ''}
                              {card.changePct}%
                            </span>
                          ) : (
                            <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                              {card.pill}
                            </span>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {/* Compact Overdue Strip */}
          <Link
            to="/overdue"
            className="flex items-center justify-between rounded-xl border border-red-200/80 dark:border-red-900/60 bg-red-50/50 dark:bg-red-950/20 px-3.5 py-2 text-xs hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
          >
            <span className="flex items-center gap-1.5 font-medium text-red-700 dark:text-red-300">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{t('dashboard.overdueBalance')}</span>
              <span className="text-muted-foreground font-normal">
                ({dash.cards.overdueBalance.debtCount})
              </span>
            </span>
            <span className="font-heading text-sm font-bold tabular-nums text-destructive">
              {formatMoney(dash.cards.overdueBalance.amountMinor, currency, minorDigits)}
            </span>
          </Link>
        </div>
      )}

      {/* Row 3: 65% Area Chart + 35% Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <Card className="lg:col-span-8">
          <CardHeader className="p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 sm:pb-3">
            <div>
              <CardTitle className="text-sm sm:text-base">{t('dashboard.debtVsPayment')}</CardTitle>
              <CardDescription className="text-[11px] sm:text-xs">
                {dateRange.from} — {dateRange.to}
              </CardDescription>
            </div>
            <div className="grid grid-cols-4 sm:inline-flex rounded-lg border border-border bg-secondary/50 p-0.5">
              {(['daily', 'weekly', 'monthly', 'yearly'] as Granularity[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularity(g)}
                  className={`rounded-md px-2 py-1 text-[11px] sm:text-xs font-medium capitalize transition-colors ${
                    granularity === g
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {t(`dashboard.${g}`)}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="p-2 sm:p-5 pt-1 h-[200px] sm:h-[280px]">
            {isLoading || !dash ? (
              <Skeleton className="h-full w-full" />
            ) : !hasChartActivity ? (
              <div className="h-full flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-secondary/20 text-center px-4">
                <BarChart3 className="h-8 w-8 text-muted-foreground/50 mb-2" />
                <p className="font-heading text-sm font-semibold text-foreground">
                  No debt or payment activity in this period yet
                </p>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                  Add your first customer debt or record a payment to visualize daily cashflow trends.
                </p>
                <Button size="sm" variant="outline" className="mt-3" onClick={() => setDebtOpen(true)}>
                  <Plus className="h-4 w-4" />
                  {t('actions.addDebt')}
                </Button>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={dash.chartSeries.map((pt: any) => ({
                    ...pt,
                    debtVal: pt.debtMinor / 10 ** minorDigits,
                    paymentVal: pt.paymentMinor / 10 ** minorDigits,
                  }))}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="debtGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="payGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                    tickFormatter={(v: string) => (v && v.length === 10 ? v.slice(5) : v)}
                    minTickGap={24}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                    tickLine={false}
                    axisLine={false}
                    width={52}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="debtVal"
                    name="Debt Issued"
                    stroke="#3B82F6"
                    strokeWidth={2}
                    fill="url(#debtGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="paymentVal"
                    name="Payments Received"
                    stroke="#059669"
                    strokeWidth={2}
                    fill="url(#payGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4 flex flex-col">
          <CardHeader className="pb-2">
            <CardTitle>{t('dashboard.debtStatus')}</CardTitle>
            <CardDescription>As of {dateRange.to}</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between gap-4">
            {isLoading || !dash ? (
              <Skeleton className="h-52 w-full" />
            ) : (
              <>
                <div className="h-[168px] relative flex items-center justify-center">
                  {totalDonutCount === 0 ? (
                    <div className="h-36 w-36 rounded-full border-[14px] border-secondary flex flex-col items-center justify-center">
                      <span className="font-heading text-2xl font-bold tabular-nums text-foreground">
                        0
                      </span>
                      <span className="text-[11px] text-muted-foreground">Active Debts</span>
                    </div>
                  ) : (
                    <>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={donutData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={72}
                            paddingAngle={3}
                          >
                            {donutData.map((entry, index) => (
                              <Cell key={entry.name} fill={DONUT_COLORS[index % DONUT_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="font-heading text-2xl font-bold tabular-nums text-foreground">
                          {totalDonutCount}
                        </span>
                        <span className="text-[11px] text-muted-foreground">Active Debts</span>
                      </div>
                    </>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-secondary/50 p-2.5">
                    <span className="inline-block h-2 w-2 rounded-full bg-emerald-600 mr-1" />
                    <span className="text-muted-foreground">{t('dashboard.paid')}</span>
                    <p className="font-bold tabular-nums mt-0.5 text-foreground">
                      {dash.debtStatusDistribution.paid.count}
                    </p>
                  </div>
                  <div className="rounded-xl bg-secondary/50 p-2.5">
                    <span className="inline-block h-2 w-2 rounded-full bg-amber-500 mr-1" />
                    <span className="text-muted-foreground">{t('dashboard.partial')}</span>
                    <p className="font-bold tabular-nums mt-0.5 text-foreground">
                      {dash.debtStatusDistribution.partial.count}
                    </p>
                  </div>
                  <div className="rounded-xl bg-secondary/50 p-2.5">
                    <span className="inline-block h-2 w-2 rounded-full bg-red-500 mr-1" />
                    <span className="text-muted-foreground">{t('dashboard.unpaid')}</span>
                    <p className="font-bold tabular-nums mt-0.5 text-foreground">
                      {dash.debtStatusDistribution.unpaid.count}
                    </p>
                  </div>
                </div>

                {dash.debtStatusDistribution.overdueSeparate.totalOverdueDebts > 0 && (
                  <div className="rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/30 p-3 text-xs">
                    <div className="flex items-center justify-between font-semibold text-red-700 dark:text-red-300">
                      <span className="flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {t('dashboard.overdueSeparate')}
                      </span>
                      <span className="tabular-nums">
                        {formatMoney(
                          dash.debtStatusDistribution.overdueSeparate.overdueAmountMinor,
                          currency,
                          minorDigits
                        )}
                      </span>
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      {dash.debtStatusDistribution.overdueSeparate.totalOverdueDebts} overdue:{' '}
                      {dash.debtStatusDistribution.overdueSeparate.unpaidOverdueCount} unpaid,{' '}
                      {dash.debtStatusDistribution.overdueSeparate.partialOverdueCount} partial.
                    </p>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 4: Recent Transactions, Highest Balances, Upcoming Deadlines */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle>{t('dashboard.recentTransactions')}</CardTitle>
              <CardDescription>Latest posted debts, payments, and reversals</CardDescription>
            </div>
            <Link to="/transactions" className="text-xs font-semibold text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {(dash?.recentTransactions ?? []).length === 0 ? (
                <p className="p-8 text-center text-xs text-muted-foreground">
                  No transactions recorded yet.
                </p>
              ) : (
                (dash?.recentTransactions ?? []).map((tx: any) => (
                  <div
                    key={`${tx.type}-${tx.id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-accent/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          tx.type === 'PAYMENT'
                            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                            : tx.type === 'REVERSAL'
                            ? 'bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400'
                            : 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                        }`}
                      >
                        {tx.type === 'PAYMENT' ? (
                          <ArrowDownRight className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <Link
                          to={`/customers/${tx.customerId}`}
                          className="text-sm font-medium text-foreground hover:text-primary truncate block"
                        >
                          {tx.customerName}
                        </Link>
                        <p className="text-xs text-muted-foreground truncate">
                          {tx.code} • {tx.description}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-semibold tabular-nums ${
                          tx.type === 'PAYMENT'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-foreground'
                        }`}
                      >
                        {tx.type === 'PAYMENT' ? '-' : '+'}
                        {formatMoney(tx.amountMinor, currency, minorDigits)}
                      </p>
                      <StatusBadge status={tx.status} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle>{t('dashboard.highestBalances')}</CardTitle>
            <Link to="/customers" className="text-xs font-semibold text-primary hover:underline">
              All
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {(dash?.topCustomers ?? []).length === 0 ? (
                <p className="p-8 text-center text-xs text-muted-foreground">
                  No outstanding customer balances.
                </p>
              ) : (
                (dash?.topCustomers ?? []).map((c: any) => (
                  <Link
                    key={c.id}
                    to={`/customers/${c.id}`}
                    className="flex items-center justify-between px-5 py-3 hover:bg-accent/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{c.fullName}</p>
                      <p className="text-xs text-muted-foreground">{c.customerCode}</p>
                    </div>
                    <span className="text-sm font-bold tabular-nums text-foreground">
                      {formatMoney(c.outstandingBalanceMinor, currency, minorDigits)}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle>{t('dashboard.upcomingDeadlines')}</CardTitle>
            <Link to="/calendar" className="text-xs font-semibold text-primary hover:underline">
              Calendar
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {(dash?.upcomingDeadlines ?? []).length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  <CalendarClock className="h-6 w-6 mx-auto mb-1.5 opacity-50" />
                  No deadlines in next 14 days.
                </div>
              ) : (
                (dash?.upcomingDeadlines ?? []).map((d: any) => (
                  <Link
                    key={d.id}
                    to={`/customers/${d.customerId}`}
                    className="flex items-center justify-between px-5 py-3 hover:bg-accent/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{d.customerName}</p>
                      <p className="text-xs text-amber-600 dark:text-amber-400">
                        Due {d.dueDateLocal} ({d.daysUntilDue === 0 ? 'Today' : `in ${d.daysUntilDue}d`})
                      </p>
                    </div>
                    <span className="text-sm font-semibold tabular-nums text-foreground">
                      {formatMoney(d.remainingAmountMinor, currency, minorDigits)}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <DebtFormDialog open={debtOpen} onOpenChange={setDebtOpen} />
      <PaymentFormDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        onPaymentSuccess={(pid) => setReceiptId(pid)}
      />
      <ReceiptDialog
        paymentId={receiptId}
        open={Boolean(receiptId)}
        onOpenChange={(v) => !v && setReceiptId(null)}
      />
    </div>
  );
}
