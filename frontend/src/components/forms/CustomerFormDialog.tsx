import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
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
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCreateCustomerMutation, useUpdateCustomerMutation } from '@/services/api';
import type { CustomerItem } from '@/types';

const schema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  phone: z.string().trim().min(6, 'Phone number is required'),
  altPhone: z.string().trim().optional().default(''),
  address: z.string().trim().optional().default(''),
  notes: z.string().trim().optional().default(''),
});

type FormValues = z.infer<typeof schema>;

export function CustomerFormDialog({
  open,
  onOpenChange,
  customer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: CustomerItem | null;
}) {
  const [createCustomer, { isLoading: creating }] = useCreateCustomerMutation();
  const [updateCustomer, { isLoading: updating }] = useUpdateCustomerMutation();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', phone: '', altPhone: '', address: '', notes: '' },
  });

  useEffect(() => {
    if (open) {
      reset({
        fullName: customer?.fullName ?? '',
        phone: customer?.phone ?? '',
        altPhone: customer?.altPhone ?? '',
        address: customer?.address ?? '',
        notes: customer?.notes ?? '',
      });
    }
  }, [open, customer, reset]);

  const onSubmit = async (values: FormValues) => {
    try {
      if (customer) {
        await updateCustomer({ id: customer.id, body: values }).unwrap();
        toast.success('Customer updated successfully.');
      } else {
        const res = await createCustomer(values).unwrap();
        toast.success(`Customer ${res.data.customerCode} added.`);
      }
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to save customer.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{customer ? 'Edit Customer' : 'Add New Customer'}</DialogTitle>
          <DialogDescription>
            {customer
              ? `Update profile details for ${customer.customerCode}.`
              : 'Create a customer record with an automatically generated Customer ID.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cust-fullName">Full Name *</Label>
            <Input id="cust-fullName" placeholder="e.g. Mohamed Farah Nur" {...register('fullName')} />
            {errors.fullName && <p className="text-xs text-destructive">{errors.fullName.message}</p>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cust-phone">Phone Number *</Label>
              <Input id="cust-phone" placeholder="+252 61 500 0000" {...register('phone')} />
              {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cust-altPhone">Alternative Phone</Label>
              <Input id="cust-altPhone" placeholder="Optional" {...register('altPhone')} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cust-address">Address</Label>
            <Input id="cust-address" placeholder="District, City" {...register('address')} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cust-notes">Notes</Label>
            <Textarea id="cust-notes" placeholder="Credit terms or helpful customer notes..." {...register('notes')} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating || updating}>
              {creating || updating ? 'Saving...' : customer ? 'Save Changes' : 'Add Customer'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
