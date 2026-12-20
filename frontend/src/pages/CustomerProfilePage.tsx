import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  CreditCard,
  Download,
  Edit,
  MapPin,
  MessageSquare,
  Phone,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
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
} from '@/services/api';
import { formatMoney } from '@/utils/money';

export function CustomerProfilePage() {
  const { id = '' } = useParams();
  const { data: meRes } = useGetMeQuery();
  const user = meRes?.data.user;
  const currency = meRes?.data.business?.currency ?? 'USD';
  const minorDigits = meRes?.data.business?.minorUnitDigits ?? 2;

  const { data: customerRes, isLoading } = useGetCustomerByIdQuery(id, { skip: !id });
  const { data: debtsRes } = useGetDebtsQuery({ customerId: id, includeReversed: 'true', limit: 100 }, { skip: !id });
  const { data: paymentsRes } = useGetPaymentsQuery({ customerId: id, includeReversed: 'true', limit: 100 }, { skip: !id });
  const { data: ledgerRes } = useGetCustomerLedgerQuery({ id }, { skip: !id });

  const [editOpen, setEditOpen] = useState(false);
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
  const debts = debtsRes?.data ?? [];
  const payments = paymentsRes?.data ?? [];
  const ledger = ledgerRes?.data;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!customer) {
    return (
      <Card className="p-8 text-center">
        <p className="text-muted-foreground">Customer not found.</p>
        <Button asChild className="mt-4">
          <Link to="/customers">Back to Customers</Link>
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
    <div className="space-y-6">
      <div className="no-print">
        <Link
          to="/customers"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Customers
        </Link>
      </div>

      {/* Profile Header */}
      <Card className="p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary font-heading text-xl font-bold">
              {initials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-heading text-xl font-bold text-foreground">
                  {customer.fullName}
                </h2>
                <span className="font-mono text-xs rounded-md bg-secondary px-2 py-0.5 text-muted-foreground">
                  {customer.customerCode}
                </span>
                <StatusBadge status={customer.status} />
                {(customer.overdueDebtCount ?? 0) > 0 && <StatusBadge status="OVERDUE" />}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" />
                  {customer.phone}
                  {customer.altPhone ? ` / ${customer.altPhone}` : ''}
                </span>
                {customer.address && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {customer.address}
                  </span>
                )}
                <span>Registered {new Date(customer.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <Button size="sm" variant="outline" onClick={() => setDebtOpen(true)}>
              <BookOpen className="h-4 w-4" />
              Add New Debt
            </Button>
            <Button
              size="sm"
              onClick={() => setPaymentOpen(true)}
              disabled={customer.outstandingBalanceMinor <= 0}
            >
              <CreditCard className="h-4 w-4" />
              Record Payment
            </Button>
            <Button size="sm" variant="outline" onClick={() => setWaOpen(true)}>
              <MessageSquare className="h-4 w-4 text-primary" />
              WhatsApp
            </Button>
            <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
              <Edit className="h-4 w-4" />
              Edit
            </Button>
            <Button size="sm" variant="outline" asChild>
              <a
                href={`/api/v1/customers/${customer.id}/statement.pdf`}
                target="_blank"
                rel="noreferrer"
              >
                <Download className="h-4 w-4" />
                PDF Statement
              </a>
            </Button>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print
            </Button>
          </div>
        </div>
      </Card>

      {/* Financial Summary Cards + Payment Progress */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Total Debt Issued
          </p>
          <p className="mt-1 font-heading text-2xl font-bold tabular-nums text-foreground">
            {formatMoney(customer.totalDebtMinor, currency, minorDigits)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {customer.activeDebtCount ?? 0} active debt record(s)
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Total Paid
          </p>
          <p className="mt-1 font-heading text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatMoney(customer.totalPaidMinor, currency, minorDigits)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {customer.activePaymentCount ?? 0} valid payment(s)
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Remaining Balance
          </p>
          <p className="mt-1 font-heading text-2xl font-bold tabular-nums text-foreground">
            {formatMoney(customer.outstandingBalanceMinor, currency, minorDigits)}
          </p>
          <div className="mt-2.5 space-y-1">
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>Repayment Progress</span>
              <span className="tabular-nums font-semibold text-foreground">
                {customer.paymentProgressPct ?? 0}%
              </span>
            </div>
            <Progress value={customer.paymentProgressPct ?? 0} />
          </div>
        </Card>
      </div>

      {/* Profile Tabs */}
      <Tabs defaultValue="ledger">
        <TabsList className="no-print">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="debts">Debt History ({debts.length})</TabsTrigger>
          <TabsTrigger value="payments">Payment History ({payments.length})</TabsTrigger>
          <TabsTrigger value="ledger">Transaction Ledger</TabsTrigger>
          <TabsTrigger value="notes">Notes</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <Card className="p-5 space-y-3 text-sm">
            <h3 className="font-heading font-semibold text-base">Account Summary</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl bg-secondary/50 p-4 space-y-1">
                <p className="text-xs text-muted-foreground">Overdue Balance</p>
                <p className="text-lg font-bold tabular-nums text-destructive">
                  {formatMoney(customer.overdueBalanceMinor ?? 0, currency, minorDigits)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {customer.overdueDebtCount ?? 0} overdue debt(s)
                </p>
              </div>
              <div className="rounded-xl bg-secondary/50 p-4 space-y-1">
                <p className="text-xs text-muted-foreground">Last Transaction</p>
                <p className="text-lg font-bold text-foreground">
                  {customer.lastTransactionAt
                    ? new Date(customer.lastTransactionAt).toLocaleDateString()
                    : 'No activity yet'}
                </p>
                <p className="text-xs text-muted-foreground">
                  Customer ID: {customer.customerCode}
                </p>
              </div>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="debts">
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Debt ID</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Issued</th>
                    <th className="px-4 py-3">Due Date</th>
                    <th className="px-4 py-3 text-right">Original</th>
                    <th className="px-4 py-3 text-right">Remaining</th>
                    <th className="px-4 py-3">Status</th>
                    {user?.role === 'OWNER' && <th className="px-4 py-3 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {debts.map((d) => (
                    <tr key={d.id} className="hover:bg-accent/40">
                      <td className="px-4 py-3 font-mono text-xs font-semibold">{d.debtCode}</td>
                      <td className="px-4 py-3">{d.description}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(d.issuedAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {d.dueDateLocal ? (
                          <span className={d.isOverdue ? 'text-destructive font-semibold' : 'text-muted-foreground'}>
                            {d.dueDateLocal} {d.isOverdue ? `(${d.daysOverdue}d late)` : ''}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatMoney(d.originalAmountMinor, currency, minorDigits)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold">
                        {formatMoney(d.remainingAmountMinor, currency, minorDigits)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <StatusBadge status={d.isReversed ? 'REVERSED' : d.paymentStatus} />
                          {d.isOverdue && <StatusBadge status="OVERDUE" />}
                        </div>
                      </td>
                      {user?.role === 'OWNER' && (
                        <td className="px-4 py-3 text-right">
                          {!d.isReversed && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive"
                              onClick={() =>
                                setReversalTarget({
                                  type: 'DEBT',
                                  id: d.id,
                                  code: d.debtCode,
                                  amountLabel: formatMoney(d.originalAmountMinor, currency, minorDigits),
                                })
                              }
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Reverse
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="payments">
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Payment / Receipt</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-accent/40">
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-semibold">{p.paymentCode}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">{p.receiptNumber}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(p.paidAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-xs">{p.method.replace('_', ' ')}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{p.reference || '—'}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatMoney(p.amountMinor, currency, minorDigits)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={p.isReversed ? 'REVERSED' : 'COMPLETED'} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-1">
                        <Button variant="ghost" size="sm" onClick={() => setReceiptId(p.id)}>
                          Receipt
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
                            Reverse
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="ledger">
          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Chronological Transaction Ledger</CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Debit</th>
                    <th className="px-4 py-3 text-right">Credit</th>
                    <th className="px-4 py-3 text-right">Running Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(ledger?.entries ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                        No ledger transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    (ledger?.entries ?? []).map((entry) => (
                      <tr key={entry.id} className="hover:bg-accent/40">
                        <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground whitespace-nowrap">
                          {entry.localDate}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs font-semibold mr-2">{entry.code}</span>
                          <span className="text-foreground">{entry.description}</span>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {entry.debitMinor > 0
                            ? formatMoney(entry.debitMinor, currency, minorDigits)
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                          {entry.creditMinor > 0
                            ? formatMoney(entry.creditMinor, currency, minorDigits)
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-bold text-foreground">
                          {formatMoney(entry.runningBalanceMinor, currency, minorDigits)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="notes">
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-heading font-semibold text-base">Customer Notes</h3>
              <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}>
                <Edit className="h-3.5 w-3.5" />
                Edit Notes
              </Button>
            </div>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">
              {customer.notes || 'No notes recorded for this customer yet.'}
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
    </div>
  );
}
