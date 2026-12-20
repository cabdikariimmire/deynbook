import { Download, Printer } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { DeynBookLogo } from '@/components/shared/DeynBookLogo';
import { useGetPaymentByIdQuery } from '@/services/api';
import { formatMoney } from '@/utils/money';

export function ReceiptDialog({
  paymentId,
  open,
  onOpenChange,
}: {
  paymentId: string | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { data, isLoading } = useGetPaymentByIdQuery(paymentId || '', {
    skip: !open || !paymentId,
  });

  const payment = data?.data;
  const currency = payment?.business?.currency ?? payment?.currency ?? 'USD';
  const minorDigits = payment?.business?.minorUnitDigits ?? 2;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="no-print">
          <DialogTitle>Payment Receipt</DialogTitle>
        </DialogHeader>

        {isLoading || !payment ? (
          <div className="space-y-3 py-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <div className="flex items-start justify-between border-b border-border pb-4">
              <div>
                <DeynBookLogo darkText />
                <p className="mt-1 text-xs text-muted-foreground">{payment.business?.name}</p>
                <p className="text-xs text-muted-foreground">{payment.business?.phone}</p>
              </div>
              <div className="text-right">
                <span className="inline-block rounded-md bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {payment.isReversed ? 'REVERSED' : 'RECEIPT'}
                </span>
                <p className="mt-1 font-mono text-xs font-semibold text-foreground">
                  {payment.receiptNumber}
                </p>
                <p className="text-[11px] text-muted-foreground">{payment.paymentCode}</p>
              </div>
            </div>

            <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 text-center">
              <p className="text-xs uppercase tracking-wider text-emerald-700 dark:text-emerald-300 font-medium">
                Amount Paid
              </p>
              <p className="mt-1 font-heading text-3xl font-bold tabular-nums text-foreground">
                {formatMoney(payment.amountMinor, currency, minorDigits)}
              </p>
            </div>

            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Customer</dt>
                <dd className="font-medium text-foreground">
                  {payment.customer?.fullName} ({payment.customer?.customerCode})
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Method</dt>
                <dd className="font-medium text-foreground">{payment.method.replace('_', ' ')}</dd>
              </div>
              {payment.reference && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Reference</dt>
                  <dd className="font-mono text-xs text-foreground">{payment.reference}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Date</dt>
                <dd className="text-foreground">{new Date(payment.paidAt).toLocaleDateString()}</dd>
              </div>
              <div className="flex justify-between border-t border-border pt-2">
                <dt className="text-muted-foreground">Remaining Customer Balance</dt>
                <dd className="font-semibold tabular-nums text-foreground">
                  {formatMoney(payment.customer?.outstandingBalanceMinor ?? 0, currency, minorDigits)}
                </dd>
              </div>
            </dl>

            {payment.allocations?.length > 0 && (
              <div className="border-t border-border pt-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                  Allocated To
                </p>
                <div className="space-y-1 text-xs">
                  {payment.allocations.map((a: any) => (
                    <div key={a.id} className="flex justify-between">
                      <span className="text-muted-foreground">
                        {a.debtCode} — {a.debtDescription}
                      </span>
                      <span className="tabular-nums font-medium text-foreground">
                        {formatMoney(a.amountMinor, currency, minorDigits)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {payment.receiptFooter && (
              <p className="border-t border-border pt-3 text-center text-xs text-muted-foreground">
                {payment.receiptFooter}
              </p>
            )}
          </div>
        )}

        <DialogFooter className="no-print">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print
          </Button>
          {paymentId && (
            <Button asChild>
              <a href={`/api/v1/payments/${paymentId}/receipt.pdf`} target="_blank" rel="noreferrer">
                <Download className="h-4 w-4" />
                Download PDF
              </a>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
