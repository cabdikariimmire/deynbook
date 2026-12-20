import { Router, Request, Response, NextFunction } from 'express';
import { FinancialReversal } from '../models/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createReversalSchema } from '../validators/schemas.js';
import { authorizeReversal } from '../services/financialService.js';
import { buildPaginationMeta, sendSuccess } from '../utils/apiResponse.js';

const router = Router();
router.use(authenticate);

router.get('/', authorize('OWNER', 'MANAGER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '20'), 10) || 20));
    const filter = { businessId: req.user!.businessId };

    const [total, docs] = await Promise.all([
      FinancialReversal.countDocuments(filter),
      FinancialReversal.find(filter)
        .populate('customerId', 'fullName customerCode')
        .populate('authorizedBy', 'fullName email role')
        .sort({ reversedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return sendSuccess(
      res,
      docs.map((r: any) => ({
        id: r._id.toString(),
        reversalCode: r.reversalCode,
        targetType: r.targetType,
        targetId: r.targetId.toString(),
        targetCode: r.targetCode,
        customerId: r.customerId?._id?.toString() ?? '',
        customerName: r.customerId?.fullName ?? 'Unknown',
        customerCode: r.customerId?.customerCode ?? '',
        currency: r.currency,
        amountMinor: r.amountMinor,
        reason: r.reason,
        authorizedBy: r.authorizedBy?.fullName ?? '',
        reversedAt: r.reversedAt,
      })),
      200,
      buildPaginationMeta(page, limit, total)
    );
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authorize('OWNER'),
  validateBody(createReversalSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rev = await authorizeReversal(req.user!, {
        targetType: req.body.targetType,
        targetId: req.body.targetId,
        reason: req.body.reason,
        ipAddress: req.ip,
      });

      return sendSuccess(
        res,
        {
          id: rev._id.toString(),
          reversalCode: rev.reversalCode,
          targetType: rev.targetType,
          targetId: rev.targetId.toString(),
          targetCode: rev.targetCode,
          customerId: rev.customerId.toString(),
          amountMinor: rev.amountMinor,
          reason: rev.reason,
          reversedAt: rev.reversedAt,
        },
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

export default router;
