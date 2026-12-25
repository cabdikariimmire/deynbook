import { useState } from 'react';
import {
  Activity,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Edit,
  KeyRound,
  Loader2,
  MessageSquareCode,
  Palette,
  Plus,
  Power,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldAlert,
  Sliders,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PaginationBar } from '@/components/shared/StatusBadge';
import { WebsiteCmsSection } from '@/components/shared/WebsiteCmsSection';
import {
  useChangePasswordMutation,
  useConnectSuperadminWhatsAppMutation,
  useCreateSuperadminTenantMutation,
  useCreateSuperadminUserMutation,
  useDeleteSuperadminTenantMutation,
  useDeleteSuperadminUserMutation,
  useDisconnectSuperadminWhatsAppMutation,
  useGetSuperadminAuditLogsQuery,
  useGetSuperadminOtpLogsQuery,
  useGetSuperadminTenantsQuery,
  useGetSuperadminUsersQuery,
  useGetSuperadminWhatsAppStatusQuery,
  useResetTenantOwnerPasswordMutation,
  useSendSuperadminWhatsAppTestMutation,
  useUpdateSuperadminTenantModulesMutation,
  useUpdateSuperadminTenantMutation,
  useUpdateSuperadminTenantPlanMutation,
  useUpdateSuperadminUserMutation,
  useUpdateTenantStatusMutation,
} from '@/services/api';

const MODULE_META: Array<{ key: string; label: string; description: string }> = [
  { key: 'dashboard', label: 'Dashboard', description: 'Financial KPIs, charts, and summaries' },
  { key: 'customers', label: 'Customers', description: 'Customer profiles, notes, and ledger' },
  { key: 'debts', label: 'Debts', description: 'Issue and track customer debts' },
  { key: 'payments', label: 'Payments', description: 'Record payments and PDF receipts' },
  { key: 'products', label: 'Products (Alaabaha)', description: 'Product catalog with units for fast debt entry' },
  { key: 'stored_goods', label: 'Stored Goods (Dhigasho)', description: 'Track customer prepaid stored items & daily withdrawals' },
  { key: 'expenses', label: 'Expenses (Kharashyada)', description: 'Record daily shop expenses (rent, utilities, salaries, stock)' },
  { key: 'transactions', label: 'Transactions', description: 'Unified chronological ledger' },
  { key: 'overdue', label: 'Overdue Debts', description: 'Overdue monitoring and alerts' },
  { key: 'reminders', label: 'Reminders', description: 'WhatsApp click-to-chat reminders' },
  { key: 'reports', label: 'Reports', description: '7-group debt aging, PDF & Excel exports' },
];

export function SuperadminPage({
  section = 'tenants',
}: {
  section?: 'tenants' | 'plans' | 'website' | 'whatsapp' | 'users' | 'audit' | 'settings';
}) {
  // ---- Tenants State ----
  const [tenantSearch, setTenantSearch] = useState('');
  const { data: tenantsRes, isLoading: loadingTenants } = useGetSuperadminTenantsQuery(
    { search: tenantSearch.trim() || undefined },
    { skip: section !== 'tenants' && section !== 'users' && section !== 'plans' }
  );
  const [createTenant, { isLoading: creatingTenant }] = useCreateSuperadminTenantMutation();
  const [updateTenant, { isLoading: updatingTenant }] = useUpdateSuperadminTenantMutation();
  const [updateModules, { isLoading: savingModules }] = useUpdateSuperadminTenantModulesMutation();
  const [updateTenantPlan, { isLoading: savingPlan }] = useUpdateSuperadminTenantPlanMutation();
  const [changeMyPassword, { isLoading: changingMyPass }] = useChangePasswordMutation();
  const [resetOwnerPass, { isLoading: resettingPass }] = useResetTenantOwnerPasswordMutation();
  const [updateTenantStatus] = useUpdateTenantStatusMutation();
  const [deleteTenant, { isLoading: deletingTenant }] = useDeleteSuperadminTenantMutation();

  const [planTarget, setPlanTarget] = useState<any>(null);
  const [planForm, setPlanForm] = useState<{
    plan: 'FREE' | 'STARTER' | 'BASIC' | 'BUSINESS' | 'PRO_PLUS' | 'PRO' | 'ENTERPRISE';
    billingCycle: 'FREE_FOREVER' | 'TRIAL_1M' | 'MONTHLY' | 'YEARLY';
    extendFromCurrent: boolean;
  }>({
    plan: 'BASIC',
    billingCycle: 'MONTHLY',
    extendFromCurrent: true,
  });

  const [myPassForm, setMyPassForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    businessName: '',
    slug: '',
    phone: '',
    address: '',
    plan: 'PRO' as 'FREE' | 'PRO' | 'ENTERPRISE',
    brandPrimaryColor: '#059669',
    brandSecondaryColor: '#0F172A',
    currency: 'USD',
    ownerName: '',
    ownerEmail: '',
    ownerPassword: '',
  });

  const [featuresTarget, setFeaturesTarget] = useState<any>(null);
  const [selectedModules, setSelectedModules] = useState<string[]>([]);

  const [editTarget, setEditTarget] = useState<any>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    slug: '',
    phone: '',
    address: '',
    plan: 'PRO' as 'FREE' | 'PRO' | 'ENTERPRISE',
    brandPrimaryColor: '#059669',
    brandSecondaryColor: '#0F172A',
  });

  const [passwordTarget, setPasswordTarget] = useState<any>(null);
  const [newOwnerPassword, setNewOwnerPassword] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  // ---- WhatsApp QR State ----
  const { data: waRes, isLoading: loadingWa } = useGetSuperadminWhatsAppStatusQuery(undefined, {
    pollingInterval: section === 'whatsapp' ? 2000 : 0,
    skip: section !== 'whatsapp',
  });
  const { data: otpLogsRes, isLoading: loadingOtpLogs } = useGetSuperadminOtpLogsQuery(undefined, {
    pollingInterval: section === 'whatsapp' ? 5000 : 0,
    skip: section !== 'whatsapp',
  });
  const [connectWa, { isLoading: connecting }] = useConnectSuperadminWhatsAppMutation();
  const [disconnectWa, { isLoading: disconnecting }] = useDisconnectSuperadminWhatsAppMutation();
  const [sendTest, { isLoading: sendingTest }] = useSendSuperadminWhatsAppTestMutation();
  const [testPhone, setTestPhone] = useState('');
  const [testMsg, setTestMsg] = useState('');

  // ---- Platform Users State ----
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userBizFilter, setUserBizFilter] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const { data: usersRes, isLoading: loadingUsers } = useGetSuperadminUsersQuery(
    {
      search: userSearch.trim() || undefined,
      role: userRoleFilter || undefined,
      businessId: userBizFilter || undefined,
      status: userStatusFilter || undefined,
    },
    { skip: section !== 'users' }
  );
  const [createPlatformUser, { isLoading: creatingUser }] = useCreateSuperadminUserMutation();
  const [updatePlatformUser, { isLoading: updatingUser }] = useUpdateSuperadminUserMutation();
  const [deletePlatformUser, { isLoading: deletingUser }] = useDeleteSuperadminUserMutation();

  const [userCreateOpen, setUserCreateOpen] = useState(false);
  const [userCreateForm, setUserCreateForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    role: 'OWNER' as 'SUPERADMIN' | 'OWNER' | 'MANAGER' | 'EMPLOYEE',
    businessId: '',
  });
  const [userEditTarget, setUserEditTarget] = useState<any>(null);
  const [userEditForm, setUserEditForm] = useState({
    fullName: '',
    phone: '',
    role: 'OWNER' as 'SUPERADMIN' | 'OWNER' | 'MANAGER' | 'EMPLOYEE',
    businessId: '',
  });
  const [userPassTarget, setUserPassTarget] = useState<any>(null);
  const [userNewPass, setUserNewPass] = useState('');
  const [userDeleteTarget, setUserDeleteTarget] = useState<any>(null);

  // ---- Platform Audit Logs State ----
  const [auditPage, setAuditPage] = useState(1);
  const { data: auditRes, isLoading: loadingAudit } = useGetSuperadminAuditLogsQuery(
    { page: auditPage, limit: 25 },
    { skip: section !== 'audit' }
  );

  // ---- Tenant Handlers ----
  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createTenant(createForm).unwrap();
      toast.success(`Business "${createForm.businessName}" created.`);
      setCreateOpen(false);
      setCreateForm({
        businessName: '',
        slug: '',
        phone: '',
        address: '',
        plan: 'PRO',
        brandPrimaryColor: '#059669',
        brandSecondaryColor: '#0F172A',
        currency: 'USD',
        ownerName: '',
        ownerEmail: '',
        ownerPassword: '',
      });
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to create business.');
    }
  };

  const openFeaturesModal = (tenant: any) => {
    setFeaturesTarget(tenant);
    setSelectedModules(tenant.enabledModules ?? MODULE_META.map((m) => m.key));
  };

  const handleSaveModules = async () => {
    if (!featuresTarget) return;
    if (selectedModules.length === 0) {
      toast.error('At least one module must remain enabled.');
      return;
    }
    try {
      await updateModules({ id: featuresTarget.id, enabledModules: selectedModules }).unwrap();
      toast.success(`Updated feature modules for ${featuresTarget.name}.`);
      setFeaturesTarget(null);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to update modules.');
    }
  };

  const openEditModal = (tenant: any) => {
    setEditTarget(tenant);
    setEditForm({
      name: tenant.name,
      slug: tenant.slug,
      phone: tenant.phone,
      address: tenant.address || '',
      plan: tenant.plan || 'PRO',
      brandPrimaryColor: tenant.brandPrimaryColor || '#059669',
      brandSecondaryColor: tenant.brandSecondaryColor || '#0F172A',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    try {
      await updateTenant({ id: editTarget.id, body: editForm }).unwrap();
      toast.success(`Updated "${editForm.name}".`);
      setEditTarget(null);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to update business.');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordTarget) return;
    try {
      const res = await resetOwnerPass({
        id: passwordTarget.id,
        newPassword: newOwnerPassword,
      }).unwrap();
      toast.success(`Password reset for ${res.data.ownerName}.`);
      setPasswordTarget(null);
      setNewOwnerPassword('');
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Password reset failed.');
    }
  };

  const handleToggleTenantStatus = async (tenant: any) => {
    const nextStatus = tenant.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await updateTenantStatus({ id: tenant.id, status: nextStatus }).unwrap();
      toast.success(`${tenant.name} is now ${nextStatus}.`);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to update status.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteTenant(deleteTarget.id).unwrap();
      toast.success(`Deleted tenant "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to delete tenant.');
    }
  };

  // ==================== SECTION: WHATSAPP QR GATEWAY ====================
  if (section === 'whatsapp') {
    const wa = waRes?.data;
    const otpLogs = otpLogsRes?.data ?? [];

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-heading text-2xl font-bold text-foreground">
              WhatsApp QR OTP Gateway
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Ku xir lambarkaaga WhatsApp adigoo isticmaalaya Link a Device QR Code. Dhammaan OTP-yada diiwaangelinta iyo password recovery halkan ayay ka baxaan.
            </p>
          </div>
          <Badge
            variant={
              wa?.status === 'CONNECTED'
                ? 'success'
                : wa?.status === 'QR_READY'
                ? 'warning'
                : wa?.status === 'CONNECTING'
                ? 'info'
                : 'danger'
            }
            className="px-3 py-1 text-xs"
          >
            {wa?.status === 'CONNECTED'
              ? 'CONNECTED & READY'
              : wa?.status === 'QR_READY'
              ? 'QR READY — SCAN NOW'
              : wa?.status ?? 'DISCONNECTED'}
          </Badge>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left: Live QR Scanner & Connected Controls */}
          <Card className="xl:col-span-7 border-t-[3px] border-t-primary">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <QrCode className="h-5 w-5 text-primary" />
                Link Superadmin WhatsApp Device
              </CardTitle>
              <CardDescription>
                Scan the QR code below with your WhatsApp mobile app to authorize live OTP dispatch.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              {loadingWa ? (
                <Skeleton className="h-72 rounded-2xl" />
              ) : wa?.status === 'CONNECTED' ? (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm shrink-0">
                        <CheckCircle2 className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="font-heading text-base font-bold text-foreground">
                          WhatsApp Active &amp; Linked
                        </p>
                        <p className="text-sm font-mono font-semibold text-emerald-700 dark:text-emerald-300 mt-0.5">
                          {wa.connectedNumber}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {wa.connectedName} • Linked{' '}
                          {wa.connectedAt ? new Date(wa.connectedAt).toLocaleString() : 'just now'}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={async () => {
                        await disconnectWa().unwrap();
                        toast.success('WhatsApp session unlinked.');
                      }}
                      disabled={disconnecting}
                    >
                      <Power className="h-4 w-4" />
                      Unlink Device
                    </Button>
                  </div>

                  {/* Send Test WhatsApp Message */}
                  <div className="rounded-2xl border border-border bg-secondary/30 p-5 space-y-3">
                    <div>
                      <p className="font-heading text-sm font-semibold text-foreground">
                        Test Live WhatsApp Delivery
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Send a real WhatsApp test message from your linked number to verify delivery.
                      </p>
                    </div>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!testPhone.trim()) return;
                        try {
                          const res = await sendTest({
                            phone: testPhone.trim(),
                            message: testMsg.trim() || undefined,
                          }).unwrap();
                          toast.success(`WhatsApp message sent to ${res.data.phone}.`);
                          setTestPhone('');
                          setTestMsg('');
                        } catch (err: any) {
                          toast.error(err?.data?.error?.message || 'Failed to send test message.');
                        }
                      }}
                      className="space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Input
                          placeholder="Recipient phone (+252 61 500 1234)"
                          value={testPhone}
                          onChange={(e) => setTestPhone(e.target.value)}
                          className="bg-card tabular-nums"
                          required
                        />
                        <Input
                          placeholder="Optional custom message..."
                          value={testMsg}
                          onChange={(e) => setTestMsg(e.target.value)}
                          className="bg-card"
                        />
                      </div>
                      <Button type="submit" size="sm" disabled={sendingTest || !testPhone.trim()}>
                        <Send className="h-4 w-4" />
                        {sendingTest ? 'Sending...' : 'Send Test WhatsApp Message'}
                      </Button>
                    </form>
                  </div>
                </div>
              ) : wa?.status === 'QR_READY' && wa?.qrDataUrl ? (
                <div className="flex flex-col md:flex-row items-center gap-6 rounded-2xl border border-border bg-secondary/30 p-6">
                  <div className="rounded-2xl bg-white p-4 shadow-md border border-slate-200 shrink-0">
                    <img
                      src={wa.qrDataUrl}
                      alt="WhatsApp Link Device QR Code"
                      className="h-60 w-60 object-contain"
                    />
                  </div>
                  <div className="space-y-4">
                    <div>
                      <p className="font-heading font-bold text-base text-foreground flex items-center gap-2">
                        <Smartphone className="h-4 w-4 text-primary" />
                        Scan with Your WhatsApp Phone
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        QR refreshes automatically while waiting for scan.
                      </p>
                    </div>
                    <ol className="space-y-2 text-xs text-muted-foreground">
                      <li className="flex items-start gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-[11px]">
                          1
                        </span>
                        <span>
                          Open <strong className="text-foreground">WhatsApp</strong> on your phone.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-[11px]">
                          2
                        </span>
                        <span>
                          Tap <strong className="text-foreground">Settings / Menu</strong> →{' '}
                          <strong className="text-foreground">Linked Devices</strong> →{' '}
                          <strong className="text-foreground">Link a Device</strong>.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-[11px]">
                          3
                        </span>
                        <span>Point your phone camera at this QR code to link instantly.</span>
                      </li>
                    </ol>
                    <Button variant="outline" size="sm" onClick={() => disconnectWa()}>
                      Reset / Cancel QR
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-secondary/20 px-6 py-12 text-center space-y-4">
                  {wa?.status === 'CONNECTING' ? (
                    <>
                      <Loader2 className="h-9 w-9 animate-spin text-primary" />
                      <div>
                        <p className="font-heading font-semibold text-foreground">
                          Connecting to WhatsApp Web...
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Your scannable QR code will appear in 1–3 seconds.
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
                        <WifiOff className="h-7 w-7" />
                      </div>
                      <div>
                        <p className="font-heading text-base font-bold text-foreground">
                          No WhatsApp Device Linked Yet
                        </p>
                        <p className="text-xs text-muted-foreground mt-1 max-w-md">
                          Click below to generate a live WhatsApp QR code. Once linked, all user registration &amp; password-recovery OTP codes will be delivered directly from your WhatsApp number.
                        </p>
                      </div>
                      {wa?.lastError && (
                        <p className="text-xs text-destructive flex items-center gap-1.5 bg-red-50 dark:bg-red-950/30 px-3 py-1.5 rounded-lg">
                          <ShieldAlert className="h-4 w-4 shrink-0" />
                          {wa.lastError}
                        </p>
                      )}
                      <Button
                        size="lg"
                        onClick={async () => {
                          try {
                            await connectWa().unwrap();
                            toast.info('Generating WhatsApp QR code...');
                          } catch (err: any) {
                            toast.error(err?.data?.error?.message || 'Failed to start session.');
                          }
                        }}
                        disabled={connecting}
                      >
                        <RefreshCw className="h-4 w-4" />
                        {connecting ? 'Generating QR...' : 'Generate WhatsApp QR Code'}
                      </Button>
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Right: Live OTP Dispatch Feed */}
          <Card className="xl:col-span-5 flex flex-col">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <MessageSquareCode className="h-5 w-5 text-primary" />
                Live OTP Dispatch Log
              </CardTitle>
              <CardDescription>
                Real-time history of 6-digit OTPs sent via your linked WhatsApp number.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 p-0">
              {loadingOtpLogs ? (
                <div className="p-5 space-y-2.5">
                  <Skeleton className="h-12 rounded-xl" />
                  <Skeleton className="h-12 rounded-xl" />
                </div>
              ) : otpLogs.length === 0 ? (
                <div className="px-6 py-12 text-center text-xs text-muted-foreground">
                  <Clock className="h-7 w-7 mx-auto mb-2 opacity-50" />
                  No OTPs dispatched yet. When a user registers or uses Forgot Password, each OTP event appears here live.
                </div>
              ) : (
                <div className="divide-y divide-border max-h-[420px] overflow-y-auto">
                  {otpLogs.map((log: any) => (
                    <div
                      key={log.id}
                      className="px-5 py-3 flex items-center justify-between gap-3 text-xs hover:bg-accent/40"
                    >
                      <div>
                        <p className="font-mono font-semibold text-foreground">{log.phone}</p>
                        <p className="text-muted-foreground mt-0.5">
                          {log.purpose === 'REGISTER' ? 'New Business Signup' : 'Forgot Password Recovery'} •{' '}
                          {new Date(log.createdAt).toLocaleTimeString()}
                        </p>
                      </div>
                      <Badge
                        variant={
                          log.status === 'VERIFIED'
                            ? 'success'
                            : log.status === 'PENDING'
                            ? 'warning'
                            : 'neutral'
                        }
                      >
                        {log.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // ==================== SECTION: PLATFORM USERS ====================
  if (section === 'users') {
    const usersPayload = usersRes?.data;
    const usersList = usersPayload?.users ?? [];
    const stats = usersPayload?.stats ?? { total: 0, superadmins: 0, owners: 0, staff: 0, active: 0 };
    const allTenants = tenantsRes?.data?.tenants ?? [];

    return (
      <div className="space-y-6">
        {/* 4 User KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Card className="p-5 border-t-[3px] border-t-primary flex items-center gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary shrink-0">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="font-heading text-2xl font-bold tabular-nums text-foreground">{stats.total}</p>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Total Users
              </p>
            </div>
          </Card>

          <Card className="p-5 border-t-[3px] border-t-blue-500 flex items-center gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 shrink-0">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="font-heading text-2xl font-bold tabular-nums text-foreground">{stats.owners}</p>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Business Owners
              </p>
            </div>
          </Card>

          <Card className="p-5 border-t-[3px] border-t-amber-500 flex items-center gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 shrink-0">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <p className="font-heading text-2xl font-bold tabular-nums text-foreground">{stats.staff}</p>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Managers &amp; Staff
              </p>
            </div>
          </Card>

          <Card className="p-5 border-t-[3px] border-t-emerald-500 flex items-center gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="font-heading text-2xl font-bold tabular-nums text-foreground">{stats.active}</p>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Active Accounts
              </p>
            </div>
          </Card>
        </div>

        {/* Users Directory Card */}
        <Card className="overflow-hidden">
          <div className="p-5 border-b border-border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h2 className="font-heading text-lg font-bold text-foreground">
                Platform Users Management
              </h2>
              <p className="text-xs text-muted-foreground">
                Create, edit, reset passwords, assign roles, or suspend accounts across all tenants.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setUserCreateForm({
                  fullName: '',
                  phone: '',
                  email: '',
                  password: '',
                  role: 'OWNER',
                  businessId: allTenants[0]?.id ?? '',
                });
                setUserCreateOpen(true);
              }}
            >
              <UserPlus className="h-4 w-4" />
              Create User
            </Button>
          </div>

          {/* Filter Strip */}
          <div className="p-4 border-b border-border bg-secondary/20 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9 h-9 bg-card"
                placeholder="Search name, phone, or email..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>

            <select
              value={userBizFilter}
              onChange={(e) => setUserBizFilter(e.target.value)}
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm"
            >
              <option value="">All Businesses</option>
              {allTenants.map((b: any) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm"
            >
              <option value="">All Roles</option>
              <option value="SUPERADMIN">SUPERADMIN</option>
              <option value="OWNER">OWNER</option>
              <option value="MANAGER">MANAGER</option>
              <option value="EMPLOYEE">EMPLOYEE</option>
            </select>

            <select
              value={userStatusFilter}
              onChange={(e) => setUserStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active Only</option>
              <option value="INACTIVE">Inactive Only</option>
            </select>
          </div>

          {loadingUsers ? (
            <div className="p-5 space-y-3">
              <Skeleton className="h-14 rounded-xl" />
              <Skeleton className="h-14 rounded-xl" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-secondary/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Business</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Last Login</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {usersList.map((u: any) => (
                    <tr key={u.id} className="hover:bg-accent/40 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary font-heading text-xs font-bold">
                            {u.fullName
                              .split(' ')
                              .map((p: string) => p[0])
                              .join('')
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground whitespace-nowrap">{u.fullName}</p>
                            <p className="text-xs text-muted-foreground whitespace-nowrap">
                              {u.phone || u.email}
                              {u.phoneVerified && (
                                <span className="ml-1.5 text-emerald-600 font-medium">• OTP Verified</span>
                              )}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-foreground whitespace-nowrap">
                        {u.businessName}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant={
                            u.role === 'SUPERADMIN'
                              ? 'default'
                              : u.role === 'OWNER'
                              ? 'info'
                              : u.role === 'MANAGER'
                              ? 'warning'
                              : 'neutral'
                          }
                        >
                          {u.role}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={u.isActive ? 'success' : 'danger'}>
                          {u.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground whitespace-nowrap">
                        {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString() : 'Never'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-2.5 text-xs"
                            onClick={() => {
                              setUserEditTarget(u);
                              setUserEditForm({
                                fullName: u.fullName,
                                phone: u.phone || '',
                                role: u.role,
                                businessId: u.businessId,
                              });
                            }}
                          >
                            <Edit className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-2.5 text-xs"
                            onClick={() => {
                              setUserPassTarget(u);
                              setUserNewPass('');
                            }}
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Password
                          </Button>
                          {u.role !== 'SUPERADMIN' && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 px-2.5 text-xs text-amber-700 border-amber-200 hover:bg-amber-50 dark:text-amber-300 dark:border-amber-900"
                                onClick={async () => {
                                  try {
                                    await updatePlatformUser({
                                      id: u.id,
                                      body: { isActive: !u.isActive },
                                    }).unwrap();
                                    toast.success(`User ${u.isActive ? 'deactivated' : 'activated'}.`);
                                  } catch (err: any) {
                                    toast.error(err?.data?.error?.message || 'Update failed.');
                                  }
                                }}
                              >
                                <Power className="h-3.5 w-3.5" />
                                {u.isActive ? 'Disable' : 'Enable'}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 px-2.5 text-xs text-destructive border-red-200 hover:bg-red-50 dark:border-red-900"
                                onClick={() => setUserDeleteTarget(u)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Modal: Create Platform User */}
        <Dialog open={userCreateOpen} onOpenChange={setUserCreateOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Create Platform User</DialogTitle>
              <DialogDescription>
                Add a new user to any tenant business or create a platform Superadmin.
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await createPlatformUser(userCreateForm).unwrap();
                  toast.success(`User "${userCreateForm.fullName}" created.`);
                  setUserCreateOpen(false);
                } catch (err: any) {
                  toast.error(err?.data?.error?.message || 'Failed to create user.');
                }
              }}
              className="space-y-3.5"
            >
              <div className="space-y-1">
                <Label>Full Name *</Label>
                <Input
                  value={userCreateForm.fullName}
                  onChange={(e) => setUserCreateForm({ ...userCreateForm, fullName: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Phone Number *</Label>
                  <Input
                    placeholder="+252 61 500 0000"
                    value={userCreateForm.phone}
                    onChange={(e) => setUserCreateForm({ ...userCreateForm, phone: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Email (optional)</Label>
                  <Input
                    type="email"
                    value={userCreateForm.email}
                    onChange={(e) => setUserCreateForm({ ...userCreateForm, email: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Role *</Label>
                  <select
                    value={userCreateForm.role}
                    onChange={(e) => setUserCreateForm({ ...userCreateForm, role: e.target.value as any })}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="OWNER">OWNER</option>
                    <option value="MANAGER">MANAGER</option>
                    <option value="EMPLOYEE">EMPLOYEE</option>
                    <option value="SUPERADMIN">SUPERADMIN</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Business *</Label>
                  <select
                    value={userCreateForm.businessId}
                    onChange={(e) => setUserCreateForm({ ...userCreateForm, businessId: e.target.value })}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    required
                  >
                    <option value="">Select business...</option>
                    {allTenants.map((b: any) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <Label>Password (min 8 chars) *</Label>
                <Input
                  type="password"
                  minLength={8}
                  value={userCreateForm.password}
                  onChange={(e) => setUserCreateForm({ ...userCreateForm, password: e.target.value })}
                  required
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setUserCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={creatingUser}>
                  {creatingUser ? 'Creating...' : 'Create User'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Modal: Edit Platform User */}
        <Dialog open={Boolean(userEditTarget)} onOpenChange={(v) => !v && setUserEditTarget(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Edit User — {userEditTarget?.fullName}</DialogTitle>
            </DialogHeader>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!userEditTarget) return;
                try {
                  await updatePlatformUser({
                    id: userEditTarget.id,
                    body: userEditForm,
                  }).unwrap();
                  toast.success('User updated.');
                  setUserEditTarget(null);
                } catch (err: any) {
                  toast.error(err?.data?.error?.message || 'Update failed.');
                }
              }}
              className="space-y-3.5"
            >
              <div className="space-y-1">
                <Label>Full Name</Label>
                <Input
                  value={userEditForm.fullName}
                  onChange={(e) => setUserEditForm({ ...userEditForm, fullName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input
                  value={userEditForm.phone}
                  onChange={(e) => setUserEditForm({ ...userEditForm, phone: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Role</Label>
                  <select
                    value={userEditForm.role}
                    onChange={(e) => setUserEditForm({ ...userEditForm, role: e.target.value as any })}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    <option value="OWNER">OWNER</option>
                    <option value="MANAGER">MANAGER</option>
                    <option value="EMPLOYEE">EMPLOYEE</option>
                    <option value="SUPERADMIN">SUPERADMIN</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Business</Label>
                  <select
                    value={userEditForm.businessId}
                    onChange={(e) => setUserEditForm({ ...userEditForm, businessId: e.target.value })}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                  >
                    {allTenants.map((b: any) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setUserEditTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={updatingUser}>
                  {updatingUser ? 'Saving...' : 'Save Changes'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Modal: Reset User Password */}
        <Dialog open={Boolean(userPassTarget)} onOpenChange={(v) => !v && setUserPassTarget(null)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Reset Password — {userPassTarget?.fullName}</DialogTitle>
              <DialogDescription>Existing sessions for this user will be revoked.</DialogDescription>
            </DialogHeader>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!userPassTarget) return;
                try {
                  await updatePlatformUser({
                    id: userPassTarget.id,
                    body: { password: userNewPass },
                  }).unwrap();
                  toast.success(`Password updated for ${userPassTarget.fullName}.`);
                  setUserPassTarget(null);
                } catch (err: any) {
                  toast.error(err?.data?.error?.message || 'Reset failed.');
                }
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <Label>New Password (min 8 chars)</Label>
                <Input
                  type="password"
                  minLength={8}
                  value={userNewPass}
                  onChange={(e) => setUserNewPass(e.target.value)}
                  required
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setUserPassTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={updatingUser}>
                  {updatingUser ? 'Updating...' : 'Set New Password'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          open={Boolean(userDeleteTarget)}
          onOpenChange={(v) => !v && setUserDeleteTarget(null)}
          title={`Delete user "${userDeleteTarget?.fullName}"?`}
          description="This permanently deletes this user account and revokes all active sessions."
          confirmLabel="Delete User"
          destructive
          loading={deletingUser}
          onConfirm={async () => {
            if (!userDeleteTarget) return;
            try {
              await deletePlatformUser(userDeleteTarget.id).unwrap();
              toast.success('User deleted.');
              setUserDeleteTarget(null);
            } catch (err: any) {
              toast.error(err?.data?.error?.message || 'Delete failed.');
            }
          }}
        />
      </div>
    );
  }

  // ==================== SECTION: PLATFORM AUDIT LOGS ====================
  if (section === 'audit') {
    const logs = auditRes?.data ?? [];
    const meta = auditRes?.meta;
    return (
      <div className="space-y-5">
        <div>
          <h2 className="font-heading text-2xl font-bold text-foreground">Platform Audit Logs</h2>
          <p className="text-sm text-muted-foreground">
            Cross-tenant administrative and financial activity audit trail.
          </p>
        </div>

        {loadingAudit ? (
          <Skeleton className="h-64 rounded-2xl" />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-secondary/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Tenant</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {logs.map((l: any) => (
                    <tr key={l.id} className="hover:bg-accent/40">
                      <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground whitespace-nowrap">
                        {new Date(l.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">
                        {l.businessName}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        {l.actorName} ({l.actorRole})
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="neutral">
                          <Activity className="h-3 w-3" />
                          {l.action}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{l.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {meta && (
              <PaginationBar
                page={meta.page}
                totalPages={meta.totalPages}
                total={meta.total}
                onPageChange={setAuditPage}
              />
            )}
          </Card>
        )}
      </div>
    );
  }

  // ==================== SECTION: WEBSITE CMS ====================
  if (section === 'website') {
    return <WebsiteCmsSection />;
  }

  // ==================== SECTION: PLANS & BILLING ====================
  if (section === 'plans') {
    const tenants = tenantsRes?.data?.tenants ?? [];
    const freeForeverCount = tenants.filter((t: any) => t.billingCycle === 'FREE_FOREVER').length;
    const expiredCount = tenants.filter((t: any) => t.isSubscriptionExpired).length;
    const activeSubCount = tenants.length - expiredCount;

    const assignQuickPlan = async (
      t: any,
      plan: 'FREE' | 'STARTER' | 'BASIC' | 'BUSINESS' | 'PRO_PLUS' | 'PRO' | 'ENTERPRISE',
      billingCycle: 'FREE_FOREVER' | 'TRIAL_1M' | 'MONTHLY' | 'YEARLY'
    ) => {
      try {
        await updateTenantPlan({
          id: t.id,
          plan,
          billingCycle,
          extendFromCurrent: billingCycle === 'MONTHLY' || billingCycle === 'YEARLY',
        }).unwrap();
        toast.success(`Plan updated for ${t.name}: ${plan} (${billingCycle.replace('_', ' ')})`);
      } catch (err: any) {
        toast.error(err?.data?.error?.message || 'Failed to update plan.');
      }
    };

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-5 border-t-[3px] border-t-emerald-500">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Free Forever (Bilaash Abad)
            </p>
            <p className="mt-1 font-heading text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {freeForeverCount}
            </p>
          </Card>
          <Card className="p-5 border-t-[3px] border-t-blue-500">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Active Subscriptions
            </p>
            <p className="mt-1 font-heading text-2xl font-bold tabular-nums text-foreground">
              {activeSubCount}
            </p>
          </Card>
          <Card className="p-5 border-t-[3px] border-t-red-500">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Expired Shops
            </p>
            <p className="mt-1 font-heading text-2xl font-bold tabular-nums text-destructive">
              {expiredCount}
            </p>
          </Card>
        </div>

        <Card className="overflow-hidden">
          <div className="p-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-lg font-bold text-foreground">
                Plans &amp; Subscriptions
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Assign Free Forever, 1-Month Free Trial, Monthly (+30d), or Yearly (+365d) plans to any shop.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9 h-9"
                placeholder="Search shop..."
                value={tenantSearch}
                onChange={(e) => setTenantSearch(e.target.value)}
              />
            </div>
          </div>

          {loadingTenants ? (
            <div className="p-5 space-y-3">
              <Skeleton className="h-14 rounded-xl" />
              <Skeleton className="h-14 rounded-xl" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-secondary/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Shop</th>
                    <th className="px-4 py-3">Current Plan</th>
                    <th className="px-4 py-3">Billing &amp; Expiry</th>
                    <th className="px-4 py-3 text-right">Quick Assign</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {tenants.map((t: any) => (
                    <tr key={t.id} className="hover:bg-accent/40">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-foreground">{t.name}</p>
                        <p className="text-xs text-muted-foreground">{t.phone}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={t.plan === 'ENTERPRISE' ? 'info' : t.plan === 'PRO' ? 'success' : 'neutral'}>
                          {t.plan}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {t.billingCycle === 'FREE_FOREVER' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                            Free Forever (Never Expires)
                          </span>
                        ) : t.isSubscriptionExpired ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 dark:bg-red-950/60 px-2.5 py-0.5 font-semibold text-destructive">
                            Expired ({t.subscriptionExpiresAt?.slice(0, 10)})
                          </span>
                        ) : t.subscriptionExpiresAt ? (
                          <div>
                            <p className="font-semibold text-foreground">
                              {t.billingCycle === 'YEARLY'
                                ? 'Yearly'
                                : t.billingCycle === 'MONTHLY'
                                ? 'Monthly'
                                : '1-Month Trial'}{' '}
                              • {t.daysRemaining}d left
                            </p>
                            <p className="text-muted-foreground">
                              Expires {t.subscriptionExpiresAt.slice(0, 10)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">No expiry set</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-2 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            disabled={savingPlan}
                            onClick={() => assignQuickPlan(t, 'FREE', 'FREE_FOREVER')}
                          >
                            Free Forever
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-2 text-xs"
                            disabled={savingPlan}
                            onClick={() => assignQuickPlan(t, 'STARTER', 'MONTHLY')}
                          >
                            $3 Starter
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-2 text-xs border-blue-200 text-blue-700 hover:bg-blue-50"
                            disabled={savingPlan}
                            onClick={() => assignQuickPlan(t, 'BASIC', 'MONTHLY')}
                          >
                            $5 Basic
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-2 text-xs border-primary/40 text-primary hover:bg-primary/10"
                            disabled={savingPlan}
                            onClick={() => assignQuickPlan(t, 'BUSINESS', 'MONTHLY')}
                          >
                            $6 Business
                          </Button>
                          <Button
                            size="sm"
                            className="h-8 px-2 text-xs"
                            disabled={savingPlan}
                            onClick={() => assignQuickPlan(t, 'PRO_PLUS', 'YEARLY')}
                          >
                            $7.50 Pro+ (1Y)
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    );
  }

  // ==================== SECTION: SUPERADMIN SETTINGS ====================
  if (section === 'settings') {
    const handleChangeMyPassword = async (e: React.FormEvent) => {
      e.preventDefault();
      if (myPassForm.newPassword.length < 8) {
        toast.error('New password must be at least 8 characters.');
        return;
      }
      if (myPassForm.newPassword !== myPassForm.confirmPassword) {
        toast.error('New password and confirmation do not match.');
        return;
      }
      try {
        await changeMyPassword({
          currentPassword: myPassForm.currentPassword,
          newPassword: myPassForm.newPassword,
        }).unwrap();
        toast.success('Superadmin password updated successfully!');
        setMyPassForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      } catch (err: any) {
        toast.error(err?.data?.error?.message || 'Current password is incorrect.');
      }
    };

    return (
      <div className="max-w-lg space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <KeyRound className="h-5 w-5 text-primary" />
              Change Superadmin Password
            </CardTitle>
            <CardDescription>
              First enter your current password, then choose your new Superadmin password.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangeMyPassword} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="sa-curr-pass">Current Password (Kii Hore) *</Label>
                <Input
                  id="sa-curr-pass"
                  type="password"
                  placeholder="Enter current password"
                  value={myPassForm.currentPassword}
                  onChange={(e) =>
                    setMyPassForm({ ...myPassForm, currentPassword: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sa-new-pass">New Password (Cusub — min 8 chars) *</Label>
                <Input
                  id="sa-new-pass"
                  type="password"
                  minLength={8}
                  placeholder="Enter new password"
                  value={myPassForm.newPassword}
                  onChange={(e) => setMyPassForm({ ...myPassForm, newPassword: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sa-confirm-pass">Confirm New Password *</Label>
                <Input
                  id="sa-confirm-pass"
                  type="password"
                  minLength={8}
                  placeholder="Re-enter new password"
                  value={myPassForm.confirmPassword}
                  onChange={(e) =>
                    setMyPassForm({ ...myPassForm, confirmPassword: e.target.value })
                  }
                  required
                />
              </div>
              <Button type="submit" disabled={changingMyPass} className="w-full">
                {changingMyPass ? 'Updating Password...' : 'Update Superadmin Password'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ==================== SECTION: TENANTS & BUSINESSES (DEFAULT) ====================
  const tenantsData = tenantsRes?.data;
  const tenants = tenantsData?.tenants ?? [];

  return (
    <div className="space-y-6">
      {/* 4 Platform KPI Cards with Top Accent Strips */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-5 border-t-[3px] border-t-primary flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary shrink-0">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <p className="font-heading text-2xl font-bold tabular-nums text-foreground">
              {tenantsData?.totalTenants ?? 0}
            </p>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Total Businesses
            </p>
          </div>
        </Card>

        <Card className="p-5 border-t-[3px] border-t-emerald-500 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 shrink-0">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="font-heading text-2xl font-bold tabular-nums text-foreground">
              {tenantsData?.activeTenants ?? 0}
            </p>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Active Tenants
            </p>
          </div>
        </Card>

        <Card className="p-5 border-t-[3px] border-t-red-500 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400 shrink-0">
            <XCircle className="h-5 w-5" />
          </div>
          <div>
            <p className="font-heading text-2xl font-bold tabular-nums text-foreground">
              {tenantsData?.suspendedTenants ?? 0}
            </p>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Suspended Tenants
            </p>
          </div>
        </Card>

        <Card className="p-5 border-t-[3px] border-t-amber-500 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 shrink-0">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="font-heading text-2xl font-bold tabular-nums text-foreground">
              {tenantsData?.totalUsers ?? 0}
            </p>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              All Platform Users
            </p>
          </div>
        </Card>
      </div>

      {/* Businesses Directory Card */}
      <Card className="overflow-hidden">
        <div className="p-5 border-b border-border flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold text-foreground">
              Businesses &amp; Tenants
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Manage plans, enabled modules, branding, owner passwords, JSON backups, and suspension.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9 h-9"
                placeholder="Search business, slug, phone..."
                value={tenantSearch}
                onChange={(e) => setTenantSearch(e.target.value)}
              />
            </div>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              New Business
            </Button>
          </div>
        </div>

        {loadingTenants ? (
          <div className="p-5 space-y-3">
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Business &amp; Slug</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Plan</th>
                  <th className="px-3 py-3">Colors</th>
                  <th className="px-3 py-3">Stats</th>
                  <th className="px-3 py-3">Modules</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tenants.map((t: any) => (
                  <tr key={t.id} className="hover:bg-accent/40 transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-heading font-bold text-white text-sm shadow-sm"
                          style={{ backgroundColor: t.brandPrimaryColor || '#059669' }}
                        >
                          {t.name.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground whitespace-nowrap">{t.name}</p>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5 whitespace-nowrap">
                            <span className="font-mono bg-secondary px-1.5 py-0.5 rounded text-[11px]">
                              /{t.slug}
                            </span>
                            <span className="tabular-nums">{t.phone}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <Badge variant={t.status === 'ACTIVE' ? 'success' : 'danger'}>
                        {t.status}
                      </Badge>
                    </td>

                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <Badge
                        variant={
                          t.plan === 'ENTERPRISE' ? 'info' : t.plan === 'PRO' ? 'default' : 'neutral'
                        }
                      >
                        {t.plan}
                      </Badge>
                    </td>

                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-4 w-4 rounded-md border border-border shadow-xs"
                          style={{ backgroundColor: t.brandPrimaryColor }}
                          title={t.brandPrimaryColor}
                        />
                        <span
                          className="h-4 w-4 rounded-md border border-border shadow-xs"
                          style={{ backgroundColor: t.brandSecondaryColor }}
                          title={t.brandSecondaryColor}
                        />
                      </div>
                    </td>

                    <td className="px-3 py-3.5 text-xs tabular-nums text-muted-foreground whitespace-nowrap">
                      <p>
                        <strong className="text-foreground">{t.customerCount}</strong> Customers
                      </p>
                      <p>
                        <strong className="text-foreground">{t.staffCount}</strong> Staff
                      </p>
                    </td>

                    <td className="px-3 py-3.5 text-xs tabular-nums whitespace-nowrap">
                      <strong className="text-foreground">{t.enabledModules.length}</strong> /{' '}
                      {t.totalModules}
                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5 flex-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-2.5 text-xs border-blue-200 bg-blue-50/50 text-blue-700 hover:bg-blue-100/70 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-300"
                          onClick={() => {
                            setPlanTarget(t);
                            setPlanForm({
                              plan: t.plan || 'PRO',
                              billingCycle: t.billingCycle || 'MONTHLY',
                              extendFromCurrent: true,
                            });
                          }}
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          Plan
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-2.5 text-xs border-emerald-200 bg-emerald-50/50 text-emerald-700 hover:bg-emerald-100/70 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"
                          onClick={() => openFeaturesModal(t)}
                        >
                          <Sliders className="h-3.5 w-3.5" />
                          Features
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-2.5 text-xs"
                          onClick={() => openEditModal(t)}
                        >
                          <Palette className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-2.5 text-xs"
                          onClick={() => {
                            setPasswordTarget(t);
                            setNewOwnerPassword('');
                          }}
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Password
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-2.5 text-xs border-amber-200 bg-amber-50/60 text-amber-700 hover:bg-amber-100/70 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300"
                          onClick={() => handleToggleTenantStatus(t)}
                        >
                          <Power className="h-3.5 w-3.5" />
                          {t.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </Button>
                        <Button size="sm" variant="outline" className="h-8 px-2.5 text-xs" asChild>
                          <a href={`/api/v1/superadmin/tenants/${t.id}/backup.json`} download>
                            <Download className="h-3.5 w-3.5" />
                            Backup
                          </a>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-2.5 text-xs border-red-200 bg-red-50/60 text-destructive hover:bg-red-100/70 dark:border-red-900 dark:bg-red-950/30"
                          onClick={() => setDeleteTarget(t)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Modal: + New Business */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create New Tenant Business</DialogTitle>
            <DialogDescription>
              Provision a new isolated DeynBook business workspace and Owner account.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateTenant} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Business Name *</Label>
                <Input
                  value={createForm.businessName}
                  onChange={(e) => setCreateForm({ ...createForm, businessName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Slug (optional)</Label>
                <Input
                  placeholder="auto-generated"
                  value={createForm.slug}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                    })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Business / Owner Phone *</Label>
                <Input
                  placeholder="+252 61 500 0000"
                  value={createForm.phone}
                  onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Plan</Label>
                <select
                  value={createForm.plan}
                  onChange={(e) => setCreateForm({ ...createForm, plan: e.target.value as any })}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="FREE">FREE</option>
                  <option value="PRO">PRO</option>
                  <option value="ENTERPRISE">ENTERPRISE</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Currency</Label>
                <select
                  value={createForm.currency}
                  onChange={(e) => setCreateForm({ ...createForm, currency: e.target.value })}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="USD">USD</option>
                  <option value="SOS">SOS</option>
                  <option value="KES">KES</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Primary Color</Label>
                <Input
                  type="color"
                  value={createForm.brandPrimaryColor}
                  onChange={(e) => setCreateForm({ ...createForm, brandPrimaryColor: e.target.value })}
                  className="h-10 p-1"
                />
              </div>
              <div className="space-y-1">
                <Label>Secondary Color</Label>
                <Input
                  type="color"
                  value={createForm.brandSecondaryColor}
                  onChange={(e) => setCreateForm({ ...createForm, brandSecondaryColor: e.target.value })}
                  className="h-10 p-1"
                />
              </div>
            </div>

            <div className="border-t border-border pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Owner Full Name *</Label>
                <Input
                  value={createForm.ownerName}
                  onChange={(e) => setCreateForm({ ...createForm, ownerName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Owner Password *</Label>
                <Input
                  type="password"
                  minLength={8}
                  value={createForm.ownerPassword}
                  onChange={(e) => setCreateForm({ ...createForm, ownerPassword: e.target.value })}
                  required
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creatingTenant}>
                {creatingTenant ? 'Creating...' : 'Create Business'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Assign Plan & Subscription */}
      <Dialog open={Boolean(planTarget)} onOpenChange={(v) => !v && setPlanTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Plan — {planTarget?.name}</DialogTitle>
            <DialogDescription>
              Choose the plan tier and billing duration. Free Forever never expires.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!planTarget) return;
              try {
                await updateTenantPlan({
                  id: planTarget.id,
                  plan: planForm.plan,
                  billingCycle: planForm.billingCycle,
                  extendFromCurrent: planForm.extendFromCurrent,
                }).unwrap();
                toast.success(`Plan updated for ${planTarget.name}.`);
                setPlanTarget(null);
              } catch (err: any) {
                toast.error(err?.data?.error?.message || 'Failed to assign plan.');
              }
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Plan Tier &amp; Limits</Label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['FREE', 'Free / Trial', '200 cust • 2 users'],
                    ['STARTER', 'Starter ($3/mo)', '200 cust • 1 user'],
                    ['BASIC', 'Basic ($5/mo)', '1,000 cust • 2 users'],
                    ['BUSINESS', 'Business ($6/mo)', '3,000 cust • 5 users'],
                    ['PRO_PLUS', 'Pro Plus ($7.50/mo)', 'Unlimited • 10 users'],
                  ] as const
                ).map(([p, title, sub]) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPlanForm({ ...planForm, plan: p })}
                    className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                      planForm.plan === p
                        ? 'border-primary bg-primary text-white'
                        : 'border-border bg-secondary/50 text-foreground hover:bg-accent'
                    }`}
                  >
                    <p className="text-xs font-bold">{title}</p>
                    <p
                      className={`text-[10px] ${
                        planForm.plan === p ? 'text-emerald-100' : 'text-muted-foreground'
                      }`}
                    >
                      {sub}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Duration / Billing Cycle</Label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['FREE_FOREVER', 'Free Forever (Abad)'],
                    ['TRIAL_1M', '1-Month Free Trial'],
                    ['MONTHLY', 'Monthly (+30 Days)'],
                    ['YEARLY', 'Yearly (+1 Year)'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setPlanForm({ ...planForm, billingCycle: val })}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold text-left transition-colors ${
                      planForm.billingCycle === val
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-card text-foreground hover:bg-accent/50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPlanTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingPlan}>
                {savingPlan ? 'Saving...' : 'Save Plan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Features / Enabled Modules */}
      <Dialog open={Boolean(featuresTarget)} onOpenChange={(v) => !v && setFeaturesTarget(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Enabled Modules — {featuresTarget?.name}</DialogTitle>
            <DialogDescription>
              Toggle which DeynBook modules are visible and active for this tenant.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 py-2">
            {MODULE_META.map((m) => {
              const checked = selectedModules.includes(m.key);
              return (
                <label
                  key={m.key}
                  className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-colors ${
                    checked
                      ? 'border-primary/40 bg-primary/5'
                      : 'border-border hover:bg-accent/50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedModules((prev) => [...prev, m.key]);
                      } else {
                        setSelectedModules((prev) => prev.filter((k) => k !== m.key));
                      }
                    }}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-border text-primary"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground">{m.label}</p>
                    <p className="text-[11px] text-muted-foreground leading-snug">{m.description}</p>
                  </div>
                </label>
              );
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFeaturesTarget(null)}>
              Cancel
            </Button>
            <Button onClick={handleSaveModules} disabled={savingModules}>
              {savingModules ? 'Saving...' : `Save (${selectedModules.length} / ${MODULE_META.length})`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal: Edit Business */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(v) => !v && setEditTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Tenant Business</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-3.5">
            <div className="space-y-1">
              <Label>Business Name</Label>
              <Input
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Slug</Label>
                <Input
                  value={editForm.slug}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                    })
                  }
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Plan</Label>
                <select
                  value={editForm.plan}
                  onChange={(e) => setEditForm({ ...editForm, plan: e.target.value as any })}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="FREE">FREE</option>
                  <option value="PRO">PRO</option>
                  <option value="ENTERPRISE">ENTERPRISE</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Phone</Label>
              <Input
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Primary Color</Label>
                <Input
                  type="color"
                  value={editForm.brandPrimaryColor}
                  onChange={(e) => setEditForm({ ...editForm, brandPrimaryColor: e.target.value })}
                  className="h-10 p-1"
                />
              </div>
              <div className="space-y-1">
                <Label>Secondary Color</Label>
                <Input
                  type="color"
                  value={editForm.brandSecondaryColor}
                  onChange={(e) => setEditForm({ ...editForm, brandSecondaryColor: e.target.value })}
                  className="h-10 p-1"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updatingTenant}>
                {updatingTenant ? 'Saving...' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Reset Owner Password */}
      <Dialog open={Boolean(passwordTarget)} onOpenChange={(v) => !v && setPasswordTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Reset Owner Password</DialogTitle>
            <DialogDescription>
              Set a new password for {passwordTarget?.ownerName} ({passwordTarget?.name}). Existing sessions will be revoked.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label>New Password (min 8 chars)</Label>
              <Input
                type="password"
                minLength={8}
                value={newOwnerPassword}
                onChange={(e) => setNewOwnerPassword(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPasswordTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={resettingPass}>
                {resettingPass ? 'Resetting...' : 'Reset Password'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete Tenant */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.name}"?`}
        description="This permanently removes the tenant business and all its customers, debts, payments, and users. Download a JSON Backup first if you need to archive its records."
        confirmLabel="Permanently Delete"
        destructive
        loading={deletingTenant}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
