import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import {
  Business,
  Customer,
  User,
  nextReadableCode,
} from '../models/index.js';
import { createBusinessAndOwner, hashPassword } from '../services/authService.js';
import { authorizeReversal, createDebt, recordPayment } from '../services/financialService.js';
import { addDaysToLocalDate, getLocalDateString } from '../utils/timezone.js';
import { syncBusinessNotifications } from '../jobs/notificationJob.js';

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    console.error('[Seed] Refusing to insert development seed data in production!');
    process.exit(1);
  }

  await connectDatabase(env.MONGODB_URI);

  const existingSuperadmin = await User.findOne({ role: 'SUPERADMIN' }).lean();
  const existingOwner = await User.findOne({ email: 'owner@deynbook.so' }).lean();
  if (existingOwner && existingSuperadmin) {
    console.log('[Seed] Demo business and Superadmin already seeded. Skipping.');
    await disconnectDatabase();
    return;
  }

  if (existingOwner && !existingSuperadmin) {
    const superHash = await hashPassword('SuperAdmin@123');
    await User.create({
      businessId: existingOwner.businessId,
      fullName: 'Platform Superadmin',
      email: 'superadmin@deynbook.so',
      phone: '+252615990000',
      phoneNormalized: '252615990000',
      phoneVerified: true,
      passwordHash: superHash,
      role: 'SUPERADMIN',
      isActive: true,
      customerAccessMode: 'ALL',
    });
    console.log('[Seed] Added Platform Superadmin: superadmin@deynbook.so / +252615990000 / SuperAdmin@123');
    await disconnectDatabase();
    return;
  }

  console.log('[Seed] Creating Barwaaqo General Trading demo business...');
  const { user: ownerData, business: bizData } = await createBusinessAndOwner({
    businessName: 'Barwaaqo General Trading',
    businessPhone: '+252 61 500 1234',
    businessAddress: 'Bakaara Market, Mogadishu, Somalia',
    currency: 'USD',
    timezone: 'Africa/Mogadishu',
    defaultLanguage: 'so',
    fullName: 'Abdirahman Hassan',
    email: 'owner@deynbook.so',
    phone: '+252 61 500 1234',
    password: 'Owner@123456',
    requireEmptyDatabase: false,
  });

  const business = await Business.findById(bizData.id);
  const ownerDoc = await User.findById(ownerData.id);
  if (!business || !ownerDoc) throw new Error('Seed setup failed');

  const ownerCtx = {
    userId: ownerDoc._id,
    businessId: business._id,
    role: 'OWNER' as const,
    fullName: ownerDoc.fullName,
    email: ownerDoc.email,
    customerAccessMode: 'ALL' as const,
    permittedCustomerIds: [],
  };

  // Create Superadmin, Manager & Employee
  const [superHash, managerHash, employeeHash] = await Promise.all([
    hashPassword('SuperAdmin@123'),
    hashPassword('Manager@123456'),
    hashPassword('Employee@123456'),
  ]);

  await User.create([
    {
      businessId: business._id,
      fullName: 'Platform Superadmin',
      email: 'superadmin@deynbook.so',
      phone: '+252615990000',
      phoneNormalized: '252615990000',
      phoneVerified: true,
      passwordHash: superHash,
      role: 'SUPERADMIN',
      isActive: true,
      customerAccessMode: 'ALL',
    },
    {
      businessId: business._id,
      fullName: 'Halima Warsame',
      email: 'manager@deynbook.so',
      phone: '+252615112233',
      phoneNormalized: '252615112233',
      phoneVerified: true,
      passwordHash: managerHash,
      role: 'MANAGER',
      isActive: true,
      customerAccessMode: 'ALL',
    },
    {
      businessId: business._id,
      fullName: 'Yusuf Ali',
      email: 'employee@deynbook.so',
      phone: '+252615223344',
      phoneNormalized: '252615223344',
      phoneVerified: true,
      passwordHash: employeeHash,
      role: 'EMPLOYEE',
      isActive: true,
      customerAccessMode: 'ALL',
    },
  ]);

  const demoCustomers = [
    { fullName: 'Mohamed Farah Nur', phone: '+252615234567', address: 'Hodan District, Mogadishu', notes: 'Wholesale grocery buyer — reliable monthly settlement.' },
    { fullName: 'Fartun Ahmed Shire', phone: '+252615876543', address: 'Wadajir, Mogadishu', notes: 'Retail shop owner.' },
    { fullName: 'Hassan Omar Guled', phone: '+252615345678', address: 'Howlwadaag, Mogadishu', notes: 'Prefers EVC Plus payments.' },
    { fullName: 'Amina Jama Warsame', phone: '+252615987654', address: 'Yaqshid, Mogadishu', notes: 'Bulk rice and sugar orders.' },
    { fullName: 'Liban Abdullahi Muse', phone: '+252615456789', address: 'Hamar Weyne, Mogadishu', notes: 'Weekly installment agreement.' },
    { fullName: 'Sahra Ismail Duale', phone: '+252615654321', address: 'Karaan, Mogadishu', notes: 'Electronics & phone accessories.' },
    { fullName: 'Khadar Mohamud Roble', phone: '+252615112233', address: 'Waberi, Mogadishu', notes: 'Seasonal trading partner.' },
    { fullName: 'Nadia Abdi Dirie', phone: '+252615778899', address: 'Shibis, Mogadishu', notes: 'Prompt settler.' },
  ];

  const createdCustomers = [];
  for (const c of demoCustomers) {
    const customerCode = await nextReadableCode(business._id, 'CUS');
    const doc = await Customer.create({
      businessId: business._id,
      customerCode,
      ...c,
      status: 'ACTIVE',
      createdBy: ownerDoc._id,
    });
    createdCustomers.push(doc);
  }

  const today = getLocalDateString(new Date(), business.timezone);

  // Customer 0: Matches exact prompt arithmetic example ($500 -> -$200 -> +$150 -> -$100 = $350)
  await createDebt(ownerCtx, {
    customerId: createdCustomers[0]._id.toString(),
    amountMinor: 50000,
    category: 'PRODUCT_PURCHASE',
    description: 'Wholesale flour and cooking oil shipment',
    issuedAt: addDaysToLocalDate(today, -25),
    dueDate: addDaysToLocalDate(today, -5),
  });
  await recordPayment(ownerCtx, {
    customerId: createdCustomers[0]._id.toString(),
    amountMinor: 20000,
    method: 'EVC_PLUS',
    reference: 'EVC-884210',
    paidAt: addDaysToLocalDate(today, -18),
  });
  await createDebt(ownerCtx, {
    customerId: createdCustomers[0]._id.toString(),
    amountMinor: 15000,
    category: 'PRODUCT_PURCHASE',
    description: 'Additional sugar bags (5x 50kg)',
    issuedAt: addDaysToLocalDate(today, -10),
    dueDate: addDaysToLocalDate(today, 5),
  });
  await recordPayment(ownerCtx, {
    customerId: createdCustomers[0]._id.toString(),
    amountMinor: 10000,
    method: 'CASH',
    paidAt: addDaysToLocalDate(today, -4),
  });

  // Customer 1: 42 days overdue (31-60 bucket) + partial payment
  await createDebt(ownerCtx, {
    customerId: createdCustomers[1]._id.toString(),
    amountMinor: 120000,
    category: 'PRODUCT_PURCHASE',
    description: 'Monthly retail inventory restock',
    issuedAt: addDaysToLocalDate(today, -65),
    dueDate: addDaysToLocalDate(today, -42),
  });
  await recordPayment(ownerCtx, {
    customerId: createdCustomers[1]._id.toString(),
    amountMinor: 45000,
    method: 'ZAAD',
    reference: 'ZAAD-44912',
    paidAt: addDaysToLocalDate(today, -20),
  });

  // Customer 2: 15 days overdue (8-30 bucket)
  await createDebt(ownerCtx, {
    customerId: createdCustomers[2]._id.toString(),
    amountMinor: 85000,
    category: 'CASH_LOAN',
    description: 'Short-term working capital advance',
    issuedAt: addDaysToLocalDate(today, -40),
    dueDate: addDaysToLocalDate(today, -15),
  });
  await recordPayment(ownerCtx, {
    customerId: createdCustomers[2]._id.toString(),
    amountMinor: 25000,
    method: 'SAHAL',
    reference: 'SHL-77210',
    paidAt: addDaysToLocalDate(today, -8),
  });

  // Customer 3: >90 days overdue + upcoming debt
  await createDebt(ownerCtx, {
    customerId: createdCustomers[3]._id.toString(),
    amountMinor: 64000,
    category: 'PRODUCT_PURCHASE',
    description: 'Q3 textile bales order',
    issuedAt: addDaysToLocalDate(today, -125),
    dueDate: addDaysToLocalDate(today, -95),
  });
  await createDebt(ownerCtx, {
    customerId: createdCustomers[3]._id.toString(),
    amountMinor: 32000,
    category: 'SERVICE',
    description: 'Logistics & warehouse delivery fee',
    issuedAt: addDaysToLocalDate(today, -7),
    dueDate: addDaysToLocalDate(today, 3),
  });

  // Customer 4: 61-90 days overdue + unallocated reversed debt example
  await createDebt(ownerCtx, {
    customerId: createdCustomers[4]._id.toString(),
    amountMinor: 92500,
    category: 'PRODUCT_PURCHASE',
    description: 'Construction hardware supply',
    issuedAt: addDaysToLocalDate(today, -90),
    dueDate: addDaysToLocalDate(today, -70),
  });
  const mistaken = await createDebt(ownerCtx, {
    customerId: createdCustomers[4]._id.toString(),
    amountMinor: 12000,
    category: 'OTHER',
    description: 'Duplicate invoice entry (to be reversed)',
    issuedAt: addDaysToLocalDate(today, -6),
  });
  await authorizeReversal(ownerCtx, {
    targetType: 'DEBT',
    targetId: mistaken.debt._id.toString(),
    reason: 'Duplicate entry posted in error during daily reconciliation',
  });

  // Customer 5: Upcoming due in 2 days
  await createDebt(ownerCtx, {
    customerId: createdCustomers[5]._id.toString(),
    amountMinor: 48000,
    category: 'PRODUCT_PURCHASE',
    description: 'Mobile phone chargers & accessories batch',
    issuedAt: addDaysToLocalDate(today, -12),
    dueDate: addDaysToLocalDate(today, 2),
  });

  // Customer 6: No due date
  await createDebt(ownerCtx, {
    customerId: createdCustomers[6]._id.toString(),
    amountMinor: 27500,
    category: 'OTHER',
    description: 'Open account supplies',
    issuedAt: addDaysToLocalDate(today, -14),
    dueDate: null,
  });

  // Customer 7: Fully Paid
  await createDebt(ownerCtx, {
    customerId: createdCustomers[7]._id.toString(),
    amountMinor: 55000,
    category: 'SERVICE',
    description: 'Import clearance service',
    issuedAt: addDaysToLocalDate(today, -16),
    dueDate: addDaysToLocalDate(today, -2),
  });
  await recordPayment(ownerCtx, {
    customerId: createdCustomers[7]._id.toString(),
    amountMinor: 55000,
    method: 'BANK_TRANSFER',
    reference: 'SAL-BNK-9901',
    paidAt: addDaysToLocalDate(today, -3),
  });

  await syncBusinessNotifications(business._id);

  console.log('[Seed] Seed completed successfully!');
  console.log('[Seed] Demo accounts:');
  console.log('       SUPERADMIN: superadmin@deynbook.so (+252615990000) / SuperAdmin@123');
  console.log('       OWNER:      owner@deynbook.so (+252615001234) / Owner@123456');
  console.log('       MANAGER:    manager@deynbook.so (+252615112233) / Manager@123456');
  console.log('       EMPLOYEE:   employee@deynbook.so (+252615223344) / Employee@123456');

  await disconnectDatabase();
}

seed().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
