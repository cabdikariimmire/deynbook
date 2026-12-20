import { Router, Request, Response, NextFunction } from 'express';
import { ActivityLog } from '../models/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { buildPaginationMeta, sendSuccess } from '../utils/apiResponse.js';

const router = Router();
router.use(authenticate, authorize('OWNER', 'MANAGER'));

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '25'), 10) || 25));

    const filter: Record<string, any> = { businessId: req.user!.businessId };
    if (req.query.action) filter.action = String(req.query.action);
    if (req.query.entityType) filter.entityType = String(req.query.entityType);
    if (req.query.actorId) filter.actorId = String(req.query.actorId);

    const [total, logs] = await Promise.all([
      ActivityLog.countDocuments(filter),
      ActivityLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return sendSuccess(
      res,
      logs.map((l) => ({
        id: l._id.toString(),
        actorId: l.actorId.toString(),
        actorName: l.actorName,
        actorRole: l.actorRole,
        action: l.action,
        entityType: l.entityType,
        entityId: l.entityId?.toString() ?? null,
        entityCode: l.entityCode ?? null,
        description: l.description,
        metadata: l.metadata ?? null,
        ipAddress: l.ipAddress ?? null,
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
