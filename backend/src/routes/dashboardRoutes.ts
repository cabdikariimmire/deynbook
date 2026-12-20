import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../middleware/auth.js';
import { getDashboardSummary, Granularity } from '../services/analyticsService.js';
import { getPermittedCustomerIds } from '../services/customerScopeService.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();
router.use(authenticate);

router.get('/summary', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const granularityRaw = String(req.query.granularity ?? 'daily').toLowerCase();
    const granularity: Granularity = ['daily', 'weekly', 'monthly', 'yearly'].includes(granularityRaw)
      ? (granularityRaw as Granularity)
      : 'daily';

    const permittedCustomerIds = await getPermittedCustomerIds(req.user!);
    const summary = await getDashboardSummary({
      businessId: req.user!.businessId,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
      granularity,
      permittedCustomerIds,
    });

    return sendSuccess(res, summary);
  } catch (err) {
    next(err);
  }
});

export default router;
