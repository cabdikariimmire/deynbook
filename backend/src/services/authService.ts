import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt, { SignOptions } from 'jsonwebtoken';
import mongoose from 'mongoose';
import {
  ALL_TENANT_MODULES,
  Business,
  Settings,
  User,
  RefreshSession,
  IUser,
  IBusiness,
  slugifyBusinessName,
  getPlanLimits,
} from '../models/index.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { formatPhoneWithPlus, normalizePhone } from '../utils/phone.js';
import { logActivity } from './activityService.js';
import { issueWhatsAppOtp, verifyAndConsumeOtp } from './otpService.js';

const BCRYPT_ROUNDS = env.isTest ? 8 : 12;

export function hashOpaqueToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signAccessToken(user: Pick<IUser, '_id' | 'businessId' | 'role'>): string {
  return jwt.sign(
    {
      sub: user._id.toString(),
      bid: user.businessId.toString(),
      role: user.role,
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'] }
  );
}

export async function createRefreshSession(params: {
  userId: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  familyId?: string;
  ipAddress?: string;
  userAgent?: string;
}): Promise<{ rawToken: string; tokenHash: string; familyId: string }> {
  const rawToken = crypto.randomBytes(48).toString('hex');
  const tokenHash = hashOpaqueToken(rawToken);
  const familyId = params.familyId || crypto.randomUUID();
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

  await RefreshSession.create({
    userId: params.userId,
    businessId: params.businessId,
    tokenHash,
    familyId,
    expiresAt,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  return { rawToken, tokenHash, familyId };
}

export function serializeUser(user: IUser | (Omit<IUser, 'passwordHash'> & { _id: any })) {
  return {
    id: user._id.toString(),
    businessId: user.businessId.toString(),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone ?? '',
    phoneVerified: Boolean((user as any).phoneVerified),
    role: user.role,
    isActive: user.isActive,
    customerAccessMode: user.customerAccessMode,
    permittedCustomerIds: (user.permittedCustomerIds ?? []).map((id: any) => id.toString()),
    lastLoginAt: user.lastLoginAt ?? null,
    createdAt: user.createdAt,
  };
}

export function computeSubscriptionMeta(business: {
  billingCycle?: string;
  subscriptionExpiresAt?: Date | string | null;
}) {
  const billingCycle = (business.billingCycle || 'TRIAL_1M') as
    | 'FREE_FOREVER'
    | 'TRIAL_1M'
    | 'MONTHLY'
    | 'YEARLY';
  const rawExp = business.subscriptionExpiresAt ? new Date(business.subscriptionExpiresAt) : null;
  if (billingCycle === 'FREE_FOREVER' || !rawExp) {
    return {
      billingCycle,
      subscriptionExpiresAt: null,
      isSubscriptionExpired: false,
      daysRemaining: null as number | null,
    };
  }
  const diffMs = rawExp.getTime() - Date.now();
  const daysRemaining = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  return {
    billingCycle,
    subscriptionExpiresAt: rawExp.toISOString(),
    isSubscriptionExpired: diffMs <= 0,
    daysRemaining: Math.max(0, daysRemaining),
  };
}

export function serializeBusiness(business: IBusiness | any) {
  const sub = computeSubscriptionMeta(business);
  const planLimits = getPlanLimits(business.plan ?? 'PRO', sub.billingCycle);
  return {
    id: business._id.toString(),
    name: business.name,
    slug: business.slug || slugifyBusinessName(business.name || 'business'),
    logoDataUrl: business.logoDataUrl ?? null,
    phone: business.phone,
    address: business.address ?? '',
    currency: business.currency,
    minorUnitDigits: business.minorUnitDigits,
    timezone: business.timezone,
    defaultLanguage: business.defaultLanguage,
    status: business.status ?? 'ACTIVE',
    plan: business.plan ?? 'PRO',
    billingCycle: sub.billingCycle,
    subscriptionExpiresAt: sub.subscriptionExpiresAt,
    isSubscriptionExpired: sub.isSubscriptionExpired,
    daysRemaining: sub.daysRemaining,
    planLimits,
    brandPrimaryColor: business.brandPrimaryColor ?? '#059669',
    brandSecondaryColor: business.brandSecondaryColor ?? '#0F172A',
    enabledModules:
      Array.isArray(business.enabledModules) && business.enabledModules.length > 0
        ? business.enabledModules
        : [...ALL_TENANT_MODULES],
    createdAt: business.createdAt,
  };
}

export interface SetupBusinessInput {
  businessName: string;
  businessPhone: string;
  businessAddress?: string;
  currency?: string;
  timezone?: string;
  defaultLanguage?: 'so' | 'en';
  fullName: string;
  email?: string;
  phone?: string;
  phoneVerified?: boolean;
  password?: string;
  passwordHashPrecomputed?: string;
  ipAddress?: string;
  userAgent?: string;
  requireEmptyDatabase?: boolean;
}

export async function createBusinessAndOwner(input: SetupBusinessInput) {
  if (input.requireEmptyDatabase) {
    const existingCount = await User.countDocuments();
    if (existingCount > 0) {
      throw new AppError(
        409,
        'ALREADY_INITIALIZED',
        'Initial owner setup has already been completed. Please sign in.'
      );
    }
  }

  const rawPhone = input.phone || input.businessPhone;
  let phoneNormalized: string | undefined;
  let formattedPhone = rawPhone;
  if (rawPhone) {
    try {
      phoneNormalized = normalizePhone(rawPhone);
      formattedPhone = formatPhoneWithPlus(phoneNormalized);
    } catch {
      phoneNormalized = undefined;
    }
  }

  const resolvedEmail =
    input.email && input.email.trim()
      ? input.email.trim().toLowerCase()
      : phoneNormalized
      ? `u${phoneNormalized}@phone.deynbook.local`
      : '';

  if (!resolvedEmail) {
    throw new AppError(400, 'IDENTITY_REQUIRED', 'Email or valid phone number is required.');
  }

  const existingEmail = await User.findOne({ email: resolvedEmail }).lean();
  if (existingEmail) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
  }

  if (phoneNormalized) {
    const existingPhone = await User.findOne({ phoneNormalized }).lean();
    if (existingPhone) {
      throw new AppError(409, 'PHONE_EXISTS', 'An account with this phone number already exists.');
    }
  }

  const passwordHash =
    input.passwordHashPrecomputed || (await bcrypt.hash(input.password || '', BCRYPT_ROUNDS));
  const currency = (input.currency || 'USD').toUpperCase();
  const minorUnitDigits = currency === 'SOS' ? 0 : 2;

  const session = await mongoose.startSession();
  let createdBusiness!: IBusiness;
  let createdUser!: IUser;

  try {
    await session.withTransaction(async () => {
      const baseSlug = slugifyBusinessName(input.businessName);
      const slugTaken = await Business.exists({ slug: baseSlug }).session(session);
      const uniqueSlug = slugTaken ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;

      const [biz] = await Business.create(
        [
          {
            name: input.businessName,
            slug: uniqueSlug,
            phone: formattedPhone || input.businessPhone,
            address: input.businessAddress || '',
            currency,
            minorUnitDigits,
            timezone: input.timezone || 'Africa/Mogadishu',
            defaultLanguage: input.defaultLanguage || 'so',
            status: 'ACTIVE',
            plan: 'PRO',
            brandPrimaryColor: '#059669',
            brandSecondaryColor: '#0F172A',
            enabledModules: [...ALL_TENANT_MODULES],
          },
        ],
        { session }
      );
      createdBusiness = biz;

      await Settings.create([{ businessId: biz._id }], { session });

      const [owner] = await User.create(
        [
          {
            businessId: biz._id,
            fullName: input.fullName,
            email: resolvedEmail,
            phone: formattedPhone || input.businessPhone,
            phoneNormalized,
            phoneVerified: Boolean(input.phoneVerified),
            passwordHash,
            role: 'OWNER',
            isActive: true,
            customerAccessMode: 'ALL',
            lastLoginAt: new Date(),
          },
        ],
        { session }
      );
      createdUser = owner;

      await logActivity({
        user: {
          userId: owner._id,
          businessId: biz._id,
          fullName: owner.fullName,
          role: owner.role,
        },
        action: 'OWNER_SETUP',
        entityType: 'Business',
        entityId: biz._id,
        description: `Business "${biz.name}" initialized by owner ${owner.fullName}.`,
        ipAddress: input.ipAddress,
        session,
      });
    });
  } finally {
    await session.endSession();
  }

  const accessToken = signAccessToken(createdUser);
  const refresh = await createRefreshSession({
    userId: createdUser._id,
    businessId: createdBusiness._id,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  return {
    user: serializeUser(createdUser),
    business: serializeBusiness(createdBusiness),
    accessToken,
    refreshToken: refresh.rawToken,
  };
}

export async function loginUser(params: {
  identifier: string;
  password: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const raw = params.identifier.trim();
  let user: IUser | null = null;

  if (raw.includes('@')) {
    user = await User.findOne({ email: raw.toLowerCase() }).select('+passwordHash');
  } else {
    let phoneNormalized: string | null = null;
    try {
      phoneNormalized = normalizePhone(raw);
    } catch {
      phoneNormalized = null;
    }
    if (phoneNormalized) {
      user = await User.findOne({ phoneNormalized }).select('+passwordHash');
    }
    if (!user) {
      user = await User.findOne({ email: raw.toLowerCase() }).select('+passwordHash');
    }
  }

  if (!user || !user.isActive) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid phone/email or password.');
  }

  const ok = await bcrypt.compare(params.password, user.passwordHash);
  if (!ok) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid phone/email or password.');
  }

  const business = await Business.findById(user.businessId);
  if (!business) {
    throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Associated business not found.');
  }
  if (user.role !== 'SUPERADMIN' && business.status === 'SUSPENDED') {
    throw new AppError(
      403,
      'TENANT_SUSPENDED',
      'This business account is currently suspended. Contact platform support.'
    );
  }

  user.lastLoginAt = new Date();
  await user.save();

  const accessToken = signAccessToken(user);
  const refresh = await createRefreshSession({
    userId: user._id,
    businessId: user.businessId,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  await logActivity({
    user: {
      userId: user._id,
      businessId: user.businessId,
      fullName: user.fullName,
      role: user.role,
    },
    action: 'AUTH_LOGIN',
    entityType: 'User',
    entityId: user._id,
    description: `${user.fullName} signed in.`,
    ipAddress: params.ipAddress,
  });

  return {
    user: serializeUser(user),
    business: serializeBusiness(business),
    accessToken,
    refreshToken: refresh.rawToken,
  };
}

export async function requestRegistrationOtp(input: {
  businessName: string;
  fullName: string;
  phone: string;
  email?: string;
  password: string;
  currency?: string;
  timezone?: string;
  defaultLanguage?: 'so' | 'en';
}) {
  const phoneNormalized = normalizePhone(input.phone);
  const existingPhone = await User.findOne({ phoneNormalized }).lean();
  if (existingPhone) {
    throw new AppError(409, 'PHONE_EXISTS', 'An account with this phone number already exists.');
  }

  if (input.email && input.email.trim()) {
    const existingEmail = await User.findOne({ email: input.email.trim().toLowerCase() }).lean();
    if (existingEmail) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const otpResult = await issueWhatsAppOtp({
    phoneNormalized,
    purpose: 'REGISTER',
    payload: {
      businessName: input.businessName,
      fullName: input.fullName,
      phone: formatPhoneWithPlus(phoneNormalized),
      email: input.email?.trim() || '',
      passwordHash,
      currency: input.currency || 'USD',
      timezone: input.timezone || 'Africa/Mogadishu',
      defaultLanguage: input.defaultLanguage || 'so',
    },
  });

  return {
    phone: formatPhoneWithPlus(phoneNormalized),
    expiresInSeconds: otpResult.expiresInSeconds,
    via: otpResult.via,
  };
}

export async function verifyRegistrationOtpAndCreateTenant(params: {
  phone: string;
  otp: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const phoneNormalized = normalizePhone(params.phone);
  const { payload } = await verifyAndConsumeOtp({
    phoneNormalized,
    purpose: 'REGISTER',
    code: params.otp,
  });

  if (!payload || !payload.businessName || !payload.passwordHash) {
    throw new AppError(400, 'REGISTRATION_DATA_EXPIRED', 'Registration session expired. Please try again.');
  }

  return createBusinessAndOwner({
    businessName: String(payload.businessName),
    businessPhone: String(payload.phone || formatPhoneWithPlus(phoneNormalized)),
    fullName: String(payload.fullName),
    email: payload.email ? String(payload.email) : undefined,
    phone: String(payload.phone || formatPhoneWithPlus(phoneNormalized)),
    phoneVerified: true,
    passwordHashPrecomputed: String(payload.passwordHash),
    currency: String(payload.currency || 'USD'),
    timezone: String(payload.timezone || 'Africa/Mogadishu'),
    defaultLanguage: (payload.defaultLanguage as 'so' | 'en') || 'so',
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
    requireEmptyDatabase: false,
  });
}

export async function requestForgotPasswordOtp(phone: string) {
  const phoneNormalized = normalizePhone(phone);
  const user = await User.findOne({ phoneNormalized, isActive: true }).lean();
  if (!user) {
    throw new AppError(
      404,
      'ACCOUNT_NOT_FOUND',
      'No active account was found with this phone number.'
    );
  }

  const otpResult = await issueWhatsAppOtp({
    phoneNormalized,
    purpose: 'FORGOT_PASSWORD',
    payload: { userId: user._id.toString() },
  });

  return {
    phone: formatPhoneWithPlus(phoneNormalized),
    expiresInSeconds: otpResult.expiresInSeconds,
    via: otpResult.via,
  };
}

export async function verifyForgotPasswordOtpAndLogin(params: {
  phone: string;
  otp: string;
  newPassword?: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const phoneNormalized = normalizePhone(params.phone);
  await verifyAndConsumeOtp({
    phoneNormalized,
    purpose: 'FORGOT_PASSWORD',
    code: params.otp,
  });

  const user = await User.findOne({ phoneNormalized, isActive: true });
  if (!user) {
    throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'User account not found.');
  }

  const business = await Business.findById(user.businessId);
  if (!business) {
    throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Business not found.');
  }
  if (user.role !== 'SUPERADMIN' && business.status === 'SUSPENDED') {
    throw new AppError(403, 'TENANT_SUSPENDED', 'This business account is suspended.');
  }

  if (params.newPassword && params.newPassword.trim().length >= 8) {
    user.passwordHash = await bcrypt.hash(params.newPassword.trim(), BCRYPT_ROUNDS);
  }
  user.phoneVerified = true;
  user.lastLoginAt = new Date();
  await user.save();

  const accessToken = signAccessToken(user);
  const refresh = await createRefreshSession({
    userId: user._id,
    businessId: user.businessId,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  await logActivity({
    user: {
      userId: user._id,
      businessId: user.businessId,
      fullName: user.fullName,
      role: user.role,
    },
    action: 'AUTH_OTP_RECOVERY_LOGIN',
    entityType: 'User',
    entityId: user._id,
    description: `${user.fullName} verified WhatsApp OTP and signed straight into dashboard.`,
    ipAddress: params.ipAddress,
  });

  return {
    user: serializeUser(user),
    business: serializeBusiness(business),
    accessToken,
    refreshToken: refresh.rawToken,
  };
}

export async function rotateRefreshToken(params: {
  rawRefreshToken: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const tokenHash = hashOpaqueToken(params.rawRefreshToken);
  const session = await RefreshSession.findOne({ tokenHash });

  if (!session) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh session not found or expired.');
  }

  // Reuse detection: if token was already revoked, revoke entire family
  if (session.revokedAt) {
    await RefreshSession.updateMany(
      { familyId: session.familyId, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    );
    throw new AppError(
      401,
      'REFRESH_TOKEN_REUSE',
      'Refresh token reuse detected. All sessions in this family were revoked.'
    );
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    throw new AppError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh session has expired.');
  }

  const user = await User.findById(session.userId);
  if (!user || !user.isActive) {
    throw new AppError(401, 'UNAUTHORIZED', 'Account is inactive.');
  }

  const business = await Business.findById(user.businessId);
  if (!business) {
    throw new AppError(401, 'UNAUTHORIZED', 'Business not found.');
  }

  const nextRefresh = await createRefreshSession({
    userId: user._id,
    businessId: user.businessId,
    familyId: session.familyId,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  session.revokedAt = new Date();
  session.replacedByTokenHash = nextRefresh.tokenHash;
  await session.save();

  const accessToken = signAccessToken(user);

  return {
    user: serializeUser(user),
    business: serializeBusiness(business),
    accessToken,
    refreshToken: nextRefresh.rawToken,
  };
}

export async function revokeRefreshToken(rawRefreshToken?: string): Promise<void> {
  if (!rawRefreshToken) return;
  const tokenHash = hashOpaqueToken(rawRefreshToken);
  await RefreshSession.updateOne(
    { tokenHash, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );
}

export async function requestPasswordReset(email: string): Promise<{ resetToken?: string }> {
  const user = await User.findOne({ email: email.toLowerCase(), isActive: true });
  if (!user) {
    // Do not reveal account existence
    return {};
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.resetPasswordTokenHash = hashOpaqueToken(rawToken);
  user.resetPasswordExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  // In production, integrate an SMTP / transactional email provider here.
  // Return token only in non-production environments for local/automated testing.
  return env.isProd ? {} : { resetToken: rawToken };
}

export async function resetPasswordWithToken(rawToken: string, newPassword: string): Promise<void> {
  const tokenHash = hashOpaqueToken(rawToken);
  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpiresAt: { $gt: new Date() },
  }).select('+resetPasswordTokenHash');

  if (!user) {
    throw new AppError(400, 'INVALID_RESET_TOKEN', 'Reset token is invalid or has expired.');
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  user.resetPasswordTokenHash = undefined;
  user.resetPasswordExpiresAt = undefined;
  await user.save();

  await RefreshSession.updateMany(
    { userId: user._id, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );
}

export async function changeUserPassword(
  userId: mongoose.Types.ObjectId,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  }
  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) {
    throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect.');
  }
  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await user.save();

  await RefreshSession.updateMany(
    { userId: user._id, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}
