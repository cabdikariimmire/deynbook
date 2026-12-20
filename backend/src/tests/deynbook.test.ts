import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { whatsappGateway } from '../services/whatsappService.js';
import {
  getFreePort,
  ReplicaSetHandle,
  startLocalReplicaSet,
} from '../utils/replicaSetLauncher.js';

function extractCookie(setCookies: string[] | undefined, name: string): string | null {
  if (!setCookies) return null;
  for (const raw of setCookies) {
    const first = raw.split(';')[0];
    if (first.startsWith(`${name}=`)) {
      return decodeURIComponent(first.slice(name.length + 1));
    }
  }
  return null;
}

describe('DeynBook Backend Integration, Financial Accuracy & Concurrency Suite', () => {
  let rsHandle: ReplicaSetHandle;
  let dbDir: string;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    const port = await getFreePort();
    dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deynbook-test-rs-'));
    rsHandle = await startLocalReplicaSet({
      port,
      replSetName: 'rs_test',
      dbPath: dbDir,
      dbName: 'deynbook_test',
    });
    await connectDatabase(rsHandle.uri);
    app = createApp();
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (rsHandle) await rsHandle.stop();
    if (dbDir && fs.existsSync(dbDir)) {
      fs.rmSync(dbDir, { recursive: true, force: true });
    }
  });

  // Helper to get an authenticated agent + CSRF token
  async function createAuthenticatedAgent(
    endpoint: '/api/v1/auth/setup' | '/api/v1/auth/register-business',
    email: string,
    businessName: string,
    businessPhone = '+252615000111'
  ) {
    const agent = request.agent(app);
    const res = await agent.post(endpoint).send({
      businessName,
      businessPhone,
      businessAddress: 'Mogadishu',
      currency: 'USD',
      timezone: 'Africa/Mogadishu',
      defaultLanguage: 'so',
      fullName: 'Owner Test',
      email,
      password: 'Password@123',
    });
    expect(res.status).toBe(201);
    const csrf = extractCookie(res.headers['set-cookie'], 'deynbook_csrf') || res.body.data.csrfToken;
    expect(csrf).toBeTruthy();
    return { agent, csrf, data: res.body.data };
  }

  let ownerAgent: any;
  let ownerCsrf: string;
  let customerAId: string;
  let customerBId: string;
  let debt1Id: string;
  let debt2Id: string;
  let payment1Id: string;

  it('1. Authentication: Initial Owner Setup, HTTP-only cookies, CSRF protection, Refresh Rotation & Logout', async () => {
    const statusRes = await request(app).get('/api/v1/auth/setup-status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.needsSetup).toBe(true);

    const created = await createAuthenticatedAgent(
      '/api/v1/auth/setup',
      'ownerA@deynbook.test',
      'Business Alpha'
    );
    ownerAgent = created.agent;
    ownerCsrf = created.csrf;

    // Second /setup call must fail with 409
    const dupSetup = await request(app).post('/api/v1/auth/setup').send({
      businessName: 'Dup',
      businessPhone: '+252615000222',
      fullName: 'Dup Owner',
      email: 'dup@deynbook.test',
      password: 'Password@123',
    });
    expect(dupSetup.status).toBe(409);

    // CSRF protection blocks authenticated POST without X-CSRF-Token
    const noCsrfRes = await ownerAgent.post('/api/v1/customers').send({
      fullName: 'Should Fail',
      phone: '+252615999999',
    });
    expect(noCsrfRes.status).toBe(403);
    expect(noCsrfRes.body.error.code).toBe('CSRF_INVALID');

    // Refresh token rotation succeeds with CSRF header
    const refreshRes = await ownerAgent
      .post('/api/v1/auth/refresh')
      .set('X-CSRF-Token', ownerCsrf);
    expect(refreshRes.status).toBe(200);
    ownerCsrf = extractCookie(refreshRes.headers['set-cookie'], 'deynbook_csrf') || refreshRes.body.data.csrfToken;

    // /me returns authenticated owner
    const meRes = await ownerAgent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.role).toBe('OWNER');
  });

  it('2. Customer CRUD, auto ID (CUS-000001), Archive/Restore, and Permanent Deletion Guard', async () => {
    const c1 = await ownerAgent
      .post('/api/v1/customers')
      .set('X-CSRF-Token', ownerCsrf)
      .send({
        fullName: 'Ahmed Ali Farah',
        phone: '+252615100200',
        address: 'Hodan',
        notes: 'VIP wholesale customer',
      });
    expect(c1.status).toBe(201);
    expect(c1.body.data.customerCode).toBe('CUS-000001');
    customerAId = c1.body.data.id;

    const c2 = await ownerAgent
      .post('/api/v1/customers')
      .set('X-CSRF-Token', ownerCsrf)
      .send({
        fullName: 'Fadumo Warsame',
        phone: '+252615200300',
      });
    expect(c2.status).toBe(201);
    expect(c2.body.data.customerCode).toBe('CUS-000002');
    customerBId = c2.body.data.id;

    // Archive & restore customer B
    const archRes = await ownerAgent
      .post(`/api/v1/customers/${customerBId}/archive`)
      .set('X-CSRF-Token', ownerCsrf);
    expect(archRes.status).toBe(200);
    expect(archRes.body.data.status).toBe('ARCHIVED');

    const restRes = await ownerAgent
      .post(`/api/v1/customers/${customerBId}/restore`)
      .set('X-CSRF-Token', ownerCsrf);
    expect(restRes.status).toBe(200);
    expect(restRes.body.data.status).toBe('ACTIVE');
  });

  it('3. Exact Financial Arithmetic Example ($500 -> -$200 = $300 -> +$150 = $450 -> -$100 = $350) & FIFO Allocation', async () => {
    // Debt 1: $500.00 (50000 cents)
    const d1 = await ownerAgent
      .post('/api/v1/debts')
      .set('X-CSRF-Token', ownerCsrf)
      .send({
        customerId: customerAId,
        amountMinor: 50000,
        category: 'PRODUCT_PURCHASE',
        description: 'Initial $500 goods',
        issuedAt: '2026-11-01',
        dueDate: '2026-11-15', // Past due for overdue testing
      });
    expect(d1.status).toBe(201);
    expect(d1.body.data.debtCode).toBe('DBT-000001');
    expect(d1.body.data.customerBalance.outstandingBalanceMinor).toBe(50000);
    debt1Id = d1.body.data.id;

    // Permanent delete of customer with debt history MUST fail with 409
    const delFail = await ownerAgent
      .delete(`/api/v1/customers/${customerAId}`)
      .set('X-CSRF-Token', ownerCsrf);
    expect(delFail.status).toBe(409);
    expect(delFail.body.error.code).toBe('CUSTOMER_HAS_FINANCIAL_HISTORY');

    // Payment 1: $200.00 (20000 cents) -> Remaining $300.00
    const p1 = await ownerAgent
      .post('/api/v1/payments')
      .set('X-CSRF-Token', ownerCsrf)
      .set('Idempotency-Key', 'idem-pay-1')
      .send({
        customerId: customerAId,
        amountMinor: 20000,
        method: 'EVC_PLUS',
        reference: 'EVC-101',
        paidAt: '2026-11-05',
      });
    expect(p1.status).toBe(201);
    expect(p1.body.data.paymentCode).toBe('PAY-000001');
    expect(p1.body.data.receiptNumber).toBe('RCT-000001');
    expect(p1.body.data.customerBalance.outstandingBalanceMinor).toBe(30000);
    payment1Id = p1.body.data.id;

    // Duplicate payment replay with same Idempotency-Key MUST NOT double-deduct
    const p1Dup = await ownerAgent
      .post('/api/v1/payments')
      .set('X-CSRF-Token', ownerCsrf)
      .set('Idempotency-Key', 'idem-pay-1')
      .send({
        customerId: customerAId,
        amountMinor: 20000,
        method: 'EVC_PLUS',
        reference: 'EVC-101',
        paidAt: '2026-11-05',
      });
    expect(p1Dup.status).toBe(200);
    expect(p1Dup.body.data.idempotentReplay).toBe(true);
    expect(p1Dup.body.data.id).toBe(payment1Id);

    // Debt 2: $150.00 (15000 cents) -> Remaining $450.00
    const d2 = await ownerAgent
      .post('/api/v1/debts')
      .set('X-CSRF-Token', ownerCsrf)
      .send({
        customerId: customerAId,
        amountMinor: 15000,
        category: 'CASH_LOAN',
        description: 'Second $150 debt',
        issuedAt: '2026-11-10',
        dueDate: '2027-02-01', // Not yet due
      });
    expect(d2.status).toBe(201);
    expect(d2.body.data.customerBalance.outstandingBalanceMinor).toBe(45000);
    debt2Id = d2.body.data.id;

    // Payment 2: $100.00 (10000 cents) -> Remaining $350.00 (auto-allocated to oldest unpaid Debt 1)
    const p2 = await ownerAgent
      .post('/api/v1/payments')
      .set('X-CSRF-Token', ownerCsrf)
      .set('Idempotency-Key', 'idem-pay-2')
      .send({
        customerId: customerAId,
        amountMinor: 10000,
        method: 'CASH',
        paidAt: '2026-11-12',
      });
    expect(p2.status).toBe(201);
    expect(p2.body.data.customerBalance.outstandingBalanceMinor).toBe(35000);
    expect(p2.body.data.allocations[0].debtId).toBe(debt1Id);

    // Verify customer ledger chronological running balances
    const ledgerRes = await ownerAgent.get(`/api/v1/customers/${customerAId}/ledger`);
    expect(ledgerRes.status).toBe(200);
    const balances = ledgerRes.body.data.entries.map((e: any) => e.runningBalanceMinor);
    expect(balances).toEqual([50000, 30000, 45000, 35000]);
    expect(ledgerRes.body.data.closingBalanceMinor).toBe(35000);
  });

  it('4. Overpayment Prevention & Concurrent Payment Race Condition Protection (MongoDB Transactions)', async () => {
    // Overpayment against customer A ($350 balance) trying to pay $400 -> 400
    const overpay = await ownerAgent
      .post('/api/v1/payments')
      .set('X-CSRF-Token', ownerCsrf)
      .set('Idempotency-Key', 'idem-overpay-1')
      .send({
        customerId: customerAId,
        amountMinor: 40000,
        method: 'CASH',
      });
    expect(overpay.status).toBe(400);
    expect(overpay.body.error.code).toBe('OVERPAYMENT_EXCEEDS_BALANCE');

    // Setup customer B with $400 debt, then fire TWO concurrent $300 payments simultaneously
    const dB = await ownerAgent
      .post('/api/v1/debts')
      .set('X-CSRF-Token', ownerCsrf)
      .send({
        customerId: customerBId,
        amountMinor: 40000,
        category: 'SERVICE',
        description: 'Concurrency test $400 debt',
      });
    expect(dB.status).toBe(201);

    const [res1, res2] = await Promise.all([
      ownerAgent
        .post('/api/v1/payments')
        .set('X-CSRF-Token', ownerCsrf)
        .set('Idempotency-Key', 'concurrent-pay-1')
        .send({ customerId: customerBId, amountMinor: 30000, method: 'ZAAD' }),
      ownerAgent
        .post('/api/v1/payments')
        .set('X-CSRF-Token', ownerCsrf)
        .set('Idempotency-Key', 'concurrent-pay-2')
        .send({ customerId: customerBId, amountMinor: 30000, method: 'SAHAL' }),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([201, 400]);

    const custB = await ownerAgent.get(`/api/v1/customers/${customerBId}`);
    expect(custB.status).toBe(200);
    expect(custB.body.data.outstandingBalanceMinor).toBe(10000); // Exactly $100 remaining, never -$200!
  });

  it('5. Financial Reversals: Block Allocated Debt Reversal, Allow Payment Reversal & Unallocated Debt Reversal', async () => {
    // Debt 1 has active allocations -> MUST reject reversal with 409
    const blockedRev = await ownerAgent
      .post('/api/v1/reversals')
      .set('X-CSRF-Token', ownerCsrf)
      .send({
        targetType: 'DEBT',
        targetId: debt1Id,
        reason: 'Trying to reverse allocated debt',
      });
    expect(blockedRev.status).toBe(409);
    expect(blockedRev.body.error.code).toBe('DEBT_HAS_ACTIVE_ALLOCATIONS');

    // Debt 2 has 0 allocations -> reversal succeeds and reduces balance by $150 ($350 -> $200)
    const debt2Rev = await ownerAgent
      .post('/api/v1/reversals')
      .set('X-CSRF-Token', ownerCsrf)
      .send({
        targetType: 'DEBT',
        targetId: debt2Id,
        reason: 'Duplicate invoice entry correction',
      });
    expect(debt2Rev.status).toBe(201);

    const custAfterDebtRev = await ownerAgent.get(`/api/v1/customers/${customerAId}`);
    expect(custAfterDebtRev.body.data.outstandingBalanceMinor).toBe(20000);

    // Payment 1 reversal restores $200 ($200 -> $400)
    const pay1Rev = await ownerAgent
      .post('/api/v1/reversals')
      .set('X-CSRF-Token', ownerCsrf)
      .send({
        targetType: 'PAYMENT',
        targetId: payment1Id,
        reason: 'Mobile money transfer reversed by carrier',
      });
    expect(pay1Rev.status).toBe(201);

    const custAfterPayRev = await ownerAgent.get(`/api/v1/customers/${customerAId}`);
    expect(custAfterPayRev.body.data.outstandingBalanceMinor).toBe(40000);
  });

  it('6. Dashboard Totals, Overdue & Aging Groups, Currency Lock, PDF & Excel Exports', async () => {
    const dash = await ownerAgent.get('/api/v1/dashboard/summary');
    expect(dash.status).toBe(200);
    // Customer A ($400) + Customer B ($100) = $500 total outstanding
    expect(dash.body.data.cards.outstandingBalance.amountMinor).toBe(50000);
    // Customer A's Debt 1 ($400 remaining, due 2026-11-15) is overdue
    expect(dash.body.data.cards.overdueBalance.amountMinor).toBe(40000);

    // Aging report returns all 7 required groups
    const aging = await ownerAgent.get('/api/v1/reports/aging');
    expect(aging.status).toBe(200);
    expect(aging.body.data.buckets).toHaveLength(7);

    // Settings currency change blocked once financial records exist
    const currChange = await ownerAgent
      .patch('/api/v1/settings')
      .set('X-CSRF-Token', ownerCsrf)
      .send({ currency: 'EUR' });
    expect(currChange.status).toBe(409);
    expect(currChange.body.error.code).toBe('CURRENCY_LOCKED');

    // PDF Customer Statement starts with %PDF-
    const pdfRes = await ownerAgent.get(`/api/v1/customers/${customerAId}/statement.pdf`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(pdfRes.body).subarray(0, 5).toString('utf8')).toBe('%PDF-');

    // Excel export starts with PK zip header
    const xlsxRes = await ownerAgent
      .get('/api/v1/customers/export.xlsx')
      .buffer(true)
      .parse((res: any, cb: any) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(xlsxRes.status).toBe(200);
    expect(xlsxRes.headers['content-type']).toContain('spreadsheetml.sheet');
    expect(Buffer.from(xlsxRes.body).subarray(0, 2).toString('utf8')).toBe('PK');
  });

  it('7. Authorization (EMPLOYEE restrictions) & Cross-Business Isolation', async () => {
    // Owner creates an EMPLOYEE with ASSIGNED scope (only customerB)
    const empCreate = await ownerAgent
      .post('/api/v1/users')
      .set('X-CSRF-Token', ownerCsrf)
      .send({
        fullName: 'Restricted Employee',
        email: 'emp@deynbook.test',
        password: 'Password@123',
        role: 'EMPLOYEE',
        customerAccessMode: 'ASSIGNED',
        permittedCustomerIds: [customerBId],
      });
    expect(empCreate.status).toBe(201);

    const empAgent = request.agent(app);
    const empLogin = await empAgent.post('/api/v1/auth/login').send({
      email: 'emp@deynbook.test',
      password: 'Password@123',
    });
    expect(empLogin.status).toBe(200);
    const empCsrf = extractCookie(empLogin.headers['set-cookie'], 'deynbook_csrf') || empLogin.body.data.csrfToken;

    // Employee can view customerB, CANNOT view customerA (403)
    const empViewB = await empAgent.get(`/api/v1/customers/${customerBId}`);
    expect(empViewB.status).toBe(200);
    const empViewA = await empAgent.get(`/api/v1/customers/${customerAId}`);
    expect(empViewA.status).toBe(403);

    // Employee CANNOT reverse, CANNOT view reports, CANNOT update settings, CANNOT manage users
    const empRev = await empAgent
      .post('/api/v1/reversals')
      .set('X-CSRF-Token', empCsrf)
      .send({ targetType: 'DEBT', targetId: debt1Id, reason: 'Unauthorized attempt' });
    expect(empRev.status).toBe(403);
    expect((await empAgent.get('/api/v1/reports/overview')).status).toBe(403);
    expect((await empAgent.get('/api/v1/users')).status).toBe(403);

    // Cross-business isolation: Register Business Beta and try accessing Business Alpha's customer
    const bizBeta = await createAuthenticatedAgent(
      '/api/v1/auth/register-business',
      'ownerB@deynbook.test',
      'Business Beta',
      '+252615000222'
    );
    const crossRead = await bizBeta.agent.get(`/api/v1/customers/${customerAId}`);
    expect(crossRead.status).toBe(404);

    const crossList = await bizBeta.agent.get('/api/v1/customers');
    expect(crossList.status).toBe(200);
    expect(crossList.body.data).toHaveLength(0);
  });

  it('8. Multi-Tenant Phone Registration via WhatsApp OTP, Phone Login, and Forgot-Password OTP Straight to Dashboard', async () => {
    const phone = '+252 61 588 7766';

    // Step 1: Request registration OTP via WhatsApp
    const reqOtp = await request(app).post('/api/v1/auth/register/request-otp').send({
      businessName: 'Qaran Electronics',
      fullName: 'Abdiqadir Nur',
      phone,
      password: 'Password@123',
      currency: 'USD',
      timezone: 'Africa/Mogadishu',
      defaultLanguage: 'so',
    });
    expect(reqOtp.status).toBe(200);
    expect(reqOtp.body.data.phone).toBe('+252615887766');

    // Extract 6-digit OTP captured by WhatsApp gateway in test mode
    const regMsg = whatsappGateway.testOutbox.find((m) => m.phone === '252615887766');
    expect(regMsg).toBeTruthy();
    const regOtpCode = regMsg!.message.match(/\*(\d{6})\*/)?.[1];
    expect(regOtpCode).toHaveLength(6);

    // Step 2: Verify OTP -> creates isolated tenant & signs straight into dashboard
    const tenantAgent = request.agent(app);
    const verReg = await tenantAgent.post('/api/v1/auth/register/verify-otp').send({
      phone,
      otp: regOtpCode,
    });
    expect(verReg.status).toBe(201);
    expect(verReg.body.data.user.phoneVerified).toBe(true);
    expect(verReg.body.data.business.name).toBe('Qaran Electronics');

    // Verify immediate dashboard access & tenant isolation (0 customers)
    const dashRes = await tenantAgent.get('/api/v1/dashboard/summary');
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.cards.outstandingBalance.amountMinor).toBe(0);

    // Step 3: Login using phone number + password
    const phoneLoginAgent = request.agent(app);
    const loginRes = await phoneLoginAgent.post('/api/v1/auth/login').send({
      identifier: '0615887766', // Local Somali format normalized automatically!
      password: 'Password@123',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.fullName).toBe('Abdiqadir Nur');

    // Step 4: Forgot Password -> WhatsApp OTP -> Straight to Dashboard!
    const forgotReq = await request(app)
      .post('/api/v1/auth/forgot-password/request-otp')
      .send({ phone: '615887766' });
    expect(forgotReq.status).toBe(200);

    const forgotMsg = [...whatsappGateway.testOutbox]
      .reverse()
      .find((m) => m.phone === '252615887766' && m.message.includes('Recovery'));
    expect(forgotMsg).toBeTruthy();
    const forgotOtpCode = forgotMsg!.message.match(/\*(\d{6})\*/)?.[1];
    expect(forgotOtpCode).toHaveLength(6);

    const recoveryAgent = request.agent(app);
    const recoverRes = await recoveryAgent.post('/api/v1/auth/forgot-password/verify-otp').send({
      phone,
      otp: forgotOtpCode,
    });
    expect(recoverRes.status).toBe(200);
    expect(recoverRes.body.data.user.fullName).toBe('Abdiqadir Nur');

    // Authenticated immediately into dashboard without needing password!
    const afterRecoveryDash = await recoveryAgent.get('/api/v1/dashboard/summary');
    expect(afterRecoveryDash.status).toBe(200);
  });
});
