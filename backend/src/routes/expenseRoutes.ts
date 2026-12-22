import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Expense, nextReadableCode } from '../models/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';
import { logActivity } from '../services/activityService.js';

const router = Router();
router.use(authenticate);

const createExpenseSchema = z.object({
  category: z.enum([
    'RENT',
    'UTILITIES',
    'SALARY',
    'STOCK_PURCHASE',
    'TRANSPORT',
    'MAINTENANCE',
    'OTHER',
  ]),
  amountMinor: z.number().int().positive('Amount must be greater than 0'),
  method: z
    .enum(['EVC_PLUS', 'ZAAD', 'SAHAL', 'CASH', 'BANK_TRANSFER', 'OTHER'])
    .optional()
    .default('CASH'),
  description: z.string().trim().min(2, 'Description is required').max(240),
  expenseDate: z.string().optional(),
  notes: z.string().trim().max(500).optional().default(''),
});

const updateExpenseSchema = createExpenseSchema.partial();

function serializeExpense(doc: any) {
  const recorder = doc.recordedBy && typeof doc.recordedBy === 'object' ? doc.recordedBy : null;
  return {
    id: doc._id.toString(),
    expenseCode: doc.expenseCode,
    category: doc.category,
    amountMinor: doc.amountMinor,
    method: doc.method,
    description: doc.description,
    expenseDate: doc.expenseDate,
    notes: doc.notes || '',
    recordedByName: recorder?.fullName ?? '',
    recordedByRole: recorder?.role ?? '',
    createdAt: doc.createdAt,
  };
}

// GET /api/v1/expenses — all authenticated tenant roles (OWNER, MANAGER, EMPLOYEE)
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const businessId = req.user!.businessId;
    const category = String(req.query.category ?? '').trim().toUpperCase();
    const method = String(req.query.method ?? '').trim().toUpperCase();
    const search = String(req.query.search ?? '').trim();
    const fromStr = String(req.query.from ?? '').trim();
    const toStr = String(req.query.to ?? '').trim();

    const filter: Record<string, any> = { businessId };
    if (category && category !== 'ALL') filter.category = category;
    if (method && method !== 'ALL') filter.method = method;
    if (fromStr || toStr) {
      filter.expenseDate = {};
      if (fromStr) filter.expenseDate.$gte = new Date(`${fromStr}T00:00:00.000Z`);
      if (toStr) filter.expenseDate.$lte = new Date(`${toStr}T23:59:59.999Z`);
    }
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ description: rx }, { expenseCode: rx }, { notes: rx }];
    }

    const now = new Date();
    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

    const [docs, todayAgg, monthAgg] = await Promise.all([
      Expense.find(filter)
        .populate('recordedBy', 'fullName role')
        .sort({ expenseDate: -1, createdAt: -1 })
        .limit(300)
        .lean(),
      Expense.aggregate([
        { $match: { businessId, expenseDate: { $gte: todayStart } } },
        { $group: { _id: null, total: { $sum: '$amountMinor' } } },
      ]),
      Expense.aggregate([
        { $match: { businessId, expenseDate: { $gte: monthStart } } },
        { $group: { _id: null, total: { $sum: '$amountMinor' } } },
      ]),
    ]);

    const items = docs.map(serializeExpense);
    const periodTotalMinor = items.reduce((sum, i) => sum + i.amountMinor, 0);

    return sendSuccess(res, {
      items,
      summary: {
        todayMinor: todayAgg[0]?.total ?? 0,
        thisMonthMinor: monthAgg[0]?.total ?? 0,
        periodTotalMinor,
        count: items.length,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/expenses — OWNER, MANAGER, and EMPLOYEE can record expenses
router.post(
  '/',
  validateBody(createExpenseSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const businessId = req.user!.businessId;
      const expenseCode = await nextReadableCode(businessId, 'EXP');
      const expenseDate = req.body.expenseDate
        ? new Date(`${req.body.expenseDate.slice(0, 10)}T12:00:00.000Z`)
        : new Date();

      const doc = await Expense.create({
        businessId,
        expenseCode,
        category: req.body.category,
        amountMinor: req.body.amountMinor,
        method: req.body.method,
        description: req.body.description,
        expenseDate,
        notes: req.body.notes,
        recordedBy: req.user!.userId,
      });

      await doc.populate('recordedBy', 'fullName role');

      await logActivity({
        user: req.user!,
        action: 'EXPENSE_CREATED',
        entityType: 'Expense',
        entityId: doc._id,
        description: `Recorded expense ${expenseCode} (${doc.category}): ${doc.description}`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, serializeExpense(doc.toObject()), 201);
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/v1/expenses/:id — OWNER & MANAGER only
router.patch(
  '/:id',
  authorize('OWNER', 'MANAGER'),
  validateBody(updateExpenseSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doc = await Expense.findOne({ _id: req.params.id, businessId: req.user!.businessId });
      if (!doc) throw new AppError(404, 'EXPENSE_NOT_FOUND', 'Expense not found.');

      if (req.body.category !== undefined) doc.category = req.body.category;
      if (req.body.amountMinor !== undefined) doc.amountMinor = req.body.amountMinor;
      if (req.body.method !== undefined) doc.method = req.body.method;
      if (req.body.description !== undefined) doc.description = req.body.description;
      if (req.body.notes !== undefined) doc.notes = req.body.notes;
      if (req.body.expenseDate !== undefined) {
        doc.expenseDate = new Date(`${req.body.expenseDate.slice(0, 10)}T12:00:00.000Z`);
      }

      await doc.save();
      await doc.populate('recordedBy', 'fullName role');
      return sendSuccess(res, serializeExpense(doc.toObject()));
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/v1/expenses/:id — OWNER & MANAGER only (EMPLOYEE cannot delete)
router.delete(
  '/:id',
  authorize('OWNER', 'MANAGER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doc = await Expense.findOneAndDelete({
        _id: req.params.id,
        businessId: req.user!.businessId,
      });
      if (!doc) throw new AppError(404, 'EXPENSE_NOT_FOUND', 'Expense not found.');

      await logActivity({
        user: req.user!,
        action: 'EXPENSE_DELETED',
        entityType: 'Expense',
        entityId: doc._id,
        description: `Deleted expense ${doc.expenseCode}: ${doc.description}`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
