import { Router, Request, Response, NextFunction } from 'express';
import { DEFAULT_SITE_CONTENT, SiteContent } from '../models/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { logActivity } from '../services/activityService.js';

const router = Router();

// Public GET /api/v1/site-content — powers the live marketing website
router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const doc = await SiteContent.findOne({ key: 'default' }).lean();
    if (!doc) {
      return sendSuccess(res, DEFAULT_SITE_CONTENT);
    }
    return sendSuccess(res, {
      ...DEFAULT_SITE_CONTENT,
      ...doc,
      plans: doc.plans && doc.plans.length > 0 ? doc.plans : DEFAULT_SITE_CONTENT.plans,
    });
  } catch (err) {
    next(err);
  }
});

// Superadmin PATCH /api/v1/site-content — edit website copy, pricing, trial card, WhatsApp contact
router.patch(
  '/',
  authenticate,
  authorize('SUPERADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const allowedFields = [
        'brandName',
        'whatsappPhone',
        'supportEmail',
        'heroBadgeSo',
        'heroBadgeEn',
        'heroTitle1So',
        'heroTitle2So',
        'heroDescSo',
        'heroTitle1En',
        'heroTitle2En',
        'heroDescEn',
        'pricingPromoSo',
        'pricingPromoEn',
        'pricingTitleSo',
        'pricingTitleEn',
        'pricingSubSo',
        'pricingSubEn',
        'showTrialCard',
        'trialTitleSo',
        'trialTitleEn',
        'trialPriceLabel',
        'trialPeriodSo',
        'trialPeriodEn',
        'trialDescSo',
        'trialDescEn',
        'plans',
      ] as const;

      const update: Record<string, any> = {};
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          update[field] = req.body[field];
        }
      }

      const doc = await SiteContent.findOneAndUpdate(
        { key: 'default' },
        { $set: { key: 'default', ...update } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      ).lean();

      await logActivity({
        user: req.user!,
        action: 'WEBSITE_CMS_UPDATED',
        entityType: 'SiteContent',
        entityId: doc!._id,
        description: 'Superadmin updated public website content & pricing.',
        ipAddress: req.ip,
      });

      return sendSuccess(res, doc);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
