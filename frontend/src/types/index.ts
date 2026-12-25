export type UserRole = 'SUPERADMIN' | 'OWNER' | 'MANAGER' | 'EMPLOYEE';
export type DebtCategory = 'CASH_LOAN' | 'PRODUCT_PURCHASE' | 'SERVICE' | 'OTHER';
export type DebtPaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';
export type PaymentMethod = 'EVC_PLUS' | 'ZAAD' | 'SAHAL' | 'CASH' | 'BANK_TRANSFER' | 'OTHER';
export type Granularity = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface AuthUser {
  id: string;
  businessId: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  isActive: boolean;
  customerAccessMode: 'ALL' | 'ASSIGNED';
  permittedCustomerIds: string[];
  lastLoginAt: string | null;
  createdAt: string;
}

export interface BusinessInfo {
  id: string;
  name: string;
  slug?: string;
  logoDataUrl: string | null;
  phone: string;
  address: string;
  currency: string;
  minorUnitDigits: number;
  timezone: string;
  defaultLanguage: 'so' | 'en';
  status?: 'ACTIVE' | 'SUSPENDED';
  plan?: 'FREE' | 'STARTER' | 'BASIC' | 'BUSINESS' | 'PRO_PLUS' | 'PRO' | 'ENTERPRISE';
  billingCycle?: 'FREE_FOREVER' | 'TRIAL_1M' | 'MONTHLY' | 'YEARLY';
  subscriptionExpiresAt?: string | null;
  isSubscriptionExpired?: boolean;
  daysRemaining?: number | null;
  planLimits?: {
    maxCustomers: number | null;
    maxUsers: number | null;
    priceMonthlyUsd: number;
    priceYearlyUsd: number;
  };
  brandPrimaryColor?: string;
  brandSecondaryColor?: string;
  enabledModules?: string[];
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta?: PaginationMeta;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface CustomerItem {
  id: string;
  customerCode: string;
  fullName: string;
  phone: string;
  altPhone: string;
  address: string;
  profileImage: string | null;
  notes: string;
  status: 'ACTIVE' | 'ARCHIVED';
  totalDebtMinor: number;
  totalPaidMinor: number;
  outstandingBalanceMinor: number;
  hasOverdue?: boolean;
  overdueBalanceMinor?: number;
  overdueDebtCount?: number;
  activeDebtCount?: number;
  activePaymentCount?: number;
  paymentProgressPct?: number;
  lastTransactionAt: string | null;
  createdAt: string;
}

export interface DebtItem {
  id: string;
  debtCode: string;
  customerId: string;
  customerName: string;
  customerCode: string;
  customerPhone: string;
  currency: string;
  originalAmountMinor: number;
  allocatedAmountMinor: number;
  remainingAmountMinor: number;
  category: DebtCategory;
  description: string;
  notes: string;
  issuedAt: string;
  dueDateLocal: string | null;
  paymentStatus: DebtPaymentStatus;
  isOverdue: boolean;
  daysOverdue: number;
  isReversed: boolean;
  reversedAt: string | null;
  createdByName: string;
  createdAt: string;
}

export interface PaymentItem {
  id: string;
  paymentCode: string;
  receiptNumber: string;
  customerId: string;
  customerName: string;
  customerCode: string;
  customerPhone: string;
  currency: string;
  amountMinor: number;
  method: PaymentMethod;
  reference: string;
  paidAt: string;
  notes: string;
  allocationMode: 'FIFO_AUTO' | 'SPECIFIC_DEBT';
  isReversed: boolean;
  reversedAt: string | null;
  recordedByName: string;
  createdAt: string;
}

export interface LedgerEntry {
  id: string;
  date: string;
  localDate: string;
  code: string;
  type: 'DEBT' | 'PAYMENT' | 'DEBT_REVERSAL' | 'PAYMENT_REVERSAL';
  description: string;
  debitMinor: number;
  creditMinor: number;
  runningBalanceMinor: number;
  ledgerSeq: number;
  referenceId: string;
  isReversed?: boolean;
}
