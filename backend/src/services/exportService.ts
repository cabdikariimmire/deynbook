import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import { formatMinorUnits, minorUnitsToPlainDecimal } from '../utils/money.js';
import { LedgerEntry } from './financialService.js';

function drawDeynBookVectorMark(doc: PDFKit.PDFDocument, x: number, y: number, size = 28) {
  doc.save();
  // Rounded emerald ledger badge
  doc.roundedRect(x, y, size, size, 6).fill('#059669');
  // Ledger spine line
  doc.strokeColor('#FFFFFF').lineWidth(1.6);
  doc.moveTo(x + size * 0.3, y + size * 0.22).lineTo(x + size * 0.3, y + size * 0.78).stroke();
  // Checkmark inside ledger
  doc
    .moveTo(x + size * 0.42, y + size * 0.52)
    .lineTo(x + size * 0.56, y + size * 0.67)
    .lineTo(x + size * 0.8, y + size * 0.35)
    .stroke();
  doc.restore();
}

export async function generateCustomerStatementPdf(params: {
  business: {
    name: string;
    phone: string;
    address?: string;
    currency: string;
    minorUnitDigits: number;
    timezone: string;
  };
  customer: {
    customerCode: string;
    fullName: string;
    phone: string;
    address?: string;
  };
  from?: string;
  to?: string;
  ledger: {
    openingBalanceMinor: number;
    periodDebtIssuedMinor: number;
    periodPaymentsReceivedMinor: number;
    closingBalanceMinor: number;
    entries: LedgerEntry[];
  };
  receiptFooter?: string;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 45 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const { business, customer, ledger } = params;
    const fmt = (minor: number) =>
      formatMinorUnits(minor, business.currency, business.minorUnitDigits);

    // Header
    drawDeynBookVectorMark(doc, 45, 42, 32);
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(18).text(business.name, 88, 42);
    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(9.5)
      .text(
        `${business.phone}${business.address ? `  •  ${business.address}` : ''}`,
        88,
        64
      );

    doc
      .fillColor('#0F172A')
      .font('Helvetica-Bold')
      .fontSize(14)
      .text('CUSTOMER STATEMENT', 360, 44, { align: 'right', width: 190 });
    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(9)
      .text(`Generated: ${new Date().toISOString().slice(0, 10)}`, 360, 62, {
        align: 'right',
        width: 190,
      });

    doc.moveTo(45, 92).lineTo(550, 92).strokeColor('#E2E8F0').lineWidth(1).stroke();

    // Customer info + Period summary box
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(10.5).text('Customer Information', 45, 106);
    doc.font('Helvetica').fontSize(9.5).fillColor('#334155');
    doc.text(`${customer.fullName} (${customer.customerCode})`, 45, 122);
    doc.text(`Phone: ${customer.phone}`, 45, 136);
    if (customer.address) doc.text(`Address: ${customer.address}`, 45, 150);
    doc.text(
      `Period: ${params.from || 'All History'} to ${params.to || 'Present'} (${business.timezone})`,
      45,
      customer.address ? 164 : 150
    );

    // Summary Box
    doc.roundedRect(330, 104, 220, 82, 6).fillAndStroke('#F8FAFC', '#E2E8F0');
    const summaryRows: Array<[string, string, boolean?]> = [
      ['Opening Balance', fmt(ledger.openingBalanceMinor)],
      ['Debt Issued (Period)', fmt(ledger.periodDebtIssuedMinor)],
      ['Payments Received (Period)', fmt(ledger.periodPaymentsReceivedMinor)],
      ['Closing Balance', fmt(ledger.closingBalanceMinor), true],
    ];
    let sy = 113;
    for (const [label, val, bold] of summaryRows) {
      doc
        .fillColor(bold ? '#0F172A' : '#475569')
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(9)
        .text(label, 342, sy, { width: 120 });
      doc
        .fillColor(bold ? '#059669' : '#0F172A')
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(9)
        .text(val, 455, sy, { width: 85, align: 'right' });
      sy += 17;
    }

    // Ledger Table
    let y = 206;
    const drawTableHeader = () => {
      doc.rect(45, y, 505, 22).fill('#0F172A');
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5);
      doc.text('Date', 52, y + 7, { width: 65 });
      doc.text('Ref / Description', 120, y + 7, { width: 195 });
      doc.text('Debit', 318, y + 7, { width: 70, align: 'right' });
      doc.text('Credit', 392, y + 7, { width: 70, align: 'right' });
      doc.text('Balance', 466, y + 7, { width: 76, align: 'right' });
      y += 22;
    };

    drawTableHeader();

    if (ledger.entries.length === 0) {
      doc
        .fillColor('#64748B')
        .font('Helvetica')
        .fontSize(9.5)
        .text('No transactions recorded in the selected period.', 52, y + 12);
      y += 32;
    } else {
      for (let i = 0; i < ledger.entries.length; i++) {
        if (y > 740) {
          doc.addPage();
          y = 48;
          drawTableHeader();
        }
        const row = ledger.entries[i];
        if (i % 2 === 1) {
          doc.rect(45, y, 505, 20).fill('#F8FAFC');
        }
        doc.fillColor('#334155').font('Helvetica').fontSize(8.3);
        doc.text(row.localDate, 52, y + 6, { width: 65 });
        doc.text(`${row.code} — ${row.description}`.slice(0, 52), 120, y + 6, { width: 195 });
        doc.text(row.debitMinor > 0 ? fmt(row.debitMinor) : '-', 318, y + 6, {
          width: 70,
          align: 'right',
        });
        doc.text(row.creditMinor > 0 ? fmt(row.creditMinor) : '-', 392, y + 6, {
          width: 70,
          align: 'right',
        });
        doc
          .fillColor('#0F172A')
          .font('Helvetica-Bold')
          .text(fmt(row.runningBalanceMinor), 466, y + 6, { width: 76, align: 'right' });
        y += 20;
      }
    }

    doc
      .moveTo(45, Math.min(y + 12, 780))
      .lineTo(550, Math.min(y + 12, 780))
      .strokeColor('#E2E8F0')
      .stroke();

    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(8.5)
      .text(
        params.receiptFooter || 'Generated by DeynBook Debt Management System',
        45,
        Math.min(y + 22, 790),
        { align: 'center', width: 505 }
      );

    doc.end();
  });
}

export async function generatePaymentReceiptPdf(params: {
  business: {
    name: string;
    phone: string;
    address?: string;
    currency: string;
    minorUnitDigits: number;
  };
  customer: {
    customerCode: string;
    fullName: string;
    phone: string;
    outstandingBalanceMinor: number;
  };
  payment: {
    paymentCode: string;
    receiptNumber: string;
    amountMinor: number;
    method: string;
    reference?: string;
    paidAt: Date;
    notes?: string;
    isReversed: boolean;
  };
  allocations: Array<{ debtCode: string; amountMinor: number }>;
  receiptFooter?: string;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A5', margin: 36 });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const { business, customer, payment } = params;
    const fmt = (m: number) => formatMinorUnits(m, business.currency, business.minorUnitDigits);

    drawDeynBookVectorMark(doc, 36, 36, 26);
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(15).text(business.name, 70, 36);
    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(8.5)
      .text(`${business.phone}${business.address ? ` • ${business.address}` : ''}`, 70, 54);

    doc.moveTo(36, 76).lineTo(384, 76).strokeColor('#E2E8F0').stroke();

    doc
      .fillColor('#059669')
      .font('Helvetica-Bold')
      .fontSize(12)
      .text(payment.isReversed ? 'PAYMENT RECEIPT (REVERSED)' : 'OFFICIAL PAYMENT RECEIPT', 36, 88);
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(9)
      .text(`Receipt No: ${payment.receiptNumber}   |   Payment ID: ${payment.paymentCode}`, 36, 106);

    doc.roundedRect(36, 126, 348, 56, 6).fillAndStroke('#ECFDF5', '#A7F3D0');
    doc.fillColor('#047857').font('Helvetica').fontSize(9).text('Amount Paid', 50, 136);
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(20).text(fmt(payment.amountMinor), 50, 150);

    let y = 198;
    const rows: Array<[string, string]> = [
      ['Customer', `${customer.fullName} (${customer.customerCode})`],
      ['Phone', customer.phone],
      ['Payment Date', new Date(payment.paidAt).toISOString().slice(0, 10)],
      ['Payment Method', payment.method.replace('_', ' ')],
      ['Reference', payment.reference || '—'],
      ['Current Remaining Balance', fmt(customer.outstandingBalanceMinor)],
    ];

    for (const [k, v] of rows) {
      doc.fillColor('#64748B').font('Helvetica').fontSize(9).text(k, 36, y, { width: 150 });
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(9).text(v, 190, y, {
        width: 194,
        align: 'right',
      });
      y += 18;
    }

    if (params.allocations.length > 0) {
      y += 8;
      doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(9.5).text('Applied to Debts', 36, y);
      y += 16;
      for (const a of params.allocations) {
        doc.fillColor('#475569').font('Helvetica').fontSize(8.5).text(a.debtCode, 36, y);
        doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(8.5).text(fmt(a.amountMinor), 220, y, {
          width: 164,
          align: 'right',
        });
        y += 14;
      }
    }

    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(8)
      .text(params.receiptFooter || 'Thank you for your payment — DeynBook', 36, 520, {
        align: 'center',
        width: 348,
      });

    doc.end();
  });
}

export async function generateFinancialReportPdf(params: {
  business: { name: string; phone: string; currency: string; minorUnitDigits: number };
  title: string;
  subtitle: string;
  headers: string[];
  rows: string[][];
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 45 });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    drawDeynBookVectorMark(doc, 45, 42, 28);
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(16).text(params.business.name, 84, 42);
    doc.fillColor('#64748B').font('Helvetica').fontSize(9).text(params.business.phone, 84, 61);
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(13).text(params.title, 45, 88);
    doc.fillColor('#64748B').font('Helvetica').fontSize(9).text(params.subtitle, 45, 105);

    let y = 128;
    const colW = Math.floor(505 / Math.max(1, params.headers.length));

    const drawHeader = () => {
      doc.rect(45, y, 505, 22).fill('#0F172A');
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5);
      params.headers.forEach((h, idx) => {
        doc.text(h, 50 + idx * colW, y + 7, { width: colW - 8 });
      });
      y += 22;
    };

    drawHeader();

    params.rows.forEach((row, rIdx) => {
      if (y > 750) {
        doc.addPage();
        y = 48;
        drawHeader();
      }
      if (rIdx % 2 === 1) doc.rect(45, y, 505, 20).fill('#F8FAFC');
      doc.fillColor('#334155').font('Helvetica').fontSize(8.3);
      row.forEach((cell, idx) => {
        doc.text(String(cell ?? '').slice(0, 36), 50 + idx * colW, y + 6, { width: colW - 8 });
      });
      y += 20;
    });

    doc.end();
  });
}

export async function generateExcelWorkbook(params: {
  sheetName: string;
  columns: Array<{ header: string; key: string; width?: number }>;
  rows: Array<Record<string, unknown>>;
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'DeynBook';
  wb.created = new Date();
  const ws = wb.addWorksheet(params.sheetName.slice(0, 31));
  ws.columns = params.columns;

  const headerRow = ws.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F172A' },
  };

  for (const row of params.rows) {
    ws.addRow(row);
  }

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function formatExcelMoney(minor: number, minorDigits = 2): number {
  return Number(minorUnitsToPlainDecimal(minor, minorDigits));
}
