import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  Archive,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  Globe,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Plus,
  QrCode,
  Receipt,
  Search,
  Settings,
  Sun,
  User as UserIcon,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { DeynBookLogo } from '@/components/shared/DeynBookLogo';
import { Button } from '@/components/ui/button';
import { CustomerFormDialog } from '@/components/forms/CustomerFormDialog';
import { DebtFormDialog } from '@/components/forms/DebtFormDialog';
import { PaymentFormDialog } from '@/components/forms/PaymentFormDialog';
import { ReceiptDialog } from '@/components/forms/ReceiptDialog';
import {
  deynbookApi,
  useGetCustomersQuery,
  useGetMeQuery,
  useGetNotificationsQuery,
  useGetSuperadminWhatsAppStatusQuery,
  useLogoutMutation,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from '@/services/api';
import { useDispatch } from 'react-redux';
import { useTheme } from '@/hooks/useTheme';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { formatMoney } from '@/utils/money';

interface NavGroup {
  labelKey: string;
  items: Array<{
    to: string;
    labelKey: string;
    icon: React.ComponentType<{ className?: string }>;
    roles?: Array<'SUPERADMIN' | 'OWNER' | 'MANAGER' | 'EMPLOYEE'>;
    moduleKey?: string;
  }>;
}

const SUPERADMIN_NAV_GROUPS: NavGroup[] = [
  {
    labelKey: 'PLATFORM SUPERADMIN',
    items: [
      { to: '/superadmin', labelKey: 'Businesses & Tenants', icon: Building2 },
      { to: '/superadmin/plans', labelKey: 'Plans & Billing', icon: CreditCard },
      { to: '/superadmin/website', labelKey: 'Website CMS', icon: Globe },
      { to: '/superadmin/whatsapp', labelKey: 'WhatsApp QR Gateway', icon: QrCode },
      { to: '/superadmin/users', labelKey: 'Platform Users', icon: Users },
      { to: '/superadmin/audit-logs', labelKey: 'Audit Logs', icon: Activity },
      { to: '/superadmin/settings', labelKey: 'Settings', icon: Settings },
    ],
  },
];

const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: 'nav.management',
    items: [
      { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard, moduleKey: 'dashboard' },
      { to: '/customers', labelKey: 'nav.customers', icon: Users, moduleKey: 'customers' },
      { to: '/debts', labelKey: 'nav.debts', icon: BookOpen, moduleKey: 'debts' },
      { to: '/payments', labelKey: 'nav.payments', icon: CreditCard, moduleKey: 'payments' },
      { to: '/products', labelKey: 'nav.products', icon: Package, moduleKey: 'products' },
      { to: '/stored-goods', labelKey: 'nav.storedGoods', icon: Archive, moduleKey: 'stored_goods' },
      { to: '/expenses', labelKey: 'nav.expenses', icon: Receipt, moduleKey: 'expenses' },
    ],
  },
  {
    labelKey: 'nav.system',
    items: [
      { to: '/reports', labelKey: 'nav.reports', icon: BarChart3, roles: ['OWNER', 'MANAGER'], moduleKey: 'reports' },
      { to: '/settings', labelKey: 'nav.settings', icon: Settings, roles: ['OWNER'] },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'nav.dashboard',
  '/customers': 'nav.customers',
  '/debts': 'nav.debts',
  '/payments': 'nav.payments',
  '/products': 'nav.products',
  '/stored-goods': 'nav.storedGoods',
  '/expenses': 'nav.expenses',
  '/calendar': 'nav.calendar',
  '/transactions': 'nav.transactions',
  '/overdue': 'nav.overdue',
  '/reminders': 'nav.reminders',
  '/reports': 'nav.reports',
  '/users': 'nav.users',
  '/activity-logs': 'nav.activityLogs',
  '/settings': 'nav.settings',
  '/profile': 'nav.profile',
  '/superadmin': 'Businesses & Tenants',
  '/superadmin/plans': 'Plans & Billing',
  '/superadmin/website': 'Website CMS',
  '/superadmin/whatsapp': 'WhatsApp QR Gateway',
  '/superadmin/users': 'Platform Users',
  '/superadmin/audit-logs': 'Audit Logs',
  '/superadmin/settings': 'Superadmin Settings',
};

export function AppLayout() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { theme, toggleTheme } = useTheme();
  const isOnline = useOnlineStatus();
  const { canInstall, promptInstall } = usePwaInstall();

  const { data: meRes } = useGetMeQuery();
  const isSuperadmin = meRes?.data.user?.role === 'SUPERADMIN';
  const { data: notifRes } = useGetNotificationsQuery(undefined, {
    pollingInterval: 60000,
    skip: isSuperadmin,
  });
  const { data: superWaRes } = useGetSuperadminWhatsAppStatusQuery(undefined, {
    pollingInterval: 10000,
    skip: !isSuperadmin,
  });
  const [logout] = useLogoutMutation();
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead] = useMarkAllNotificationsReadMutation();

  const user = meRes?.data.user;
  const business = meRes?.data.business;
  const currency = business?.currency ?? 'USD';
  const minorDigits = business?.minorUnitDigits ?? 2;

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [quickAddMenuOpen, setQuickAddMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [receiptPaymentId, setReceiptPaymentId] = useState<string | null>(null);

  // Global customer search
  const [searchTerm, setSearchTerm] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const { data: searchRes } = useGetCustomersQuery(
    { search: searchTerm.trim(), limit: 6 },
    { skip: searchTerm.trim().length < 1 }
  );

  // Close menus on navigation
  useEffect(() => {
    setMobileMoreOpen(false);
    setQuickAddMenuOpen(false);
    setNotifOpen(false);
    setUserMenuOpen(false);
    setSearchFocused(false);
  }, [location.pathname]);

  const toggleLanguage = () => {
    const next = i18n.language === 'so' ? 'en' : 'so';
    i18n.changeLanguage(next);
    window.localStorage.setItem('deynbook_lang', next);
  };

  const handleLogout = async () => {
    try {
      await logout().unwrap();
      dispatch(deynbookApi.util.resetApiState());
      toast.success('Signed out safely.');
      navigate('/login', { replace: true });
    } catch {
      navigate('/login', { replace: true });
    }
  };

  const currentTitleKey =
    location.pathname.startsWith('/customers/')
      ? 'nav.customers'
      : ROUTE_TITLES[location.pathname] ?? 'nav.dashboard';

  const unreadCount = notifRes?.data.unreadCount ?? 0;
  const notifications = notifRes?.data.items ?? [];

  const initials = (user?.fullName || 'DB')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 bg-[#0F172A] text-slate-100 border-r border-slate-800 transition-all duration-200 no-print',
          collapsed ? 'w-[76px]' : 'w-[250px]'
        )}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800">
          <DeynBookLogo collapsed={collapsed} />
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Sidebar Navigation">
          {(user?.role === 'SUPERADMIN' ? SUPERADMIN_NAV_GROUPS : NAV_GROUPS).map((group, gIdx) => {
            const enabledModules = business?.enabledModules;
            const visibleItems = group.items.filter(
              (item) =>
                (!item.roles || (user && item.roles.includes(user.role))) &&
                (!item.moduleKey ||
                  !enabledModules ||
                  enabledModules.length === 0 ||
                  enabledModules.includes(item.moduleKey))
            );
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.labelKey} className={cn(gIdx > 0 && 'pt-4 border-t border-slate-800/80')}>
                {!collapsed && (
                  <p className="px-3 mb-2 text-[10px] font-bold tracking-[0.12em] text-slate-500 uppercase">
                    {t(group.labelKey)}
                  </p>
                )}
                <div className="space-y-1">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/' || item.to === '/superadmin'}
                        title={collapsed ? t(item.labelKey) : undefined}
                        className={({ isActive }) =>
                          cn(
                            'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-all duration-150',
                            isActive
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 shadow-sm'
                              : 'text-slate-400 border border-transparent hover:bg-slate-800/70 hover:text-slate-100',
                            collapsed && 'justify-center px-0'
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {isActive && !collapsed && (
                              <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-emerald-400" />
                            )}
                            <Icon
                              className={cn(
                                'h-[18px] w-[18px] shrink-0 transition-colors',
                                isActive ? 'text-emerald-400' : 'text-slate-400 group-hover:text-slate-200'
                              )}
                              aria-hidden="true"
                            />
                            {!collapsed && <span className="truncate">{t(item.labelKey)}</span>}
                          </>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/90 p-3 space-y-2">
          {!collapsed && business && (
            <div className="rounded-xl bg-slate-800/50 border border-slate-800 px-3 py-2.5">
              <p className="text-xs font-semibold text-slate-200 truncate">{business.name}</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {business.currency} • {user?.role}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className={cn(
              'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-400 hover:bg-red-500/15 hover:text-red-300 transition-colors',
              collapsed && 'justify-center px-0'
            )}
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            {!collapsed && <span>{t('nav.logout')}</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div
        className={cn(
          'flex-1 flex flex-col min-w-0 w-full overflow-x-hidden transition-all duration-200 pb-20 lg:pb-0',
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-[250px]'
        )}
      >
        {/* Offline Warning Banner */}
        {!isOnline && (
          <div className="bg-red-600 text-white px-3 py-2 text-xs font-medium flex items-center justify-center gap-2 no-print">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>{t('app.offlineBanner')}</span>
          </div>
        )}

        {/* Sticky Top Navbar */}
        <header className="sticky top-0 z-20 h-14 sm:h-16 bg-card/95 backdrop-blur-md border-b border-border px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-3 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label="Toggle sidebar"
              className="hidden lg:inline-flex rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden shrink-0">
              <DeynBookLogo collapsed darkText />
            </div>
            <h1 className="font-heading text-sm sm:text-base lg:text-lg font-bold text-foreground truncate">
              {!isSuperadmin && business?.name ? business.name : t(currentTitleKey)}
            </h1>
          </div>

          {/* Global Customer Search (Tenant users only) */}
          {!isSuperadmin ? (
            <div className="relative hidden md:block flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchTerm}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t('actions.searchCustomers')}
                aria-label={t('actions.searchCustomers')}
                className="h-9 w-full rounded-xl border border-input bg-secondary/50 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
              />
              {searchFocused && searchTerm.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-11 z-40 rounded-xl border border-border bg-card shadow-elevated overflow-hidden">
                  {(searchRes?.data ?? []).length === 0 ? (
                    <div className="px-4 py-3 text-xs text-muted-foreground">No matching customers found.</div>
                  ) : (
                    (searchRes?.data ?? []).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onMouseDown={() => {
                          setSearchTerm('');
                          navigate(`/customers/${c.id}`);
                        }}
                        className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-accent"
                      >
                        <div>
                          <p className="font-medium text-foreground">{c.fullName}</p>
                          <p className="text-xs text-muted-foreground">
                            {c.customerCode} • {c.phone}
                          </p>
                        </div>
                        <span className="tabular-nums text-xs font-semibold text-foreground">
                          {formatMoney(c.outstandingBalanceMinor, currency, minorDigits)}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">DeynBook Platform</span>
              <span>/</span>
              <span>{t(currentTitleKey)}</span>
            </div>
          )}

          {/* Right Toolbar */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Superadmin WhatsApp Live Status Pill OR Tenant Quick Add */}
            {isSuperadmin ? (
              <button
                type="button"
                onClick={() => navigate('/superadmin/whatsapp')}
                className={cn(
                  'hidden sm:inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                  superWaRes?.data?.status === 'CONNECTED'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                )}
              >
                <span
                  className={cn(
                    'h-2 w-2 rounded-full',
                    superWaRes?.data?.status === 'CONNECTED' ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                  )}
                />
                <span>
                  {superWaRes?.data?.status === 'CONNECTED'
                    ? `WhatsApp: ${superWaRes.data.connectedNumber || 'Connected'}`
                    : 'Link WhatsApp QR'}
                </span>
              </button>
            ) : (
              <div className="relative hidden sm:block">
                <Button size="sm" onClick={() => setQuickAddMenuOpen((v) => !v)}>
                  <Plus className="h-4 w-4" />
                  <span>{t('actions.quickAdd')}</span>
                </Button>
                {quickAddMenuOpen && (
                  <div className="absolute right-0 top-11 z-40 w-52 rounded-xl border border-border bg-card p-1.5 shadow-elevated">
                    <button
                      type="button"
                      onClick={() => {
                        setQuickAddMenuOpen(false);
                        setCustomerModalOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-accent"
                    >
                      <Users className="h-4 w-4 text-primary" />
                      {t('actions.addCustomer')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickAddMenuOpen(false);
                        setDebtModalOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-accent"
                    >
                      <BookOpen className="h-4 w-4 text-amber-500" />
                      {t('actions.addDebt')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickAddMenuOpen(false);
                        setPaymentModalOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-accent"
                    >
                      <CreditCard className="h-4 w-4 text-emerald-600" />
                      {t('actions.recordPayment')}
                    </button>
                    {(!business?.enabledModules ||
                      business.enabledModules.length === 0 ||
                      business.enabledModules.includes('expenses')) && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuickAddMenuOpen(false);
                          navigate('/expenses?new=1');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-accent"
                      >
                        <Receipt className="h-4 w-4 text-red-500" />
                        {t('nav.expenses')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Install PWA App Button (when browser supports install prompt) */}
            {canInstall && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => promptInstall()}
                className="hidden md:inline-flex h-8 px-2.5 text-xs border-primary/30 text-primary hover:bg-primary/10"
              >
                <Download className="h-3.5 w-3.5" />
                Install App
              </Button>
            )}

            {/* Dedicated Expenses Icon Button (Mobile & Tablet quick access) */}
            {!isSuperadmin &&
              (!business?.enabledModules ||
                business.enabledModules.length === 0 ||
                business.enabledModules.includes('expenses')) && (
                <button
                  type="button"
                  onClick={() => navigate('/expenses')}
                  aria-label={t('nav.expenses')}
                  title={t('nav.expenses')}
                  className={cn(
                    'lg:hidden rounded-lg p-2 transition-colors',
                    location.pathname === '/expenses'
                      ? 'bg-primary/15 text-primary'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                  )}
                >
                  <Receipt className="h-5 w-5" />
                </button>
              )}

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-11 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card shadow-elevated overflow-hidden">
                  <div className="flex items-center justify-between border-b border-border px-4 py-3">
                    <span className="font-heading text-sm font-semibold">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => markAllRead()}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-border">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.slice(0, 10).map((n: any) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.isRead) markRead(n.id);
                            setNotifOpen(false);
                            if (n.link) navigate(n.link);
                          }}
                          className={cn(
                            'block w-full px-4 py-3 text-left hover:bg-accent/60 transition-colors',
                            !n.isRead && 'bg-primary/5'
                          )}
                        >
                          <p className="text-xs font-semibold text-foreground">{n.title}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Language Selector */}
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label="Switch language"
              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-accent"
            >
              <Globe className="h-3.5 w-3.5 text-muted-foreground" />
              <span>{i18n.language === 'so' ? 'SO' : 'EN'}</span>
            </button>

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            {/* User Avatar Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((v) => !v)}
                aria-label="User menu"
                className="flex items-center gap-2 rounded-xl border border-border bg-secondary/40 pl-1.5 pr-2.5 py-1 hover:bg-accent"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold text-white">
                  {initials}
                </span>
                <span className="hidden md:block text-left leading-tight">
                  <span className="block text-xs font-semibold text-foreground max-w-[110px] truncate">
                    {user?.fullName}
                  </span>
                  <span className="block text-[10px] text-muted-foreground">{user?.role}</span>
                </span>
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-12 z-40 w-56 rounded-xl border border-border bg-card p-1.5 shadow-elevated">
                  <div className="px-3 py-2 border-b border-border mb-1">
                    <p className="text-xs font-semibold text-foreground truncate">{business?.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {user?.email?.endsWith('@phone.deynbook.local')
                        ? user?.phone || user?.fullName
                        : user?.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      navigate('/profile');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-accent"
                  >
                    <UserIcon className="h-4 w-4 text-muted-foreground" />
                    {t('nav.profile')}
                  </button>
                  {user?.role === 'OWNER' && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate('/settings');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-accent"
                    >
                      <Settings className="h-4 w-4 text-muted-foreground" />
                      {t('nav.settings')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-destructive hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <LogOut className="h-4 w-4" />
                    {t('nav.logout')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Subscription Expiring Soon Banner (Tenants only) */}
        {!isSuperadmin &&
          business &&
          business.billingCycle !== 'FREE_FOREVER' &&
          !business.isSubscriptionExpired &&
          typeof business.daysRemaining === 'number' &&
          business.daysRemaining <= 5 && (
            <div className="bg-amber-500 text-white px-3 py-1.5 text-xs font-semibold flex items-center justify-center gap-2 no-print">
              <span>
                Rukunka tukaankaagu wuxuu dhacayaa {business.daysRemaining} maalmood kaddib — fadlan la xiriir maamulka DeynBook si laguu cusboonaysiiyo.
              </span>
            </div>
          )}

        {/* Page Main Container */}
        <main className="flex-1 px-3 py-4 sm:p-5 lg:p-6 max-w-[1600px] w-full mx-auto min-w-0">
          {!isSuperadmin && business?.isSubscriptionExpired && business.billingCycle !== 'FREE_FOREVER' ? (
            <div className="min-h-[60vh] flex items-center justify-center p-4">
              <div className="max-w-md w-full rounded-2xl border border-red-200 dark:border-red-900 bg-card p-6 text-center space-y-4 shadow-elevated">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-100 dark:bg-red-950/60 text-destructive">
                  <CreditCard className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-heading text-lg font-bold text-foreground">
                    Rukunkaagu Wuu Dhacay
                  </h2>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Muddadii rukunka tukaanka <strong>{business.name}</strong> way dhammaatay. Xogtaadu waa mid ammaan ah — fadlan la xiriir maamulka DeynBook si laguu cusboonaysiiyo (Bille ama Sanadle).
                  </p>
                </div>
                <Button variant="outline" className="w-full" onClick={handleLogout}>
                  <LogOut className="h-4 w-4" />
                  {t('nav.logout')}
                </Button>
              </div>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      {(() => {
        const enabled = business?.enabledModules;
        const hasMod = (key: string) =>
          !enabled || enabled.length === 0 || enabled.includes(key);

        if (isSuperadmin) {
          return (
            <nav
              aria-label="Mobile Navigation"
              className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-card/95 backdrop-blur-md border-t border-border px-1 flex items-center justify-around no-print"
            >
              <NavLink
                to="/superadmin"
                end
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium',
                    isActive ? 'text-primary' : 'text-muted-foreground'
                  )
                }
              >
                <Home className="h-[19px] w-[19px]" />
                <span>{t('nav.home')}</span>
              </NavLink>
              <NavLink
                to="/superadmin/whatsapp"
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium',
                    isActive ? 'text-primary' : 'text-muted-foreground'
                  )
                }
              >
                <QrCode className="h-[19px] w-[19px]" />
                <span>WhatsApp</span>
              </NavLink>
              <NavLink
                to="/superadmin/users"
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium',
                    isActive ? 'text-primary' : 'text-muted-foreground'
                  )
                }
              >
                <Users className="h-[19px] w-[19px]" />
                <span>Users</span>
              </NavLink>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(true)}
                className="flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium text-muted-foreground"
              >
                <Menu className="h-[19px] w-[19px]" />
                <span>{t('nav.more')}</span>
              </button>
            </nav>
          );
        }

        const showStoredGoods = hasMod('stored_goods');
        const showProducts = hasMod('products');
        const showReports = hasMod('reports') && (user?.role === 'OWNER' || user?.role === 'MANAGER');

        return (
          <nav
            aria-label="Mobile Navigation"
            className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-card/95 backdrop-blur-md border-t border-border px-1 flex items-center justify-around no-print"
          >
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                cn(
                  'flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium min-w-0',
                  isActive ? 'text-primary' : 'text-muted-foreground'
                )
              }
            >
              <Home className="h-[19px] w-[19px]" />
              <span className="truncate max-w-full">{t('nav.homeShort')}</span>
            </NavLink>
            <NavLink
              to="/customers"
              className={({ isActive }) =>
                cn(
                  'flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium min-w-0',
                  isActive ? 'text-primary' : 'text-muted-foreground'
                )
              }
            >
              <Users className="h-[19px] w-[19px]" />
              <span className="truncate max-w-full">{t('nav.customersShort')}</span>
            </NavLink>
            {showStoredGoods && (
              <NavLink
                to="/stored-goods"
                className={({ isActive }) =>
                  cn(
                    'flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium min-w-0',
                    isActive ? 'text-primary' : 'text-muted-foreground'
                  )
                }
              >
                <Archive className="h-[19px] w-[19px]" />
                <span className="truncate max-w-full">{t('nav.storedGoods')}</span>
              </NavLink>
            )}
            <div className="flex flex-1 items-center justify-center">
              <button
                type="button"
                onClick={() => setQuickAddMenuOpen((v) => !v)}
                aria-label={t('nav.add')}
                className="-mt-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-white shadow-lg shadow-primary/30 active:scale-95 transition-transform"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
            {showProducts && (
              <NavLink
                to="/products"
                className={({ isActive }) =>
                  cn(
                    'flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium min-w-0',
                    isActive ? 'text-primary' : 'text-muted-foreground'
                  )
                }
              >
                <Package className="h-[19px] w-[19px]" />
                <span className="truncate max-w-full">{t('nav.products')}</span>
              </NavLink>
            )}
            {showReports && (
              <NavLink
                to="/reports"
                className={({ isActive }) =>
                  cn(
                    'flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium min-w-0',
                    isActive ? 'text-primary' : 'text-muted-foreground'
                  )
                }
              >
                <BarChart3 className="h-[19px] w-[19px]" />
                <span className="truncate max-w-full">{t('nav.reportsShort')}</span>
              </NavLink>
            )}
          </nav>
        );
      })()}

      {/* Mobile Quick Add Bottom Sheet */}
      {quickAddMenuOpen && (
        <div
          className="sm:hidden fixed inset-0 z-50 bg-slate-950/50 flex items-end"
          onClick={() => setQuickAddMenuOpen(false)}
        >
          <div
            className="w-full rounded-t-2xl bg-card p-5 space-y-2.5 border-t border-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2">
              <span className="font-heading font-semibold text-base">{t('actions.quickAdd')}</span>
              <button type="button" onClick={() => setQuickAddMenuOpen(false)}>
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>
            <Button
              variant="outline"
              className="w-full justify-start h-12"
              onClick={() => {
                setQuickAddMenuOpen(false);
                setCustomerModalOpen(true);
              }}
            >
              <Users className="h-5 w-5 text-primary" />
              {t('actions.addCustomer')}
            </Button>
            <Button
              variant="outline"
              className="w-full justify-start h-12"
              onClick={() => {
                setQuickAddMenuOpen(false);
                setDebtModalOpen(true);
              }}
            >
              <BookOpen className="h-5 w-5 text-amber-500" />
              {t('actions.addDebt')}
            </Button>
            <Button
              className="w-full justify-start h-12"
              onClick={() => {
                setQuickAddMenuOpen(false);
                setPaymentModalOpen(true);
              }}
            >
              <CreditCard className="h-5 w-5" />
              {t('actions.recordPayment')}
            </Button>
            {(!business?.enabledModules ||
              business.enabledModules.length === 0 ||
              business.enabledModules.includes('expenses')) && (
              <Button
                variant="outline"
                className="w-full justify-start h-12 border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400"
                onClick={() => {
                  setQuickAddMenuOpen(false);
                  navigate('/expenses?new=1');
                }}
              >
                <Receipt className="h-5 w-5" />
                + {t('nav.expenses')}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Mobile More Drawer */}
      {mobileMoreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 flex justify-end"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="w-72 bg-[#0F172A] text-white h-full p-4 overflow-y-auto flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <DeynBookLogo />
                <button type="button" onClick={() => setMobileMoreOpen(false)}>
                  <X className="h-5 w-5 text-slate-400" />
                </button>
              </div>
              <div className="mt-4 space-y-4">
                {(isSuperadmin ? SUPERADMIN_NAV_GROUPS : NAV_GROUPS).map((group) => {
                  const visibleItems = group.items.filter(
                    (item) => !item.roles || (user && item.roles.includes(user.role))
                  );
                  if (!visibleItems.length) return null;
                  return (
                    <div key={group.labelKey}>
                      <p className="px-2 mb-1 text-[11px] font-semibold text-slate-500 uppercase">
                        {t(group.labelKey)}
                      </p>
                      {visibleItems.map((item) => {
                        const Icon = item.icon;
                        return (
                          <NavLink
                            key={item.to}
                            to={item.to}
                            onClick={() => setMobileMoreOpen(false)}
                            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-200 hover:bg-slate-800"
                          >
                            <Icon className="h-4 w-4" />
                            <span>{t(item.labelKey)}</span>
                          </NavLink>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-6 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-red-300 hover:bg-red-500/15"
            >
              <LogOut className="h-4 w-4" />
              {t('nav.logout')}
            </button>
          </div>
        </div>
      )}

      {/* Global Quick Action Modals */}
      <CustomerFormDialog open={customerModalOpen} onOpenChange={setCustomerModalOpen} />
      <DebtFormDialog open={debtModalOpen} onOpenChange={setDebtModalOpen} />
      <PaymentFormDialog
        open={paymentModalOpen}
        onOpenChange={setPaymentModalOpen}
        onPaymentSuccess={(pid) => setReceiptPaymentId(pid)}
      />
      <ReceiptDialog
        paymentId={receiptPaymentId}
        open={Boolean(receiptPaymentId)}
        onOpenChange={(v) => !v && setReceiptPaymentId(null)}
      />
    </div>
  );
}
