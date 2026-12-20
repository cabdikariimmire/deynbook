import { Router, Request, Response, NextFunction } from 'express';
import { Business, Debt, PaymentAllocation } from '../models/index.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createDebtSchema } from '../validators/schemas.js';
import { createDebt } from '../services/financialService.js';
import { getPermittedCustomerIds } from '../services/customerScopeService.js';
import { buildPaginationMeta, sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';
import {
  computeDaysOverdue,
  endOfLocalDayUtc,
  getLocalDateString,
  isDebtOverdue,
  startOfLocalDayUtc,
} from '../utils/timezone.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '20'), 10) || 20));
    const business = await Business.findById(req.user!.businessId).lean();
    const timeZone = business?.timezone ?? 'Africa/Mogadishu';
    const todayLocal = getLocalDateString(new Date(), timeZone);

    const permittedIds = await getPermittedCustomerIds(req.user!);
    const filter: Record<string, any> = { businessId: req.user!.businessId };

    if (req.query.customerId) {
      const cid = String(req.query.customerId);
      if (permittedIds && !permittedIds.some((id) => id.toString() === cid)) {
        return sendSuccess(res, [], 200, buildPaginationMeta(page, limit, 0));
      }
      filter.customerId = cid;
    } else if (permittedIds) {
      filter.customerId = { $in: permittedIds };
    }

    if (req.query.includeReversed !== 'true') {
      filter.isReversed = false;
    }

    const paymentStatus = String(req.query.paymentStatus ?? '').toUpperCase();
    if (['UNPAID', 'PARTIAL', 'PAID'].includes(paymentStatus)) {
      filter.paymentStatus = paymentStatus;
    }

    const category = String(req.query.category ?? '').toUpperCase();
    if (['CASH_LOAN', 'PRODUCT_PURCHASE', 'SERVICE', 'OTHER'].includes(category)) {
      filter.category = category;
    }

    if (req.query.overdueOnly === 'true') {
      filter.isReversed = false;
      filter.remainingAmountMinor = { $gt: 0 };
      filter.dueDateLocal = { $lt: todayLocal };
    }

    if (typeof req.query.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.from)) {
      filter.issuedAt = { ...(filter.issuedAt ?? {}), $gte: startOfLocalDayUtc(req.query.from, timeZone) };
    }
    if (typeof req.query.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to)) {
      filter.issuedAt = { ...(filter.issuedAt ?? {}), $lte: endOfLocalDayUtc(req.query.to, timeZone) };
    }

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const rx = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ debtCode: rx }, { description: rx }];
    }

    const [total, debts] = await Promise.all([
      Debt.countDocuments(filter),
      Debt.find(filter)
        .populate('customerId', 'fullName customerCode phone')
        .populate('createdBy', 'fullName role')
        .sort({ issuedAt: -1, ledgerSeq: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    const items = debts.map((d: any) => {
      const overdue = isDebtOverdue(d, todayLocal);
      const daysOverdue = overdue ? computeDaysOverdue(d.dueDateLocal, todayLocal) : 0;
      return {
        id: d._id.toString(),
        debtCode: d.debtCode,
        customerId: d.customerId?._id?.toString() ?? '',
        customerName: d.customerId?.fullName ?? 'Unknown',
        customerCode: d.customerId?.customerCode ?? '',
        customerPhone: d.customerId?.phone ?? '',
        currency: d.currency,
        originalAmountMinor: d.originalAmountMinor,
        allocatedAmountMinor: d.allocatedAmountMinor,
        remainingAmountMinor: d.remainingAmountMinor,
        category: d.category,
        description: d.description,
        notes: d.notes ?? '',
        issuedAt: d.issuedAt,
        dueDate: d.dueDate ?? null,
        dueDateLocal: d.dueDateLocal ?? null,
        paymentStatus: d.paymentStatus,
        isOverdue: overdue,
        daysOverdue,
        isReversed: d.isReversed,
        reversedAt: d.reversedAt ?? null,
        createdByName: d.createdBy?.fullName ?? '',
        createdAt: d.createdAt,
      };
    });

    return sendSuccess(res, items, 200, buildPaginationMeta(page, limit, total));
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  validateBody(createDebtSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const headerIdem = req.get('idempotency-key');
      const result = await createDebt(req.user!, {
        ...req.body,
        idempotencyKey: req.body.idempotencyKey || headerIdem,
        ipAddress: req.ip,
      });

      const d = result.debt;
      return sendSuccess(
        res,
        {
          id: d._id.toString(),
          debtCode: d.debtCode,
          customerId: d.customerId.toString(),
          currency: d.currency,
          originalAmountMinor: d.originalAmountMinor,
          allocatedAmountMinor: d.allocatedAmountMinor,
          remainingAmountMinor: d.remainingAmountMinor,
          category: d.category,
          description: d.description,
          notes: d.notes ?? '',
          issuedAt: d.issuedAt,
          dueDateLocal: d.dueDateLocal ?? null,
          paymentStatus: d.paymentStatus,
          isReversed: d.isReversed,
          customerBalance: result.customerBalance,
          idempotentReplay: result.idempotentReplay,
        },
        result.idempotentReplay ? 200 : 201
      );
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const debt = await Debt.findOne({
      _id: req.params.id,
      businessId: req.user!.businessId,
    })
      .populate('customerId', 'fullName customerCode phone')
      .populate('createdBy', 'fullName role')
      .lean();

    if (!debt) throw new AppError(404, 'DEBT_NOT_FOUND', 'Debt not found.');

    const permittedIds = await getPermittedCustomerIds(req.user!);
    const cid = (debt.customerId as any)?._id?.toString() ?? debt.customerId.toString();
    if (permittedIds && !permittedIds.some((id) => id.toString() === cid)) {
      throw new AppError(403, 'CUSTOMER_ACCESS_DENIED', 'Access denied.');
    }

    const allocations = await PaymentAllocation.find({
      businessId: req.user!.businessId,
      debtId: debt._id,
    })
      .populate('paymentId', 'paymentCode receiptNumber method paidAt isReversed')
      .sort({ createdAt: 1 })
      .lean();

    const business = await Business.findById(req.user!.businessId).lean();
    const todayLocal = getLocalDateString(new Date(), business?.timezone ?? 'Africa/Mogadishu');
    const overdue = isDebtOverdue(debt, todayLocal);

    return sendSuccess(res, {
      id: debt._id.toString(),
      debtCode: debt.debtCode,
      customer: debt.customerId,
      currency: debt.currency,
      originalAmountMinor: debt.originalAmountMinor,
      allocatedAmountMinor: debt.allocatedAmountMinor,
      remainingAmountMinor: debt.remainingAmountMinor,
      category: debt.category,
      description: debt.description,
      notes: debt.notes ?? '',
      issuedAt: debt.issuedAt,
      dueDateLocal: debt.dueDateLocal ?? null,
      paymentStatus: debt.paymentStatus,
      isOverdue: overdue,
      daysOverdue: overdue ? computeDaysOverdue(debt.dueDateLocal, todayLocal) : 0,
      isReversed: debt.isReversed,
      reversedAt: debt.reversedAt ?? null,
      allocations: allocations.map((a: any) => ({
        id: a._id.toString(),
        amountMinor: a.amountMinor,
        status: a.status,
        paymentId: a.paymentId?._id?.toString() ?? '',
        paymentCode: a.paymentId?.paymentCode ?? '',
        receiptNumber: a.paymentId?.receiptNumber ?? '',
        method: a.paymentId?.method ?? '',
        paidAt: a.paymentId?.paidAt ?? null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
