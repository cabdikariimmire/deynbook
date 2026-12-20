import { Router, Request, Response, NextFunction } from 'express';
import { Business, Debt, FinancialReversal, Payment } from '../models/index.js';
import { authenticate } from '../middleware/auth.js';
import { getPermittedCustomerIds } from '../services/customerScopeService.js';
import { buildPaginationMeta, sendSuccess } from '../utils/apiResponse.js';
import { endOfLocalDayUtc, startOfLocalDayUtc } from '../utils/timezone.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '25'), 10) || 25));
    const typeFilter = String(req.query.type ?? 'ALL').toUpperCase();
    const customerId = req.query.customerId ? String(req.query.customerId) : undefined;

    const business = await Business.findById(req.user!.businessId).lean();
    const timeZone = business?.timezone ?? 'Africa/Mogadishu';
    const permittedIds = await getPermittedCustomerIds(req.user!);

    const scope: Record<string, any> = { businessId: req.user!.businessId };
    if (customerId) {
      if (permittedIds && !permittedIds.some((id) => id.toString() === customerId)) {
        return sendSuccess(res, [], 200, buildPaginationMeta(page, limit, 0));
      }
      scope.customerId = customerId;
    } else if (permittedIds) {
      scope.customerId = { $in: permittedIds };
    }

    const fromUtc =
      typeof req.query.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.from)
        ? startOfLocalDayUtc(req.query.from, timeZone)
        : null;
    const toUtc =
      typeof req.query.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to)
        ? endOfLocalDayUtc(req.query.to, timeZone)
        : null;

    const dateQuery =
      fromUtc || toUtc
        ? { ...(fromUtc ? { $gte: fromUtc } : {}), ...(toUtc ? { $lte: toUtc } : {}) }
        : null;

    const [debts, payments, reversals] = await Promise.all([
      typeFilter === 'ALL' || typeFilter === 'DEBT'
        ? Debt.find({ ...scope, ...(dateQuery ? { issuedAt: dateQuery } : {}) })
            .populate('customerId', 'fullName customerCode phone')
            .lean()
        : Promise.resolve([]),
      typeFilter === 'ALL' || typeFilter === 'PAYMENT'
        ? Payment.find({ ...scope, ...(dateQuery ? { paidAt: dateQuery } : {}) })
            .populate('customerId', 'fullName customerCode phone')
            .lean()
        : Promise.resolve([]),
      typeFilter === 'ALL' || typeFilter === 'REVERSAL'
        ? FinancialReversal.find({ ...scope, ...(dateQuery ? { reversedAt: dateQuery } : {}) })
            .populate('customerId', 'fullName customerCode phone')
            .populate('authorizedBy', 'fullName')
            .lean()
        : Promise.resolve([]),
    ]);

    const combined = [
      ...debts.map((d: any) => ({
        id: d._id.toString(),
        code: d.debtCode,
        type: 'DEBT' as const,
        customerId: d.customerId?._id?.toString() ?? '',
        customerName: d.customerId?.fullName ?? 'Unknown',
        customerCode: d.customerId?.customerCode ?? '',
        amountMinor: d.originalAmountMinor,
        direction: 'DEBIT' as const,
        description: d.description,
        categoryOrMethod: d.category,
        status: d.isReversed ? 'REVERSED' : d.paymentStatus,
        date: d.issuedAt,
        ledgerSeq: d.ledgerSeq,
      })),
      ...payments.map((p: any) => ({
        id: p._id.toString(),
        code: p.paymentCode,
        receiptNumber: p.receiptNumber,
        type: 'PAYMENT' as const,
        customerId: p.customerId?._id?.toString() ?? '',
        customerName: p.customerId?.fullName ?? 'Unknown',
        customerCode: p.customerId?.customerCode ?? '',
        amountMinor: p.amountMinor,
        direction: 'CREDIT' as const,
        description: `Payment via ${p.method.replace('_', ' ')}${p.reference ? ` (${p.reference})` : ''}`,
        categoryOrMethod: p.method,
        status: p.isReversed ? 'REVERSED' : 'COMPLETED',
        date: p.paidAt,
        ledgerSeq: p.ledgerSeq,
      })),
      ...reversals.map((r: any) => ({
        id: r._id.toString(),
        code: r.reversalCode,
        type: 'REVERSAL' as const,
        customerId: r.customerId?._id?.toString() ?? '',
        customerName: r.customerId?.fullName ?? 'Unknown',
        customerCode: r.customerId?.customerCode ?? '',
        amountMinor: r.amountMinor,
        direction: r.targetType === 'DEBT' ? ('CREDIT' as const) : ('DEBIT' as const),
        description: `Reversal of ${r.targetCode}: ${r.reason}`,
        categoryOrMethod: r.targetType,
        status: 'REVERSED',
        date: r.reversedAt,
        ledgerSeq: r.ledgerSeq,
        authorizedBy: r.authorizedBy?.fullName ?? '',
      })),
    ].sort((a, b) => {
      const diff = new Date(b.date).getTime() - new Date(a.date).getTime();
      if (diff !== 0) return diff;
      return b.ledgerSeq - a.ledgerSeq;
    });

    const total = combined.length;
    const paged = combined.slice((page - 1) * limit, page * limit);

    return sendSuccess(res, paged, 200, buildPaginationMeta(page, limit, total));
  } catch (err) {
    next(err);
  }
});

export default router;
