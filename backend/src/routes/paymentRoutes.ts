import { Router, Request, Response, NextFunction } from 'express';
import { Business, Customer, Payment, PaymentAllocation, Settings } from '../models/index.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createPaymentSchema } from '../validators/schemas.js';
import { recordPayment } from '../services/financialService.js';
import { getPermittedCustomerIds } from '../services/customerScopeService.js';
import { generatePaymentReceiptPdf } from '../services/exportService.js';
import { buildPaginationMeta, sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';
import { endOfLocalDayUtc, startOfLocalDayUtc } from '../utils/timezone.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? '20'), 10) || 20));
    const business = await Business.findById(req.user!.businessId).lean();
    const timeZone = business?.timezone ?? 'Africa/Mogadishu';

    const permittedIds = await getPermittedCustomerIds(req.user!);
    const filter: Record<string, any> = { businessId: req.user!.businessId };

    if (req.query.customerId) {
      const cid = String(req.query.customerId);
      if (permittedIds && !permittedIds.some((id) => id.toString() === cid)) {
        return sendSuccess(res, [], 200, buildPaginationMeta(page, limit, 0));
      }
      filter.customerId = cid;
    } else if (permittedIds) {
      filter.customerId = { $in: permittedIds };
    }

    if (req.query.includeReversed !== 'true') {
      filter.isReversed = false;
    }

    const method = String(req.query.method ?? '').toUpperCase();
    if (['EVC_PLUS', 'ZAAD', 'SAHAL', 'CASH', 'BANK_TRANSFER', 'OTHER'].includes(method)) {
      filter.method = method;
    }

    if (typeof req.query.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.from)) {
      filter.paidAt = { ...(filter.paidAt ?? {}), $gte: startOfLocalDayUtc(req.query.from, timeZone) };
    }
    if (typeof req.query.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to)) {
      filter.paidAt = { ...(filter.paidAt ?? {}), $lte: endOfLocalDayUtc(req.query.to, timeZone) };
    }

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const rx = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ paymentCode: rx }, { receiptNumber: rx }, { reference: rx }];
    }

    const [total, payments] = await Promise.all([
      Payment.countDocuments(filter),
      Payment.find(filter)
        .populate('customerId', 'fullName customerCode phone')
        .populate('recordedBy', 'fullName role')
        .sort({ paidAt: -1, ledgerSeq: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    const items = payments.map((p: any) => ({
      id: p._id.toString(),
      paymentCode: p.paymentCode,
      receiptNumber: p.receiptNumber,
      customerId: p.customerId?._id?.toString() ?? '',
      customerName: p.customerId?.fullName ?? 'Unknown',
      customerCode: p.customerId?.customerCode ?? '',
      customerPhone: p.customerId?.phone ?? '',
      currency: p.currency,
      amountMinor: p.amountMinor,
      method: p.method,
      reference: p.reference ?? '',
      paidAt: p.paidAt,
      notes: p.notes ?? '',
      allocationMode: p.allocationMode,
      isReversed: p.isReversed,
      reversedAt: p.reversedAt ?? null,
      recordedByName: p.recordedBy?.fullName ?? '',
      createdAt: p.createdAt,
    }));

    return sendSuccess(res, items, 200, buildPaginationMeta(page, limit, total));
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  validateBody(createPaymentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const headerIdem = req.get('idempotency-key');
      const result = await recordPayment(req.user!, {
        ...req.body,
        idempotencyKey: req.body.idempotencyKey || headerIdem,
        ipAddress: req.ip,
      });

      const p = result.payment;
      return sendSuccess(
        res,
        {
          id: p._id.toString(),
          paymentCode: p.paymentCode,
          receiptNumber: p.receiptNumber,
          customerId: p.customerId.toString(),
          currency: p.currency,
          amountMinor: p.amountMinor,
          method: p.method,
          reference: p.reference ?? '',
          paidAt: p.paidAt,
          notes: p.notes ?? '',
          allocationMode: p.allocationMode,
          isReversed: p.isReversed,
          allocations: result.allocations.map((a: any) => ({
            id: a._id.toString(),
            debtId: a.debtId.toString(),
            amountMinor: a.amountMinor,
            status: a.status,
          })),
          customerBalance: result.customerBalance,
          idempotentReplay: result.idempotentReplay,
        },
        result.idempotentReplay ? 200 : 201
      );
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payment = await Payment.findOne({
      _id: req.params.id,
      businessId: req.user!.businessId,
    })
      .populate('customerId', 'fullName customerCode phone outstandingBalanceMinor')
      .populate('recordedBy', 'fullName role')
      .lean();

    if (!payment) throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');

    const permittedIds = await getPermittedCustomerIds(req.user!);
    const cid = (payment.customerId as any)?._id?.toString() ?? payment.customerId.toString();
    if (permittedIds && !permittedIds.some((id) => id.toString() === cid)) {
      throw new AppError(403, 'CUSTOMER_ACCESS_DENIED', 'Access denied.');
    }

    const [allocations, business, settings] = await Promise.all([
      PaymentAllocation.find({
        businessId: req.user!.businessId,
        paymentId: payment._id,
      })
        .populate('debtId', 'debtCode description originalAmountMinor remainingAmountMinor')
        .lean(),
      Business.findById(req.user!.businessId).lean(),
      Settings.findOne({ businessId: req.user!.businessId }).lean(),
    ]);

    return sendSuccess(res, {
      id: payment._id.toString(),
      paymentCode: payment.paymentCode,
      receiptNumber: payment.receiptNumber,
      currency: payment.currency,
      amountMinor: payment.amountMinor,
      method: payment.method,
      reference: payment.reference ?? '',
      paidAt: payment.paidAt,
      notes: payment.notes ?? '',
      allocationMode: payment.allocationMode,
      isReversed: payment.isReversed,
      reversedAt: payment.reversedAt ?? null,
      recordedByName: (payment.recordedBy as any)?.fullName ?? '',
      customer: payment.customerId,
      business: business
        ? {
            name: business.name,
            phone: business.phone,
            address: business.address,
            currency: business.currency,
            minorUnitDigits: business.minorUnitDigits,
          }
        : null,
      receiptFooter: settings?.receiptFooter ?? '',
      allocations: allocations.map((a: any) => ({
        id: a._id.toString(),
        debtId: a.debtId?._id?.toString() ?? '',
        debtCode: a.debtId?.debtCode ?? '',
        debtDescription: a.debtId?.description ?? '',
        amountMinor: a.amountMinor,
        status: a.status,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/receipt.pdf', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payment = await Payment.findOne({
      _id: req.params.id,
      businessId: req.user!.businessId,
    }).lean();
    if (!payment) throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');

    const [customer, business, settings, allocations] = await Promise.all([
      Customer.findOne({ _id: payment.customerId, businessId: req.user!.businessId }).lean(),
      Business.findById(req.user!.businessId).lean(),
      Settings.findOne({ businessId: req.user!.businessId }).lean(),
      PaymentAllocation.find({ businessId: req.user!.businessId, paymentId: payment._id })
        .populate('debtId', 'debtCode')
        .lean(),
    ]);

    if (!customer || !business) {
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Customer or business not found.');
    }

    const pdfBuffer = await generatePaymentReceiptPdf({
      business,
      customer,
      payment,
      allocations: allocations.map((a: any) => ({
        debtCode: a.debtId?.debtCode ?? 'DEBT',
        amountMinor: a.amountMinor,
      })),
      receiptFooter: settings?.receiptFooter,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="receipt-${payment.receiptNumber}.pdf"`
    );
    return res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

export default router;
