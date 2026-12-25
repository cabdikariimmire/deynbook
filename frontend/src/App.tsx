import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AppLayout } from '@/layouts/AppLayout';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { SetupPage } from '@/pages/SetupPage';
import { ForgotPasswordPage, ResetPasswordPage } from '@/pages/ForgotPasswordPage';
import { SuperadminPage } from '@/pages/SuperadminPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { CustomersPage } from '@/pages/CustomersPage';
import { CustomerProfilePage } from '@/pages/CustomerProfilePage';
import { DebtsPage } from '@/pages/DebtsPage';
import { PaymentsPage } from '@/pages/PaymentsPage';
import { ProductsPage } from '@/pages/ProductsPage';
import { StoredGoodsPage } from '@/pages/StoredGoodsPage';
import { ExpensesPage } from '@/pages/ExpensesPage';
import { CalendarPage } from '@/pages/CalendarPage';
import { TransactionsPage } from '@/pages/TransactionsPage';
import { OverdueDebtsPage } from '@/pages/OverdueDebtsPage';
import { RemindersPage } from '@/pages/RemindersPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { UsersPage } from '@/pages/UsersPage';
import { ActivityLogsPage } from '@/pages/ActivityLogsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { useGetMeQuery } from '@/services/api';
import { Skeleton } from '@/components/ui/skeleton';
import type { UserRole } from '@/types';

function ProtectedRoute({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: UserRole[];
}) {
  const location = useLocation();
  const { data, isLoading, isError, refetch } = useGetMeQuery();

  useEffect(() => {
    const onFocus = () => {
      refetch();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refetch]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8 bg-background">
        <div className="w-full max-w-md space-y-3">
          <Skeleton className="h-10 w-40 mx-auto" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (isError || !data?.data.user) {
    if (location.pathname === '/') {
      return <LandingPage />;
    }
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(data.data.user.role)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Toaster position="top-right" richColors closeButton />
      <Routes>
        <Route path="/welcome" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/setup" element={<SetupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="customers/:id" element={<CustomerProfilePage />} />
          <Route path="debts" element={<DebtsPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="stored-goods" element={<StoredGoodsPage />} />
          <Route path="expenses" element={<ExpensesPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="transactions" element={<TransactionsPage />} />
          <Route path="overdue" element={<OverdueDebtsPage />} />
          <Route path="reminders" element={<RemindersPage />} />
          <Route
            path="reports"
            element={
              <ProtectedRoute roles={['OWNER', 'MANAGER']}>
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="users"
            element={
              <ProtectedRoute roles={['OWNER']}>
                <UsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="activity-logs"
            element={
              <ProtectedRoute roles={['OWNER', 'MANAGER']}>
                <ActivityLogsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="settings"
            element={
              <ProtectedRoute roles={['OWNER']}>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route path="profile" element={<ProfilePage />} />
          <Route
            path="superadmin"
            element={
              <ProtectedRoute roles={['SUPERADMIN']}>
                <SuperadminPage section="tenants" />
              </ProtectedRoute>
            }
          />
          <Route
            path="superadmin/whatsapp"
            element={
              <ProtectedRoute roles={['SUPERADMIN']}>
                <SuperadminPage section="whatsapp" />
              </ProtectedRoute>
            }
          />
          <Route
            path="superadmin/users"
            element={
              <ProtectedRoute roles={['SUPERADMIN']}>
                <SuperadminPage section="users" />
              </ProtectedRoute>
            }
          />
          <Route
            path="superadmin/audit-logs"
            element={
              <ProtectedRoute roles={['SUPERADMIN']}>
                <SuperadminPage section="audit" />
              </ProtectedRoute>
            }
          />
          <Route
            path="superadmin/plans"
            element={
              <ProtectedRoute roles={['SUPERADMIN']}>
                <SuperadminPage section="plans" />
              </ProtectedRoute>
            }
          />
          <Route
            path="superadmin/website"
            element={
              <ProtectedRoute roles={['SUPERADMIN']}>
                <SuperadminPage section="website" />
              </ProtectedRoute>
            }
          />
          <Route
            path="superadmin/settings"
            element={
              <ProtectedRoute roles={['SUPERADMIN']}>
                <SuperadminPage section="settings" />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
