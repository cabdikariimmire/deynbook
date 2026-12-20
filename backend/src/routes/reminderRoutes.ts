import { Router, Request, Response, NextFunction } from 'express';
import {
  Business,
  Customer,
  Debt,
  Reminder,
  Settings,
  DEFAULT_SOMALI_REMINDER,
  DEFAULT_ENGLISH_REMINDER,
} from '../models/index.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { logReminderSchema } from '../validators/schemas.js';
import {
  assertCustomerAccessible,
  getPermittedCustomerIds,
} from '../services/customerScopeService.js';
import { logActivity } from '../services/activityService.js';
import { buildPaginationMeta, sendSuccess } from '../utils/apiResponse.js';
import { formatMinorUnits } from '../utils/money.js';
import { addDaysToLocalDate, computeDaysOverdue, getLocalDateString } from '../utils/timezone.js';

const router = Router();
router.use(authenticate);

function sanitizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits;
}

function renderTemplate(
  template: string,
  vars: { customerName: string; remainingBalance: string; businessName: string; dueDate?: string }
): string {
  return template
    .replace(/\{customerName\}/g, vars.customerName)
    .replace(/\{remainingBalance\}/g, vars.remainingBalance)
    .replace(/\{businessName\}/g, vars.businessName)
    .replace(/\{dueDate\}/g, vars.dueDate || '');
}

router.get('/candidates', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [business, settings] = await Promise.all([
      Business.findById(req.user!.businessId).lean(),
      Settings.findOne({ businessId: req.user!.businessId }).lean(),
    ]);
    const timeZone = business?.timezone ?? 'Africa/Mogadishu';
    const todayLocal = getLocalDateString(new Date(), timeZone);
    const upcomingWindow = addDaysToLocalDate(todayLocal, settings?.upcomingReminderDays ?? 3);

    const permittedIds = await getPermittedCustomerIds(req.user!);
    const filter: Record<string, any> = {
      businessId: req.user!.businessId,
      isReversed: false,
      remainingAmountMinor: { $gt: 0 },
      dueDateLocal: { $lte: upcomingWindow },
    };
    if (permittedIds) filter.customerId = { $in: permittedIds };

    const debts = await Debt.find(filter)
      .populate('customerId', 'fullName customerCode phone outstandingBalanceMinor')
      .sort({ dueDateLocal: 1 })
      .lean();

    const defaultTemplate =
      business?.defaultLanguage === 'en'
        ? settings?.englishReminderTemplate ?? DEFAULT_ENGLISH_REMINDER
        : settings?.somaliReminderTemplate ?? DEFAULT_SOMALI_REMINDER;

    const candidates = debts.map((d: any) => {
      const daysOverdue = computeDaysOverdue(d.dueDateLocal, todayLocal);
      const isOverdue = daysOverdue >= 1;
      const customerBalance = d.customerId?.outstandingBalanceMinor ?? d.remainingAmountMinor;
      const balanceFormatted = formatMinorUnits(
        customerBalance,
        business?.currency ?? 'USD',
        business?.minorUnitDigits ?? 2
      );
      return {
        debtId: d._id.toString(),
        debtCode: d.debtCode,
        customerId: d.customerId?._id?.toString() ?? '',
        customerName: d.customerId?.fullName ?? 'Customer',
        customerCode: d.customerId?.customerCode ?? '',
        customerPhone: d.customerId?.phone ?? '',
        dueDateLocal: d.dueDateLocal,
        daysOverdue: Math.max(0, daysOverdue),
        daysUntilDue: Math.max(0, -daysOverdue),
        type: isOverdue ? ('OVERDUE' as const) : ('UPCOMING' as const),
        debtRemainingMinor: d.remainingAmountMinor,
        customerOutstandingMinor: customerBalance,
        suggestedMessage: renderTemplate(defaultTemplate, {
          customerName: d.customerId?.fullName ?? 'Customer',
          remainingBalance: balanceFormatted,
          businessName: business?.name ?? 'DeynBook',
          dueDate: d.dueDateLocal,
        }),
      };
    });

    return sendSuccess(res, {
      templates: {
        somali: settings?.somaliReminderTemplate ?? DEFAULT_SOMALI_REMINDER,
        english: settings?.englishReminderTemplate ?? DEFAULT_ENGLISH_REMINDER,
        custom: settings?.customTemplates ?? [],
      },
      candidates,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '20'), 10) || 20));
    const permittedIds = await getPermittedCustomerIds(req.user!);
    const filter: Record<string, any> = { businessId: req.user!.businessId };
    if (req.query.customerId) filter.customerId = String(req.query.customerId);
    else if (permittedIds) filter.customerId = { $in: permittedIds };

    const [total, docs] = await Promise.all([
      Reminder.countDocuments(filter),
      Reminder.find(filter)
        .populate('customerId', 'fullName customerCode phone')
        .populate('reviewedBy', 'fullName')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return sendSuccess(
      res,
      docs.map((r: any) => ({
        id: r._id.toString(),
        customerId: r.customerId?._id?.toString() ?? '',
        customerName: r.customerId?.fullName ?? 'Unknown',
        customerCode: r.customerId?.customerCode ?? '',
        recipientPhone: r.recipientPhone,
        type: r.type,
        channel: r.channel,
        templateName: r.templateName ?? '',
        messageBody: r.messageBody,
        whatsappUrl: r.whatsappUrl,
        remainingBalanceMinor: r.remainingBalanceMinor,
        status: r.status,
        reviewedByName: r.reviewedBy?.fullName ?? '',
        openedAt: r.openedAt ?? null,
        createdAt: r.createdAt,
      })),
      200,
      buildPaginationMeta(page, limit, total)
    );
  } catch (err) {
    next(err);
  }
});

router.post(
  '/whatsapp',
  validateBody(logReminderSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const customer = await Customer.findById(req.body.customerId).lean();
      assertCustomerAccessible(req.user!, customer);

      const cleanPhone = sanitizePhoneForWhatsApp(customer.phone);
      const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(req.body.messageBody)}`;

      // Status is explicitly REVIEWED_AND_OPENED — never marked DELIVERED without external delivery confirmation.
      const reminder = await Reminder.create({
        businessId: req.user!.businessId,
        customerId: customer._id,
        debtId: req.body.debtId || undefined,
        type: req.body.type,
        channel: 'WHATSAPP',
        templateName: req.body.templateName || 'Custom',
        recipientPhone: customer.phone,
        messageBody: req.body.messageBody,
        whatsappUrl,
        remainingBalanceMinor: customer.outstandingBalanceMinor,
        status: 'REVIEWED_AND_OPENED',
        reviewedBy: req.user!.userId,
        openedAt: new Date(),
      });

      await logActivity({
        user: req.user!,
        action: 'REMINDER_OPENED_WHATSAPP',
        entityType: 'Reminder',
        entityId: reminder._id,
        description: `Reviewed and generated WhatsApp reminder for ${customer.fullName} (${customer.customerCode}).`,
        ipAddress: req.ip,
      });

      return sendSuccess(
        res,
        {
          id: reminder._id.toString(),
          whatsappUrl,
          status: reminder.status,
          openedAt: reminder.openedAt,
        },
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

export default router;
