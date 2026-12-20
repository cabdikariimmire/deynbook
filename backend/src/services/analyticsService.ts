import mongoose from 'mongoose';
import {
  Business,
  Customer,
  Debt,
  Payment,
  PaymentAllocation,
  FinancialReversal,
} from '../models/index.js';
import {
  addDaysToLocalDate,
  AGING_BUCKET_LABELS,
  AGING_BUCKET_ORDER,
  AgingBucketKey,
  computeDaysOverdue,
  dateStringToDayNumber,
  endOfLocalDayUtc,
  getAgingBucket,
  getIsoWeekKey,
  getLocalDateString,
  startOfLocalDayUtc,
} from '../utils/timezone.js';
import { periodChangePercent } from '../utils/money.js';

export type Granularity = 'daily' | 'weekly' | 'monthly' | 'yearly';

interface BalanceAsOfResult {
  outstandingBalanceMinor: number;
  customersWithBalanceCount: number;
  overdueBalanceMinor: number;
  overdueDebtsCount: number;
  overdueCustomersCount: number;
  unpaidOverdueCount: number;
  partialOverdueCount: number;
  paidCount: number;
  paidAmountMinor: number;
  partialCount: number;
  partialAmountMinor: number;
  unpaidCount: number;
  unpaidAmountMinor: number;
}

/**
 * Computes true as-of-date balances & overdue snapshot without double-counting partially paid overdue debts.
 */
async function computeAsOfSnapshot(params: {
  businessId: mongoose.Types.ObjectId;
  asOfLocalDate: string;
  timeZone: string;
  permittedCustomerIds?: mongoose.Types.ObjectId[] | null;
}): Promise<BalanceAsOfResult> {
  const asOfUtc = endOfLocalDayUtc(params.asOfLocalDate, params.timeZone);
  const baseFilter: Record<string, unknown> = { businessId: params.businessId };
  if (params.permittedCustomerIds) {
    baseFilter.customerId = { $in: params.permittedCustomerIds };
  }

  const [debts, payments, allocations] = await Promise.all([
    Debt.find({
      ...baseFilter,
      issuedAt: { $lte: asOfUtc },
    }).lean(),
    Payment.find({
      ...baseFilter,
      paidAt: { $lte: asOfUtc },
    }).lean(),
    PaymentAllocation.find(baseFilter).lean(),
  ]);

  const activePaymentIdsAsOf = new Set<string>();
  for (const p of payments) {
    const reversedBeforeAsOf = p.isReversed && p.reversedAt && new Date(p.reversedAt) <= asOfUtc;
    if (!reversedBeforeAsOf) {
      activePaymentIdsAsOf.add(p._id.toString());
    }
  }

  const allocatedByDebtAsOf = new Map<string, number>();
  for (const alloc of allocations) {
    if (!activePaymentIdsAsOf.has(alloc.paymentId.toString())) continue;
    const key = alloc.debtId.toString();
    allocatedByDebtAsOf.set(key, (allocatedByDebtAsOf.get(key) ?? 0) + alloc.amountMinor);
  }

  let outstandingBalanceMinor = 0;
  let overdueBalanceMinor = 0;
  let overdueDebtsCount = 0;
  let unpaidOverdueCount = 0;
  let partialOverdueCount = 0;
  let paidCount = 0;
  let paidAmountMinor = 0;
  let partialCount = 0;
  let partialAmountMinor = 0;
  let unpaidCount = 0;
  let unpaidAmountMinor = 0;

  const customerOutstanding = new Map<string, number>();
  const overdueCustomerSet = new Set<string>();

  for (const d of debts) {
    const reversedBeforeAsOf = d.isReversed && d.reversedAt && new Date(d.reversedAt) <= asOfUtc;
    if (reversedBeforeAsOf) continue;

    const allocMinor = Math.min(
      d.originalAmountMinor,
      allocatedByDebtAsOf.get(d._id.toString()) ?? 0
    );
    const remainingMinor = Math.max(0, d.originalAmountMinor - allocMinor);

    if (remainingMinor === 0) {
      paidCount += 1;
      paidAmountMinor += d.originalAmountMinor;
    } else if (allocMinor > 0) {
      partialCount += 1;
      partialAmountMinor += remainingMinor;
    } else {
      unpaidCount += 1;
      unpaidAmountMinor += remainingMinor;
    }

    if (remainingMinor > 0) {
      outstandingBalanceMinor += remainingMinor;
      const cid = d.customerId.toString();
      customerOutstanding.set(cid, (customerOutstanding.get(cid) ?? 0) + remainingMinor);

      if (d.dueDateLocal && computeDaysOverdue(d.dueDateLocal, params.asOfLocalDate) >= 1) {
        overdueBalanceMinor += remainingMinor;
        overdueDebtsCount += 1;
        overdueCustomerSet.add(cid);
        if (allocMinor > 0) partialOverdueCount += 1;
        else unpaidOverdueCount += 1;
      }
    }
  }

  return {
    outstandingBalanceMinor,
    customersWithBalanceCount: customerOutstanding.size,
    overdueBalanceMinor,
    overdueDebtsCount,
    overdueCustomersCount: overdueCustomerSet.size,
    unpaidOverdueCount,
    partialOverdueCount,
    paidCount,
    paidAmountMinor,
    partialCount,
    partialAmountMinor,
    unpaidCount,
    unpaidAmountMinor,
  };
}

function getBucketKey(localDate: string, granularity: Granularity): string {
  if (granularity === 'daily') return localDate;
  if (granularity === 'weekly') return getIsoWeekKey(localDate);
  if (granularity === 'monthly') return localDate.slice(0, 7);
  return localDate.slice(0, 4);
}

export async function getDashboardSummary(params: {
  businessId: mongoose.Types.ObjectId;
  from?: string;
  to?: string;
  granularity?: Granularity;
  permittedCustomerIds?: mongoose.Types.ObjectId[] | null;
}) {
  const business = await Business.findById(params.businessId).lean();
  const timeZone = business?.timezone ?? 'Africa/Mogadishu';
  const todayLocal = getLocalDateString(new Date(), timeZone);

  const toLocal = params.to && /^\d{4}-\d{2}-\d{2}$/.test(params.to) ? params.to : todayLocal;
  const fromLocal =
    params.from && /^\d{4}-\d{2}-\d{2}$/.test(params.from)
      ? params.from
      : addDaysToLocalDate(toLocal, -29);
  const granularity: Granularity = params.granularity ?? 'daily';

  const periodDays = Math.max(1, dateStringToDayNumber(toLocal) - dateStringToDayNumber(fromLocal) + 1);
  const prevToLocal = addDaysToLocalDate(fromLocal, -1);
  const prevFromLocal = addDaysToLocalDate(prevToLocal, -(periodDays - 1));

  const fromUtc = startOfLocalDayUtc(fromLocal, timeZone);
  const toUtc = endOfLocalDayUtc(toLocal, timeZone);
  const prevFromUtc = startOfLocalDayUtc(prevFromLocal, timeZone);
  const prevToUtc = endOfLocalDayUtc(prevToLocal, timeZone);

  const scopeFilter: Record<string, unknown> = { businessId: params.businessId };
  if (params.permittedCustomerIds) {
    scopeFilter.customerId = { $in: params.permittedCustomerIds };
  }

  const [
    periodDebts,
    prevPeriodDebts,
    periodPayments,
    prevPeriodPayments,
    asOfCurrent,
    asOfPrevious,
    recentDebts,
    recentPayments,
    recentReversals,
    topCustomers,
    upcomingDebts,
  ] = await Promise.all([
    Debt.find({
      ...scopeFilter,
      isReversed: false,
      issuedAt: { $gte: fromUtc, $lte: toUtc },
    }).lean(),
    Debt.find({
      ...scopeFilter,
      isReversed: false,
      issuedAt: { $gte: prevFromUtc, $lte: prevToUtc },
    }).lean(),
    Payment.find({
      ...scopeFilter,
      isReversed: false,
      paidAt: { $gte: fromUtc, $lte: toUtc },
    }).lean(),
    Payment.find({
      ...scopeFilter,
      isReversed: false,
      paidAt: { $gte: prevFromUtc, $lte: prevToUtc },
    }).lean(),
    computeAsOfSnapshot({
      businessId: params.businessId,
      asOfLocalDate: toLocal,
      timeZone,
      permittedCustomerIds: params.permittedCustomerIds,
    }),
    computeAsOfSnapshot({
      businessId: params.businessId,
      asOfLocalDate: prevToLocal,
      timeZone,
      permittedCustomerIds: params.permittedCustomerIds,
    }),
    Debt.find(scopeFilter)
      .sort({ issuedAt: -1, ledgerSeq: -1 })
      .limit(8)
      .populate('customerId', 'fullName customerCode phone')
      .lean(),
    Payment.find(scopeFilter)
      .sort({ paidAt: -1, ledgerSeq: -1 })
      .limit(8)
      .populate('customerId', 'fullName customerCode phone')
      .lean(),
    FinancialReversal.find(scopeFilter)
      .sort({ reversedAt: -1, ledgerSeq: -1 })
      .limit(4)
      .populate('customerId', 'fullName customerCode phone')
      .lean(),
    Customer.find({
      businessId: params.businessId,
      status: 'ACTIVE',
      outstandingBalanceMinor: { $gt: 0 },
      ...(params.permittedCustomerIds ? { _id: { $in: params.permittedCustomerIds } } : {}),
    })
      .sort({ outstandingBalanceMinor: -1 })
      .limit(6)
      .lean(),
    Debt.find({
      ...scopeFilter,
      isReversed: false,
      remainingAmountMinor: { $gt: 0 },
      dueDateLocal: {
        $gte: todayLocal,
        $lte: addDaysToLocalDate(todayLocal, 14),
      },
    })
      .sort({ dueDateLocal: 1 })
      .limit(8)
      .populate('customerId', 'fullName customerCode phone')
      .lean(),
  ]);

  const totalDebtIssuedMinor = periodDebts.reduce((s, d) => s + d.originalAmountMinor, 0);
  const prevTotalDebtIssuedMinor = prevPeriodDebts.reduce((s, d) => s + d.originalAmountMinor, 0);
  const totalPaymentsReceivedMinor = periodPayments.reduce((s, p) => s + p.amountMinor, 0);
  const prevTotalPaymentsReceivedMinor = prevPeriodPayments.reduce((s, p) => s + p.amountMinor, 0);

  // Build chart series
  const seriesMap = new Map<string, { label: string; debtMinor: number; paymentMinor: number }>();

  // Pre-seed daily buckets when daily & range <= 60 days for smooth area charts
  if (granularity === 'daily' && periodDays <= 60) {
    for (let i = 0; i < periodDays; i++) {
      const dayStr = addDaysToLocalDate(fromLocal, i);
      seriesMap.set(dayStr, { label: dayStr, debtMinor: 0, paymentMinor: 0 });
    }
  }

  for (const d of periodDebts) {
    const local = getLocalDateString(new Date(d.issuedAt), timeZone);
    const key = getBucketKey(local, granularity);
    const cur = seriesMap.get(key) ?? { label: key, debtMinor: 0, paymentMinor: 0 };
    cur.debtMinor += d.originalAmountMinor;
    seriesMap.set(key, cur);
  }

  for (const p of periodPayments) {
    const local = getLocalDateString(new Date(p.paidAt), timeZone);
    const key = getBucketKey(local, granularity);
    const cur = seriesMap.get(key) ?? { label: key, debtMinor: 0, paymentMinor: 0 };
    cur.paymentMinor += p.amountMinor;
    seriesMap.set(key, cur);
  }

  const chartSeries = Array.from(seriesMap.values()).sort((a, b) => a.label.localeCompare(b.label));

  // Sparklines (last 10 points from chartSeries)
  const sparkSlice = chartSeries.slice(-10);
  const debtSparkline = sparkSlice.map((p) => p.debtMinor);
  const paymentSparkline = sparkSlice.map((p) => p.paymentMinor);

  // Merge recent transactions
  const recentTransactions = [
    ...recentDebts.map((d: any) => ({
      id: d._id.toString(),
      code: d.debtCode,
      type: 'DEBT' as const,
      customerId: d.customerId?._id?.toString() ?? '',
      customerName: d.customerId?.fullName ?? 'Unknown',
      customerCode: d.customerId?.customerCode ?? '',
      amountMinor: d.originalAmountMinor,
      date: d.issuedAt,
      description: d.description,
      status: d.isReversed ? 'REVERSED' : d.paymentStatus,
    })),
    ...recentPayments.map((p: any) => ({
      id: p._id.toString(),
      code: p.paymentCode,
      type: 'PAYMENT' as const,
      customerId: p.customerId?._id?.toString() ?? '',
      customerName: p.customerId?.fullName ?? 'Unknown',
      customerCode: p.customerId?.customerCode ?? '',
      amountMinor: p.amountMinor,
      date: p.paidAt,
      description: `Payment via ${p.method.replace('_', ' ')}`,
      status: p.isReversed ? 'REVERSED' : 'COMPLETED',
      method: p.method,
    })),
    ...recentReversals.map((r: any) => ({
      id: r._id.toString(),
      code: r.reversalCode,
      type: 'REVERSAL' as const,
      customerId: r.customerId?._id?.toString() ?? '',
      customerName: r.customerId?.fullName ?? 'Unknown',
      customerCode: r.customerId?.customerCode ?? '',
      amountMinor: r.amountMinor,
      date: r.reversedAt,
      description: `Reversal of ${r.targetCode}`,
      status: 'REVERSED',
    })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 8);

  return {
    period: {
      from: fromLocal,
      to: toLocal,
      previousFrom: prevFromLocal,
      previousTo: prevToLocal,
      granularity,
      timezone: timeZone,
      currency: business?.currency ?? 'USD',
      minorUnitDigits: business?.minorUnitDigits ?? 2,
    },
    cards: {
      totalDebtIssued: {
        amountMinor: totalDebtIssuedMinor,
        count: periodDebts.length,
        previousAmountMinor: prevTotalDebtIssuedMinor,
        changePct: periodChangePercent(totalDebtIssuedMinor, prevTotalDebtIssuedMinor),
        sparkline: debtSparkline,
        basis: 'PERIOD_ACTIVITY',
      },
      totalPaymentsReceived: {
        amountMinor: totalPaymentsReceivedMinor,
        count: periodPayments.length,
        previousAmountMinor: prevTotalPaymentsReceivedMinor,
        changePct: periodChangePercent(totalPaymentsReceivedMinor, prevTotalPaymentsReceivedMinor),
        sparkline: paymentSparkline,
        basis: 'PERIOD_ACTIVITY',
      },
      outstandingBalance: {
        amountMinor: asOfCurrent.outstandingBalanceMinor,
        customerCount: asOfCurrent.customersWithBalanceCount,
        previousAmountMinor: asOfPrevious.outstandingBalanceMinor,
        changePct: periodChangePercent(
          asOfCurrent.outstandingBalanceMinor,
          asOfPrevious.outstandingBalanceMinor
        ),
        basis: 'AS_OF_DATE',
        asOfDate: toLocal,
      },
      overdueBalance: {
        amountMinor: asOfCurrent.overdueBalanceMinor,
        debtCount: asOfCurrent.overdueDebtsCount,
        customerCount: asOfCurrent.overdueCustomersCount,
        previousAmountMinor: asOfPrevious.overdueBalanceMinor,
        changePct: periodChangePercent(
          asOfCurrent.overdueBalanceMinor,
          asOfPrevious.overdueBalanceMinor
        ),
        basis: 'AS_OF_DATE',
        asOfDate: toLocal,
      },
    },
    chartSeries,
    debtStatusDistribution: {
      paid: { count: asOfCurrent.paidCount, amountMinor: asOfCurrent.paidAmountMinor },
      partial: { count: asOfCurrent.partialCount, amountMinor: asOfCurrent.partialAmountMinor },
      unpaid: { count: asOfCurrent.unpaidCount, amountMinor: asOfCurrent.unpaidAmountMinor },
      overdueSeparate: {
        totalOverdueDebts: asOfCurrent.overdueDebtsCount,
        overdueAmountMinor: asOfCurrent.overdueBalanceMinor,
        unpaidOverdueCount: asOfCurrent.unpaidOverdueCount,
        partialOverdueCount: asOfCurrent.partialOverdueCount,
      },
    },
    recentTransactions,
    topCustomers: topCustomers.map((c) => ({
      id: c._id.toString(),
      customerCode: c.customerCode,
      fullName: c.fullName,
      phone: c.phone,
      totalDebtMinor: c.totalDebtMinor,
      totalPaidMinor: c.totalPaidMinor,
      outstandingBalanceMinor: c.outstandingBalanceMinor,
      lastTransactionAt: c.lastTransactionAt ?? null,
    })),
    upcomingDeadlines: upcomingDebts.map((d: any) => ({
      id: d._id.toString(),
      debtCode: d.debtCode,
      customerId: d.customerId?._id?.toString() ?? '',
      customerName: d.customerId?.fullName ?? 'Unknown',
      customerCode: d.customerId?.customerCode ?? '',
      customerPhone: d.customerId?.phone ?? '',
      dueDateLocal: d.dueDateLocal,
      daysUntilDue: -computeDaysOverdue(d.dueDateLocal, todayLocal),
      remainingAmountMinor: d.remainingAmountMinor,
      originalAmountMinor: d.originalAmountMinor,
      paymentStatus: d.paymentStatus,
    })),
  };
}

export async function getDebtAgingReport(params: {
  businessId: mongoose.Types.ObjectId;
  asOf?: string;
}) {
  const business = await Business.findById(params.businessId).lean();
  const timeZone = business?.timezone ?? 'Africa/Mogadishu';
  const asOfLocalDate =
    params.asOf && /^\d{4}-\d{2}-\d{2}$/.test(params.asOf)
      ? params.asOf
      : getLocalDateString(new Date(), timeZone);

  const openDebts = await Debt.find({
    businessId: params.businessId,
    isReversed: false,
    remainingAmountMinor: { $gt: 0 },
  })
    .populate('customerId', 'fullName customerCode phone')
    .sort({ dueDateLocal: 1, issuedAt: 1 })
    .lean();

  const bucketMap = new Map<
    AgingBucketKey,
    {
      key: AgingBucketKey;
      label: string;
      debtCount: number;
      customerIds: Set<string>;
      remainingAmountMinor: number;
    }
  >();

  for (const key of AGING_BUCKET_ORDER) {
    bucketMap.set(key, {
      key,
      label: AGING_BUCKET_LABELS[key],
      debtCount: 0,
      customerIds: new Set<string>(),
      remainingAmountMinor: 0,
    });
  }

  let totalRemainingMinor = 0;
  let totalOverdueMinor = 0;

  const items = openDebts.map((d: any) => {
    const bucket = getAgingBucket(d.dueDateLocal, asOfLocalDate);
    const daysOverdue = Math.max(0, computeDaysOverdue(d.dueDateLocal, asOfLocalDate));
    const b = bucketMap.get(bucket)!;
    b.debtCount += 1;
    b.remainingAmountMinor += d.remainingAmountMinor;
    if (d.customerId?._id) b.customerIds.add(d.customerId._id.toString());

    totalRemainingMinor += d.remainingAmountMinor;
    if (daysOverdue >= 1) totalOverdueMinor += d.remainingAmountMinor;

    return {
      id: d._id.toString(),
      debtCode: d.debtCode,
      customerId: d.customerId?._id?.toString() ?? '',
      customerName: d.customerId?.fullName ?? 'Unknown',
      customerCode: d.customerId?.customerCode ?? '',
      customerPhone: d.customerId?.phone ?? '',
      description: d.description,
      issuedAt: d.issuedAt,
      dueDateLocal: d.dueDateLocal ?? null,
      daysOverdue,
      bucket,
      bucketLabel: AGING_BUCKET_LABELS[bucket],
      originalAmountMinor: d.originalAmountMinor,
      remainingAmountMinor: d.remainingAmountMinor,
      paymentStatus: d.paymentStatus,
    };
  });

  return {
    asOfDate: asOfLocalDate,
    timezone: timeZone,
    currency: business?.currency ?? 'USD',
    minorUnitDigits: business?.minorUnitDigits ?? 2,
    totalRemainingMinor,
    totalOverdueMinor,
    buckets: AGING_BUCKET_ORDER.map((k) => {
      const b = bucketMap.get(k)!;
      return {
        key: b.key,
        label: b.label,
        debtCount: b.debtCount,
        customerCount: b.customerIds.size,
        remainingAmountMinor: b.remainingAmountMinor,
      };
    }),
    items,
  };
}

export async function getReportsOverview(params: {
  businessId: mongoose.Types.ObjectId;
  from?: string;
  to?: string;
  granularity?: Granularity;
}) {
  const business = await Business.findById(params.businessId).lean();
  const timeZone = business?.timezone ?? 'Africa/Mogadishu';
  const todayLocal = getLocalDateString(new Date(), timeZone);
  const toLocal = params.to && /^\d{4}-\d{2}-\d{2}$/.test(params.to) ? params.to : todayLocal;
  const fromLocal =
    params.from && /^\d{4}-\d{2}-\d{2}$/.test(params.from)
      ? params.from
      : addDaysToLocalDate(toLocal, -29);
  const granularity: Granularity = params.granularity ?? 'monthly';

  const fromUtc = startOfLocalDayUtc(fromLocal, timeZone);
  const toUtc = endOfLocalDayUtc(toLocal, timeZone);

  const [debts, payments, activeCustomers, aging] = await Promise.all([
    Debt.find({
      businessId: params.businessId,
      isReversed: false,
      issuedAt: { $gte: fromUtc, $lte: toUtc },
    })
      .populate('customerId', 'fullName customerCode phone')
      .lean(),
    Payment.find({
      businessId: params.businessId,
      isReversed: false,
      paidAt: { $gte: fromUtc, $lte: toUtc },
    })
      .populate('customerId', 'fullName customerCode phone')
      .lean(),
    Customer.find({
      businessId: params.businessId,
      status: 'ACTIVE',
      outstandingBalanceMinor: { $gt: 0 },
    })
      .sort({ outstandingBalanceMinor: -1 })
      .lean(),
    getDebtAgingReport({ businessId: params.businessId, asOf: toLocal }),
  ]);

  const periodBuckets = new Map<
    string,
    { period: string; debtMinor: number; debtCount: number; paymentMinor: number; paymentCount: number }
  >();

  for (const d of debts) {
    const local = getLocalDateString(new Date(d.issuedAt), timeZone);
    const key = getBucketKey(local, granularity);
    const entry = periodBuckets.get(key) ?? {
      period: key,
      debtMinor: 0,
      debtCount: 0,
      paymentMinor: 0,
      paymentCount: 0,
    };
    entry.debtMinor += d.originalAmountMinor;
    entry.debtCount += 1;
    periodBuckets.set(key, entry);
  }

  const paymentMethodMap = new Map<string, { method: string; count: number; amountMinor: number }>();

  for (const p of payments) {
    const local = getLocalDateString(new Date(p.paidAt), timeZone);
    const key = getBucketKey(local, granularity);
    const entry = periodBuckets.get(key) ?? {
      period: key,
      debtMinor: 0,
      debtCount: 0,
      paymentMinor: 0,
      paymentCount: 0,
    };
    entry.paymentMinor += p.amountMinor;
    entry.paymentCount += 1;
    periodBuckets.set(key, entry);

    const pm = paymentMethodMap.get(p.method) ?? { method: p.method, count: 0, amountMinor: 0 };
    pm.count += 1;
    pm.amountMinor += p.amountMinor;
    paymentMethodMap.set(p.method, pm);
  }

  const totalDebtIssuedMinor = debts.reduce((s, d) => s + d.originalAmountMinor, 0);
  const totalCollectionsMinor = payments.reduce((s, p) => s + p.amountMinor, 0);

  return {
    range: { from: fromLocal, to: toLocal, granularity, timezone: timeZone },
    currency: business?.currency ?? 'USD',
    minorUnitDigits: business?.minorUnitDigits ?? 2,
    summary: {
      totalDebtIssuedMinor,
      debtCount: debts.length,
      totalCollectionsMinor,
      paymentCount: payments.length,
      netPeriodChangeMinor: totalDebtIssuedMinor - totalCollectionsMinor,
      totalOutstandingMinor: activeCustomers.reduce((s, c) => s + c.outstandingBalanceMinor, 0),
      customersWithBalance: activeCustomers.length,
      totalOverdueMinor: aging.totalOverdueMinor,
    },
    periods: Array.from(periodBuckets.values()).sort((a, b) => a.period.localeCompare(b.period)),
    paymentMethods: Array.from(paymentMethodMap.values()).sort(
      (a, b) => b.amountMinor - a.amountMinor
    ),
    outstandingCustomers: activeCustomers.map((c) => ({
      id: c._id.toString(),
      customerCode: c.customerCode,
      fullName: c.fullName,
      phone: c.phone,
      totalDebtMinor: c.totalDebtMinor,
      totalPaidMinor: c.totalPaidMinor,
      outstandingBalanceMinor: c.outstandingBalanceMinor,
    })),
    aging,
  };
}
