import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Download,
  Edit,
  MapPin,
  MessageSquare,
  Phone,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress, Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { CustomerFormDialog } from '@/components/forms/CustomerFormDialog';
import { DebtFormDialog } from '@/components/forms/DebtFormDialog';
import { PaymentFormDialog } from '@/components/forms/PaymentFormDialog';
import { ReceiptDialog } from '@/components/forms/ReceiptDialog';
import { WhatsAppReminderDialog } from '@/components/forms/WhatsAppReminderDialog';
import { ReversalDialog } from '@/components/forms/ReversalDialog';
import {
  useGetCustomerByIdQuery,
  useGetCustomerLedgerQuery,
  useGetDebtsQuery,
  useGetMeQuery,
  useGetPaymentsQuery,
  useUpdateDebtMutation,
} from '@/services/api';
import { formatMoney, minorToInputString, parseMoneyInputToMinor } from '@/utils/money';

/**
 * Splits multi-item descriptions like:
 * "20kg Sokor cadaan ($20.00), 3Liter Caag salid cadey ($5.50)"
 * into clean itemized rows so long grocery receipts never squish on mobile.
 */
function parseReceiptItems(description: string): Array<{ label: string; price?: string }> {
  if (!description) return [];
  const parts = description
    .split(/,\s*(?=\d|[^,]*\([^)]+\))/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (parts.length <= 1) {
    return [{ label: description }];
  }

  return parts.map((part) => {
    const match = part.match(/^(.*?)\s*\(([^()]+)\)$/);
    if (match) {
      return { label: match[1].trim(), price: match[2].trim() };
    }
    return { label: part };
  });
}

function ItemizedDescription({ description }: { description: string }) {
  const items = parseReceiptItems(description);
  if (items.length <= 1) {
    return <p className="text-sm text-foreground leading-snug">{description}</p>;
  }
  return (
    <div className="rounded-xl bg-secondary/45 divide-y divide-border/60 overflow-hidden">
      {items.map((item, idx) => (
        <div key={idx} className="flex items-start justify-between gap-2 px-3 py-1.5 text-xs">
          <span className="text-foreground leading-snug">{item.label}</span>
          {item.price && (
            <span className="shrink-0 font-semibold tabular-nums text-foreground">
              {item.price}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

export function CustomerProfilePage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { data: meRes } = useGetMeQuery();
  const user = meRes?.data.user;
  const currency = meRes?.data.business?.currency ?? 'USD';
  const minorDigits = meRes?.data.business?.minorUnitDigits ?? 2;

  const { data: customerRes, isLoading } = useGetCustomerByIdQuery(id, { skip: !id });
  const { data: debtsRes } = useGetDebtsQuery(
    { customerId: id, includeReversed: 'true', limit: 100 },
    { skip: !id }
  );
  const { data: paymentsRes } = useGetPaymentsQuery(
    { customerId: id, includeReversed: 'true', limit: 100 },
    { skip: !id }
  );
  const { data: ledgerRes } = useGetCustomerLedgerQuery({ id }, { skip: !id });

  const [updateDebt, { isLoading: savingDebtEdit }] = useUpdateDebtMutation();
  const canEditDebt = user?.role === 'OWNER' || user?.role === 'MANAGER';

  const [editOpen, setEditOpen] = useState(false);
  const [editDebtTarget, setEditDebtTarget] = useState<{
    id: string;
    code: string;
    description: string;
    amountInput: string;
    dueDate: string;
    notes: string;
  } | null>(null);
  const [debtOpen, setDebtOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [waOpen, setWaOpen] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [reversalTarget, setReversalTarget] = useState<{
    type: 'DEBT' | 'PAYMENT';
    id: string;
    code: string;
    amountLabel: string;
  } | null>(null);

  const customer = customerRes?.data;
  const debts = useMemo(() => debtsRes?.data ?? [], [debtsRes]);
  const payments = useMemo(() => paymentsRes?.data ?? [], [paymentsRes]);
  const ledger = ledgerRes?.data;

  const currentMonthKey = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const [openMonths, setOpenMonths] = useState<Record<string, boolean>>({});

  // Total valid payments made in the CURRENT month (YYYY-MM)
  const paidThisMonthMinor = useMemo(() => {
    return payments
      .filter((p) => !p.isReversed && new Date(p.paidAt).toISOString().slice(0, 7) === currentMonthKey)
      .reduce((sum, p) => sum + p.amountMinor, 0);
  }, [payments, currentMonthKey]);

  const debtByCode = useMemo(() => {
    const m = new Map<string, (typeof debts)[number]>();
    for (const d of debts) m.set(d.debtCode, d);
    return m;
  }, [debts]);

  const openEditDebt = (d: (typeof debts)[number]) => {
    setEditDebtTarget({
      id: d.id,
      code: d.debtCode,
      description: d.description,
      amountInput: minorToInputString(d.originalAmountMinor, minorDigits),
      dueDate: d.dueDateLocal || '',
      notes: d.notes || '',
    });
  };

  const handleSaveDebtEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDebtTarget) return;
    const amountMinor = parseMoneyInputToMinor(editDebtTarget.amountInput, minorDigits) ?? 0;
    if (amountMinor <= 0) {
      toast.error('Geli lacag ka weyn 0.');
      return;
    }
    if (editDebtTarget.description.trim().length < 2) {
      toast.error('Geli sharraxaadda alaabta.');
      return;
    }
    try {
      await updateDebt({
        id: editDebtTarget.id,
        body: {
          amountMinor,
          description: editDebtTarget.description.trim(),
          dueDate: editDebtTarget.dueDate || null,
          notes: editDebtTarget.notes.trim(),
        },
      }).unwrap();
      toast.success(`Deynta ${editDebtTarget.code} waa la cusboonaysiiyay.`);
      setEditDebtTarget(null);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Wax ka beddelidda deynta way fashilantay.');
    }
  };

  // Group ledger entries by month (YYYY-MM), newest month on TOP so current month is always first!
  const monthlyLedgerGroups = useMemo(() => {
    const entries = ledger?.entries ?? [];
    const map = new Map<
      string,
      { monthKey: string; label: string; debitMinor: number; creditMinor: number; entries: typeof entries }
    >();

    for (const entry of entries) {
      const mKey = (entry.localDate || '').slice(0, 7) || currentMonthKey;
      if (!map.has(mKey)) {
        const [y, m] = mKey.split('-').map(Number);
        const label =
          y && m
            ? new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
            : mKey;
        map.set(mKey, { monthKey: mKey, label, debitMinor: 0, creditMinor: 0, entries: [] });
      }
      const grp = map.get(mKey)!;
      grp.debitMinor += entry.debitMinor;
      grp.creditMinor += entry.creditMinor;
      grp.entries.push(entry);
    }

    return Array.from(map.values())
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
      .map((g) => ({ ...g, entries: [...g.entries].reverse() }));
  }, [ledger, currentMonthKey]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-2xl" />
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!customer) {
    return (
      <Card className="p-8 text-center">
        <p className="text-muted-foreground">{t('profile.notFound')}</p>
        <Button asChild className="mt-4">
          <Link to="/customers">{t('profile.backToCustomers')}</Link>
        </Button>
      </Card>
    );
  }

  const initials = customer.fullName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="no-print">
        <Link
          to="/customers"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('profile.backToCustomers')}
        </Link>
      </div>

      {/* Profile Header */}
      <Card className="p-3.5 sm:p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="flex h-11 w-11 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary font-heading text-base sm:text-xl font-bold">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="font-heading text-base sm:text-xl font-bold text-foreground truncate">
                  {customer.fullName}
                </h2>
                <StatusBadge status={customer.status} />
                {(customer.overdueDebtCount ?? 0) > 0 && <StatusBadge status="OVERDUE" />}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3 w-3" />
                  {customer.phone}
                </span>
                <span className="font-mono text-[11px]">{customer.customerCode}</span>
                {customer.address && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {customer.address}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Compact Secondary Icon Actions (Edit / PDF / Print) */}
          <div className="flex items-center gap-1 shrink-0 no-print">
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={() => setEditOpen(true)}
              title={t('actions.edit')}
            >
              <Edit className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              asChild
              title={t('actions.downloadStatement')}
            >
              <a
                href={`/api/v1/customers/${customer.id}/statement.pdf`}
                target="_blank"
                rel="noreferrer"
              >
                <Download className="h-4 w-4" />
              </a>
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={() => window.print()}
              title={t('actions.print')}
            >
              <Printer className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Clean 1-Row Primary Action Strip */}
        <div className="grid grid-cols-3 gap-2 no-print">
          <Button
            size="sm"
            variant="outline"
            className="h-9 px-2 text-xs font-semibold"
            onClick={() => setDebtOpen(true)}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{t('customers.debt')}</span>
          </Button>
          <Button
            size="sm"
            className="h-9 px-2 text-xs font-semibold"
            onClick={() => setPaymentOpen(true)}
            disabled={customer.outstandingBalanceMinor <= 0}
          >
            <CreditCard className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{t('customers.paid')}</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-9 px-2 text-xs font-semibold"
            onClick={() => setWaOpen(true)}
          >
            <MessageSquare className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="truncate">WhatsApp</span>
          </Button>
        </div>
      </Card>

      {/* 3 KPI Summary Cards in 1 Row: 1. Outstanding Balance (drops as paid), 2. Paid This Month, 3. All-Time Total */}
      <div className="space-y-2">
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-amber-500">
            <p className="text-[10px] sm:text-xs font-semibold text-muted-foreground truncate">
              {t('profile.remainingBalance')}
            </p>
            <p className="mt-1 font-heading text-sm sm:text-2xl font-bold tabular-nums text-foreground truncate">
              {formatMoney(customer.outstandingBalanceMinor, currency, minorDigits)}
            </p>
          </Card>

          <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-emerald-500">
            <p className="text-[10px] sm:text-xs font-semibold text-muted-foreground truncate">
              Bixiyay Bishan
            </p>
            <p className="mt-1 font-heading text-sm sm:text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 truncate">
              {formatMoney(paidThisMonthMinor, currency, minorDigits)}
            </p>
          </Card>

          <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-blue-500">
            <p className="text-[10px] sm:text-xs font-semibold text-muted-foreground truncate">
              Taariikhda Guud
            </p>
            <p className="mt-1 font-heading text-sm sm:text-2xl font-bold tabular-nums text-foreground truncate">
              {formatMoney(customer.totalDebtMinor, currency, minorDigits)}
            </p>
          </Card>
        </div>

        {/* Slim Repayment Progress Strip */}
        <Card className="px-3.5 py-2.5">
          <div className="flex justify-between text-[11px] text-muted-foreground mb-1.5">
            <span>{t('profile.repaymentProgress')}</span>
            <span className="tabular-nums font-bold text-foreground">
              {customer.paymentProgressPct ?? 0}%
            </span>
          </div>
          <Progress value={customer.paymentProgressPct ?? 0} />
        </Card>
      </div>

      {/* Profile Tabs */}
      <Tabs defaultValue="ledger">
        <div className="overflow-x-auto no-print -mx-1 px-1">
          <TabsList className="w-max min-w-full justify-start">
            <TabsTrigger value="ledger">{t('profile.tabLedger')}</TabsTrigger>
            <TabsTrigger value="debts">
              {t('profile.tabDebts')} ({debts.length})
            </TabsTrigger>
            <TabsTrigger value="payments">
              {t('profile.tabPayments')} ({payments.length})
            </TabsTrigger>
            <TabsTrigger value="overview">{t('profile.tabOverview')}</TabsTrigger>
            <TabsTrigger value="notes">{t('profile.tabNotes')}</TabsTrigger>
          </TabsList>
        </div>

        {/* OVERVIEW TAB */}
        <TabsContent value="overview">
          <Card className="p-4 sm:p-5 space-y-3 text-sm">
            <h3 className="font-heading font-semibold text-base">{t('profile.accountSummary')}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-secondary/50 p-3.5 space-y-1">
                <p className="text-xs text-muted-foreground">{t('profile.overdueBalance')}</p>
                <p className="text-base sm:text-lg font-bold tabular-nums text-destructive">
                  {formatMoney(customer.overdueBalanceMinor ?? 0, currency, minorDigits)}
                </p>
              </div>
              <div className="rounded-xl bg-secondary/50 p-3.5 space-y-1">
                <p className="text-xs text-muted-foreground">{t('profile.lastTransaction')}</p>
                <p className="text-sm sm:text-base font-bold text-foreground">
                  {customer.lastTransactionAt
                    ? new Date(customer.lastTransactionAt).toLocaleDateString()
                    : t('profile.noActivity')}
                </p>
              </div>
            </div>
          </Card>
        </TabsContent>

        {/* DEBTS TAB */}
        <TabsContent value="debts">
          <Card className="overflow-hidden">
            {debts.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                {t('profile.noDebts')}
              </p>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">{t('profile.debtId')}</th>
                        <th className="px-4 py-3">{t('profile.description')}</th>
                        <th className="px-4 py-3">{t('profile.issued')}</th>
                        <th className="px-4 py-3">{t('profile.dueDate')}</th>
                        <th className="px-4 py-3 text-right">{t('profile.original')}</th>
                        <th className="px-4 py-3 text-right">{t('profile.remaining')}</th>
                        <th className="px-4 py-3">{t('customers.status')}</th>
                        {user?.role === 'OWNER' && (
                          <th className="px-4 py-3 text-right">{t('customers.actions')}</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {debts.map((d) => (
                        <tr key={d.id} className="hover:bg-accent/40">
                          <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap">
                            {d.debtCode}
                          </td>
                          <td className="px-4 py-3 max-w-md">{d.description}</td>
                          <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                            {new Date(d.issuedAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3 text-xs whitespace-nowrap">
                            {d.dueDateLocal ? (
                              <span
                                className={
                                  d.isOverdue
                                    ? 'text-destructive font-semibold'
                                    : 'text-muted-foreground'
                                }
                              >
                                {d.dueDateLocal}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                            {formatMoney(d.originalAmountMinor, currency, minorDigits)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums font-semibold whitespace-nowrap">
                            {formatMoney(d.remainingAmountMinor, currency, minorDigits)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex gap-1">
                              <StatusBadge status={d.isReversed ? 'REVERSED' : d.paymentStatus} />
                              {d.isOverdue && <StatusBadge status="OVERDUE" />}
                            </div>
                          </td>
                          {canEditDebt && (
                            <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                              {!d.isReversed && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-primary"
                                  onClick={() => openEditDebt(d)}
                                >
                                  <Edit className="h-3.5 w-3.5" />
                                  {t('actions.edit')}
                                </Button>
                              )}
                              {user?.role === 'OWNER' && !d.isReversed && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive"
                                  onClick={() =>
                                    setReversalTarget({
                                      type: 'DEBT',
                                      id: d.id,
                                      code: d.debtCode,
                                      amountLabel: formatMoney(
                                        d.originalAmountMinor,
                                        currency,
                                        minorDigits
                                      ),
                                    })
                                  }
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  {t('actions.reverse')}
                                </Button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Receipt Cards */}
                <div className="md:hidden divide-y divide-border">
                  {debts.map((d) => (
                    <div key={d.id} className="p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-xs font-bold text-foreground">
                            {d.debtCode}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {new Date(d.issuedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <StatusBadge status={d.isReversed ? 'REVERSED' : d.paymentStatus} />
                          {d.isOverdue && <StatusBadge status="OVERDUE" />}
                        </div>
                      </div>

                      <ItemizedDescription description={d.description} />

                      <div className="flex items-center justify-between pt-1 text-xs">
                        <div className="flex items-center gap-3">
                          <span className="text-muted-foreground">
                            {t('profile.original')}:{' '}
                            <strong className="tabular-nums text-foreground">
                              {formatMoney(d.originalAmountMinor, currency, minorDigits)}
                            </strong>
                          </span>
                          <span className="text-muted-foreground">
                            {t('profile.remaining')}:{' '}
                            <strong className="tabular-nums text-amber-600 dark:text-amber-400">
                              {formatMoney(d.remainingAmountMinor, currency, minorDigits)}
                            </strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {canEditDebt && !d.isReversed && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs text-primary"
                              onClick={() => openEditDebt(d)}
                            >
                              <Edit className="h-3 w-3" />
                              {t('actions.edit')}
                            </Button>
                          )}
                          {user?.role === 'OWNER' && !d.isReversed && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs text-destructive"
                              onClick={() =>
                                setReversalTarget({
                                  type: 'DEBT',
                                  id: d.id,
                                  code: d.debtCode,
                                  amountLabel: formatMoney(
                                    d.originalAmountMinor,
                                    currency,
                                    minorDigits
                                  ),
                                })
                              }
                            >
                              <RotateCcw className="h-3 w-3" />
                              {t('actions.reverse')}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </TabsContent>

        {/* PAYMENTS TAB */}
        <TabsContent value="payments">
          <Card className="overflow-hidden">
            {payments.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                {t('profile.noPayments')}
              </p>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">{t('actions.receipt')}</th>
                        <th className="px-4 py-3">{t('profile.date')}</th>
                        <th className="px-4 py-3">{t('profile.method')}</th>
                        <th className="px-4 py-3">{t('profile.reference')}</th>
                        <th className="px-4 py-3 text-right">{t('profile.amount')}</th>
                        <th className="px-4 py-3">{t('customers.status')}</th>
                        <th className="px-4 py-3 text-right">{t('customers.actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {payments.map((p) => (
                        <tr key={p.id} className="hover:bg-accent/40">
                          <td className="px-4 py-3">
                            <p className="font-mono text-xs font-semibold">{p.paymentCode}</p>
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {p.receiptNumber}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {new Date(p.paidAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3 text-xs">{p.method.replace('_', ' ')}</td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {p.reference || '—'}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatMoney(p.amountMinor, currency, minorDigits)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={p.isReversed ? 'REVERSED' : 'COMPLETED'} />
                          </td>
                          <td className="px-4 py-3 text-right space-x-1">
                            <Button variant="ghost" size="sm" onClick={() => setReceiptId(p.id)}>
                              {t('actions.receipt')}
                            </Button>
                            {user?.role === 'OWNER' && !p.isReversed && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive"
                                onClick={() =>
                                  setReversalTarget({
                                    type: 'PAYMENT',
                                    id: p.id,
                                    code: p.paymentCode,
                                    amountLabel: formatMoney(p.amountMinor, currency, minorDigits),
                                  })
                                }
                              >
                                {t('actions.reverse')}
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Payment Cards */}
                <div className="md:hidden divide-y divide-border">
                  {payments.map((p) => (
                    <div key={p.id} className="p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs font-bold text-foreground">
                            {p.paymentCode} • {p.method.replace('_', ' ')}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {new Date(p.paidAt).toLocaleDateString()}
                            {p.reference ? ` • ${p.reference}` : ''}
                          </p>
                        </div>
                        <span className="font-bold tabular-nums text-sm text-emerald-600 dark:text-emerald-400">
                          +{formatMoney(p.amountMinor, currency, minorDigits)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <StatusBadge status={p.isReversed ? 'REVERSED' : 'COMPLETED'} />
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2.5 text-xs"
                            onClick={() => setReceiptId(p.id)}
                          >
                            {t('actions.receipt')}
                          </Button>
                          {user?.role === 'OWNER' && !p.isReversed && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs text-destructive"
                              onClick={() =>
                                setReversalTarget({
                                  type: 'PAYMENT',
                                  id: p.id,
                                  code: p.paymentCode,
                                  amountLabel: formatMoney(p.amountMinor, currency, minorDigits),
                                })
                              }
                            >
                              {t('actions.reverse')}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </TabsContent>

        {/* TRANSACTION LEDGER TAB */}
        <TabsContent value="ledger">
          <Card className="overflow-hidden">
            <CardHeader className="pb-3">
              <CardTitle className="text-base sm:text-lg">{t('profile.ledgerTitle')}</CardTitle>
            </CardHeader>

            {(ledger?.entries ?? []).length === 0 ? (
              <p className="px-4 pb-8 text-center text-sm text-muted-foreground">
                {t('profile.noLedger')}
              </p>
            ) : (
              <>
                {/* Desktop Ledger Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="px-4 py-3">{t('profile.date')}</th>
                        <th className="px-4 py-3">{t('profile.description')}</th>
                        <th className="px-4 py-3 text-right">{t('profile.debit')}</th>
                        <th className="px-4 py-3 text-right">{t('profile.credit')}</th>
                        <th className="px-4 py-3 text-right">{t('profile.runningBalance')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {(ledger?.entries ?? []).map((entry) => (
                        <tr key={entry.id} className="hover:bg-accent/40">
                          <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground whitespace-nowrap align-top">
                            {entry.localDate}
                          </td>
                          <td className="px-4 py-3 max-w-md">
                            <span className="font-mono text-xs font-semibold mr-2">
                              {entry.code}
                            </span>
                            <span className="text-foreground">{entry.description}</span>
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap align-top">
                            {entry.debitMinor > 0
                              ? formatMoney(entry.debitMinor, currency, minorDigits)
                              : '—'}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400 whitespace-nowrap align-top">
                            {entry.creditMinor > 0
                              ? formatMoney(entry.creditMinor, currency, minorDigits)
                              : '—'}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums font-bold text-foreground whitespace-nowrap align-top">
                            {formatMoney(entry.runningBalanceMinor, currency, minorDigits)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Receipt-Style Monthly-Grouped Ledger (Newest Month on Top, Older Months Collapsible Below) */}
                <div className="md:hidden divide-y divide-border border-t border-border">
                  {monthlyLedgerGroups.map((group, gIdx) => {
                    const isFirst = gIdx === 0;
                    const isExpanded = openMonths[group.monthKey] ?? isFirst;
                    const isMonthSettled =
                      !isFirst && group.creditMinor >= group.debitMinor && group.debitMinor > 0;
                    return (
                      <div key={group.monthKey}>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMonths((prev) => ({
                              ...prev,
                              [group.monthKey]: !isExpanded,
                            }))
                          }
                          className="flex w-full items-center justify-between gap-2 bg-secondary/45 px-3.5 py-2.5 text-left"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                            )}
                            <span className="font-heading text-xs font-bold text-foreground truncate">
                              {group.label}
                            </span>
                            {isFirst && (
                              <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold text-primary">
                                Bishan
                              </span>
                            )}
                            {isMonthSettled && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" />
                                La bixiyay
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold tabular-nums text-muted-foreground shrink-0">
                            {group.entries.length}
                          </span>
                        </button>

                        {isExpanded && (
                          <div className="divide-y divide-border">
                            {group.entries.map((entry) => {
                              const isDebit = entry.debitMinor > 0;
                              const matchedDebt = isDebit ? debtByCode.get(entry.code) : undefined;
                              return (
                                <div key={entry.id} className="p-3.5 space-y-2.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-[11px] font-bold text-foreground">
                                        {entry.code}
                                      </span>
                                      <span className="text-xs tabular-nums text-muted-foreground">
                                        {entry.localDate}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <span
                                        className={`text-sm font-bold tabular-nums ${
                                          isDebit
                                            ? 'text-amber-600 dark:text-amber-400'
                                            : 'text-emerald-600 dark:text-emerald-400'
                                        }`}
                                      >
                                        {isDebit
                                          ? `+${formatMoney(entry.debitMinor, currency, minorDigits)}`
                                          : `-${formatMoney(entry.creditMinor, currency, minorDigits)}`}
                                      </span>
                                      {canEditDebt && matchedDebt && !matchedDebt.isReversed && (
                                        <button
                                          type="button"
                                          onClick={() => openEditDebt(matchedDebt)}
                                          aria-label="Edit debt"
                                          className="rounded-lg p-1 text-muted-foreground hover:bg-accent hover:text-primary transition-colors"
                                        >
                                          <Edit className="h-3.5 w-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  <ItemizedDescription description={entry.description} />

                                  <div className="flex items-center justify-between pt-1 border-t border-border/50 text-xs">
                                    <span className="text-muted-foreground">
                                      {t('profile.runningBalance')}
                                    </span>
                                    <span className="font-bold tabular-nums text-foreground">
                                      {formatMoney(entry.runningBalanceMinor, currency, minorDigits)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </Card>
        </TabsContent>

        {/* NOTES TAB */}
        <TabsContent value="notes">
          <Card className="p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-heading font-semibold text-base">{t('profile.customerNotes')}</h3>
              <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
                <Edit className="h-3.5 w-3.5" />
                {t('profile.editNotes')}
              </Button>
            </div>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
              {customer.notes || t('profile.noNotes')}
            </p>
          </Card>
        </TabsContent>
      </Tabs>

      <CustomerFormDialog open={editOpen} onOpenChange={setEditOpen} customer={customer} />
      <DebtFormDialog open={debtOpen} onOpenChange={setDebtOpen} defaultCustomerId={customer.id} />
      <PaymentFormDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        defaultCustomerId={customer.id}
        onPaymentSuccess={(pid) => setReceiptId(pid)}
      />
      <ReceiptDialog
        paymentId={receiptId}
        open={Boolean(receiptId)}
        onOpenChange={(v) => !v && setReceiptId(null)}
      />
      <WhatsAppReminderDialog
        open={waOpen}
        onOpenChange={setWaOpen}
        customer={{
          id: customer.id,
          fullName: customer.fullName,
          phone: customer.phone,
          outstandingBalanceMinor: customer.outstandingBalanceMinor,
        }}
      />
      <ReversalDialog
        open={Boolean(reversalTarget)}
        onOpenChange={(v) => !v && setReversalTarget(null)}
        target={reversalTarget}
      />

      {/* Edit Debt Dialog */}
      <Dialog open={Boolean(editDebtTarget)} onOpenChange={(v) => !v && setEditDebtTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Wax ka beddel Deynta — {editDebtTarget?.code}</DialogTitle>
            <DialogDescription>
              Hagaaji lacagta ama sharraxaadda alaabta; haraaga macmiilka si toos ah ayuu isu beddelayaa.
            </DialogDescription>
          </DialogHeader>
          {editDebtTarget && (
            <form onSubmit={handleSaveDebtEdit} className="space-y-3.5">
              <div className="space-y-1">
                <Label>Lacagta ({currency}) *</Label>
                <Input
                  inputMode="decimal"
                  value={editDebtTarget.amountInput}
                  onChange={(e) =>
                    setEditDebtTarget({ ...editDebtTarget, amountInput: e.target.value })
                  }
                  className="tabular-nums font-bold"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Alaabta / Sharraxaadda *</Label>
                <Textarea
                  rows={3}
                  value={editDebtTarget.description}
                  onChange={(e) =>
                    setEditDebtTarget({ ...editDebtTarget, description: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Xilliga Bixinta (Optional)</Label>
                <Input
                  type="date"
                  value={editDebtTarget.dueDate}
                  onChange={(e) =>
                    setEditDebtTarget({ ...editDebtTarget, dueDate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Faallo (Notes)</Label>
                <Input
                  value={editDebtTarget.notes}
                  onChange={(e) =>
                    setEditDebtTarget({ ...editDebtTarget, notes: e.target.value })
                  }
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditDebtTarget(null)}>
                  {t('actions.cancel')}
                </Button>
                <Button type="submit" disabled={savingDebtEdit}>
                  {savingDebtEdit ? 'Waa la kaydinayaa...' : t('actions.save')}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
