import { Router, Request, Response, NextFunction } from 'express';
import { Notification } from '../models/index.js';
import { authenticate } from '../middleware/auth.js';
import { syncBusinessNotifications } from '../jobs/notificationJob.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await syncBusinessNotifications(req.user!.businessId);
    const docs = await Notification.find({ businessId: req.user!.businessId })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    const userIdStr = req.user!.userId.toString();
    const items = docs.map((n) => ({
      id: n._id.toString(),
      type: n.type,
      title: n.title,
      message: n.message,
      link: n.link ?? null,
      isRead: (n.readByUserIds ?? []).some((id) => id.toString() === userIdStr),
      createdAt: n.createdAt,
    }));

    const unreadCount = items.filter((i) => !i.isRead).length;
    return sendSuccess(res, { unreadCount, items });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/read', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await Notification.updateOne(
      { _id: req.params.id, businessId: req.user!.businessId },
      { $addToSet: { readByUserIds: req.user!.userId } }
    );
    return sendSuccess(res, { read: true });
  } catch (err) {
    next(err);
  }
});

router.post('/read-all', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await Notification.updateMany(
      { businessId: req.user!.businessId },
      { $addToSet: { readByUserIds: req.user!.userId } }
    );
    return sendSuccess(res, { readAll: true });
  } catch (err) {
    next(err);
  }
});

export default router;
