import { Router, Request, Response, NextFunction } from 'express';
import { Business } from '../models/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { getDebtAgingReport, getReportsOverview, Granularity } from '../services/analyticsService.js';
import {
  formatExcelMoney,
  generateExcelWorkbook,
  generateFinancialReportPdf,
} from '../services/exportService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { formatMinorUnits } from '../utils/money.js';
import { AppError } from '../utils/AppError.js';

const router = Router();
router.use(authenticate, authorize('OWNER', 'MANAGER'));

function parseGranularity(raw: unknown): Granularity {
  const s = String(raw ?? 'monthly').toLowerCase();
  return ['daily', 'weekly', 'monthly', 'yearly'].includes(s) ? (s as Granularity) : 'monthly';
}

router.get('/overview', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const report = await getReportsOverview({
      businessId: req.user!.businessId,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
      granularity: parseGranularity(req.query.granularity),
    });
    return sendSuccess(res, report);
  } catch (err) {
    next(err);
  }
});

router.get('/aging', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const aging = await getDebtAgingReport({
      businessId: req.user!.businessId,
      asOf: typeof req.query.asOf === 'string' ? req.query.asOf : undefined,
    });
    return sendSuccess(res, aging);
  } catch (err) {
    next(err);
  }
});

router.get('/export.pdf', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const business = await Business.findById(req.user!.businessId).lean();
    if (!business) throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Business not found.');

    const reportType = String(req.query.reportType ?? 'overview').toLowerCase();
    const fmt = (m: number) => formatMinorUnits(m, business.currency, business.minorUnitDigits);
    const overview = await getReportsOverview({
      businessId: req.user!.businessId,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
      granularity: parseGranularity(req.query.granularity),
    });

    let title = 'Financial Overview Report';
    let subtitle = `Period: ${overview.range.from} to ${overview.range.to} (${overview.range.granularity})`;
    let headers: string[] = [];
    let rows: string[][] = [];

    if (reportType === 'aging') {
      title = 'Debt Aging Analysis Report';
      subtitle = `As of ${overview.aging.asOfDate} (${business.timezone})`;
      headers = ['Aging Group', 'Debts', 'Customers', 'Remaining Balance'];
      rows = overview.aging.buckets.map((b) => [
        b.label,
        String(b.debtCount),
        String(b.customerCount),
        fmt(b.remainingAmountMinor),
      ]);
    } else if (reportType === 'overdue') {
      title = 'Overdue Debts Report';
      subtitle = `As of ${overview.aging.asOfDate} — Total Overdue: ${fmt(overview.aging.totalOverdueMinor)}`;
      headers = ['Debt ID', 'Customer', 'Due Date', 'Days Overdue', 'Remaining'];
      rows = overview.aging.items
        .filter((i) => i.daysOverdue >= 1)
        .map((i) => [
          i.debtCode,
          `${i.customerName} (${i.customerCode})`,
          i.dueDateLocal ?? '—',
          `${i.daysOverdue}d`,
          fmt(i.remainingAmountMinor),
        ]);
    } else if (reportType === 'outstanding') {
      title = 'Customer Outstanding Balances Report';
      subtitle = `Total Outstanding: ${fmt(overview.summary.totalOutstandingMinor)}`;
      headers = ['Customer ID', 'Customer Name', 'Total Debt', 'Total Paid', 'Outstanding'];
      rows = overview.outstandingCustomers.map((c) => [
        c.customerCode,
        c.fullName,
        fmt(c.totalDebtMinor),
        fmt(c.totalPaidMinor),
        fmt(c.outstandingBalanceMinor),
      ]);
    } else if (reportType === 'payment-methods') {
      title = 'Collections by Payment Method';
      headers = ['Payment Method', 'Transactions', 'Total Collected'];
      rows = overview.paymentMethods.map((m) => [
        m.method.replace('_', ' '),
        String(m.count),
        fmt(m.amountMinor),
      ]);
    } else {
      headers = ['Period', 'Debts (#)', 'Debt Issued', 'Payments (#)', 'Collections'];
      rows = overview.periods.map((p) => [
        p.period,
        String(p.debtCount),
        fmt(p.debtMinor),
        String(p.paymentCount),
        fmt(p.paymentMinor),
      ]);
    }

    const pdfBuffer = await generateFinancialReportPdf({
      business,
      title,
      subtitle,
      headers,
      rows,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="deynbook-${reportType}-report.pdf"`);
    return res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

router.get('/export.xlsx', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const business = await Business.findById(req.user!.businessId).lean();
    if (!business) throw new AppError(404, 'BUSINESS_NOT_FOUND', 'Business not found.');
    const digits = business.minorUnitDigits;
    const reportType = String(req.query.reportType ?? 'overview').toLowerCase();

    const overview = await getReportsOverview({
      businessId: req.user!.businessId,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
      granularity: parseGranularity(req.query.granularity),
    });

    let buffer: Buffer;

    if (reportType === 'aging') {
      buffer = await generateExcelWorkbook({
        sheetName: 'Debt Aging',
        columns: [
          { header: 'Aging Group', key: 'label', width: 28 },
          { header: 'Debt Count', key: 'debtCount', width: 14 },
          { header: 'Customer Count', key: 'customerCount', width: 16 },
          { header: `Remaining (${business.currency})`, key: 'remaining', width: 18 },
        ],
        rows: overview.aging.buckets.map((b) => ({
          label: b.label,
          debtCount: b.debtCount,
          customerCount: b.customerCount,
          remaining: formatExcelMoney(b.remainingAmountMinor, digits),
        })),
      });
    } else if (reportType === 'overdue') {
      buffer = await generateExcelWorkbook({
        sheetName: 'Overdue Debts',
        columns: [
          { header: 'Debt Code', key: 'debtCode', width: 14 },
          { header: 'Customer', key: 'customerName', width: 24 },
          { header: 'Phone', key: 'phone', width: 18 },
          { header: 'Due Date', key: 'dueDate', width: 14 },
          { header: 'Days Overdue', key: 'daysOverdue', width: 14 },
          { header: `Remaining (${business.currency})`, key: 'remaining', width: 18 },
        ],
        rows: overview.aging.items
          .filter((i) => i.daysOverdue >= 1)
          .map((i) => ({
            debtCode: i.debtCode,
            customerName: i.customerName,
            phone: i.customerPhone,
            dueDate: i.dueDateLocal ?? '',
            daysOverdue: i.daysOverdue,
            remaining: formatExcelMoney(i.remainingAmountMinor, digits),
          })),
      });
    } else if (reportType === 'outstanding') {
      buffer = await generateExcelWorkbook({
        sheetName: 'Outstanding Balances',
        columns: [
          { header: 'Customer ID', key: 'customerCode', width: 14 },
          { header: 'Full Name', key: 'fullName', width: 24 },
          { header: 'Phone', key: 'phone', width: 18 },
          { header: `Total Debt (${business.currency})`, key: 'totalDebt', width: 16 },
          { header: `Total Paid (${business.currency})`, key: 'totalPaid', width: 16 },
          { header: `Outstanding (${business.currency})`, key: 'outstanding', width: 16 },
        ],
        rows: overview.outstandingCustomers.map((c) => ({
          customerCode: c.customerCode,
          fullName: c.fullName,
          phone: c.phone,
          totalDebt: formatExcelMoney(c.totalDebtMinor, digits),
          totalPaid: formatExcelMoney(c.totalPaidMinor, digits),
          outstanding: formatExcelMoney(c.outstandingBalanceMinor, digits),
        })),
      });
    } else if (reportType === 'payment-methods') {
      buffer = await generateExcelWorkbook({
        sheetName: 'Payment Methods',
        columns: [
          { header: 'Payment Method', key: 'method', width: 22 },
          { header: 'Count', key: 'count', width: 12 },
          { header: `Collected (${business.currency})`, key: 'amount', width: 18 },
        ],
        rows: overview.paymentMethods.map((m) => ({
          method: m.method.replace('_', ' '),
          count: m.count,
          amount: formatExcelMoney(m.amountMinor, digits),
        })),
      });
    } else {
      buffer = await generateExcelWorkbook({
        sheetName: 'Period Report',
        columns: [
          { header: 'Period', key: 'period', width: 16 },
          { header: 'Debts Count', key: 'debtCount', width: 14 },
          { header: `Debt Issued (${business.currency})`, key: 'debt', width: 18 },
          { header: 'Payments Count', key: 'paymentCount', width: 16 },
          { header: `Collections (${business.currency})`, key: 'payment', width: 18 },
        ],
        rows: overview.periods.map((p) => ({
          period: p.period,
          debtCount: p.debtCount,
          debt: formatExcelMoney(p.debtMinor, digits),
          paymentCount: p.paymentCount,
          payment: formatExcelMoney(p.paymentMinor, digits),
        })),
      });
    }

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="deynbook-${reportType}-report.xlsx"`
    );
    return res.send(buffer);
  } catch (err) {
    next(err);
  }
});

export default router;
