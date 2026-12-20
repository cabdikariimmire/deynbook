import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AlertCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  useGetCustomersQuery,
  useGetDebtsQuery,
  useGetMeQuery,
  useRecordPaymentMutation,
} from '@/services/api';
import { formatMoney, minorToInputString, parseMoneyInputToMinor } from '@/utils/money';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type { PaymentMethod } from '@/types';

export function PaymentFormDialog({
  open,
  onOpenChange,
  defaultCustomerId,
  defaultDebtId,
  onPaymentSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCustomerId?: string;
  defaultDebtId?: string;
  onPaymentSuccess?: (paymentId: string) => void;
}) {
  const isOnline = useOnlineStatus();
  const { data: meData } = useGetMeQuery();
  const { data: customersRes } = useGetCustomersQuery(
    { status: 'ACTIVE', debtStatus: 'HAS_BALANCE', limit: 100 },
    { skip: !open }
  );
  const [recordPayment, { isLoading }] = useRecordPaymentMutation();

  const business = meData?.data.business;
  const currency = business?.currency ?? 'USD';
  const minorDigits = business?.minorUnitDigits ?? 2;

  const [customerId, setCustomerId] = useState(defaultCustomerId ?? '');
  const [targetDebtId, setTargetDebtId] = useState(defaultDebtId ?? '');
  const [amountInput, setAmountInput] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('EVC_PLUS');
  const [reference, setReference] = useState('');
  const [paidAt, setPaidAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const { data: openDebtsRes } = useGetDebtsQuery(
    { customerId, limit: 50 },
    { skip: !open || !customerId }
  );

  useEffect(() => {
    if (open) {
      setCustomerId(defaultCustomerId ?? '');
      setTargetDebtId(defaultDebtId ?? '');
      setAmountInput('');
      setMethod('EVC_PLUS');
      setReference('');
      setPaidAt(new Date().toISOString().slice(0, 10));
      setNotes('');
      setIdempotencyKey(crypto.randomUUID());
    }
  }, [open, defaultCustomerId, defaultDebtId]);

  const customers = customersRes?.data ?? [];
  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId),
    [customers, customerId]
  );

  const openDebts = useMemo(
    () => (openDebtsRes?.data ?? []).filter((d) => !d.isReversed && d.remainingAmountMinor > 0),
    [openDebtsRes]
  );

  const selectedDebt = useMemo(
    () => openDebts.find((d) => d.id === targetDebtId),
    [openDebts, targetDebtId]
  );

  const maxAllowedMinor = selectedDebt
    ? selectedDebt.remainingAmountMinor
    : selectedCustomer?.outstandingBalanceMinor ?? 0;

  const parsedMinor = parseMoneyInputToMinor(amountInput, minorDigits) ?? 0;
  const currentBalanceMinor = selectedCustomer?.outstandingBalanceMinor ?? 0;
  const remainingPreviewMinor = currentBalanceMinor - parsedMinor;
  const isOverpayment = parsedMinor > maxAllowedMinor && maxAllowedMinor > 0;

  const applyQuickFraction = (num: number, den: number) => {
    if (maxAllowedMinor <= 0) return;
    const val = Math.floor((maxAllowedMinor * num) / den);
    if (val > 0) setAmountInput(minorToInputString(val, minorDigits));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      toast.error('Internet connection is required to record payments.');
      return;
    }
    if (!customerId) {
      toast.error('Please select a customer.');
      return;
    }
    if (parsedMinor <= 0) {
      toast.error('Enter a payment amount greater than 0.');
      return;
    }
    if (isOverpayment) {
      toast.error('Payment amount exceeds the allowed outstanding balance.');
      return;
    }

    try {
      const res = await recordPayment({
        body: {
          customerId,
          amountMinor: parsedMinor,
          method,
          reference: reference.trim(),
          paidAt,
          notes: notes.trim(),
          targetDebtId: targetDebtId || null,
        },
        idempotencyKey,
      }).unwrap();
      toast.success(`Payment ${res.data.paymentCode} (${res.data.receiptNumber}) recorded.`);
      onOpenChange(false);
      onPaymentSuccess?.(res.data.id);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to record payment.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
          <DialogDescription>
            Record a manual customer payment. Automatically allocates to oldest unpaid debts unless a specific debt is selected.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pay-customer">Customer *</Label>
            <select
              id="pay-customer"
              value={customerId}
              onChange={(e) => {
                setCustomerId(e.target.value);
                setTargetDebtId('');
              }}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              required
            >
              <option value="">Select customer with outstanding balance...</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.customerCode}) — Owed: {formatMoney(c.outstandingBalanceMinor, currency, minorDigits)}
                </option>
              ))}
            </select>
          </div>

          {customerId && openDebts.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="pay-target-debt">Allocation Target</Label>
              <select
                id="pay-target-debt"
                value={targetDebtId}
                onChange={(e) => setTargetDebtId(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Auto-allocate to oldest unpaid debts (FIFO)</option>
                {openDebts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.debtCode} — {d.description} (Rem: {formatMoney(d.remainingAmountMinor, currency, minorDigits)})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="pay-amount">Payment Amount ({currency}) *</Label>
              {maxAllowedMinor > 0 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyQuickFraction(1, 4)}
                    className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium hover:bg-accent"
                  >
                    25%
                  </button>
                  <button
                    type="button"
                    onClick={() => applyQuickFraction(1, 2)}
                    className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium hover:bg-accent"
                  >
                    50%
                  </button>
                  <button
                    type="button"
                    onClick={() => applyQuickFraction(1, 1)}
                    className="rounded-md bg-primary/10 text-primary px-2 py-0.5 text-[11px] font-semibold hover:bg-primary/20"
                  >
                    Full ({formatMoney(maxAllowedMinor, currency, minorDigits)})
                  </button>
                </div>
              )}
            </div>
            <Input
              id="pay-amount"
              inputMode="decimal"
              placeholder="0.00"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="tabular-nums font-semibold text-base"
              required
            />
            {isOverpayment && (
              <p className="text-xs text-destructive font-medium">
                Amount exceeds allowed balance ({formatMoney(maxAllowedMinor, currency, minorDigits)}). Overpayment is not allowed.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pay-method">Payment Method *</Label>
              <select
                id="pay-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="EVC_PLUS">EVC Plus</option>
                <option value="ZAAD">Zaad</option>
                <option value="SAHAL">Sahal</option>
                <option value="CASH">Cash</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pay-date">Payment Date</Label>
              <Input
                id="pay-date"
                type="date"
                value={paidAt}
                onChange={(e) => setPaidAt(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-ref">Transaction Reference (Manual)</Label>
            <Input
              id="pay-ref"
              placeholder="e.g. EVC-902184 / Bank slip #"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-notes">Notes</Label>
            <Textarea
              id="pay-notes"
              placeholder="Optional payment note..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {selectedCustomer && (
            <div className="rounded-xl border border-border bg-secondary/50 p-3.5 space-y-1.5 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Current Outstanding Balance</span>
                <span className="tabular-nums font-medium text-foreground">
                  {formatMoney(currentBalanceMinor, currency, minorDigits)}
                </span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Payment Amount</span>
                <span className="tabular-nums font-medium text-emerald-600 dark:text-emerald-400">
                  - {formatMoney(parsedMinor, currency, minorDigits)}
                </span>
              </div>
              <div className="flex justify-between border-t border-border pt-1.5 font-semibold text-foreground">
                <span>Remaining Balance Preview</span>
                <span className={`tabular-nums ${remainingPreviewMinor < 0 ? 'text-destructive' : 'text-foreground'}`}>
                  {formatMoney(Math.max(0, remainingPreviewMinor), currency, minorDigits)}
                </span>
              </div>
            </div>
          )}

          {!isOnline && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 dark:bg-red-950/40 p-2.5 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Offline — reconnect to submit payments.</span>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || isOverpayment || !isOnline}>
              {isLoading ? 'Recording...' : 'Record Payment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
