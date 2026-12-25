import {
  createApi,
  fetchBaseQuery,
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import type {
  ApiEnvelope,
  AuthUser,
  BusinessInfo,
  CustomerItem,
  DebtItem,
  PaymentItem,
  LedgerEntry,
  Granularity,
} from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export function getCsrfTokenFromCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith('deynbook_csrf='));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE,
  credentials: 'include',
  prepareHeaders: (headers) => {
    const csrf = getCsrfTokenFromCookie();
    if (csrf) {
      headers.set('X-CSRF-Token', csrf);
    }
    return headers;
  },
});

const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions
) => {
  // Ensure CSRF cookie exists before mutating requests
  const method = typeof args === 'string' ? 'GET' : (args.method || 'GET').toUpperCase();
  if (method !== 'GET' && !getCsrfTokenFromCookie()) {
    await rawBaseQuery('/auth/csrf', api, extraOptions);
  }

  let result = await rawBaseQuery(args, api, extraOptions);

  if (result.error && result.error.status === 401) {
    const url = typeof args === 'string' ? args : args.url;
    const isAuthCall =
      url.startsWith('/auth/login') ||
      url.startsWith('/auth/refresh') ||
      url.startsWith('/auth/setup') ||
      url.startsWith('/auth/logout');

    if (!isAuthCall) {
      const refreshResult = await rawBaseQuery(
        { url: '/auth/refresh', method: 'POST' },
        api,
        extraOptions
      );
      if (refreshResult.data) {
        result = await rawBaseQuery(args, api, extraOptions);
      }
    }
  }

  return result;
};

export const deynbookApi = createApi({
  reducerPath: 'deynbookApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    'Auth',
    'Dashboard',
    'Customer',
    'CustomerLedger',
    'Debt',
    'Payment',
    'Transaction',
    'Reminder',
    'Notification',
    'Report',
    'User',
    'Settings',
    'ActivityLog',
    'Superadmin',
    'Product',
    'StoredGood',
    'Expense',
    'SiteContent',
  ],
  endpoints: (builder) => ({
    // Auth
    getSetupStatus: builder.query<ApiEnvelope<{ needsSetup: boolean; csrfToken: string }>, void>({
      query: () => '/auth/setup-status',
    }),
    getMe: builder.query<ApiEnvelope<{ user: AuthUser; business: BusinessInfo }>, void>({
      query: () => '/auth/me',
      providesTags: ['Auth'],
    }),
    setupOwner: builder.mutation<ApiEnvelope<{ user: AuthUser; business: BusinessInfo }>, Record<string, unknown>>({
      query: (body) => ({ url: '/auth/setup', method: 'POST', body }),
      invalidatesTags: ['Auth', 'Dashboard', 'Settings'],
    }),
    login: builder.mutation<
      ApiEnvelope<{ user: AuthUser; business: BusinessInfo }>,
      { identifier: string; password: string }
    >({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
      invalidatesTags: ['Auth', 'Dashboard', 'Customer', 'Debt', 'Payment', 'Notification', 'Settings', 'Superadmin'],
    }),
    requestRegisterOtp: builder.mutation<
      ApiEnvelope<{ phone: string; expiresInSeconds: number; via: string }>,
      Record<string, unknown>
    >({
      query: (body) => ({ url: '/auth/register/request-otp', method: 'POST', body }),
    }),
    verifyRegisterOtp: builder.mutation<
      ApiEnvelope<{ user: AuthUser; business: BusinessInfo }>,
      { phone: string; otp: string }
    >({
      query: (body) => ({ url: '/auth/register/verify-otp', method: 'POST', body }),
      invalidatesTags: ['Auth', 'Dashboard', 'Customer', 'Debt', 'Payment', 'Notification', 'Settings'],
    }),
    requestForgotOtp: builder.mutation<
      ApiEnvelope<{ phone: string; expiresInSeconds: number; via: string }>,
      { phone: string }
    >({
      query: (body) => ({ url: '/auth/forgot-password/request-otp', method: 'POST', body }),
    }),
    verifyForgotOtp: builder.mutation<
      ApiEnvelope<{ user: AuthUser; business: BusinessInfo }>,
      { phone: string; otp: string; newPassword?: string }
    >({
      query: (body) => ({ url: '/auth/forgot-password/verify-otp', method: 'POST', body }),
      invalidatesTags: ['Auth', 'Dashboard', 'Customer', 'Debt', 'Payment', 'Notification', 'Settings'],
    }),
    logout: builder.mutation<ApiEnvelope<{ loggedOut: boolean }>, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
      invalidatesTags: ['Auth'],
    }),
    updateProfile: builder.mutation<ApiEnvelope<{ user: AuthUser }>, { fullName?: string; phone?: string }>({
      query: (body) => ({ url: '/auth/profile', method: 'PATCH', body }),
      invalidatesTags: ['Auth'],
    }),
    changePassword: builder.mutation<ApiEnvelope<{ passwordChanged: boolean }>, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: '/auth/change-password', method: 'POST', body }),
      invalidatesTags: ['Auth'],
    }),
    forgotPassword: builder.mutation<ApiEnvelope<{ message: string; devResetToken?: string }>, { email: string }>({
      query: (body) => ({ url: '/auth/forgot-password', method: 'POST', body }),
    }),
    resetPassword: builder.mutation<ApiEnvelope<{ passwordReset: boolean }>, { token: string; newPassword: string }>({
      query: (body) => ({ url: '/auth/reset-password', method: 'POST', body }),
    }),

    // Dashboard
    getDashboardSummary: builder.query<
      ApiEnvelope<any>,
      { from?: string; to?: string; granularity?: Granularity }
    >({
      query: (params) => ({ url: '/dashboard/summary', params }),
      providesTags: ['Dashboard'],
    }),

    // Customers
    getCustomers: builder.query<
      ApiEnvelope<CustomerItem[]>,
      {
        page?: number;
        limit?: number;
        search?: string;
        status?: string;
        debtStatus?: string;
        sortBy?: string;
        sortDir?: string;
      }
    >({
      query: (params) => ({ url: '/customers', params }),
      providesTags: ['Customer'],
    }),
    getCustomerById: builder.query<ApiEnvelope<CustomerItem>, string>({
      query: (id) => `/customers/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Customer', id }],
    }),
    getCustomerLedger: builder.query<
      ApiEnvelope<{
        openingBalanceMinor: number;
        periodDebtIssuedMinor: number;
        periodPaymentsReceivedMinor: number;
        closingBalanceMinor: number;
        currency: string;
        minorUnitDigits: number;
        entries: LedgerEntry[];
      }>,
      { id: string; from?: string; to?: string }
    >({
      query: ({ id, from, to }) => ({ url: `/customers/${id}/ledger`, params: { from, to } }),
      providesTags: (_r, _e, { id }) => [{ type: 'CustomerLedger', id }],
    }),
    createCustomer: builder.mutation<ApiEnvelope<CustomerItem>, Record<string, unknown>>({
      query: (body) => ({ url: '/customers', method: 'POST', body }),
      invalidatesTags: ['Customer', 'Dashboard', 'ActivityLog'],
    }),
    updateCustomer: builder.mutation<ApiEnvelope<CustomerItem>, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/customers/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_r, _e, { id }) => ['Customer', { type: 'Customer', id }, 'ActivityLog'],
    }),
    archiveCustomer: builder.mutation<ApiEnvelope<{ id: string; status: string }>, string>({
      query: (id) => ({ url: `/customers/${id}/archive`, method: 'POST' }),
      invalidatesTags: (_r, _e, id) => ['Customer', { type: 'Customer', id }, 'Dashboard', 'ActivityLog'],
    }),
    restoreCustomer: builder.mutation<ApiEnvelope<{ id: string; status: string }>, string>({
      query: (id) => ({ url: `/customers/${id}/restore`, method: 'POST' }),
      invalidatesTags: (_r, _e, id) => ['Customer', { type: 'Customer', id }, 'Dashboard', 'ActivityLog'],
    }),

    // Debts
    getDebts: builder.query<ApiEnvelope<DebtItem[]>, Record<string, unknown>>({
      query: (params) => ({ url: '/debts', params }),
      providesTags: ['Debt'],
    }),
    getDebtById: builder.query<ApiEnvelope<any>, string>({
      query: (id) => `/debts/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Debt', id }],
    }),
    createDebt: builder.mutation<ApiEnvelope<any>, { body: Record<string, unknown>; idempotencyKey?: string }>({
      query: ({ body, idempotencyKey }) => ({
        url: '/debts',
        method: 'POST',
        body,
        headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      }),
      invalidatesTags: ['Debt', 'Customer', 'CustomerLedger', 'Dashboard', 'Transaction', 'Report', 'Notification', 'ActivityLog'],
    }),
    updateDebt: builder.mutation<ApiEnvelope<any>, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({
        url: `/debts/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Debt', 'Customer', 'CustomerLedger', 'Dashboard', 'Transaction', 'Report', 'Notification', 'ActivityLog'],
    }),

    // Payments
    getPayments: builder.query<ApiEnvelope<PaymentItem[]>, Record<string, unknown>>({
      query: (params) => ({ url: '/payments', params }),
      providesTags: ['Payment'],
    }),
    getPaymentById: builder.query<ApiEnvelope<any>, string>({
      query: (id) => `/payments/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Payment', id }],
    }),
    recordPayment: builder.mutation<ApiEnvelope<any>, { body: Record<string, unknown>; idempotencyKey: string }>({
      query: ({ body, idempotencyKey }) => ({
        url: '/payments',
        method: 'POST',
        body,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
      invalidatesTags: ['Payment', 'Debt', 'Customer', 'CustomerLedger', 'Dashboard', 'Transaction', 'Report', 'Notification', 'ActivityLog'],
    }),

    // Transactions & Reversals
    getTransactions: builder.query<ApiEnvelope<any[]>, Record<string, unknown>>({
      query: (params) => ({ url: '/transactions', params }),
      providesTags: ['Transaction'],
    }),
    createReversal: builder.mutation<ApiEnvelope<any>, { targetType: 'DEBT' | 'PAYMENT'; targetId: string; reason: string }>({
      query: (body) => ({ url: '/reversals', method: 'POST', body }),
      invalidatesTags: ['Debt', 'Payment', 'Customer', 'CustomerLedger', 'Dashboard', 'Transaction', 'Report', 'Notification', 'ActivityLog'],
    }),

    // Reminders
    getReminderCandidates: builder.query<ApiEnvelope<any>, void>({
      query: () => '/reminders/candidates',
      providesTags: ['Reminder', 'Debt', 'Customer'],
    }),
    getReminders: builder.query<ApiEnvelope<any[]>, Record<string, unknown>>({
      query: (params) => ({ url: '/reminders', params }),
      providesTags: ['Reminder'],
    }),
    logWhatsAppReminder: builder.mutation<ApiEnvelope<{ id: string; whatsappUrl: string; status: string }>, Record<string, unknown>>({
      query: (body) => ({ url: '/reminders/whatsapp', method: 'POST', body }),
      invalidatesTags: ['Reminder', 'ActivityLog'],
    }),

    // Reports
    getReportsOverview: builder.query<ApiEnvelope<any>, Record<string, unknown>>({
      query: (params) => ({ url: '/reports/overview', params }),
      providesTags: ['Report'],
    }),
    getDebtAging: builder.query<ApiEnvelope<any>, { asOf?: string }>({
      query: (params) => ({ url: '/reports/aging', params }),
      providesTags: ['Report'],
    }),

    // Notifications
    getNotifications: builder.query<ApiEnvelope<{ unreadCount: number; items: any[] }>, void>({
      query: () => '/notifications',
      providesTags: ['Notification'],
    }),
    markNotificationRead: builder.mutation<ApiEnvelope<{ read: boolean }>, string>({
      query: (id) => ({ url: `/notifications/${id}/read`, method: 'POST' }),
      invalidatesTags: ['Notification'],
    }),
    markAllNotificationsRead: builder.mutation<ApiEnvelope<{ readAll: boolean }>, void>({
      query: () => ({ url: '/notifications/read-all', method: 'POST' }),
      invalidatesTags: ['Notification'],
    }),

    // Users
    getUsers: builder.query<ApiEnvelope<AuthUser[]>, void>({
      query: () => '/users',
      providesTags: ['User'],
    }),
    createUser: builder.mutation<ApiEnvelope<AuthUser>, Record<string, unknown>>({
      query: (body) => ({ url: '/users', method: 'POST', body }),
      invalidatesTags: ['User', 'ActivityLog'],
    }),
    updateUser: builder.mutation<ApiEnvelope<AuthUser>, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/users/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['User', 'ActivityLog'],
    }),

    // Settings
    getSettings: builder.query<ApiEnvelope<{ business: BusinessInfo; settings: any; currencyLocked: boolean }>, void>({
      query: () => '/settings',
      providesTags: ['Settings'],
    }),
    updateSettings: builder.mutation<ApiEnvelope<any>, Record<string, unknown>>({
      query: (body) => ({ url: '/settings', method: 'PATCH', body }),
      invalidatesTags: ['Settings', 'Auth', 'Dashboard', 'ActivityLog'],
    }),

    // Activity Logs
    getActivityLogs: builder.query<ApiEnvelope<any[]>, Record<string, unknown>>({
      query: (params) => ({ url: '/activity-logs', params }),
      providesTags: ['ActivityLog'],
    }),

    // Superadmin (WhatsApp QR Gateway & Multi-Tenant Management)
    getSuperadminWhatsAppStatus: builder.query<ApiEnvelope<any>, void>({
      query: () => '/superadmin/whatsapp/status',
      providesTags: ['Superadmin'],
    }),
    connectSuperadminWhatsApp: builder.mutation<ApiEnvelope<any>, void>({
      query: () => ({ url: '/superadmin/whatsapp/connect', method: 'POST' }),
      invalidatesTags: ['Superadmin'],
    }),
    disconnectSuperadminWhatsApp: builder.mutation<ApiEnvelope<any>, void>({
      query: () => ({ url: '/superadmin/whatsapp/disconnect', method: 'POST' }),
      invalidatesTags: ['Superadmin'],
    }),
    sendSuperadminWhatsAppTest: builder.mutation<
      ApiEnvelope<{ sent: boolean; phone: string }>,
      { phone: string; message?: string }
    >({
      query: (body) => ({ url: '/superadmin/whatsapp/test', method: 'POST', body }),
    }),
    getSuperadminOtpLogs: builder.query<ApiEnvelope<any[]>, void>({
      query: () => '/superadmin/whatsapp/otp-logs',
      providesTags: ['Superadmin'],
    }),
    getSuperadminTenants: builder.query<ApiEnvelope<any>, { search?: string } | void>({
      query: (params) => ({ url: '/superadmin/tenants', params: params || undefined }),
      providesTags: ['Superadmin'],
    }),
    createSuperadminTenant: builder.mutation<ApiEnvelope<any>, Record<string, unknown>>({
      query: (body) => ({ url: '/superadmin/tenants', method: 'POST', body }),
      invalidatesTags: ['Superadmin'],
    }),
    updateSuperadminTenant: builder.mutation<
      ApiEnvelope<any>,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/superadmin/tenants/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Superadmin'],
    }),
    updateSuperadminTenantModules: builder.mutation<
      ApiEnvelope<any>,
      { id: string; enabledModules: string[] }
    >({
      query: ({ id, enabledModules }) => ({
        url: `/superadmin/tenants/${id}/modules`,
        method: 'PATCH',
        body: { enabledModules },
      }),
      invalidatesTags: ['Superadmin'],
    }),
    updateSuperadminTenantPlan: builder.mutation<
      ApiEnvelope<any>,
      {
        id: string;
        plan: 'FREE' | 'STARTER' | 'BASIC' | 'BUSINESS' | 'PRO_PLUS' | 'PRO' | 'ENTERPRISE';
        billingCycle: 'FREE_FOREVER' | 'TRIAL_1M' | 'MONTHLY' | 'YEARLY';
        extendFromCurrent?: boolean;
        customDays?: number;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/superadmin/tenants/${id}/plan`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Superadmin', 'Auth'],
    }),
    resetTenantOwnerPassword: builder.mutation<
      ApiEnvelope<{ reset: boolean; ownerName: string }>,
      { id: string; newPassword: string }
    >({
      query: ({ id, newPassword }) => ({
        url: `/superadmin/tenants/${id}/reset-owner-password`,
        method: 'POST',
        body: { newPassword },
      }),
    }),
    updateTenantStatus: builder.mutation<
      ApiEnvelope<{ id: string; status: string }>,
      { id: string; status: 'ACTIVE' | 'SUSPENDED' }
    >({
      query: ({ id, status }) => ({
        url: `/superadmin/tenants/${id}/status`,
        method: 'PATCH',
        body: { status },
      }),
      invalidatesTags: ['Superadmin'],
    }),
    deleteSuperadminTenant: builder.mutation<ApiEnvelope<{ deleted: boolean }>, string>({
      query: (id) => ({ url: `/superadmin/tenants/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Superadmin'],
    }),
    getSuperadminUsers: builder.query<
      ApiEnvelope<{ stats: any; users: any[] }>,
      { search?: string; role?: string; businessId?: string; status?: string } | void
    >({
      query: (params) => ({ url: '/superadmin/users', params: params || undefined }),
      providesTags: ['Superadmin'],
    }),
    createSuperadminUser: builder.mutation<ApiEnvelope<any>, Record<string, unknown>>({
      query: (body) => ({ url: '/superadmin/users', method: 'POST', body }),
      invalidatesTags: ['Superadmin'],
    }),
    updateSuperadminUser: builder.mutation<
      ApiEnvelope<any>,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({ url: `/superadmin/users/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Superadmin'],
    }),
    deleteSuperadminUser: builder.mutation<ApiEnvelope<{ deleted: boolean }>, string>({
      query: (id) => ({ url: `/superadmin/users/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Superadmin'],
    }),
    getSuperadminAuditLogs: builder.query<ApiEnvelope<any[]>, { page?: number; limit?: number }>({
      query: (params) => ({ url: '/superadmin/audit-logs', params }),
      providesTags: ['Superadmin'],
    }),

    // Products Catalog
    getProducts: builder.query<ApiEnvelope<any[]>, { search?: string } | void>({
      query: (params) => ({ url: '/products', params: params || undefined }),
      providesTags: ['Product'],
    }),
    createProduct: builder.mutation<ApiEnvelope<any>, Record<string, unknown>>({
      query: (body) => ({ url: '/products', method: 'POST', body }),
      invalidatesTags: ['Product'],
    }),
    updateProduct: builder.mutation<ApiEnvelope<any>, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/products/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Product'],
    }),
    deleteProduct: builder.mutation<ApiEnvelope<{ deleted: boolean }>, string>({
      query: (id) => ({ url: `/products/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Product'],
    }),

    // Stored Goods (Alaabta Dhigashada)
    getStoredGoods: builder.query<
      ApiEnvelope<{ items: any[]; summary: { activeCount: number; completedCount: number; totalCount: number } }>,
      { customerId?: string; status?: string; search?: string } | void
    >({
      query: (params) => ({ url: '/stored-goods', params: params || {} }),
      providesTags: ['StoredGood'],
    }),
    createStoredGoods: builder.mutation<ApiEnvelope<any[]>, Record<string, unknown>>({
      query: (body) => ({ url: '/stored-goods', method: 'POST', body }),
      invalidatesTags: ['StoredGood', 'Customer', 'Product'],
    }),
    withdrawStoredGood: builder.mutation<
      ApiEnvelope<any>,
      { id: string; quantity: number; note?: string; takenAt?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/stored-goods/${id}/withdraw`, method: 'POST', body }),
      invalidatesTags: ['StoredGood'],
    }),
    deleteStoredGood: builder.mutation<ApiEnvelope<{ deleted: boolean }>, string>({
      query: (id) => ({ url: `/stored-goods/${id}`, method: 'DELETE' }),
      invalidatesTags: ['StoredGood'],
    }),

    // Expenses (Kharashyada)
    getExpenses: builder.query<
      ApiEnvelope<{
        items: any[];
        summary: { todayMinor: number; thisMonthMinor: number; periodTotalMinor: number; count: number };
      }>,
      { from?: string; to?: string; category?: string; method?: string; search?: string } | void
    >({
      query: (params) => ({ url: '/expenses', params: params || {} }),
      providesTags: ['Expense'],
    }),
    createExpense: builder.mutation<ApiEnvelope<any>, Record<string, unknown>>({
      query: (body) => ({ url: '/expenses', method: 'POST', body }),
      invalidatesTags: ['Expense', 'Report'],
    }),
    updateExpense: builder.mutation<ApiEnvelope<any>, { id: string; body: Record<string, unknown> }>({
      query: ({ id, body }) => ({ url: `/expenses/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Expense', 'Report'],
    }),
    deleteExpense: builder.mutation<ApiEnvelope<{ deleted: boolean }>, string>({
      query: (id) => ({ url: `/expenses/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Expense', 'Report'],
    }),

    // Public & Superadmin Website CMS
    getSiteContent: builder.query<ApiEnvelope<any>, void>({
      query: () => '/site-content',
      providesTags: ['SiteContent'],
    }),
    updateSiteContent: builder.mutation<ApiEnvelope<any>, Record<string, unknown>>({
      query: (body) => ({ url: '/site-content', method: 'PATCH', body }),
      invalidatesTags: ['SiteContent'],
    }),
  }),
});

export const {
  useGetSetupStatusQuery,
  useGetMeQuery,
  useSetupOwnerMutation,
  useLoginMutation,
  useRequestRegisterOtpMutation,
  useVerifyRegisterOtpMutation,
  useRequestForgotOtpMutation,
  useVerifyForgotOtpMutation,
  useLogoutMutation,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useGetDashboardSummaryQuery,
  useGetCustomersQuery,
  useGetCustomerByIdQuery,
  useGetCustomerLedgerQuery,
  useCreateCustomerMutation,
  useUpdateCustomerMutation,
  useArchiveCustomerMutation,
  useRestoreCustomerMutation,
  useGetDebtsQuery,
  useGetDebtByIdQuery,
  useCreateDebtMutation,
  useUpdateDebtMutation,
  useGetPaymentsQuery,
  useGetPaymentByIdQuery,
  useRecordPaymentMutation,
  useGetTransactionsQuery,
  useCreateReversalMutation,
  useGetReminderCandidatesQuery,
  useGetRemindersQuery,
  useLogWhatsAppReminderMutation,
  useGetReportsOverviewQuery,
  useGetDebtAgingQuery,
  useGetNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useGetUsersQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
  useGetSettingsQuery,
  useUpdateSettingsMutation,
  useGetActivityLogsQuery,
  useGetSuperadminWhatsAppStatusQuery,
  useConnectSuperadminWhatsAppMutation,
  useDisconnectSuperadminWhatsAppMutation,
  useSendSuperadminWhatsAppTestMutation,
  useGetSuperadminOtpLogsQuery,
  useGetSuperadminTenantsQuery,
  useCreateSuperadminTenantMutation,
  useUpdateSuperadminTenantMutation,
  useUpdateSuperadminTenantModulesMutation,
  useUpdateSuperadminTenantPlanMutation,
  useResetTenantOwnerPasswordMutation,
  useUpdateTenantStatusMutation,
  useDeleteSuperadminTenantMutation,
  useGetSuperadminUsersQuery,
  useCreateSuperadminUserMutation,
  useUpdateSuperadminUserMutation,
  useDeleteSuperadminUserMutation,
  useGetSuperadminAuditLogsQuery,
  useGetProductsQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useGetStoredGoodsQuery,
  useCreateStoredGoodsMutation,
  useWithdrawStoredGoodMutation,
  useDeleteStoredGoodMutation,
  useGetExpensesQuery,
  useCreateExpenseMutation,
  useUpdateExpenseMutation,
  useDeleteExpenseMutation,
  useGetSiteContentQuery,
  useUpdateSiteContentMutation,
} = deynbookApi;
