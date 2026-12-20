import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Shield, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader, SubNavTabs } from '@/components/shared/PageHeader';
import {
  useCreateUserMutation,
  useGetUsersQuery,
  useUpdateUserMutation,
} from '@/services/api';
import type { UserRole } from '@/types';

export function UsersPage() {
  const { t } = useTranslation();
  const { data: res, isLoading } = useGetUsersQuery();
  const [createUser, { isLoading: creating }] = useCreateUserMutation();
  const [updateUser] = useUpdateUserMutation();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    role: 'EMPLOYEE' as UserRole,
    customerAccessMode: 'ALL' as 'ALL' | 'ASSIGNED',
  });

  const users = res?.data ?? [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createUser(form).unwrap();
      toast.success('Team member added.');
      setModalOpen(false);
      setForm({
        fullName: '',
        email: '',
        phone: '',
        password: '',
        role: 'EMPLOYEE',
        customerAccessMode: 'ALL',
      });
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to add user.');
    }
  };

  const toggleActive = async (id: string, current: boolean) => {
    try {
      await updateUser({ id, body: { isActive: !current } }).unwrap();
      toast.success(`User ${current ? 'deactivated' : 'activated'}.`);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Update failed.');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.users')}
        subtitle="Manage Owner, Manager, and Employee accounts with strict backend role enforcement."
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Add Team Member
          </Button>
        }
      />

      <SubNavTabs
        items={[
          { to: '/settings', label: t('nav.settings') },
          { to: '/users', label: t('nav.users') },
          { to: '/activity-logs', label: t('nav.activityLogs') },
        ]}
      />

      {isLoading ? (
        <Skeleton className="h-56 rounded-2xl" />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Customer Scope</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-foreground">{u.fullName}</p>
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.role === 'OWNER' ? 'default' : u.role === 'MANAGER' ? 'info' : 'neutral'}>
                        <Shield className="h-3 w-3" />
                        {u.role}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {u.role === 'EMPLOYEE' ? u.customerAccessMode : 'ALL'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.isActive ? 'success' : 'danger'}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => toggleActive(u.id, u.isActive)}
                      >
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Team Member</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Email *</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Role *</Label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="EMPLOYEE">EMPLOYEE</option>
                  <option value="MANAGER">MANAGER</option>
                  <option value="OWNER">OWNER</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Temporary Password *</Label>
                <Input
                  type="password"
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                />
              </div>
            </div>
            {form.role === 'EMPLOYEE' && (
              <div className="space-y-1.5">
                <Label>Customer Access Scope</Label>
                <select
                  value={form.customerAccessMode}
                  onChange={(e) =>
                    setForm({ ...form, customerAccessMode: e.target.value as 'ALL' | 'ASSIGNED' })
                  }
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="ALL">All Business Customers</option>
                  <option value="ASSIGNED">Assigned &amp; Self-Created Only</option>
                </select>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? 'Adding...' : 'Create User'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
