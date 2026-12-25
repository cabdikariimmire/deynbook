import { Router, Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Business, Customer, User, getPlanLimits } from '../models/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createUserSchema, updateUserSchema } from '../validators/schemas.js';
import { hashPassword, serializeUser } from '../services/authService.js';
import { logActivity } from '../services/activityService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';

const router = Router();
router.use(authenticate, authorize('OWNER'));

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const users = await User.find({ businessId: req.user!.businessId })
      .sort({ createdAt: 1 })
      .lean();
    return sendSuccess(res, users.map((u) => serializeUser(u as any)));
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  validateBody(createUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await User.findOne({ email: req.body.email }).lean();
      if (existing) {
        throw new AppError(409, 'EMAIL_EXISTS', 'A user with this email already exists.');
      }

      // Validate permittedCustomerIds belong to this business
      let permittedCustomerIds: mongoose.Types.ObjectId[] = [];
      if (req.body.permittedCustomerIds?.length) {
        const validCustomers = await Customer.find({
          _id: { $in: req.body.permittedCustomerIds },
          businessId: req.user!.businessId,
        })
          .select('_id')
          .lean();
        permittedCustomerIds = validCustomers.map((c) => c._id);
      }

      const biz = await Business.findById(req.user!.businessId).lean();
      if (biz) {
        const limits = getPlanLimits(biz.plan, biz.billingCycle);
        if (limits.maxUsers !== null) {
          const activeUsers = await User.countDocuments({
            businessId: req.user!.businessId,
            isActive: true,
          });
          if (activeUsers >= limits.maxUsers) {
            throw new AppError(
              403,
              'PLAN_USER_LIMIT',
              `Waxaad gaartay xadka shaqaalaha ee xirmadaada (${limits.maxUsers} user). Fadlan ku dallacsiiso xirmo ka sarreysa.`
            );
          }
        }
      }

      const passwordHash = await hashPassword(req.body.password);
      const user = await User.create({
        businessId: req.user!.businessId,
        fullName: req.body.fullName,
        email: req.body.email,
        phone: req.body.phone,
        passwordHash,
        role: req.body.role,
        customerAccessMode: req.body.customerAccessMode,
        permittedCustomerIds,
        isActive: true,
      });

      await logActivity({
        user: req.user!,
        action: 'USER_CREATED',
        entityType: 'User',
        entityId: user._id,
        description: `Created ${user.role} user ${user.fullName} (${user.email}).`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, serializeUser(user), 201);
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:id',
  validateBody(updateUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const target = await User.findOne({
        _id: req.params.id,
        businessId: req.user!.businessId,
      });
      if (!target) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      // Prevent owner from deactivating or demoting themselves if they are the only active owner
      if (target._id.equals(req.user!.userId)) {
        const activeOwners = await User.countDocuments({
          businessId: req.user!.businessId,
          role: 'OWNER',
          isActive: true,
        });
        if (
          activeOwners <= 1 &&
          (req.body.isActive === false || (req.body.role && req.body.role !== 'OWNER'))
        ) {
          throw new AppError(
            400,
            'LAST_OWNER_PROTECTED',
            'Cannot demote or deactivate the sole active business owner.'
          );
        }
      }

      if (req.body.fullName !== undefined) target.fullName = req.body.fullName;
      if (req.body.phone !== undefined) target.phone = req.body.phone;
      if (req.body.role !== undefined) target.role = req.body.role;
      if (req.body.isActive !== undefined) target.isActive = req.body.isActive;
      if (req.body.customerAccessMode !== undefined) {
        target.customerAccessMode = req.body.customerAccessMode;
      }
      if (req.body.permittedCustomerIds !== undefined) {
        const validCustomers = await Customer.find({
          _id: { $in: req.body.permittedCustomerIds },
          businessId: req.user!.businessId,
        })
          .select('_id')
          .lean();
        target.permittedCustomerIds = validCustomers.map((c) => c._id);
      }
      if (req.body.password) {
        target.passwordHash = await hashPassword(req.body.password);
      }

      await target.save();

      await logActivity({
        user: req.user!,
        action: 'USER_UPDATED',
        entityType: 'User',
        entityId: target._id,
        description: `Updated user ${target.fullName} (role: ${target.role}, active: ${target.isActive}).`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, serializeUser(target));
    } catch (err) {
      next(err);
    }
  }
);

export default router;
