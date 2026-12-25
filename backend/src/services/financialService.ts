import crypto from 'crypto';
import mongoose from 'mongoose';
import {
  Business,
  Customer,
  Debt,
  Payment,
  PaymentAllocation,
  FinancialReversal,
  Notification,
  nextReadableCode,
  nextSequenceNumber,
  getPlanLimits,
  DebtCategory,
  PaymentMethod,
} from '../models/index.js';
import { AuthUserContext } from '../middleware/auth.js';
import { assertPositiveMinorInteger, formatMinorUnits } from '../utils/money.js';
import { endOfLocalDayUtc, getLocalDateString, startOfLocalDayUtc } from '../utils/timezone.js';
import { AppError } from '../utils/AppError.js';
import { assertCustomerAccessible } from './customerScopeService.js';
import { logActivity } from './activityService.js';

function parseDateInput(input: string | Date | undefined, timeZone: string): Date {
  if (!input) return new Date();
  if (input instanceof Date) return input;
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) {
    // Use midday in local timezone to avoid date-boundary shifts
    const start = startOfLocalDayUtc(input, timeZone);
    return new Date(start.getTime() + 12 * 60 * 60 * 1000);
  }
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) {
    throw new AppError(400, 'INVALID_DATE', 'Invalid date value provided.');
  }
  return d;
}

export interface CreateDebtInput {
  customerId?: string;
  newCustomer?: {
    fullName: string;
    phone: string;
    address?: string;
  };
  amountMinor: number;
  category: DebtCategory;
  description: string;
  issuedAt?: string | Date;
  dueDate?: string | null;
  notes?: string;
  idempotencyKey?: string;
  ipAddress?: string;
}

export async function createDebt(user: AuthUserContext, input: CreateDebtInput) {
  assertPositiveMinorInteger(input.amountMinor, 'amountMinor');

  if (input.idempotencyKey) {
    const existing = await Debt.findOne({
      businessId: user.businessId,
      idempotencyKey: input.idempotencyKey,
    }).lean();
    if (existing) {
      return { debt: existing, idempotentReplay: true };
    }
  }

  const business = await Business.findById(user.businessId).lean();
  if (!business) {
    throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Business not found.');
  }

  const issuedAt = parseDateInput(input.issuedAt, business.timezone);
  const dueDateLocal = input.dueDate ? input.dueDate.trim() : undefined;
  const dueDate = dueDateLocal ? endOfLocalDayUtc(dueDateLocal, business.timezone) : undefined;

  const session = await mongoose.startSession();
  let createdDebt: any;
  let updatedCustomer: any;

  try {
    await session.withTransaction(async () => {
      let customer: any = null;

      if (input.customerId) {
        customer = await Customer.findOne({
          _id: input.customerId,
          businessId: user.businessId,
        }).session(session);
        assertCustomerAccessible(user, customer);
      } else if (input.newCustomer) {
        const limits = getPlanLimits(business.plan, business.billingCycle);
        if (limits.maxCustomers !== null) {
          const currentCount = await Customer.countDocuments({
            businessId: user.businessId,
          }).session(session);
          if (currentCount >= limits.maxCustomers) {
            throw new AppError(
              403,
              'PLAN_CUSTOMER_LIMIT',
              `Waxaad gaartay xadka macaamiisha ee xirmadaada (${limits.maxCustomers} macmiil). Fadlan ku dallacsiiso xirmo ka sarreysa.`
            );
          }
        }
        const customerCode = await nextReadableCode(user.businessId, 'CUS', session);
        const [newCust] = await Customer.create(
          [
            {
              businessId: user.businessId,
              customerCode,
              fullName: input.newCustomer.fullName,
              phone: input.newCustomer.phone,
              address: input.newCustomer.address || '',
              status: 'ACTIVE',
              totalDebtMinor: 0,
              totalPaidMinor: 0,
              outstandingBalanceMinor: 0,
              createdBy: user.userId,
            },
          ],
          { session }
        );
        customer = newCust;

        await logActivity({
          user,
          action: 'CUSTOMER_CREATED',
          entityType: 'Customer',
          entityId: newCust._id,
          entityCode: newCust.customerCode,
          description: `Auto-created customer ${newCust.fullName} (${newCust.customerCode}) while issuing debt.`,
          ipAddress: input.ipAddress,
          session,
        });
      } else {
        throw new AppError(
          400,
          'CUSTOMER_REQUIRED',
          'Please select an existing customer or enter a new customer.'
        );
      }

      if (customer.status === 'ARCHIVED') {
        throw new AppError(
          400,
          'CUSTOMER_ARCHIVED',
          'Cannot issue a new debt to an archived customer. Restore the customer first.'
        );
      }

      if (input.idempotencyKey) {
        const existingInTx = await Debt.findOne({
          businessId: user.businessId,
          idempotencyKey: input.idempotencyKey,
        }).session(session);
        if (existingInTx) {
          createdDebt = existingInTx;
          updatedCustomer = customer;
          return;
        }
      }

      const debtCode = await nextReadableCode(user.businessId, 'DBT', session);
      const ledgerSeq = await nextSequenceNumber(user.businessId, 'LEDGER', session);

      const [debt] = await Debt.create(
        [
          {
            businessId: user.businessId,
            customerId: customer._id,
            debtCode,
            currency: business.currency,
            originalAmountMinor: input.amountMinor,
            allocatedAmountMinor: 0,
            remainingAmountMinor: input.amountMinor,
            category: input.category,
            description: input.description,
            notes: input.notes ?? '',
            issuedAt,
            dueDate,
            dueDateLocal,
            paymentStatus: 'UNPAID',
            isReversed: false,
            idempotencyKey: input.idempotencyKey,
            ledgerSeq,
            createdBy: user.userId,
          },
        ],
        { session }
      );

      const nextLastTx =
        !customer.lastTransactionAt || issuedAt > customer.lastTransactionAt
          ? issuedAt
          : customer.lastTransactionAt;

      const updated = await Customer.findOneAndUpdate(
        { _id: customer._id, businessId: user.businessId },
        {
          $inc: {
            totalDebtMinor: input.amountMinor,
            outstandingBalanceMinor: input.amountMinor,
          },
          $set: { lastTransactionAt: nextLastTx },
        },
        { new: true, session }
      );

      createdDebt = debt;
      updatedCustomer = updated;

      await logActivity({
        user,
        action: 'DEBT_CREATED',
        entityType: 'Debt',
        entityId: debt._id,
        entityCode: debt.debtCode,
        description: `Issued debt ${debt.debtCode} of ${formatMinorUnits(
          input.amountMinor,
          business.currency,
          business.minorUnitDigits
        )} to ${customer.fullName} (${customer.customerCode}).`,
        metadata: {
          customerId: customer._id.toString(),
          amountMinor: input.amountMinor,
          category: input.category,
          dueDateLocal: dueDateLocal ?? null,
        },
        ipAddress: input.ipAddress,
        session,
      });
    });
  } catch (err: any) {
    if (err?.code === 11000 && input.idempotencyKey) {
      const existing = await Debt.findOne({
        businessId: user.businessId,
        idempotencyKey: input.idempotencyKey,
      }).lean();
      if (existing) {
        return { debt: existing, idempotentReplay: true };
      }
    }
    throw err;
  } finally {
    await session.endSession();
  }

  return {
    debt: createdDebt,
    customerBalance: updatedCustomer
      ? {
          totalDebtMinor: updatedCustomer.totalDebtMinor,
          totalPaidMinor: updatedCustomer.totalPaidMinor,
          outstandingBalanceMinor: updatedCustomer.outstandingBalanceMinor,
        }
      : undefined,
    idempotentReplay: false,
  };
}

export interface RecordPaymentInput {
  customerId: string;
  amountMinor: number;
  method: PaymentMethod;
  reference?: string;
  paidAt?: string | Date;
  notes?: string;
  targetDebtId?: string | null;
  idempotencyKey?: string;
  ipAddress?: string;
}

export async function recordPayment(user: AuthUserContext, input: RecordPaymentInput) {
  assertPositiveMinorInteger(input.amountMinor, 'amountMinor');
  const idempotencyKey = input.idempotencyKey?.trim() || crypto.randomUUID();

  // Fast idempotency check before opening a transaction
  const preExisting = await Payment.findOne({
    businessId: user.businessId,
    idempotencyKey,
  }).lean();
  if (preExisting) {
    const existingAllocs = await PaymentAllocation.find({
      businessId: user.businessId,
      paymentId: preExisting._id,
    }).lean();
    return {
      payment: preExisting,
      allocations: existingAllocs,
      idempotentReplay: true,
    };
  }

  const business = await Business.findById(user.businessId).lean();
  if (!business) {
    throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Business not found.');
  }

  const paidAt = parseDateInput(input.paidAt, business.timezone);

  const session = await mongoose.startSession();
  let createdPayment: any;
  let createdAllocations: any[] = [];
  let updatedCustomer: any;
  let idempotentReplay = false;

  try {
    await session.withTransaction(async () => {
      // Re-check idempotency inside transaction
      const existingInTx = await Payment.findOne({
        businessId: user.businessId,
        idempotencyKey,
      }).session(session);
      if (existingInTx) {
        createdPayment = existingInTx;
        createdAllocations = await PaymentAllocation.find({
          businessId: user.businessId,
          paymentId: existingInTx._id,
        }).session(session);
        idempotentReplay = true;
        return;
      }

      // Acquire document write lock on Customer via atomic touch/read to serialize concurrent payments
      const customer = await Customer.findOneAndUpdate(
        { _id: input.customerId, businessId: user.businessId },
        { $set: { updatedAt: new Date() } },
        { new: true, session }
      );

      assertCustomerAccessible(user, customer);

      // Load all active unpaid/partial debts for this customer inside the transaction snapshot
      const activeOpenDebts = await Debt.find({
        businessId: user.businessId,
        customerId: customer._id,
        isReversed: false,
        remainingAmountMinor: { $gt: 0 },
      })
        .sort({ issuedAt: 1, ledgerSeq: 1, _id: 1 })
        .session(session);

      const authoritativeOutstandingMinor = activeOpenDebts.reduce(
        (sum, d) => sum + d.remainingAmountMinor,
        0
      );

      if (authoritativeOutstandingMinor <= 0) {
        throw new AppError(
          400,
          'NO_OUTSTANDING_BALANCE',
          'Customer has no outstanding debt balance to pay.'
        );
      }

      if (input.amountMinor > authoritativeOutstandingMinor) {
        throw new AppError(
          400,
          'OVERPAYMENT_EXCEEDS_BALANCE',
          `Payment amount (${formatMinorUnits(
            input.amountMinor,
            business.currency,
            business.minorUnitDigits
          )}) exceeds customer outstanding balance (${formatMinorUnits(
            authoritativeOutstandingMinor,
            business.currency,
            business.minorUnitDigits
          )}).`
        );
      }

      const allocationPlan: Array<{ debt: any; amountMinor: number }> = [];
      let allocationMode: 'FIFO_AUTO' | 'SPECIFIC_DEBT' = 'FIFO_AUTO';

      if (input.targetDebtId) {
        allocationMode = 'SPECIFIC_DEBT';
        const targetDebt = activeOpenDebts.find((d) => d._id.toString() === input.targetDebtId);
        if (!targetDebt) {
          throw new AppError(
            404,
            'TARGET_DEBT_NOT_FOUND',
            'Target debt not found, already paid, or reversed.'
          );
        }
        if (input.amountMinor > targetDebt.remainingAmountMinor) {
          throw new AppError(
            400,
            'OVERPAYMENT_EXCEEDS_DEBT',
            `Payment amount exceeds the selected debt remaining balance (${formatMinorUnits(
              targetDebt.remainingAmountMinor,
              business.currency,
              business.minorUnitDigits
            )}).`
          );
        }
        allocationPlan.push({ debt: targetDebt, amountMinor: input.amountMinor });
      } else {
        let toAllocate = input.amountMinor;
        for (const debt of activeOpenDebts) {
          if (toAllocate <= 0) break;
          const alloc = Math.min(toAllocate, debt.remainingAmountMinor);
          if (alloc > 0) {
            allocationPlan.push({ debt, amountMinor: alloc });
            toAllocate -= alloc;
          }
        }
        if (toAllocate !== 0) {
          throw new AppError(
            500,
            'ALLOCATION_INVARIANT_FAILED',
            'Failed to allocate full payment amount across active debts.'
          );
        }
      }

      const paymentCode = await nextReadableCode(user.businessId, 'PAY', session);
      const receiptNumber = await nextReadableCode(user.businessId, 'RCT', session);
      const ledgerSeq = await nextSequenceNumber(user.businessId, 'LEDGER', session);

      const [payment] = await Payment.create(
        [
          {
            businessId: user.businessId,
            customerId: customer._id,
            paymentCode,
            receiptNumber,
            currency: business.currency,
            amountMinor: input.amountMinor,
            method: input.method,
            reference: input.reference ?? '',
            paidAt,
            notes: input.notes ?? '',
            targetDebtId: input.targetDebtId
              ? new mongoose.Types.ObjectId(input.targetDebtId)
              : undefined,
            allocationMode,
            isReversed: false,
            idempotencyKey,
            ledgerSeq,
            recordedBy: user.userId,
          },
        ],
        { session }
      );

      const allocDocs = [];
      for (const item of allocationPlan) {
        item.debt.allocatedAmountMinor += item.amountMinor;
        item.debt.remainingAmountMinor -= item.amountMinor;
        item.debt.paymentStatus = item.debt.remainingAmountMinor === 0 ? 'PAID' : 'PARTIAL';
        await item.debt.save({ session });

        allocDocs.push({
          businessId: user.businessId,
          customerId: customer._id,
          paymentId: payment._id,
          debtId: item.debt._id,
          amountMinor: item.amountMinor,
          status: 'ACTIVE' as const,
        });
      }

      createdAllocations = await PaymentAllocation.insertMany(allocDocs, { session });

      const nextOutstanding = authoritativeOutstandingMinor - input.amountMinor;
      const nextLastTx =
        !customer.lastTransactionAt || paidAt > customer.lastTransactionAt
          ? paidAt
          : customer.lastTransactionAt;

      const updated = await Customer.findOneAndUpdate(
        { _id: customer._id, businessId: user.businessId },
        {
          $inc: { totalPaidMinor: input.amountMinor },
          $set: {
            outstandingBalanceMinor: nextOutstanding,
            lastTransactionAt: nextLastTx,
          },
        },
        { new: true, session }
      );

      if (!updated || updated.outstandingBalanceMinor < 0) {
        throw new AppError(409, 'NEGATIVE_BALANCE_GUARD', 'Balance integrity check failed.');
      }

      createdPayment = payment;
      updatedCustomer = updated;

      await Notification.create(
        [
          {
            businessId: user.businessId,
            type: 'PAYMENT_RECORDED',
            title: `Payment ${payment.paymentCode} received`,
            message: `${customer.fullName} paid ${formatMinorUnits(
              input.amountMinor,
              business.currency,
              business.minorUnitDigits
            )} via ${input.method.replace('_', ' ')}.`,
            link: `/customers/${customer._id.toString()}`,
            entityId: payment._id,
            readByUserIds: [user.userId],
          },
        ],
        { session }
      );

      await logActivity({
        user,
        action: 'PAYMENT_RECORDED',
        entityType: 'Payment',
        entityId: payment._id,
        entityCode: payment.paymentCode,
        description: `Recorded payment ${payment.paymentCode} (${payment.receiptNumber}) of ${formatMinorUnits(
          input.amountMinor,
          business.currency,
          business.minorUnitDigits
        )} from ${customer.fullName}.`,
        metadata: {
          customerId: customer._id.toString(),
          amountMinor: input.amountMinor,
          method: input.method,
          allocationMode,
          allocations: allocationPlan.map((a) => ({
            debtId: a.debt._id.toString(),
            debtCode: a.debt.debtCode,
            amountMinor: a.amountMinor,
          })),
        },
        ipAddress: input.ipAddress,
        session,
      });
    });
  } catch (err: any) {
    if (err?.code === 11000 && idempotencyKey) {
      const existing = await Payment.findOne({
        businessId: user.businessId,
        idempotencyKey,
      }).lean();
      if (existing) {
        const existingAllocs = await PaymentAllocation.find({
          businessId: user.businessId,
          paymentId: existing._id,
        }).lean();
        return {
          payment: existing,
          allocations: existingAllocs,
          idempotentReplay: true,
        };
      }
    }
    throw err;
  } finally {
    await session.endSession();
  }

  return {
    payment: createdPayment,
    allocations: createdAllocations,
    customerBalance: updatedCustomer
      ? {
          totalDebtMinor: updatedCustomer.totalDebtMinor,
          totalPaidMinor: updatedCustomer.totalPaidMinor,
          outstandingBalanceMinor: updatedCustomer.outstandingBalanceMinor,
        }
      : undefined,
    idempotentReplay,
  };
}

export async function authorizeReversal(
  user: AuthUserContext,
  input: { targetType: 'DEBT' | 'PAYMENT'; targetId: string; reason: string; ipAddress?: string }
) {
  if (user.role !== 'OWNER') {
    throw new AppError(403, 'OWNER_ONLY', 'Only the business OWNER can authorize financial reversals.');
  }

  const business = await Business.findById(user.businessId).lean();
  if (!business) {
    throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Business not found.');
  }

  const session = await mongoose.startSession();
  let reversalDoc: any;

  try {
    await session.withTransaction(async () => {
      const now = new Date();

      if (input.targetType === 'DEBT') {
        const debt = await Debt.findOne({
          _id: input.targetId,
          businessId: user.businessId,
        }).session(session);

        if (!debt) {
          throw new AppError(404, 'DEBT_NOT_FOUND', 'Debt not found.');
        }
        if (debt.isReversed) {
          throw new AppError(409, 'ALREADY_REVERSED', 'This debt has already been reversed.');
        }

        const hasActiveAlloc =
          debt.allocatedAmountMinor > 0 ||
          Boolean(
            await PaymentAllocation.exists({
              businessId: user.businessId,
              debtId: debt._id,
              status: 'ACTIVE',
            }).session(session)
          );

        if (hasActiveAlloc) {
          throw new AppError(
            409,
            'DEBT_HAS_ACTIVE_ALLOCATIONS',
            'Cannot reverse a debt that has active payment allocations. Reverse the associated payment(s) first.'
          );
        }

        const customer = await Customer.findOneAndUpdate(
          { _id: debt.customerId, businessId: user.businessId },
          {
            $inc: {
              totalDebtMinor: -debt.originalAmountMinor,
              outstandingBalanceMinor: -debt.originalAmountMinor,
            },
            $set: { lastTransactionAt: now },
          },
          { new: true, session }
        );

        if (!customer || customer.outstandingBalanceMinor < 0) {
          throw new AppError(409, 'BALANCE_INTEGRITY_ERROR', 'Customer balance would become negative.');
        }

        const reversalCode = await nextReadableCode(user.businessId, 'REV', session);
        const ledgerSeq = await nextSequenceNumber(user.businessId, 'LEDGER', session);

        const [rev] = await FinancialReversal.create(
          [
            {
              businessId: user.businessId,
              customerId: debt.customerId,
              reversalCode,
              targetType: 'DEBT',
              targetId: debt._id,
              targetCode: debt.debtCode,
              currency: debt.currency,
              amountMinor: debt.originalAmountMinor,
              reason: input.reason,
              authorizedBy: user.userId,
              reversedAt: now,
              ledgerSeq,
            },
          ],
          { session }
        );

        debt.isReversed = true;
        debt.reversedAt = now;
        debt.reversalId = rev._id;
        debt.remainingAmountMinor = 0;
        await debt.save({ session });

        reversalDoc = rev;

        await Notification.create(
          [
            {
              businessId: user.businessId,
              type: 'REVERSAL_ALERT',
              title: `Debt ${debt.debtCode} reversed`,
              message: `${user.fullName} reversed debt ${debt.debtCode} (${formatMinorUnits(
                debt.originalAmountMinor,
                business.currency,
                business.minorUnitDigits
              )}). Reason: ${input.reason}`,
              link: `/customers/${debt.customerId.toString()}`,
              entityId: rev._id,
              readByUserIds: [user.userId],
            },
          ],
          { session }
        );

        await logActivity({
          user,
          action: 'DEBT_REVERSED',
          entityType: 'FinancialReversal',
          entityId: rev._id,
          entityCode: rev.reversalCode,
          description: `Reversed debt ${debt.debtCode} (${formatMinorUnits(
            debt.originalAmountMinor,
            business.currency,
            business.minorUnitDigits
          )}). Reason: ${input.reason}`,
          metadata: { debtId: debt._id.toString(), reason: input.reason },
          ipAddress: input.ipAddress,
          session,
        });
      } else {
        const payment = await Payment.findOne({
          _id: input.targetId,
          businessId: user.businessId,
        }).session(session);

        if (!payment) {
          throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
        }
        if (payment.isReversed) {
          throw new AppError(409, 'ALREADY_REVERSED', 'This payment has already been reversed.');
        }

        const activeAllocations = await PaymentAllocation.find({
          businessId: user.businessId,
          paymentId: payment._id,
          status: 'ACTIVE',
        }).session(session);

        const reversalCode = await nextReadableCode(user.businessId, 'REV', session);
        const ledgerSeq = await nextSequenceNumber(user.businessId, 'LEDGER', session);

        const [rev] = await FinancialReversal.create(
          [
            {
              businessId: user.businessId,
              customerId: payment.customerId,
              reversalCode,
              targetType: 'PAYMENT',
              targetId: payment._id,
              targetCode: payment.paymentCode,
              currency: payment.currency,
              amountMinor: payment.amountMinor,
              reason: input.reason,
              authorizedBy: user.userId,
              reversedAt: now,
              ledgerSeq,
            },
          ],
          { session }
        );

        for (const alloc of activeAllocations) {
          const debt = await Debt.findOne({
            _id: alloc.debtId,
            businessId: user.businessId,
          }).session(session);

          if (debt) {
            debt.allocatedAmountMinor = Math.max(0, debt.allocatedAmountMinor - alloc.amountMinor);
            debt.remainingAmountMinor = debt.originalAmountMinor - debt.allocatedAmountMinor;
            debt.paymentStatus =
              debt.remainingAmountMinor === 0
                ? 'PAID'
                : debt.allocatedAmountMinor === 0
                ? 'UNPAID'
                : 'PARTIAL';
            await debt.save({ session });
          }

          alloc.status = 'REVERSED';
          alloc.reversedAt = now;
          alloc.reversalId = rev._id;
          await alloc.save({ session });
        }

        payment.isReversed = true;
        payment.reversedAt = now;
        payment.reversalId = rev._id;
        await payment.save({ session });

        await Customer.findOneAndUpdate(
          { _id: payment.customerId, businessId: user.businessId },
          {
            $inc: {
              totalPaidMinor: -payment.amountMinor,
              outstandingBalanceMinor: payment.amountMinor,
            },
            $set: { lastTransactionAt: now },
          },
          { new: true, session }
        );

        reversalDoc = rev;

        await Notification.create(
          [
            {
              businessId: user.businessId,
              type: 'REVERSAL_ALERT',
              title: `Payment ${payment.paymentCode} reversed`,
              message: `${user.fullName} reversed payment ${payment.paymentCode} (${formatMinorUnits(
                payment.amountMinor,
                business.currency,
                business.minorUnitDigits
              )}). Reason: ${input.reason}`,
              link: `/customers/${payment.customerId.toString()}`,
              entityId: rev._id,
              readByUserIds: [user.userId],
            },
          ],
          { session }
        );

        await logActivity({
          user,
          action: 'PAYMENT_REVERSED',
          entityType: 'FinancialReversal',
          entityId: rev._id,
          entityCode: rev.reversalCode,
          description: `Reversed payment ${payment.paymentCode} (${formatMinorUnits(
            payment.amountMinor,
            business.currency,
            business.minorUnitDigits
          )}). Reason: ${input.reason}`,
          metadata: { paymentId: payment._id.toString(), reason: input.reason },
          ipAddress: input.ipAddress,
          session,
        });
      }
    });
  } finally {
    await session.endSession();
  }

  return reversalDoc;
}

export interface LedgerEntry {
  id: string;
  date: string;
  localDate: string;
  code: string;
  type: 'DEBT' | 'PAYMENT' | 'DEBT_REVERSAL' | 'PAYMENT_REVERSAL';
  description: string;
  debitMinor: number;
  creditMinor: number;
  runningBalanceMinor: number;
  ledgerSeq: number;
  referenceId: string;
  isReversed?: boolean;
  meta?: Record<string, unknown>;
}

/**
 * Computes chronological customer ledger with deterministic secondary ordering:
 * (occurredAt ASC, ledgerSeq ASC, _id ASC).
 */
export async function getCustomerLedger(params: {
  businessId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  timeZone: string;
  from?: string;
  to?: string;
}) {
  const [debts, payments, reversals] = await Promise.all([
    Debt.find({ businessId: params.businessId, customerId: params.customerId }).lean(),
    Payment.find({ businessId: params.businessId, customerId: params.customerId }).lean(),
    FinancialReversal.find({ businessId: params.businessId, customerId: params.customerId }).lean(),
  ]);

  type RawEvent = {
    id: string;
    occurredAt: Date;
    ledgerSeq: number;
    code: string;
    type: LedgerEntry['type'];
    description: string;
    debitMinor: number;
    creditMinor: number;
    referenceId: string;
    isReversed?: boolean;
    meta?: Record<string, unknown>;
  };

  const events: RawEvent[] = [];

  for (const d of debts) {
    events.push({
      id: `debt-${d._id.toString()}`,
      occurredAt: new Date(d.issuedAt),
      ledgerSeq: d.ledgerSeq,
      code: d.debtCode,
      type: 'DEBT',
      description: `${d.description}${d.dueDateLocal ? ` (Due ${d.dueDateLocal})` : ''}`,
      debitMinor: d.originalAmountMinor,
      creditMinor: 0,
      referenceId: d._id.toString(),
      isReversed: d.isReversed,
      meta: { category: d.category, paymentStatus: d.paymentStatus, dueDateLocal: d.dueDateLocal },
    });
  }

  for (const p of payments) {
    events.push({
      id: `pay-${p._id.toString()}`,
      occurredAt: new Date(p.paidAt),
      ledgerSeq: p.ledgerSeq,
      code: p.paymentCode,
      type: 'PAYMENT',
      description: `Payment via ${p.method.replace('_', ' ')}${p.reference ? ` (Ref: ${p.reference})` : ''} — ${p.receiptNumber}`,
      debitMinor: 0,
      creditMinor: p.amountMinor,
      referenceId: p._id.toString(),
      isReversed: p.isReversed,
      meta: { method: p.method, receiptNumber: p.receiptNumber, reference: p.reference },
    });
  }

  for (const r of reversals) {
    const isDebtRev = r.targetType === 'DEBT';
    events.push({
      id: `rev-${r._id.toString()}`,
      occurredAt: new Date(r.reversedAt),
      ledgerSeq: r.ledgerSeq,
      code: r.reversalCode,
      type: isDebtRev ? 'DEBT_REVERSAL' : 'PAYMENT_REVERSAL',
      description: `Reversal of ${r.targetCode} — ${r.reason}`,
      debitMinor: isDebtRev ? 0 : r.amountMinor,
      creditMinor: isDebtRev ? r.amountMinor : 0,
      referenceId: r._id.toString(),
      meta: { targetType: r.targetType, targetCode: r.targetCode, reason: r.reason },
    });
  }

  events.sort((a, b) => {
    const timeDiff = a.occurredAt.getTime() - b.occurredAt.getTime();
    if (timeDiff !== 0) return timeDiff;
    if (a.ledgerSeq !== b.ledgerSeq) return a.ledgerSeq - b.ledgerSeq;
    return a.id.localeCompare(b.id);
  });

  const fromUtc = params.from ? startOfLocalDayUtc(params.from, params.timeZone) : null;
  const toUtc = params.to ? endOfLocalDayUtc(params.to, params.timeZone) : null;

  let runningBalanceMinor = 0;
  let openingBalanceMinor = 0;
  let periodDebtIssuedMinor = 0;
  let periodPaymentsReceivedMinor = 0;
  let periodDebitsMinor = 0;
  let periodCreditsMinor = 0;
  const entries: LedgerEntry[] = [];

  for (const ev of events) {
    if (fromUtc && ev.occurredAt < fromUtc) {
      runningBalanceMinor += ev.debitMinor - ev.creditMinor;
      openingBalanceMinor = runningBalanceMinor;
      continue;
    }
    if (toUtc && ev.occurredAt > toUtc) {
      break;
    }

    runningBalanceMinor += ev.debitMinor - ev.creditMinor;
    periodDebitsMinor += ev.debitMinor;
    periodCreditsMinor += ev.creditMinor;
    if (ev.type === 'DEBT') periodDebtIssuedMinor += ev.debitMinor;
    if (ev.type === 'DEBT_REVERSAL') periodDebtIssuedMinor -= ev.creditMinor;
    if (ev.type === 'PAYMENT') periodPaymentsReceivedMinor += ev.creditMinor;
    if (ev.type === 'PAYMENT_REVERSAL') periodPaymentsReceivedMinor -= ev.debitMinor;

    entries.push({
      id: ev.id,
      date: ev.occurredAt.toISOString(),
      localDate: getLocalDateString(ev.occurredAt, params.timeZone),
      code: ev.code,
      type: ev.type,
      description: ev.description,
      debitMinor: ev.debitMinor,
      creditMinor: ev.creditMinor,
      runningBalanceMinor,
      ledgerSeq: ev.ledgerSeq,
      referenceId: ev.referenceId,
      isReversed: ev.isReversed,
      meta: ev.meta,
    });
  }

  return {
    openingBalanceMinor,
    periodDebtIssuedMinor,
    periodPaymentsReceivedMinor,
    periodDebitsMinor,
    periodCreditsMinor,
    closingBalanceMinor: runningBalanceMinor,
    entries,
  };
}
