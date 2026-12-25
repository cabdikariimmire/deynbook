import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Business, Customer, Product, StoredGood, nextReadableCode, getPlanLimits } from '../models/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';
import { logActivity } from '../services/activityService.js';

const router = Router();
router.use(authenticate);

function roundQty(n: number): number {
  return Math.round(n * 1000) / 1000;
}

const storedItemSchema = z.object({
  productId: z.string().trim().optional().nullable(),
  productName: z.string().trim().min(1, 'Product name is required').max(140),
  baseUnit: z.string().trim().min(1, 'Unit is required').max(40),
  packLabel: z.string().trim().max(60).optional().default(''),
  packCount: z.number().min(0).optional().default(0),
  unitsPerPack: z.number().min(0).optional().default(0),
  totalQuantity: z.number().positive('Quantity must be greater than 0'),
  notes: z.string().trim().max(500).optional().default(''),
});

const createStoredGoodsSchema = z
  .object({
    customerId: z.string().trim().optional(),
    newCustomer: z
      .object({
        fullName: z.string().trim().min(2, 'Customer name is required').max(120),
        phone: z.string().trim().min(6, 'Phone number is required').max(30),
        address: z.string().trim().max(240).optional().default(''),
      })
      .optional(),
    depositedAt: z.string().optional(),
    items: z.array(storedItemSchema).min(1, 'Add at least one stored item'),
  })
  .refine((d) => Boolean(d.customerId || d.newCustomer), {
    message: 'Select a customer or provide new customer details.',
  });

const withdrawSchema = z.object({
  quantity: z.number().positive('Withdrawal quantity must be greater than 0'),
  note: z.string().trim().max(300).optional().default(''),
  takenAt: z.string().optional(),
});

function serializeStoredGood(doc: any) {
  const customer = doc.customerId && typeof doc.customerId === 'object' ? doc.customerId : null;
  return {
    id: doc._id.toString(),
    customerId: customer ? customer._id.toString() : String(doc.customerId),
    customerName: customer?.fullName ?? '',
    customerPhone: customer?.phone ?? '',
    customerCode: customer?.customerCode ?? '',
    productId: doc.productId ? doc.productId.toString() : null,
    productName: doc.productName,
    baseUnit: doc.baseUnit,
    packLabel: doc.packLabel || '',
    packCount: doc.packCount || 0,
    unitsPerPack: doc.unitsPerPack || 0,
    totalQuantity: doc.totalQuantity,
    remainingQuantity: doc.remainingQuantity,
    takenQuantity: roundQty(doc.totalQuantity - doc.remainingQuantity),
    status: doc.status,
    notes: doc.notes || '',
    depositedAt: doc.depositedAt,
    withdrawals: (doc.withdrawals || []).map((w: any) => ({
      id: w._id?.toString?.() ?? '',
      quantity: w.quantity,
      takenAt: w.takenAt,
      note: w.note || '',
    })),
    createdAt: doc.createdAt,
  };
}

// GET /api/v1/stored-goods
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const businessId = req.user!.businessId;
    const customerId = String(req.query.customerId ?? '').trim();
    const status = String(req.query.status ?? 'ALL').trim().toUpperCase();
    const search = String(req.query.search ?? '').trim().toLowerCase();

    const filter: Record<string, any> = { businessId };
    if (customerId) filter.customerId = customerId;
    if (status === 'ACTIVE' || status === 'COMPLETED') {
      filter.status = status;
    }

    const docs = await StoredGood.find(filter)
      .populate('customerId', 'fullName phone customerCode')
      .sort({ status: 1, depositedAt: -1, createdAt: -1 })
      .limit(300)
      .lean();

    let items = docs.map(serializeStoredGood);
    if (search) {
      items = items.filter(
        (i) =>
          i.productName.toLowerCase().includes(search) ||
          i.customerName.toLowerCase().includes(search) ||
          i.customerPhone.toLowerCase().includes(search) ||
          i.customerCode.toLowerCase().includes(search)
      );
    }

    const activeCount = items.filter((i) => i.status === 'ACTIVE').length;
    const completedCount = items.filter((i) => i.status === 'COMPLETED').length;

    return sendSuccess(res, {
      items,
      summary: {
        activeCount,
        completedCount,
        totalCount: items.length,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/stored-goods
router.post(
  '/',
  validateBody(createStoredGoodsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const businessId = req.user!.businessId;
      let customer: any = null;

      if (req.body.customerId) {
        customer = await Customer.findOne({ _id: req.body.customerId, businessId });
        if (!customer) {
          throw new AppError(404, 'CUSTOMER_NOT_FOUND', 'Customer not found.');
        }
      } else if (req.body.newCustomer) {
        const biz = await Business.findById(businessId).lean();
        if (biz) {
          const limits = getPlanLimits(biz.plan, biz.billingCycle);
          if (limits.maxCustomers !== null) {
            const currentCount = await Customer.countDocuments({ businessId });
            if (currentCount >= limits.maxCustomers) {
              throw new AppError(
                403,
                'PLAN_CUSTOMER_LIMIT',
                `Waxaad gaartay xadka macaamiisha ee xirmadaada (${limits.maxCustomers} macmiil). Fadlan ku dallacsiiso xirmo ka sarreysa.`
              );
            }
          }
        }
        const customerCode = await nextReadableCode(businessId, 'CUS');
        customer = await Customer.create({
          businessId,
          customerCode,
          fullName: req.body.newCustomer.fullName,
          phone: req.body.newCustomer.phone,
          address: req.body.newCustomer.address || '',
          status: 'ACTIVE',
          assignedUserId: req.user!.role === 'EMPLOYEE' ? req.user!.userId : null,
          createdBy: req.user!.userId,
        });
      }

      const depositedAt = req.body.depositedAt ? new Date(req.body.depositedAt) : new Date();
      const createdDocs = [];

      for (const item of req.body.items) {
        let resolvedProductId: any = item.productId || null;

        // Auto-register product in catalog if not already saved
        if (!resolvedProductId) {
          const existingProd = await Product.findOne({
            businessId,
            isActive: true,
            name: { $regex: new RegExp(`^${item.productName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
          });
          if (existingProd) {
            resolvedProductId = existingProd._id;
          } else {
            const newProd = await Product.create({
              businessId,
              name: item.productName,
              unit: item.baseUnit,
              defaultPriceMinor: 0,
              category: 'General',
              isActive: true,
              createdBy: req.user!.userId,
            });
            resolvedProductId = newProd._id;
          }
        }

        const qty = roundQty(item.totalQuantity);
        const doc = await StoredGood.create({
          businessId,
          customerId: customer._id,
          productId: resolvedProductId,
          productName: item.productName,
          baseUnit: item.baseUnit,
          packLabel: item.packLabel || '',
          packCount: item.packCount || 0,
          unitsPerPack: item.unitsPerPack || 0,
          totalQuantity: qty,
          remainingQuantity: qty,
          status: 'ACTIVE',
          notes: item.notes || '',
          depositedAt,
          withdrawals: [],
          createdBy: req.user!.userId,
        });

        await doc.populate('customerId', 'fullName phone customerCode');
        createdDocs.push(serializeStoredGood(doc.toObject()));
      }

      await logActivity({
        user: req.user!,
        action: 'STORED_GOOD_CREATED',
        entityType: 'StoredGood',
        entityId: customer._id,
        description: `Stored ${createdDocs.length} item(s) for ${customer.fullName}`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, createdDocs, 201);
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/v1/stored-goods/:id/withdraw
router.post(
  '/:id/withdraw',
  validateBody(withdrawSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const businessId = req.user!.businessId;
      const doc = await StoredGood.findOne({ _id: req.params.id, businessId }).populate(
        'customerId',
        'fullName phone customerCode'
      );
      if (!doc) {
        throw new AppError(404, 'STORED_GOOD_NOT_FOUND', 'Stored item not found.');
      }
      if (doc.status === 'COMPLETED' || doc.remainingQuantity <= 0) {
        throw new AppError(400, 'ALREADY_COMPLETED', 'Alaabtan way dhammaatay (0 remaining).');
      }

      const qty = roundQty(req.body.quantity);
      if (qty > roundQty(doc.remainingQuantity)) {
        throw new AppError(
          400,
          'EXCEEDS_REMAINING',
          `Cannot withdraw ${qty} ${doc.baseUnit}. Only ${doc.remainingQuantity} ${doc.baseUnit} remaining.`
        );
      }

      const nextRemaining = roundQty(doc.remainingQuantity - qty);
      doc.remainingQuantity = nextRemaining <= 0 ? 0 : nextRemaining;
      doc.status = doc.remainingQuantity <= 0 ? 'COMPLETED' : 'ACTIVE';
      doc.withdrawals.push({
        quantity: qty,
        takenAt: req.body.takenAt ? new Date(req.body.takenAt) : new Date(),
        note: req.body.note || '',
        recordedBy: req.user!.userId as any,
      });

      await doc.save();

      await logActivity({
        user: req.user!,
        action: 'STORED_GOOD_WITHDRAWAL',
        entityType: 'StoredGood',
        entityId: doc._id,
        description: `Withdrew ${qty} ${doc.baseUnit} of ${doc.productName} (Remaining: ${doc.remainingQuantity} ${doc.baseUnit})`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, serializeStoredGood(doc.toObject()));
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/v1/stored-goods/:id
router.delete(
  '/:id',
  authorize('OWNER', 'MANAGER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doc = await StoredGood.findOneAndDelete({
        _id: req.params.id,
        businessId: req.user!.businessId,
      });
      if (!doc) {
        throw new AppError(404, 'STORED_GOOD_NOT_FOUND', 'Stored item not found.');
      }
      return sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
