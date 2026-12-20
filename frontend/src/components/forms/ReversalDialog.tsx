import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCreateReversalMutation } from '@/services/api';

export function ReversalDialog({
  open,
  onOpenChange,
  target,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  target: {
    type: 'DEBT' | 'PAYMENT';
    id: string;
    code: string;
    amountLabel: string;
  } | null;
}) {
  const [reason, setReason] = useState('');
  const [createReversal, { isLoading }] = useCreateReversalMutation();

  useEffect(() => {
    if (open) setReason('');
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return;
    if (reason.trim().length < 5) {
      toast.error('Please provide an audit reason (at least 5 characters).');
      return;
    }
    try {
      const res = await createReversal({
        targetType: target.type,
        targetId: target.id,
        reason: reason.trim(),
      }).unwrap();
      toast.success(`Reversal ${res.data.reversalCode} authorized and posted to ledger.`);
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Reversal failed.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Authorize Financial Reversal
          </DialogTitle>
          <DialogDescription>
            Original transactions are never deleted. Reversing posts a permanent auditable offsetting entry attributed to your OWNER account.
          </DialogDescription>
        </DialogHeader>

        {target && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Target</span>
                <span className="font-mono font-semibold text-foreground">
                  {target.type} {target.code}
                </span>
              </div>
              <div className="flex justify-between mt-1">
                <span className="text-muted-foreground">Amount</span>
                <span className="tabular-nums font-semibold text-foreground">{target.amountLabel}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rev-reason">Audit Reason *</Label>
              <Textarea
                id="rev-reason"
                placeholder="Explain why this entry is being reversed..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={isLoading}>
                {isLoading ? 'Authorizing...' : 'Authorize Reversal'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
