import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AlertCircle, UserPlus, Users } from 'lucide-react';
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
import { useCreateDebtMutation, useGetCustomersQuery, useGetMeQuery, useGetProductsQuery } from '@/services/api';
import { formatMoney, minorToInputString, parseMoneyInputToMinor } from '@/utils/money';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type { DebtCategory } from '@/types';

export function DebtFormDialog({
  open,
  onOpenChange,
  defaultCustomerId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCustomerId?: string;
}) {
  const isOnline = useOnlineStatus();
  const { data: meData } = useGetMeQuery();
  const { data: customersRes, isSuccess: customersLoaded } = useGetCustomersQuery(
    { status: 'ACTIVE', limit: 100 },
    { skip: !open }
  );
  const { data: productsRes } = useGetProductsQuery(undefined, { skip: !open });
  const [createDebt, { isLoading }] = useCreateDebtMutation();

  const business = meData?.data.business;
  const currency = business?.currency ?? 'USD';
  const minorDigits = business?.minorUnitDigits ?? 2;

  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [customerId, setCustomerId] = useState(defaultCustomerId ?? '');
  const [newFullName, setNewFullName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');

  const [selectedProductId, setSelectedProductId] = useState('');
  const [productQty, setProductQty] = useState('1');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState<DebtCategory>('PRODUCT_PURCHASE');
  const [description, setDescription] = useState('');
  const [issuedAt, setIssuedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const customers = customersRes?.data ?? [];
  const products = productsRes?.data ?? [];

  const applyProductSelection = (prodId: string, qtyStr: string) => {
    setSelectedProductId(prodId);
    setProductQty(qtyStr);
    const prod = products.find((p: any) => p.id === prodId);
    if (!prod) return;
    const qty = Math.max(1, Number.parseInt(qtyStr, 10) || 1);
    setCategory('PRODUCT_PURCHASE');
    setDescription(`${qty}x ${prod.name}${prod.unit ? ` (${prod.unit})` : ''}`);
    if (prod.defaultPriceMinor > 0) {
      setAmountInput(minorToInputString(prod.defaultPriceMinor * qty, minorDigits));
    }
  };

  useEffect(() => {
    if (open) {
      setCustomerId(defaultCustomerId ?? '');
      setMode(defaultCustomerId ? 'existing' : 'existing');
      setNewFullName('');
      setNewPhone('');
      setNewAddress('');
      setSelectedProductId('');
      setProductQty('1');
      setAmountInput('');
      setCategory('PRODUCT_PURCHASE');
      setDescription('');
      setIssuedAt(new Date().toISOString().slice(0, 10));
      setDueDate('');
      setNotes('');
      setIdempotencyKey(crypto.randomUUID());
    }
  }, [open, defaultCustomerId]);

  // Auto-switch to "+ New Customer" when business has zero customers yet
  useEffect(() => {
    if (open && !defaultCustomerId && customersLoaded && customers.length === 0) {
      setMode('new');
    }
  }, [open, defaultCustomerId, customersLoaded, customers.length]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId),
    [customers, customerId]
  );

  const parsedMinor = parseMoneyInputToMinor(amountInput, minorDigits) ?? 0;
  const currentBalanceMinor = mode === 'existing' ? selectedCustomer?.outstandingBalanceMinor ?? 0 : 0;
  const expectedBalanceMinor = currentBalanceMinor + parsedMinor;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      toast.error('Internet connection is required to record a debt.');
      return;
    }
    if (mode === 'existing' && !customerId) {
      toast.error('Please select a customer or switch to New Customer.');
      return;
    }
    if (mode === 'new') {
      if (newFullName.trim().length < 2) {
        toast.error('Enter the new customer full name.');
        return;
      }
      if (newPhone.trim().length < 6) {
        toast.error('Enter a valid customer phone number.');
        return;
      }
    }
    if (parsedMinor <= 0) {
      toast.error('Enter a valid amount greater than 0.');
      return;
    }
    if (description.trim().length < 2) {
      toast.error('Enter a short description.');
      return;
    }

    try {
      const payload: Record<string, unknown> = {
        amountMinor: parsedMinor,
        category,
        description: description.trim(),
        issuedAt,
        dueDate: dueDate || null,
        notes: notes.trim(),
      };

      if (mode === 'existing') {
        payload.customerId = customerId;
      } else {
        payload.newCustomer = {
          fullName: newFullName.trim(),
          phone: newPhone.trim(),
          address: newAddress.trim(),
        };
      }

      const res = await createDebt({
        body: payload,
        idempotencyKey,
      }).unwrap();

      toast.success(
        mode === 'new'
          ? `Customer added & Debt ${res.data.debtCode} recorded.`
          : `Debt ${res.data.debtCode} recorded.`
      );
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to record debt.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Add New Debt</DialogTitle>
          <DialogDescription>
            Select an existing customer or register a new customer directly — every debtor is automatically saved in Customers.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Customer Mode Switcher */}
          {!defaultCustomerId && (
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-secondary/70 p-1">
              <button
                type="button"
                onClick={() => setMode('existing')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                  mode === 'existing'
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Existing Customer ({customers.length})
              </button>
              <button
                type="button"
                onClick={() => setMode('new')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                  mode === 'new'
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                + New Customer
              </button>
            </div>
          )}

          {mode === 'existing' ? (
            <div className="space-y-1.5">
              <Label htmlFor="debt-customer">Customer *</Label>
              <select
                id="debt-customer"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                required
              >
                <option value="">Select a customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} ({c.customerCode}) — Bal:{' '}
                    {formatMoney(c.outstandingBalanceMinor, currency, minorDigits)}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="rounded-xl border border-primary/25 bg-primary/5 p-3.5 space-y-3">
              <p className="text-xs font-semibold text-primary">
                New Customer Details (saved automatically to Customers)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="debt-new-name">Full Name *</Label>
                  <Input
                    id="debt-new-name"
                    placeholder="e.g. Mohamed Farah"
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                    className="bg-card"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="debt-new-phone">Phone Number *</Label>
                  <Input
                    id="debt-new-phone"
                    type="tel"
                    placeholder="+252 61 500 1234"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="bg-card tabular-nums"
                    required
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="debt-new-address">Address (Optional)</Label>
                <Input
                  id="debt-new-address"
                  placeholder="District, City"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  className="bg-card"
                />
              </div>
            </div>
          )}

          {products.length > 0 && (
            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="debt-product">Select Product (Alaabta)</Label>
                <select
                  id="debt-product"
                  value={selectedProductId}
                  onChange={(e) => applyProductSelection(e.target.value, productQty)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Custom description / Choose product...</option>
                  {products.map((p: any) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.defaultPriceMinor > 0
                        ? ` — ${formatMoney(p.defaultPriceMinor, currency, minorDigits)}`
                        : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="debt-qty">Qty</Label>
                <Input
                  id="debt-qty"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  value={productQty}
                  onChange={(e) => applyProductSelection(selectedProductId, e.target.value)}
                  className="tabular-nums"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="debt-amount">Amount ({currency}) *</Label>
              <Input
                id="debt-amount"
                inputMode="decimal"
                placeholder="0.00"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="tabular-nums font-medium"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="debt-category">Category *</Label>
              <select
                id="debt-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as DebtCategory)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="PRODUCT_PURCHASE">Product Purchase</option>
                <option value="CASH_LOAN">Cash Loan</option>
                <option value="SERVICE">Service</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="debt-desc">Description *</Label>
            <Input
              id="debt-desc"
              placeholder="e.g. Wholesale rice & oil invoice #104"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="debt-issued">Issue Date</Label>
              <Input
                id="debt-issued"
                type="date"
                value={issuedAt}
                onChange={(e) => setIssuedAt(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="debt-due">Due Date (Optional)</Label>
              <Input
                id="debt-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="debt-notes">Notes</Label>
            <Textarea
              id="debt-notes"
              placeholder="Optional terms or delivery notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {/* Pre-submission balance preview */}
          {(selectedCustomer || (mode === 'new' && newFullName.trim().length > 0)) && (
            <div className="rounded-xl border border-border bg-secondary/50 p-3.5 space-y-1.5 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Current Customer Balance</span>
                <span className="tabular-nums font-medium text-foreground">
                  {formatMoney(currentBalanceMinor, currency, minorDigits)}
                </span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>New Debt Amount</span>
                <span className="tabular-nums font-medium text-amber-600 dark:text-amber-400">
                  + {formatMoney(parsedMinor, currency, minorDigits)}
                </span>
              </div>
              <div className="flex justify-between border-t border-border pt-1.5 font-semibold text-foreground">
                <span>Expected Balance After Submission</span>
                <span className="tabular-nums text-primary">
                  {formatMoney(expectedBalanceMinor, currency, minorDigits)}
                </span>
              </div>
            </div>
          )}

          {!isOnline && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 dark:bg-red-950/40 p-2.5 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Offline — reconnect to submit financial records.</span>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || !isOnline}>
              {isLoading ? 'Saving Debt...' : 'Save Debt'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
