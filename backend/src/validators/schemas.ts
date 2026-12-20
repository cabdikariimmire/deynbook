import { z } from 'zod';
import { isValidTimeZone } from '../utils/timezone.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
export const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid ObjectId format');
export const localDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date');

export const setupOwnerSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  businessPhone: z.string().trim().min(6).max(40),
  businessAddress: z.string().trim().max(250).optional().default(''),
  currency: z.string().trim().length(3).transform((v) => v.toUpperCase()).optional().default('USD'),
  timezone: z
    .string()
    .trim()
    .refine(isValidTimeZone, 'Invalid IANA timezone')
    .optional()
    .default('Africa/Mogadishu'),
  defaultLanguage: z.enum(['so', 'en']).optional().default('so'),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160).transform((v) => v.toLowerCase()),
  phone: z.string().trim().max(40).optional().default(''),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(3).optional(),
    email: z.string().trim().optional(),
    phone: z.string().trim().optional(),
    password: z.string().min(1),
  })
  .refine((d) => Boolean(d.identifier || d.email || d.phone), {
    message: 'Phone number or email is required',
  });

export const registerRequestOtpSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(40),
  email: z
    .string()
    .trim()
    .email()
    .max(160)
    .transform((v) => v.toLowerCase())
    .optional()
    .or(z.literal('')),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  currency: z.string().trim().length(3).transform((v) => v.toUpperCase()).optional().default('USD'),
  timezone: z
    .string()
    .trim()
    .refine(isValidTimeZone, 'Invalid IANA timezone')
    .optional()
    .default('Africa/Mogadishu'),
  defaultLanguage: z.enum(['so', 'en']).optional().default('so'),
});

export const registerVerifyOtpSchema = z.object({
  phone: z.string().trim().min(6).max(40),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});

export const forgotOtpRequestSchema = z.object({
  phone: z.string().trim().min(6).max(40),
});

export const forgotOtpVerifySchema = z.object({
  phone: z.string().trim().min(6).max(40),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
  newPassword: z.string().min(8).max(128).optional().or(z.literal('')),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().transform((v) => v.toLowerCase()),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16),
  newPassword: z.string().min(8).max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(40).optional(),
});

export const createUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160).transform((v) => v.toLowerCase()),
  phone: z.string().trim().max(40).optional().default(''),
  password: z.string().min(8).max(128),
  role: z.enum(['OWNER', 'MANAGER', 'EMPLOYEE']),
  customerAccessMode: z.enum(['ALL', 'ASSIGNED']).optional().default('ALL'),
  permittedCustomerIds: z.array(objectIdSchema).optional().default([]),
});

export const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  role: z.enum(['OWNER', 'MANAGER', 'EMPLOYEE']).optional(),
  isActive: z.boolean().optional(),
  customerAccessMode: z.enum(['ALL', 'ASSIGNED']).optional(),
  permittedCustomerIds: z.array(objectIdSchema).optional(),
  password: z.string().min(8).max(128).optional(),
});

export const createCustomerSchema = z.object({
  fullName: z.string().trim().min(2).max(140),
  phone: z.string().trim().min(6).max(40),
  altPhone: z.string().trim().max(40).optional().default(''),
  address: z.string().trim().max(250).optional().default(''),
  profileImage: z.string().trim().max(350_000).optional(),
  notes: z.string().trim().max(2000).optional().default(''),
});

export const updateCustomerSchema = createCustomerSchema.partial();

export const createDebtSchema = z
  .object({
    customerId: objectIdSchema.optional(),
    newCustomer: z
      .object({
        fullName: z.string().trim().min(2, 'Customer full name is required').max(140),
        phone: z.string().trim().min(6, 'Customer phone is required').max(40),
        address: z.string().trim().max(250).optional().default(''),
      })
      .optional(),
    amountMinor: z.number().int().positive(),
    category: z.enum(['CASH_LOAN', 'PRODUCT_PURCHASE', 'SERVICE', 'OTHER']).default('PRODUCT_PURCHASE'),
    description: z.string().trim().min(2).max(300),
    issuedAt: z.string().datetime().or(localDateSchema).optional(),
    dueDate: localDateSchema.nullable().optional(),
    notes: z.string().trim().max(1500).optional().default(''),
    idempotencyKey: z.string().trim().min(8).max(128).optional(),
  })
  .refine((d) => Boolean(d.customerId || d.newCustomer), {
    message: 'Either an existing customerId or newCustomer details must be provided.',
  });

export const createPaymentSchema = z.object({
  customerId: objectIdSchema,
  amountMinor: z.number().int().positive(),
  method: z.enum(['EVC_PLUS', 'ZAAD', 'SAHAL', 'CASH', 'BANK_TRANSFER', 'OTHER']),
  reference: z.string().trim().max(120).optional().default(''),
  paidAt: z.string().datetime().or(localDateSchema).optional(),
  notes: z.string().trim().max(1500).optional().default(''),
  targetDebtId: objectIdSchema.nullable().optional(),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const createReversalSchema = z.object({
  targetType: z.enum(['DEBT', 'PAYMENT']),
  targetId: objectIdSchema,
  reason: z.string().trim().min(5, 'Reason must be at least 5 characters').max(500),
});

export const logReminderSchema = z.object({
  customerId: objectIdSchema,
  debtId: objectIdSchema.nullable().optional(),
  type: z.enum(['UPCOMING', 'OVERDUE', 'CUSTOM']).default('OVERDUE'),
  templateName: z.string().trim().max(80).optional(),
  messageBody: z.string().trim().min(5).max(1500),
  reviewedConfirmed: z.literal(true, {
    errorMap: () => ({ message: 'User review confirmation is required before opening WhatsApp.' }),
  }),
});

export const updateSettingsSchema = z.object({
  businessName: z.string().trim().min(2).max(120).optional(),
  logoDataUrl: z.string().trim().max(350_000).nullable().optional(),
  phone: z.string().trim().min(6).max(40).optional(),
  address: z.string().trim().max(250).optional(),
  currency: z
    .string()
    .trim()
    .length(3)
    .transform((v) => v.toUpperCase())
    .optional(),
  timezone: z.string().trim().refine(isValidTimeZone, 'Invalid IANA timezone').optional(),
  defaultLanguage: z.enum(['so', 'en']).optional(),
  receiptFooter: z.string().trim().max(300).optional(),
  upcomingReminderDays: z.number().int().min(1).max(30).optional(),
  somaliReminderTemplate: z.string().trim().min(10).max(1000).optional(),
  englishReminderTemplate: z.string().trim().min(10).max(1000).optional(),
  customTemplates: z
    .array(
      z.object({
        key: z.string().trim().min(1).max(50),
        name: z.string().trim().min(1).max(80),
        language: z.enum(['so', 'en']),
        body: z.string().trim().min(5).max(1000),
      })
    )
    .optional(),
});
