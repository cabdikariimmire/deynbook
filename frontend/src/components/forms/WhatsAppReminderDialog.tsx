import { useEffect, useState } from 'react';
import { ExternalLink, MessageSquare, ShieldCheck } from 'lucide-react';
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
import { useGetMeQuery, useGetSettingsQuery, useLogWhatsAppReminderMutation } from '@/services/api';
import { formatMoney } from '@/utils/money';

export function WhatsAppReminderDialog({
  open,
  onOpenChange,
  customer,
  debtId,
  type = 'OVERDUE',
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  customer: {
    id: string;
    fullName: string;
    phone: string;
    outstandingBalanceMinor: number;
  } | null;
  debtId?: string | null;
  type?: 'UPCOMING' | 'OVERDUE' | 'CUSTOM';
}) {
  const { data: meData } = useGetMeQuery();
  const { data: settingsRes } = useGetSettingsQuery(undefined, { skip: !open });
  const [logReminder, { isLoading }] = useLogWhatsAppReminderMutation();

  const business = meData?.data.business;
  const currency = business?.currency ?? 'USD';
  const minorDigits = business?.minorUnitDigits ?? 2;

  const [templateKey, setTemplateKey] = useState<'so' | 'en'>('so');
  const [messageBody, setMessageBody] = useState('');
  const [reviewedConfirmed, setReviewedConfirmed] = useState(false);

  const renderMessage = (tpl: string) => {
    if (!customer) return '';
    return tpl
      .replace(/\{customerName\}/g, customer.fullName)
      .replace(
        /\{remainingBalance\}/g,
        formatMoney(customer.outstandingBalanceMinor, currency, minorDigits)
      )
      .replace(/\{businessName\}/g, business?.name ?? 'DeynBook');
  };

  useEffect(() => {
    if (open && customer) {
      const soTpl =
        settingsRes?.data.settings.somaliReminderTemplate ||
        'Asc {customerName}, waxaan ku xasuusineynaa in lacagta deynta kugu harsan ay tahay {remainingBalance}. Fadlan nagu soo hagaaji marka aad awooddo. Mahadsanid.';
      const enTpl =
        settingsRes?.data.settings.englishReminderTemplate ||
        'Hello {customerName}, this is a reminder from {businessName} that your remaining debt balance is {remainingBalance}. Please arrange payment when convenient. Thank you.';
      setMessageBody(renderMessage(templateKey === 'so' ? soTpl : enTpl));
      setReviewedConfirmed(false);
    }
  }, [open, customer, templateKey, settingsRes]);

  const handleOpenWhatsApp = async () => {
    if (!customer || !reviewedConfirmed) {
      toast.error('Please review the message and confirm before opening WhatsApp.');
      return;
    }
    try {
      const res = await logReminder({
        customerId: customer.id,
        debtId: debtId || null,
        type,
        templateName: templateKey === 'so' ? 'Somali Default' : 'English Default',
        messageBody: messageBody.trim(),
        reviewedConfirmed: true,
      }).unwrap();
      toast.success('Reminder logged as Reviewed & Opened (not marked delivered).');
      window.open(res.data.whatsappUrl, '_blank', 'noopener,noreferrer');
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to generate WhatsApp link.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-primary" />
            WhatsApp Payment Reminder
          </DialogTitle>
          <DialogDescription>
            Review the message carefully before opening WhatsApp. Delivery is not automatically assumed.
          </DialogDescription>
        </DialogHeader>

        {customer && (
          <div className="space-y-4">
            <div className="rounded-xl bg-secondary/60 p-3 text-sm flex items-center justify-between">
              <div>
                <p className="font-semibold text-foreground">{customer.fullName}</p>
                <p className="text-xs text-muted-foreground">{customer.phone}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Remaining Balance</p>
                <p className="font-semibold tabular-nums text-foreground">
                  {formatMoney(customer.outstandingBalanceMinor, currency, minorDigits)}
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={templateKey === 'so' ? 'default' : 'outline'}
                onClick={() => setTemplateKey('so')}
              >
                Somali Template
              </Button>
              <Button
                type="button"
                size="sm"
                variant={templateKey === 'en' ? 'default' : 'outline'}
                onClick={() => setTemplateKey('en')}
              >
                English Template
              </Button>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wa-message">Message Preview</Label>
              <Textarea
                id="wa-message"
                rows={5}
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-border p-3 cursor-pointer hover:bg-accent/50">
              <input
                type="checkbox"
                checked={reviewedConfirmed}
                onChange={(e) => setReviewedConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary"
              />
              <span className="text-xs text-muted-foreground">
                <strong className="text-foreground flex items-center gap-1 mb-0.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                  I have reviewed the recipient phone number and balance
                </strong>
                Opening WhatsApp logs this reminder as "Reviewed &amp; Opened" (not delivered).
              </span>
            </label>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleOpenWhatsApp} disabled={!reviewedConfirmed || isLoading}>
            <ExternalLink className="h-4 w-4" />
            {isLoading ? 'Preparing...' : 'Open in WhatsApp'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
