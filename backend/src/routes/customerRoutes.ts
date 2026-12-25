import { Router, Request, Response, NextFunction } from 'express';
import {
  Business,
  Customer,
  Debt,
  Payment,
  Settings,
  nextReadableCode,
  getPlanLimits,
} from '../models/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createCustomerSchema, updateCustomerSchema } from '../validators/schemas.js';
import {
  assertCustomerAccessible,
  buildCustomerScopeFilter,
} from '../services/customerScopeService.js';
import { getCustomerLedger } from '../services/financialService.js';
import {
  formatExcelMoney,
  generateCustomerStatementPdf,
  generateExcelWorkbook,
} from '../services/exportService.js';
import { logActivity } from '../services/activityService.js';
import { buildPaginationMeta, sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';
import { integerPercent } from '../utils/money.js';
import { getLocalDateString } from '../utils/timezone.js';

const router = Router();
router.use(authenticate);

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '20'), 10) || 20));
    const search = String(req.query.search ?? '').trim();
    const status = String(req.query.status ?? 'ACTIVE').toUpperCase();
    const debtStatus = String(req.query.debtStatus ?? 'ALL').toUpperCase();
    const sortBy = String(req.query.sortBy ?? 'outstandingBalanceMinor');
    const sortDir = String(req.query.sortDir ?? 'desc').toLowerCase() === 'asc' ? 1 : -1;

    const business = await Business.findById(req.user!.businessId).lean();
    const todayLocal = getLocalDateString(new Date(), business?.timezone ?? 'Africa/Mogadishu');

    const filter: Record<string, any> = { ...buildCustomerScopeFilter(req.user!) };
    if (status === 'ACTIVE' || status === 'ARCHIVED') {
      filter.status = status;
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      const searchOr = [{ fullName: rx }, { phone: rx }, { altPhone: rx }, { customerCode: rx }];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
        delete filter.$or;
      } else {
        filter.$or = searchOr;
      }
    }

    // Overdue customer IDs for filtering & badges
    const overdueCustomerIds = await Debt.distinct('customerId', {
      businessId: req.user!.businessId,
      isReversed: false,
      remainingAmountMinor: { $gt: 0 },
      dueDateLocal: { $lt: todayLocal },
    });
    const overdueSet = new Set(overdueCustomerIds.map((id) => id.toString()));

    if (debtStatus === 'HAS_BALANCE') {
      filter.outstandingBalanceMinor = { $gt: 0 };
    } else if (debtStatus === 'SETTLED') {
      filter.outstandingBalanceMinor = 0;
    } else if (debtStatus === 'OVERDUE') {
      filter._id = { $in: overdueCustomerIds };
    }

    const allowedSortFields: Record<string, string> = {
      outstandingBalanceMinor: 'outstandingBalanceMinor',
      totalDebtMinor: 'totalDebtMinor',
      totalPaidMinor: 'totalPaidMinor',
      fullName: 'fullName',
      createdAt: 'createdAt',
      lastTransactionAt: 'lastTransactionAt',
    };
    const sortField = allowedSortFields[sortBy] ?? 'outstandingBalanceMinor';

    const [total, customers] = await Promise.all([
      Customer.countDocuments(filter),
      Customer.find(filter)
        .sort({ [sortField]: sortDir, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    const items = customers.map((c) => ({
      id: c._id.toString(),
      customerCode: c.customerCode,
      fullName: c.fullName,
      phone: c.phone,
      altPhone: c.altPhone ?? '',
      address: c.address ?? '',
      profileImage: c.profileImage ?? null,
      notes: c.notes ?? '',
      status: c.status,
      totalDebtMinor: c.totalDebtMinor,
      totalPaidMinor: c.totalPaidMinor,
      outstandingBalanceMinor: c.outstandingBalanceMinor,
      hasOverdue: overdueSet.has(c._id.toString()),
      lastTransactionAt: c.lastTransactionAt ?? null,
      createdAt: c.createdAt,
    }));

    return sendSuccess(res, items, 200, buildPaginationMeta(page, limit, total));
  } catch (err) {
    next(err);
  }
});

router.get(
  '/export.xlsx',
  authorize('OWNER', 'MANAGER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const business = await Business.findById(req.user!.businessId).lean();
      const minorDigits = business?.minorUnitDigits ?? 2;
      const customers = await Customer.find({ businessId: req.user!.businessId })
        .sort({ outstandingBalanceMinor: -1 })
        .lean();

      const buffer = await generateExcelWorkbook({
        sheetName: 'Customers',
        columns: [
          { header: 'Customer ID', key: 'customerCode', width: 15 },
          { header: 'Full Name', key: 'fullName', width: 26 },
          { header: 'Phone', key: 'phone', width: 18 },
          { header: 'Address', key: 'address', width: 24 },
          { header: `Total Debt (${business?.currency ?? 'USD'})`, key: 'totalDebt', width: 16 },
          { header: `Total Paid (${business?.currency ?? 'USD'})`, key: 'totalPaid', width: 16 },
          { header: `Outstanding (${business?.currency ?? 'USD'})`, key: 'outstanding', width: 16 },
          { header: 'Status', key: 'status', width: 12 },
        ],
        rows: customers.map((c) => ({
          customerCode: c.customerCode,
          fullName: c.fullName,
          phone: c.phone,
          address: c.address ?? '',
          totalDebt: formatExcelMoney(c.totalDebtMinor, minorDigits),
          totalPaid: formatExcelMoney(c.totalPaidMinor, minorDigits),
          outstanding: formatExcelMoney(c.outstandingBalanceMinor, minorDigits),
          status: c.status,
        })),
      });

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', 'attachment; filename="deynbook-customers.xlsx"');
      return res.send(buffer);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/',
  validateBody(createCustomerSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const biz = await Business.findById(req.user!.businessId).lean();
      if (biz) {
        const limits = getPlanLimits(biz.plan, biz.billingCycle);
        if (limits.maxCustomers !== null) {
          const currentCount = await Customer.countDocuments({ businessId: req.user!.businessId });
          if (currentCount >= limits.maxCustomers) {
            throw new AppError(
              403,
              'PLAN_CUSTOMER_LIMIT',
              `Waxaad gaartay xadka macaamiisha ee xirmadaada (${limits.maxCustomers} macmiil). Fadlan ku dallacsiiso xirmo ka sarreysa.`
            );
          }
        }
      }

      const customerCode = await nextReadableCode(req.user!.businessId, 'CUS');
      const customer = await Customer.create({
        businessId: req.user!.businessId,
        customerCode,
        fullName: req.body.fullName,
        phone: req.body.phone,
        altPhone: req.body.altPhone,
        address: req.body.address,
        profileImage: req.body.profileImage,
        notes: req.body.notes,
        status: 'ACTIVE',
        totalDebtMinor: 0,
        totalPaidMinor: 0,
        outstandingBalanceMinor: 0,
        createdBy: req.user!.userId,
      });

      await logActivity({
        user: req.user!,
        action: 'CUSTOMER_CREATED',
        entityType: 'Customer',
        entityId: customer._id,
        entityCode: customer.customerCode,
        description: `Added customer ${customer.fullName} (${customer.customerCode}).`,
        ipAddress: req.ip,
      });

      return sendSuccess(
        res,
        {
          id: customer._id.toString(),
          customerCode: customer.customerCode,
          fullName: customer.fullName,
          phone: customer.phone,
          altPhone: customer.altPhone ?? '',
          address: customer.address ?? '',
          profileImage: customer.profileImage ?? null,
          notes: customer.notes ?? '',
          status: customer.status,
          totalDebtMinor: customer.totalDebtMinor,
          totalPaidMinor: customer.totalPaidMinor,
          outstandingBalanceMinor: customer.outstandingBalanceMinor,
          lastTransactionAt: customer.lastTransactionAt ?? null,
          createdAt: customer.createdAt,
        },
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const customer = await Customer.findById(req.params.id).lean();
    assertCustomerAccessible(req.user!, customer);

    const business = await Business.findById(req.user!.businessId).lean();
    const todayLocal = getLocalDateString(new Date(), business?.timezone ?? 'Africa/Mogadishu');

    const [openDebts, activeDebtCount, activePaymentCount] = await Promise.all([
      Debt.find({
        businessId: req.user!.businessId,
        customerId: customer._id,
        isReversed: false,
        remainingAmountMinor: { $gt: 0 },
      }).lean(),
      Debt.countDocuments({
        businessId: req.user!.businessId,
        customerId: customer._id,
        isReversed: false,
      }),
      Payment.countDocuments({
        businessId: req.user!.businessId,
        customerId: customer._id,
        isReversed: false,
      }),
    ]);

    const overdueDebts = openDebts.filter((d) => d.dueDateLocal && d.dueDateLocal < todayLocal);
    const overdueBalanceMinor = overdueDebts.reduce((s, d) => s + d.remainingAmountMinor, 0);

    return sendSuccess(res, {
      id: customer._id.toString(),
      customerCode: customer.customerCode,
      fullName: customer.fullName,
      phone: customer.phone,
      altPhone: customer.altPhone ?? '',
      address: customer.address ?? '',
      profileImage: customer.profileImage ?? null,
      notes: customer.notes ?? '',
      status: customer.status,
      totalDebtMinor: customer.totalDebtMinor,
      totalPaidMinor: customer.totalPaidMinor,
      outstandingBalanceMinor: customer.outstandingBalanceMinor,
      overdueBalanceMinor,
      overdueDebtCount: overdueDebts.length,
      activeDebtCount,
      activePaymentCount,
      paymentProgressPct: integerPercent(customer.totalPaidMinor, customer.totalDebtMinor),
      lastTransactionAt: customer.lastTransactionAt ?? null,
      createdAt: customer.createdAt,
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:id',
  validateBody(updateCustomerSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const customer = await Customer.findById(req.params.id);
      assertCustomerAccessible(req.user!, customer);

      if (req.body.fullName !== undefined) customer.fullName = req.body.fullName;
      if (req.body.phone !== undefined) customer.phone = req.body.phone;
      if (req.body.altPhone !== undefined) customer.altPhone = req.body.altPhone;
      if (req.body.address !== undefined) customer.address = req.body.address;
      if (req.body.profileImage !== undefined) customer.profileImage = req.body.profileImage;
      if (req.body.notes !== undefined) customer.notes = req.body.notes;

      await customer.save();

      await logActivity({
        user: req.user!,
        action: 'CUSTOMER_UPDATED',
        entityType: 'Customer',
        entityId: customer._id,
        entityCode: customer.customerCode,
        description: `Updated customer ${customer.fullName} (${customer.customerCode}).`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, {
        id: customer._id.toString(),
        customerCode: customer.customerCode,
        fullName: customer.fullName,
        phone: customer.phone,
        altPhone: customer.altPhone ?? '',
        address: customer.address ?? '',
        profileImage: customer.profileImage ?? null,
        notes: customer.notes ?? '',
        status: customer.status,
        totalDebtMinor: customer.totalDebtMinor,
        totalPaidMinor: customer.totalPaidMinor,
        outstandingBalanceMinor: customer.outstandingBalanceMinor,
        lastTransactionAt: customer.lastTransactionAt ?? null,
        createdAt: customer.createdAt,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/archive',
  authorize('OWNER', 'MANAGER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const customer = await Customer.findById(req.params.id);
      assertCustomerAccessible(req.user!, customer);
      customer.status = 'ARCHIVED';
      await customer.save();

      await logActivity({
        user: req.user!,
        action: 'CUSTOMER_ARCHIVED',
        entityType: 'Customer',
        entityId: customer._id,
        entityCode: customer.customerCode,
        description: `Archived customer ${customer.fullName} (${customer.customerCode}).`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, { id: customer._id.toString(), status: customer.status });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/restore',
  authorize('OWNER', 'MANAGER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const customer = await Customer.findById(req.params.id);
      assertCustomerAccessible(req.user!, customer);
      customer.status = 'ACTIVE';
      await customer.save();

      await logActivity({
        user: req.user!,
        action: 'CUSTOMER_RESTORED',
        entityType: 'Customer',
        entityId: customer._id,
        entityCode: customer.customerCode,
        description: `Restored customer ${customer.fullName} (${customer.customerCode}).`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, { id: customer._id.toString(), status: customer.status });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:id',
  authorize('OWNER'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const customer = await Customer.findById(req.params.id);
      assertCustomerAccessible(req.user!, customer);

      const [hasDebt, hasPayment] = await Promise.all([
        Debt.exists({ businessId: req.user!.businessId, customerId: customer._id }),
        Payment.exists({ businessId: req.user!.businessId, customerId: customer._id }),
      ]);

      if (hasDebt || hasPayment) {
        throw new AppError(
          409,
          'CUSTOMER_HAS_FINANCIAL_HISTORY',
          'Customers with financial transaction history cannot be permanently deleted. Archive the customer instead.'
        );
      }

      await customer.deleteOne();

      await logActivity({
        user: req.user!,
        action: 'CUSTOMER_DELETED',
        entityType: 'Customer',
        entityId: customer._id,
        entityCode: customer.customerCode,
        description: `Deleted customer ${customer.fullName} (${customer.customerCode}) with zero transaction history.`,
        ipAddress: req.ip,
      });

      return sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id/ledger', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const customer = await Customer.findById(req.params.id).lean();
    assertCustomerAccessible(req.user!, customer);

    const business = await Business.findById(req.user!.businessId).lean();
    const from = typeof req.query.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.from) ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to) ? req.query.to : undefined;

    const ledger = await getCustomerLedger({
      businessId: req.user!.businessId,
      customerId: customer._id,
      timeZone: business?.timezone ?? 'Africa/Mogadishu',
      from,
      to,
    });

    return sendSuccess(res, {
      customer: {
        id: customer._id.toString(),
        customerCode: customer.customerCode,
        fullName: customer.fullName,
        phone: customer.phone,
        address: customer.address ?? '',
      },
      currency: business?.currency ?? 'USD',
      minorUnitDigits: business?.minorUnitDigits ?? 2,
      from: from ?? null,
      to: to ?? null,
      ...ledger,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/statement.pdf', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const customer = await Customer.findById(req.params.id).lean();
    assertCustomerAccessible(req.user!, customer);

    const [business, settings] = await Promise.all([
      Business.findById(req.user!.businessId).lean(),
      Settings.findOne({ businessId: req.user!.businessId }).lean(),
    ]);
    if (!business) throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Business not found.');

    const from = typeof req.query.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.from) ? req.query.from : undefined;
    const to = typeof req.query.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to) ? req.query.to : undefined;

    const ledger = await getCustomerLedger({
      businessId: req.user!.businessId,
      customerId: customer._id,
      timeZone: business.timezone,
      from,
      to,
    });

    const pdfBuffer = await generateCustomerStatementPdf({
      business,
      customer,
      from,
      to,
      ledger,
      receiptFooter: settings?.receiptFooter,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="statement-${customer.customerCode}.pdf"`
    );
    return res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

export default router;
