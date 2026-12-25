import { Router, Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import {
  ActivityLog,
  ALL_TENANT_MODULES,
  Business,
  Counter,
  Customer,
  Debt,
  FinancialReversal,
  Notification,
  OtpVerification,
  Payment,
  PaymentAllocation,
  RefreshSession,
  Reminder,
  Settings,
  slugifyBusinessName,
  User,
} from '../models/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { whatsappGateway } from '../services/whatsappService.js';
import { createBusinessAndOwner, hashPassword } from '../services/authService.js';
import { logActivity } from '../services/activityService.js';
import { normalizePhone } from '../utils/phone.js';
import { buildPaginationMeta, sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';
import { isValidTimeZone } from '../utils/timezone.js';

const router = Router();
router.use(authenticate, authorize('SUPERADMIN'));

const testMsgSchema = z.object({
  phone: z.string().trim().min(6).max(40),
  message: z.string().trim().min(2).max(500).optional(),
});

const tenantStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED']),
});

const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Expected #RRGGBB hex color');

const createTenantSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{2,64}$/, 'Slug can only contain lowercase letters, numbers, and hyphens')
    .optional()
    .or(z.literal('')),
  phone: z.string().trim().min(6).max(40),
  address: z.string().trim().max(250).optional().default(''),
  plan: z.enum(['FREE', 'PRO', 'ENTERPRISE']).optional().default('PRO'),
  brandPrimaryColor: hexColorSchema.optional().default('#059669'),
  brandSecondaryColor: hexColorSchema.optional().default('#0F172A'),
  currency: z.string().trim().length(3).transform((v) => v.toUpperCase()).optional().default('USD'),
  timezone: z.string().trim().refine(isValidTimeZone, 'Invalid timezone').optional().default('Africa/Mogadishu'),
  defaultLanguage: z.enum(['so', 'en']).optional().default('so'),
  ownerName: z.string().trim().min(2).max(120),
  ownerEmail: z.string().trim().email().optional().or(z.literal('')),
  ownerPassword: z.string().min(8).max(128),
  enabledModules: z.array(z.enum(ALL_TENANT_MODULES)).optional(),
});

const updateTenantSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{2,64}$/, 'Invalid slug')
    .optional(),
  phone: z.string().trim().min(6).max(40).optional(),
  address: z.string().trim().max(250).optional(),
  plan: z.enum(['FREE', 'PRO', 'ENTERPRISE']).optional(),
  brandPrimaryColor: hexColorSchema.optional(),
  brandSecondaryColor: hexColorSchema.optional(),
  timezone: z.string().trim().refine(isValidTimeZone, 'Invalid timezone').optional(),
});

const updateModulesSchema = z.object({
  enabledModules: z.array(z.enum(ALL_TENANT_MODULES)).min(1, 'At least one module must remain enabled'),
});

const resetPasswordSchema = z.object({
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const createPlatformUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(40),
  email: z.string().trim().email().optional().or(z.literal('')),
  password: z.string().min(8).max(128),
  role: z.enum(['SUPERADMIN', 'OWNER', 'MANAGER', 'EMPLOYEE']),
  businessId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid business ID'),
});

const updatePlatformUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(6).max(40).optional(),
  email: z.string().trim().email().optional(),
  role: z.enum(['SUPERADMIN', 'OWNER', 'MANAGER', 'EMPLOYEE']).optional(),
  businessId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).max(128).optional(),
});

// ======================== WHATSAPP QR GATEWAY ========================

router.get('/whatsapp/status', (_req: Request, res: Response) => {
  return sendSuccess(res, whatsappGateway.getStatus());
});

router.post('/whatsapp/connect', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const status = await whatsappGateway.startSession();
    return sendSuccess(res, status);
  } catch (err) {
    next(err);
  }
});

router.post('/whatsapp/disconnect', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const status = await whatsappGateway.disconnectSession(true);
    return sendSuccess(res, status);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/whatsapp/test',
  validateBody(testMsgSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const phoneNormalized = normalizePhone(req.body.phone);
      const text =
        req.body.message ||
        'DeynBook Superadmin Test: WhatsApp OTP gateway is connected and working!';
      const result = await whatsappGateway.sendTextMessage(phoneNormalized, text);
      return sendSuccess(res, { sent: true, phone: `+${phoneNormalized}`, via: result.via });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/whatsapp/otp-logs', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const records = await OtpVerification.find()
      .sort({ createdAt: -1 })
      .limit(25)
      .lean();
    const now = Date.now();
    return sendSuccess(
      res,
      records.map((r) => ({
        id: r._id.toString(),
        phone: `+${r.phoneNormalized}`,
        purpose: r.purpose,
        attempts: r.attempts,
        status: r.consumedAt
          ? 'VERIFIED'
          : new Date(r.expiresAt).getTime() <= now
          ? 'EXPIRED'
          : 'PENDING',
        createdAt: r.createdAt,
        expiresAt: r.expiresAt,
      }))
    );
  } catch (err) {
    next(err);
  }
});

// ======================== TENANT BUSINESSES ========================

router.get('/tenants', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = String(req.query.search ?? '').trim();
    const filter: Record<string, any> = {};
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { slug: rx }, { phone: rx }];
    }

    const [allBusinesses, businesses, totalUsers] = await Promise.all([
      Business.find().select('status').lean(),
      Business.find(filter).sort({ createdAt: -1 }).lean(),
      User.countDocuments(),
    ]);

    const businessIds = businesses.map((b) => b._id);

    const [owners, customerCounts, userCounts, debtCounts] = await Promise.all([
      User.find({ businessId: { $in: businessIds }, role: 'OWNER' })
        .select('businessId fullName email phone phoneVerified')
        .lean(),
      Customer.aggregate([
        { $match: { businessId: { $in: businessIds } } },
        { $group: { _id: '$businessId', count: { $sum: 1 } } },
      ]),
      User.aggregate([
        { $match: { businessId: { $in: businessIds }, role: { $ne: 'SUPERADMIN' } } },
        { $group: { _id: '$businessId', count: { $sum: 1 } } },
      ]),
      Debt.aggregate([
        { $match: { businessId: { $in: businessIds }, isReversed: false } },
        {
          $group: {
            _id: '$businessId',
            count: { $sum: 1 },
            outstandingMinor: { $sum: '$remainingAmountMinor' },
          },
        },
      ]),
    ]);

    const ownerByBiz = new Map(owners.map((o) => [o.businessId.toString(), o]));
    const custByBiz = new Map(customerCounts.map((c: any) => [c._id.toString(), c.count]));
    const userByBiz = new Map(userCounts.map((u: any) => [u._id.toString(), u.count]));
    const debtByBiz = new Map(debtCounts.map((d: any) => [d._id.toString(), d]));

    const tenants = businesses.map((b: any) => {
      const id = b._id.toString();
      const owner = ownerByBiz.get(id);
      const debtAgg = debtByBiz.get(id);
      const enabledModules =
        Array.isArray(b.enabledModules) && b.enabledModules.length > 0
          ? b.enabledModules
          : [...ALL_TENANT_MODULES];

      const billingCycle = (b.billingCycle ?? 'TRIAL_1M') as
        | 'FREE_FOREVER'
        | 'TRIAL_1M'
        | 'MONTHLY'
        | 'YEARLY';
      const expDate = b.subscriptionExpiresAt ? new Date(b.subscriptionExpiresAt) : null;
      const diffMs = expDate ? expDate.getTime() - Date.now() : null;
      const isSubscriptionExpired =
        billingCycle !== 'FREE_FOREVER' && diffMs !== null && diffMs <= 0;
      const daysRemaining =
        billingCycle === 'FREE_FOREVER' || diffMs === null
          ? null
          : Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));

      return {
        id,
        name: b.name,
        slug: b.slug || slugifyBusinessName(b.name),
        phone: b.phone,
        address: b.address ?? '',
        currency: b.currency,
        timezone: b.timezone,
        status: b.status ?? 'ACTIVE',
        plan: b.plan ?? 'PRO',
        billingCycle,
        subscriptionExpiresAt: expDate ? expDate.toISOString() : null,
        isSubscriptionExpired,
        daysRemaining,
        brandPrimaryColor: b.brandPrimaryColor ?? '#059669',
        brandSecondaryColor: b.brandSecondaryColor ?? '#0F172A',
        enabledModules,
        totalModules: ALL_TENANT_MODULES.length,
        ownerId: owner?._id?.toString() ?? null,
        ownerName: owner?.fullName ?? 'Unassigned',
        ownerPhone: owner?.phone ?? b.phone,
        ownerEmail: owner?.email ?? '',
        ownerPhoneVerified: owner?.phoneVerified ?? false,
        customerCount: custByBiz.get(id) ?? 0,
        staffCount: userByBiz.get(id) ?? 0,
        activeDebtCount: debtAgg?.count ?? 0,
        outstandingMinor: debtAgg?.outstandingMinor ?? 0,
        createdAt: b.createdAt,
      };
    });

    return sendSuccess(res, {
      totalTenants: allBusinesses.length,
      activeTenants: allBusinesses.filter((t: any) => (t.status ?? 'ACTIVE') === 'ACTIVE').length,
      suspendedTenants: allBusinesses.filter((t: any) => t.status === 'SUSPENDED').length,
      totalUsers,
      allModules: [...ALL_TENANT_MODULES],
      tenants,
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/tenants',
  validateBody(createTenantSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await createBusinessAndOwner({
        businessName: req.body.businessName,
        businessPhone: req.body.phone,
        businessAddress: req.body.address,
        currency: req.body.currency,
        timezone: req.body.timezone,
        defaultLanguage: req.body.defaultLanguage,
        fullName: req.body.ownerName,
        email: req.body.ownerEmail || undefined,
        phone: req.body.phone,
        phoneVerified: true,
        password: req.body.ownerPassword,
        ipAddress: req.ip,
        requireEmptyDatabase: false,
      });

      const biz = await Business.findById(created.business.id);
      if (biz) {
        if (req.body.slug) biz.slug = req.body.slug;
        biz.plan = req.body.plan;
        biz.brandPrimaryColor = req.body.brandPrimaryColor;
        biz.brandSecondaryColor = req.body.brandSecondaryColor;
        if (req.body.enabledModules?.length) {
          biz.enabledModules = req.body.enabledModules;
        }
        await biz.save();
      }

      await logActivity({
        user: req.user!,
        action: 'TENANT_CREATED',
        entityType: 'Business',
        entityId: biz?._id,
        description: `Superadmin created tenant "${req.body.businessName}" (plan: ${req.body.plan}).`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, { id: created.business.id, name: req.body.businessName }, 201);
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/tenants/:id',
  validateBody(updateTenantSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const biz = await Business.findById(req.params.id);
      if (!biz) throw new AppError(404, 'TENANT_NOT_FOUND', 'Tenant business not found.');

      if (req.body.name !== undefined) biz.name = req.body.name;
      if (req.body.slug !== undefined) biz.slug = req.body.slug;
      if (req.body.phone !== undefined) biz.phone = req.body.phone;
      if (req.body.address !== undefined) biz.address = req.body.address;
      if (req.body.plan !== undefined) biz.plan = req.body.plan;
      if (req.body.brandPrimaryColor !== undefined) {
        biz.brandPrimaryColor = req.body.brandPrimaryColor;
      }
      if (req.body.brandSecondaryColor !== undefined) {
        biz.brandSecondaryColor = req.body.brandSecondaryColor;
      }
      if (req.body.timezone !== undefined) biz.timezone = req.body.timezone;

      await biz.save();

      await logActivity({
        user: req.user!,
        action: 'TENANT_UPDATED',
        entityType: 'Business',
        entityId: biz._id,
        description: `Superadmin updated tenant "${biz.name}" (plan: ${biz.plan}).`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, { id: biz._id.toString(), name: biz.name, slug: biz.slug, plan: biz.plan });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/tenants/:id/modules',
  validateBody(updateModulesSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const biz = await Business.findById(req.params.id);
      if (!biz) throw new AppError(404, 'TENANT_NOT_FOUND', 'Tenant business not found.');

      biz.enabledModules = Array.from(new Set(req.body.enabledModules));
      await biz.save();

      await logActivity({
        user: req.user!,
        action: 'TENANT_MODULES_UPDATED',
        entityType: 'Business',
        entityId: biz._id,
        description: `Superadmin updated enabled modules for "${biz.name}" (${biz.enabledModules.length}/${ALL_TENANT_MODULES.length}).`,
        metadata: { enabledModules: biz.enabledModules },
        ipAddress: req.ip,
      });

      return sendSuccess(res, { id: biz._id.toString(), enabledModules: biz.enabledModules });
    } catch (err) {
      next(err);
    }
  }
);

const PLAN_ENUM = z.enum(['FREE', 'STARTER', 'BASIC', 'BUSINESS', 'PRO_PLUS', 'PRO', 'ENTERPRISE']);

const updatePlanSchema = z.object({
  plan: PLAN_ENUM,
  billingCycle: z.enum(['FREE_FOREVER', 'TRIAL_1M', 'MONTHLY', 'YEARLY']),
  extendFromCurrent: z.boolean().optional().default(false),
  customDays: z.number().int().min(1).max(3650).optional(),
});

router.patch(
  '/tenants/:id/plan',
  validateBody(updatePlanSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const biz = await Business.findById(req.params.id);
      if (!biz) throw new AppError(404, 'TENANT_NOT_FOUND', 'Tenant business not found.');

      const { plan, billingCycle, extendFromCurrent, customDays } = req.body;
      biz.plan = plan;
      biz.billingCycle = billingCycle;

      if (billingCycle === 'FREE_FOREVER') {
        biz.subscriptionExpiresAt = null;
      } else {
        const daysToAdd =
          customDays ?? (billingCycle === 'YEARLY' ? 365 : 30);
        const baseTime =
          extendFromCurrent &&
          biz.subscriptionExpiresAt &&
          biz.subscriptionExpiresAt.getTime() > Date.now()
            ? biz.subscriptionExpiresAt.getTime()
            : Date.now();
        biz.subscriptionExpiresAt = new Date(baseTime + daysToAdd * 24 * 60 * 60 * 1000);
      }

      // Ensure reactivated if assigning a fresh active plan
      if (biz.status === 'SUSPENDED') {
        biz.status = 'ACTIVE';
      }

      await biz.save();

      await logActivity({
        user: req.user!,
        action: 'TENANT_PLAN_UPDATED',
        entityType: 'Business',
        entityId: biz._id,
        description: `Superadmin assigned ${plan} (${billingCycle}) to "${biz.name}"${
          biz.subscriptionExpiresAt
            ? ` until ${biz.subscriptionExpiresAt.toISOString().slice(0, 10)}`
            : ' (never expires)'
        }.`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, {
        id: biz._id.toString(),
        plan: biz.plan,
        billingCycle: biz.billingCycle,
        subscriptionExpiresAt: biz.subscriptionExpiresAt
          ? biz.subscriptionExpiresAt.toISOString()
          : null,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/tenants/:id/reset-owner-password',
  validateBody(resetPasswordSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const owner = await User.findOne({ businessId: req.params.id, role: 'OWNER' });
      if (!owner) throw new AppError(404, 'OWNER_NOT_FOUND', 'Tenant owner account not found.');

      owner.passwordHash = await hashPassword(req.body.newPassword);
      await owner.save();

      await RefreshSession.updateMany(
        { userId: owner._id, revokedAt: { $exists: false } },
        { $set: { revokedAt: new Date() } }
      );

      await logActivity({
        user: req.user!,
        action: 'TENANT_OWNER_PASSWORD_RESET',
        entityType: 'User',
        entityId: owner._id,
        description: `Superadmin reset password for tenant owner ${owner.fullName} (${owner.phone || owner.email}).`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, { reset: true, ownerName: owner.fullName });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/tenants/:id/status',
  validateBody(tenantStatusSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const biz = await Business.findById(req.params.id);
      if (!biz) throw new AppError(404, 'TENANT_NOT_FOUND', 'Tenant business not found.');
      biz.status = req.body.status;
      await biz.save();

      await logActivity({
        user: req.user!,
        action: req.body.status === 'SUSPENDED' ? 'TENANT_SUSPENDED' : 'TENANT_ACTIVATED',
        entityType: 'Business',
        entityId: biz._id,
        description: `Superadmin set tenant "${biz.name}" status to ${biz.status}.`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, { id: biz._id.toString(), status: biz.status });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/tenants/:id/backup.json', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const biz = await Business.findById(req.params.id).lean();
    if (!biz) throw new AppError(404, 'TENANT_NOT_FOUND', 'Tenant business not found.');

    const bid = biz._id;
    const [settings, users, customers, debts, payments, allocations, reversals, reminders] =
      await Promise.all([
        Settings.findOne({ businessId: bid }).lean(),
        User.find({ businessId: bid, role: { $ne: 'SUPERADMIN' } }).lean(),
        Customer.find({ businessId: bid }).lean(),
        Debt.find({ businessId: bid }).lean(),
        Payment.find({ businessId: bid }).lean(),
        PaymentAllocation.find({ businessId: bid }).lean(),
        FinancialReversal.find({ businessId: bid }).lean(),
        Reminder.find({ businessId: bid }).lean(),
      ]);

    const backupPayload = {
      exportedAt: new Date().toISOString(),
      platform: 'DeynBook',
      version: '1.0.0',
      tenant: biz,
      settings,
      users,
      customers,
      debts,
      payments,
      paymentAllocations: allocations,
      reversals,
      reminders,
    };

    const slug = (biz as any).slug || slugifyBusinessName(biz.name);
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="deynbook-backup-${slug}-${dateStamp}.json"`
    );
    return res.send(JSON.stringify(backupPayload, null, 2));
  } catch (err) {
    next(err);
  }
});

router.delete('/tenants/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const biz = await Business.findById(req.params.id);
    if (!biz) throw new AppError(404, 'TENANT_NOT_FOUND', 'Tenant business not found.');

    if (biz._id.equals(req.user!.businessId)) {
      throw new AppError(
        409,
        'CANNOT_DELETE_HOST_TENANT',
        'Cannot delete the primary workspace linked to your active Superadmin account.'
      );
    }

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const bid = biz._id;
        await Promise.all([
          Customer.deleteMany({ businessId: bid }).session(session),
          Debt.deleteMany({ businessId: bid }).session(session),
          Payment.deleteMany({ businessId: bid }).session(session),
          PaymentAllocation.deleteMany({ businessId: bid }).session(session),
          FinancialReversal.deleteMany({ businessId: bid }).session(session),
          Reminder.deleteMany({ businessId: bid }).session(session),
          Notification.deleteMany({ businessId: bid }).session(session),
          Settings.deleteMany({ businessId: bid }).session(session),
          Counter.deleteMany({ businessId: bid }).session(session),
          RefreshSession.deleteMany({ businessId: bid }).session(session),
          User.deleteMany({ businessId: bid, role: { $ne: 'SUPERADMIN' } }).session(session),
          Business.deleteOne({ _id: bid }).session(session),
        ]);

        await logActivity({
          user: req.user!,
          action: 'TENANT_DELETED',
          entityType: 'Business',
          entityId: bid,
          description: `Superadmin permanently deleted tenant "${biz.name}" (${(biz as any).slug || bid.toString()}).`,
          ipAddress: req.ip,
          session,
        });
      });
    } finally {
      await session.endSession();
    }

    return sendSuccess(res, { deleted: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

// ======================== PLATFORM USERS & AUDIT LOGS ========================

router.get('/users', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = String(req.query.search ?? '').trim();
    const roleFilter = String(req.query.role ?? '').toUpperCase();
    const businessIdFilter = String(req.query.businessId ?? '').trim();
    const statusFilter = String(req.query.status ?? '').toUpperCase();

    const filter: Record<string, any> = {};
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ fullName: rx }, { email: rx }, { phone: rx }];
    }
    if (['SUPERADMIN', 'OWNER', 'MANAGER', 'EMPLOYEE'].includes(roleFilter)) {
      filter.role = roleFilter;
    }
    if (/^[0-9a-fA-F]{24}$/.test(businessIdFilter)) {
      filter.businessId = businessIdFilter;
    }
    if (statusFilter === 'ACTIVE') filter.isActive = true;
    else if (statusFilter === 'INACTIVE') filter.isActive = false;

    const [allUsers, users] = await Promise.all([
      User.find().select('role isActive').lean(),
      User.find(filter)
        .populate('businessId', 'name slug status')
        .sort({ createdAt: -1 })
        .limit(200)
        .lean(),
    ]);

    return sendSuccess(res, {
      stats: {
        total: allUsers.length,
        superadmins: allUsers.filter((u) => u.role === 'SUPERADMIN').length,
        owners: allUsers.filter((u) => u.role === 'OWNER').length,
        staff: allUsers.filter((u) => u.role === 'MANAGER' || u.role === 'EMPLOYEE').length,
        active: allUsers.filter((u) => u.isActive).length,
        inactive: allUsers.filter((u) => !u.isActive).length,
      },
      users: users.map((u: any) => ({
        id: u._id.toString(),
        fullName: u.fullName,
        email: u.email,
        phone: u.phone ?? '',
        phoneVerified: Boolean(u.phoneVerified),
        role: u.role,
        isActive: u.isActive,
        businessId: u.businessId?._id?.toString() ?? '',
        businessName: u.businessId?.name ?? 'Platform',
        businessSlug: u.businessId?.slug ?? '',
        lastLoginAt: u.lastLoginAt ?? null,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/users',
  validateBody(createPlatformUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const biz = await Business.findById(req.body.businessId).lean();
      if (!biz) throw new AppError(404, 'TENANT_NOT_FOUND', 'Selected business not found.');

      const phoneNormalized = normalizePhone(req.body.phone);
      const existingPhone = await User.findOne({ phoneNormalized }).lean();
      if (existingPhone) {
        throw new AppError(409, 'PHONE_EXISTS', 'A user with this phone number already exists.');
      }

      const resolvedEmail =
        req.body.email && req.body.email.trim()
          ? req.body.email.trim().toLowerCase()
          : `u${phoneNormalized}@phone.deynbook.local`;

      const existingEmail = await User.findOne({ email: resolvedEmail }).lean();
      if (existingEmail) {
        throw new AppError(409, 'EMAIL_EXISTS', 'A user with this email already exists.');
      }

      const passwordHash = await hashPassword(req.body.password);
      const user = await User.create({
        businessId: biz._id,
        fullName: req.body.fullName,
        email: resolvedEmail,
        phone: `+${phoneNormalized}`,
        phoneNormalized,
        phoneVerified: true,
        passwordHash,
        role: req.body.role,
        isActive: true,
        customerAccessMode: 'ALL',
      });

      await logActivity({
        user: req.user!,
        action: 'PLATFORM_USER_CREATED',
        entityType: 'User',
        entityId: user._id,
        description: `Superadmin created ${user.role} user ${user.fullName} (+${phoneNormalized}) in "${biz.name}".`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, { id: user._id.toString(), fullName: user.fullName, role: user.role }, 201);
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/users/:id',
  validateBody(updatePlatformUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const target = await User.findById(req.params.id);
      if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      if (target._id.equals(req.user!.userId) && req.body.isActive === false) {
        throw new AppError(400, 'CANNOT_DISABLE_SELF', 'Cannot deactivate your own Superadmin account.');
      }

      if (req.body.fullName !== undefined) target.fullName = req.body.fullName;
      if (req.body.email !== undefined) target.email = req.body.email.toLowerCase();
      if (req.body.phone !== undefined) {
        const norm = normalizePhone(req.body.phone);
        target.phone = `+${norm}`;
        target.phoneNormalized = norm;
      }
      if (req.body.role !== undefined) target.role = req.body.role;
      if (req.body.businessId !== undefined) {
        target.businessId = new mongoose.Types.ObjectId(req.body.businessId);
      }
      if (req.body.isActive !== undefined) {
        target.isActive = req.body.isActive;
        if (!req.body.isActive) {
          await RefreshSession.updateMany(
            { userId: target._id, revokedAt: { $exists: false } },
            { $set: { revokedAt: new Date() } }
          );
        }
      }
      if (req.body.password) {
        target.passwordHash = await hashPassword(req.body.password);
        await RefreshSession.updateMany(
          { userId: target._id, revokedAt: { $exists: false } },
          { $set: { revokedAt: new Date() } }
        );
      }

      await target.save();

      await logActivity({
        user: req.user!,
        action: 'PLATFORM_USER_UPDATED',
        entityType: 'User',
        entityId: target._id,
        description: `Superadmin updated user ${target.fullName} (role: ${target.role}, active: ${target.isActive}).`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, { id: target._id.toString(), isActive: target.isActive, role: target.role });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/users/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
    if (target._id.equals(req.user!.userId)) {
      throw new AppError(400, 'CANNOT_DELETE_SELF', 'Cannot delete your own active Superadmin account.');
    }
    await RefreshSession.deleteMany({ userId: target._id });
    await target.deleteOne();

    await logActivity({
      user: req.user!,
      action: 'PLATFORM_USER_DELETED',
      entityType: 'User',
      entityId: target._id,
      description: `Superadmin deleted user ${target.fullName} (${target.phone || target.email}).`,
      ipAddress: req.ip,
    });

    return sendSuccess(res, { deleted: true });
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '30'), 10) || 30));

    const [total, logs] = await Promise.all([
      ActivityLog.countDocuments(),
      ActivityLog.find()
        .populate('businessId', 'name slug')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return sendSuccess(
      res,
      logs.map((l: any) => ({
        id: l._id.toString(),
        businessName: l.businessId?.name ?? 'Platform',
        actorName: l.actorName,
        actorRole: l.actorRole,
        action: l.action,
        entityType: l.entityType,
        description: l.description,
        createdAt: l.createdAt,
      })),
      200,
      buildPaginationMeta(page, limit, total)
    );
  } catch (err) {
    next(err);
  }
});

export default router;
