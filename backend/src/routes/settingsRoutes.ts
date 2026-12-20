import { Router, Request, Response, NextFunction } from 'express';
import { Business, Debt, Payment, Settings } from '../models/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { updateSettingsSchema } from '../validators/schemas.js';
import { serializeBusiness } from '../services/authService.js';
import { logActivity } from '../services/activityService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [business, settings, hasDebt, hasPayment] = await Promise.all([
      Business.findById(req.user!.businessId),
      Settings.findOneAndUpdate(
        { businessId: req.user!.businessId },
        { $setOnInsert: { businessId: req.user!.businessId } },
        { new: true, upsert: true }
      ),
      Debt.exists({ businessId: req.user!.businessId }),
      Payment.exists({ businessId: req.user!.businessId }),
    ]);

    if (!business) throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Business not found.');

    return sendSuccess(res, {
      business: serializeBusiness(business),
      settings: {
        receiptFooter: settings.receiptFooter,
        upcomingReminderDays: settings.upcomingReminderDays,
        somaliReminderTemplate: settings.somaliReminderTemplate,
        englishReminderTemplate: settings.englishReminderTemplate,
        customTemplates: settings.customTemplates,
      },
      currencyLocked: Boolean(hasDebt || hasPayment),
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/',
  authorize('OWNER'),
  validateBody(updateSettingsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const [business, settings, hasDebt, hasPayment] = await Promise.all([
        Business.findById(req.user!.businessId),
        Settings.findOneAndUpdate(
          { businessId: req.user!.businessId },
          { $setOnInsert: { businessId: req.user!.businessId } },
          { new: true, upsert: true }
        ),
        Debt.exists({ businessId: req.user!.businessId }),
        Payment.exists({ businessId: req.user!.businessId }),
      ]);

      if (!business) throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Business not found.');

      const hasFinancialHistory = Boolean(hasDebt || hasPayment);
      if (
        req.body.currency !== undefined &&
        req.body.currency !== business.currency &&
        hasFinancialHistory
      ) {
        throw new AppError(
          409,
          'CURRENCY_LOCKED',
          'Business currency cannot be changed after financial records exist, to preserve historical monetary accuracy.'
        );
      }

      if (req.body.businessName !== undefined) business.name = req.body.businessName;
      if (req.body.logoDataUrl !== undefined) {
        business.logoDataUrl = req.body.logoDataUrl || undefined;
      }
      if (req.body.phone !== undefined) business.phone = req.body.phone;
      if (req.body.address !== undefined) business.address = req.body.address;
      if (req.body.currency !== undefined && !hasFinancialHistory) {
        business.currency = req.body.currency;
        business.minorUnitDigits = req.body.currency === 'SOS' ? 0 : 2;
      }
      if (req.body.timezone !== undefined) business.timezone = req.body.timezone;
      if (req.body.defaultLanguage !== undefined) business.defaultLanguage = req.body.defaultLanguage;

      if (req.body.receiptFooter !== undefined) settings.receiptFooter = req.body.receiptFooter;
      if (req.body.upcomingReminderDays !== undefined) {
        settings.upcomingReminderDays = req.body.upcomingReminderDays;
      }
      if (req.body.somaliReminderTemplate !== undefined) {
        settings.somaliReminderTemplate = req.body.somaliReminderTemplate;
      }
      if (req.body.englishReminderTemplate !== undefined) {
        settings.englishReminderTemplate = req.body.englishReminderTemplate;
      }
      if (req.body.customTemplates !== undefined) {
        settings.customTemplates = req.body.customTemplates;
      }

      await Promise.all([business.save(), settings.save()]);

      await logActivity({
        user: req.user!,
        action: 'SETTINGS_UPDATED',
        entityType: 'Settings',
        entityId: settings._id,
        description: `Updated business settings for ${business.name}.`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, {
        business: serializeBusiness(business),
        settings: {
          receiptFooter: settings.receiptFooter,
          upcomingReminderDays: settings.upcomingReminderDays,
          somaliReminderTemplate: settings.somaliReminderTemplate,
          englishReminderTemplate: settings.englishReminderTemplate,
          customTemplates: settings.customTemplates,
        },
        currencyLocked: hasFinancialHistory,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
