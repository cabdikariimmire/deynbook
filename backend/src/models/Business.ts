import mongoose, { Schema, Document } from 'mongoose';

export type BusinessStatus = 'ACTIVE' | 'SUSPENDED';
export type BusinessPlan =
  | 'FREE'
  | 'STARTER'
  | 'BASIC'
  | 'BUSINESS'
  | 'PRO_PLUS'
  | 'PRO'
  | 'ENTERPRISE';
export type BillingCycle = 'FREE_FOREVER' | 'TRIAL_1M' | 'MONTHLY' | 'YEARLY';

export interface PlanLimits {
  maxCustomers: number | null; // null = unlimited
  maxUsers: number | null; // null = unlimited
  priceMonthlyUsd: number;
  priceYearlyUsd: number;
}

export function getPlanLimits(
  plan: string = 'FREE',
  billingCycle: string = 'TRIAL_1M'
): PlanLimits {
  if (billingCycle === 'FREE_FOREVER') {
    return { maxCustomers: null, maxUsers: null, priceMonthlyUsd: 0, priceYearlyUsd: 0 };
  }
  switch (plan) {
    case 'STARTER':
      return { maxCustomers: 200, maxUsers: 1, priceMonthlyUsd: 3, priceYearlyUsd: 30 };
    case 'BASIC':
    case 'PRO':
      return { maxCustomers: 1000, maxUsers: 2, priceMonthlyUsd: 5, priceYearlyUsd: 50 };
    case 'BUSINESS':
      return { maxCustomers: 3000, maxUsers: 5, priceMonthlyUsd: 6, priceYearlyUsd: 60 };
    case 'PRO_PLUS':
    case 'ENTERPRISE':
      return { maxCustomers: null, maxUsers: 10, priceMonthlyUsd: 7.5, priceYearlyUsd: 75 };
    case 'FREE':
    default:
      return { maxCustomers: 200, maxUsers: 2, priceMonthlyUsd: 0, priceYearlyUsd: 0 };
  }
}

export const ALL_TENANT_MODULES = [
  'dashboard',
  'customers',
  'debts',
  'payments',
  'products',
  'stored_goods',
  'expenses',
  'transactions',
  'overdue',
  'reminders',
  'reports',
] as const;

export type TenantModuleKey = (typeof ALL_TENANT_MODULES)[number];

export interface IBusiness extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  logoDataUrl?: string;
  phone: string;
  address?: string;
  currency: string;
  minorUnitDigits: number;
  timezone: string;
  defaultLanguage: 'so' | 'en';
  status: BusinessStatus;
  plan: BusinessPlan;
  billingCycle: BillingCycle;
  subscriptionExpiresAt?: Date | null;
  brandPrimaryColor: string;
  brandSecondaryColor: string;
  enabledModules: TenantModuleKey[];
  createdAt: Date;
  updatedAt: Date;
}

export function slugifyBusinessName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'business';
}

const businessSchema = new Schema<IBusiness>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, trim: true, lowercase: true, maxlength: 64 },
    logoDataUrl: { type: String, trim: true, maxlength: 350_000 },
    phone: { type: String, required: true, trim: true, maxlength: 40 },
    address: { type: String, trim: true, maxlength: 250, default: '' },
    currency: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      default: 'USD',
      minlength: 3,
      maxlength: 3,
    },
    minorUnitDigits: {
      type: Number,
      required: true,
      default: 2,
      min: 0,
      max: 3,
      validate: { validator: Number.isInteger, message: 'minorUnitDigits must be an integer' },
    },
    timezone: { type: String, required: true, trim: true, default: 'Africa/Mogadishu' },
    defaultLanguage: { type: String, enum: ['so', 'en'], default: 'so' },
    status: { type: String, enum: ['ACTIVE', 'SUSPENDED'], default: 'ACTIVE', index: true },
    plan: {
      type: String,
      enum: ['FREE', 'STARTER', 'BASIC', 'BUSINESS', 'PRO_PLUS', 'PRO', 'ENTERPRISE'],
      default: 'PRO',
    },
    billingCycle: {
      type: String,
      enum: ['FREE_FOREVER', 'TRIAL_1M', 'MONTHLY', 'YEARLY'],
      default: 'TRIAL_1M',
    },
    subscriptionExpiresAt: { type: Date, default: null },
    brandPrimaryColor: { type: String, trim: true, default: '#059669' },
    brandSecondaryColor: { type: String, trim: true, default: '#0F172A' },
    enabledModules: {
      type: [String],
      enum: [...ALL_TENANT_MODULES],
      default: () => [...ALL_TENANT_MODULES],
    },
  },
  { timestamps: true }
);

businessSchema.index(
  { slug: 1 },
  { unique: true, partialFilterExpression: { slug: { $type: 'string', $gt: '' } } }
);

export const Business = mongoose.model<IBusiness>('Business', businessSchema);
