import mongoose from 'mongoose';
import { Business, Debt, Notification, Settings } from '../models/index.js';
import { addDaysToLocalDate, computeDaysOverdue, getLocalDateString } from '../utils/timezone.js';
import { formatMinorUnits } from '../utils/money.js';

/**
 * Generates idempotent daily in-app notifications for overdue debts and upcoming deadlines.
 */
export async function syncBusinessNotifications(businessId: mongoose.Types.ObjectId): Promise<void> {
  const [business, settings] = await Promise.all([
    Business.findById(businessId).lean(),
    Settings.findOne({ businessId }).lean(),
  ]);
  if (!business) return;

  const timeZone = business.timezone || 'Africa/Mogadishu';
  const todayLocal = getLocalDateString(new Date(), timeZone);
  const upcomingDays = settings?.upcomingReminderDays ?? 3;
  const upcomingLimit = addDaysToLocalDate(todayLocal, upcomingDays);

  const openDueDebts = await Debt.find({
    businessId,
    isReversed: false,
    remainingAmountMinor: { $gt: 0 },
    dueDateLocal: { $lte: upcomingLimit },
  })
    .populate('customerId', 'fullName customerCode')
    .limit(25)
    .lean();

  for (const d of openDueDebts as any[]) {
    if (!d.dueDateLocal) continue;
    const daysOverdue = computeDaysOverdue(d.dueDateLocal, todayLocal);
    const amountStr = formatMinorUnits(
      d.remainingAmountMinor,
      business.currency,
      business.minorUnitDigits
    );
    const customerName = d.customerId?.fullName ?? 'Customer';

    if (daysOverdue >= 1) {
      const dedupeKey = `overdue:${d._id.toString()}:${todayLocal}`;
      await Notification.updateOne(
        { businessId, dedupeKey },
        {
          $setOnInsert: {
            businessId,
            type: 'OVERDUE_ALERT',
            title: `Overdue debt: ${customerName}`,
            message: `${d.debtCode} (${amountStr}) is ${daysOverdue} day(s) overdue (due ${d.dueDateLocal}).`,
            link: `/customers/${d.customerId?._id?.toString() ?? ''}`,
            entityId: d._id,
            dedupeKey,
            readByUserIds: [],
          },
        },
        { upsert: true }
      ).catch(() => undefined);
    } else {
      const dedupeKey = `upcoming:${d._id.toString()}:${todayLocal}`;
      await Notification.updateOne(
        { businessId, dedupeKey },
        {
          $setOnInsert: {
            businessId,
            type: 'UPCOMING_DUE',
            title: `Upcoming payment due: ${customerName}`,
            message: `${d.debtCode} (${amountStr}) is due on ${d.dueDateLocal}.`,
            link: `/customers/${d.customerId?._id?.toString() ?? ''}`,
            entityId: d._id,
            dedupeKey,
            readByUserIds: [],
          },
        },
        { upsert: true }
      ).catch(() => undefined);
    }
  }
}
