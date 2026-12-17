const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_fintrack';
process.env.NODE_ENV = 'test';

const app = require('../src/app');
const Transaction = require('../src/models/Transaction');
const SubscriptionPayment = require('../src/models/SubscriptionPayment');
const {
  getMonthlyEquivalent,
  getAnnualEquivalent,
  roundCurrency,
} = require('../src/services/financeService');
const {
  advanceBillingDate,
  toUtcDateString,
  getMonthRangeInTimeZone,
} = require('../src/utils/dateUtils');

let mongod;
let server;
let baseUrl;

const request = async (path, { method = 'GET', token, body } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  return { status: res.status, data };
};

test.before(async () => {
  const localTestUri = `mongodb://127.0.0.1:27017/fintrack_test_${Date.now()}`;
  try {
    await mongoose.connect(localTestUri, { serverSelectionTimeoutMS: 3000 });
  } catch {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
  }
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
    await mongoose.connection.db.dropDatabase();
  }
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

test('Financial calculation helpers: recurring equivalents & month-end/leap-year billing dates', () => {
  assert.equal(roundCurrency(getMonthlyEquivalent(120, 'weekly')), 520);
  assert.equal(roundCurrency(getMonthlyEquivalent(499, 'monthly')), 499);
  assert.equal(roundCurrency(getMonthlyEquivalent(1200, 'yearly')), 100);
  assert.equal(roundCurrency(getAnnualEquivalent(100, 'weekly')), 5200);

  // Month-end Jan 31 -> Feb 29 (2024 leap year) -> Mar 31
  const febLeap = advanceBillingDate(new Date('2024-01-31T00:00:00Z'), 'monthly', 31);
  assert.equal(toUtcDateString(febLeap), '2024-02-29');
  const marAfterLeap = advanceBillingDate(febLeap, 'monthly', 31);
  assert.equal(toUtcDateString(marAfterLeap), '2024-03-31');

  // Non-leap year Jan 31 -> Feb 28 (2026)
  const febNonLeap = advanceBillingDate(new Date('2026-01-31T00:00:00Z'), 'monthly', 31);
  assert.equal(toUtcDateString(febNonLeap), '2026-02-28');

  // Yearly leap day Feb 29 2024 -> Feb 28 2025
  const nextYear = advanceBillingDate(new Date('2024-02-29T00:00:00Z'), 'yearly', 29);
  assert.equal(toUtcDateString(nextYear), '2025-02-28');
});

test('End-to-end: Daily check-ins, Subscriptions, Idempotent payments, Isolation & Overview', async () => {
  // 1. Register two users for isolation testing
  const regA = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Alice', email: 'alice@example.com', password: 'password123' },
  });
  assert.equal(regA.status, 201);
  const tokenA = regA.data.token;

  const regB = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Bob', email: 'bob@example.com', password: 'password123' },
  });
  assert.equal(regB.status, 201);
  const tokenB = regB.data.token;

  // 2. Daily tracker settings & check-ins (create + update)
  const putSettings = await request('/api/daily-tracker/settings', {
    method: 'PUT',
    token: tokenA,
    body: {
      monthlyTarget: 15000,
      reminderEnabled: true,
      reminderTime: '21:30',
      timezone: 'Asia/Kolkata',
    },
  });
  assert.equal(putSettings.status, 200);
  assert.equal(putSettings.data.monthlyTarget, 15000);
  assert.equal(putSettings.data.timezone, 'Asia/Kolkata');

  // Invalid timezone rejected
  const badTz = await request('/api/daily-tracker/settings', {
    method: 'PUT',
    token: tokenA,
    body: { timezone: 'Invalid/Zone' },
  });
  assert.equal(badTz.status, 400);

  // Create check-in for 2026-05-10
  const ciCreate = await request('/api/daily-tracker/checkin', {
    method: 'POST',
    token: tokenA,
    body: { date: '2026-05-10', amount: 450, note: 'Groceries and lunch' },
  });
  assert.equal(ciCreate.status, 201);
  assert.equal(ciCreate.data.amount, 450);

  // Update same check-in date (no duplicate)
  const ciUpdate = await request('/api/daily-tracker/checkin', {
    method: 'POST',
    token: tokenA,
    body: { date: '2026-05-10', amount: 600, note: 'Added dinner' },
  });
  assert.equal(ciUpdate.status, 200);
  assert.equal(ciUpdate.data.amount, 600);

  const ciHistory = await request('/api/daily-tracker/history', { token: tokenA });
  assert.equal(ciHistory.status, 200);
  assert.equal(ciHistory.data.total, 1);

  // 3. Subscriptions CRUD + monthly recurring cost calculations
  const subMonthly = await request('/api/subscriptions', {
    method: 'POST',
    token: tokenA,
    body: {
      name: 'Netflix',
      amount: 649,
      category: 'Entertainment',
      frequency: 'monthly',
      nextPaymentDate: '2026-05-15T00:00:00.000Z',
    },
  });
  assert.equal(subMonthly.status, 201);

  const subWeekly = await request('/api/subscriptions', {
    method: 'POST',
    token: tokenA,
    body: {
      name: 'Meal Box',
      amount: 120,
      category: 'Food & Dining',
      frequency: 'weekly',
      nextPaymentDate: '2026-05-18T00:00:00.000Z',
    },
  });
  assert.equal(subWeekly.status, 201);

  const subYearly = await request('/api/subscriptions', {
    method: 'POST',
    token: tokenA,
    body: {
      name: 'Cloud Backup',
      amount: 1200,
      category: 'Utilities',
      frequency: 'yearly',
      nextPaymentDate: '2026-05-20T00:00:00.000Z',
    },
  });
  assert.equal(subYearly.status, 201);

  // Pause yearly subscription -> excluded from active monthlyTotal
  const toggleYearly = await request(`/api/subscriptions/${subYearly.data._id}/toggle`, {
    method: 'PATCH',
    token: tokenA,
  });
  assert.equal(toggleYearly.status, 200);
  assert.equal(toggleYearly.data.status, 'paused');

  const listSubs = await request('/api/subscriptions', { token: tokenA });
  assert.equal(listSubs.status, 200);
  assert.equal(listSubs.data.summary.activeCount, 2);
  assert.equal(listSubs.data.summary.pausedCount, 1);
  // 649 + (120 * 52 / 12) = 649 + 520 = 1169
  assert.equal(listSubs.data.summary.monthlyTotal, 1169);

  // 4. Subscription payment processing & duplicate payment prevention
  const payRes = await request(`/api/subscriptions/${subMonthly.data._id}/pay`, {
    method: 'POST',
    token: tokenA,
    body: { actualPaymentDate: '2026-05-15T10:00:00.000Z' },
  });
  assert.equal(payRes.status, 201);
  assert.equal(payRes.data.payment.amount, 649);
  assert.equal(payRes.data.transaction.source, 'subscription');
  assert.equal(toUtcDateString(payRes.data.subscription.nextPaymentDate), '2026-06-15');

  // Attempt duplicate payment for the same 2026-05-15 cycle -> 409 Conflict
  const dupPayRes = await request(`/api/subscriptions/${subMonthly.data._id}/pay`, {
    method: 'POST',
    token: tokenA,
    body: {
      scheduledPaymentDate: '2026-05-15T00:00:00.000Z',
      actualPaymentDate: '2026-05-15T12:00:00.000Z',
    },
  });
  assert.equal(dupPayRes.status, 409);

  const paymentCount = await SubscriptionPayment.countDocuments({
    subscription: subMonthly.data._id,
  });
  assert.equal(paymentCount, 1);

  // 5. User data isolation: Bob cannot access or modify Alice's subscription or check-ins
  const bobList = await request('/api/subscriptions', { token: tokenB });
  assert.equal(bobList.status, 200);
  assert.equal(bobList.data.subscriptions.length, 0);

  const bobUpdate = await request(`/api/subscriptions/${subMonthly.data._id}`, {
    method: 'PUT',
    token: tokenB,
    body: { amount: 1 },
  });
  assert.equal(bobUpdate.status, 404);

  const bobPay = await request(`/api/subscriptions/${subMonthly.data._id}/pay`, {
    method: 'POST',
    token: tokenB,
  });
  assert.equal(bobPay.status, 404);

  const bobDelete = await request(`/api/subscriptions/${subMonthly.data._id}`, {
    method: 'DELETE',
    token: tokenB,
  });
  assert.equal(bobDelete.status, 404);

  // 6. Unified financial overview (no double-counting check-in vs manual tx, paid vs unpaid subs)
  // Add income (50000), manual expense on same day as check-in (200 on 2026-05-10 -> reconciled max(600, 200) = 600),
  // manual expense on another day (300 on 2026-05-11), and savings contribution (5000).
  await request('/api/transactions', {
    method: 'POST',
    token: tokenA,
    body: {
      amount: 50000,
      type: 'income',
      category: 'Salary',
      description: 'May Salary',
      date: '2026-05-01T08:00:00.000Z',
    },
  });
  await request('/api/transactions', {
    method: 'POST',
    token: tokenA,
    body: {
      amount: 200,
      type: 'expense',
      category: 'Food & Dining',
      description: 'Lunch',
      date: '2026-05-10T08:00:00.000Z',
    },
  });
  await request('/api/transactions', {
    method: 'POST',
    token: tokenA,
    body: {
      amount: 300,
      type: 'expense',
      category: 'Transportation',
      description: 'Cab',
      date: '2026-05-11T08:00:00.000Z',
    },
  });
  await request('/api/transactions', {
    method: 'POST',
    token: tokenA,
    body: {
      amount: 5000,
      type: 'expense',
      category: 'Savings',
      description: 'Emergency Fund',
      date: '2026-05-05T08:00:00.000Z',
    },
  });

  const analytics = await request('/api/analytics/summary?month=5&year=2026', {
    token: tokenA,
  });
  assert.equal(analytics.status, 200);
  const { overview } = analytics.data;

  assert.equal(overview.monthlyIncome, 50000);
  // Daily expenses: May 10 = max(600 check-in, 200 tx) = 600; May 11 = 300 -> total 900
  assert.equal(overview.dailyExpenses, 900);
  assert.equal(overview.recurringCommitments, 1169);
  assert.equal(overview.paidSubscriptionAmount, 649);
  assert.equal(overview.unpaidRecurringCommitments, 520);
  assert.equal(overview.savingsContributions, 5000);
  // Remaining budget: 15000 - 900 = 14100
  assert.equal(overview.remainingBudget, 14100);
  // Unallocated: 50000 - 900 - (649 + 520) - 5000 = 42931
  assert.equal(overview.unallocatedMoney, 42931);

  // Verify daily tracker summary matches
  const dailySummary = await request('/api/daily-tracker/summary?month=5&year=2026', {
    token: tokenA,
  });
  assert.equal(dailySummary.status, 200);
  assert.equal(dailySummary.data.dailyExpenses, 900);
  assert.equal(dailySummary.data.reportedTotal, 600);
  assert.equal(dailySummary.data.transactionDailyTotal, 500);
  assert.equal(dailySummary.data.remainingBudget, 14100);

  // Verify subscription delete works for owner
  const delSub = await request(`/api/subscriptions/${subYearly.data._id}`, {
    method: 'DELETE',
    token: tokenA,
  });
  assert.equal(delSub.status, 200);

  // Verify only 1 subscription transaction was created
  const subTxCount = await Transaction.countDocuments({
    user: regA.data._id,
    source: 'subscription',
  });
  assert.equal(subTxCount, 1);
});

test('Audit edge cases: concurrent payments, yearly+unpaid commitments, Savings sub, and check-in reconciliation', async () => {
  const reg = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Carol', email: 'carol@example.com', password: 'password123' },
  });
  assert.equal(reg.status, 201);
  const token = reg.data.token;
  const userId = reg.data._id;

  await request('/api/daily-tracker/settings', {
    method: 'PUT',
    token,
    body: { monthlyTarget: 10000, timezone: 'UTC' },
  });

  // 1. Check-in reconciliation: check-in 300, then manual tx 400 added after check-in -> effective 400
  await request('/api/daily-tracker/checkin', {
    method: 'POST',
    token,
    body: { date: '2026-07-05', amount: 300 },
  });
  await request('/api/transactions', {
    method: 'POST',
    token,
    body: {
      amount: 400,
      type: 'expense',
      category: 'Food & Dining',
      date: '2026-07-05T14:00:00.000Z',
    },
  });

  // Edit check-in down to 150 while manual tx is 400 -> effective stays 400
  await request('/api/daily-tracker/checkin', {
    method: 'POST',
    token,
    body: { date: '2026-07-05', amount: 150 },
  });

  const dailySum = await request('/api/daily-tracker/summary?month=7&year=2026', { token });
  assert.equal(dailySum.status, 200);
  assert.equal(dailySum.data.dailyExpenses, 400);
  assert.equal(dailySum.data.reportedTotal, 150);
  assert.equal(dailySum.data.transactionDailyTotal, 400);

  // 2. Concurrent payment requests for the same billing cycle -> 1 succeeds (201), 1 conflicts (409), 0 orphaned txs
  const subYearly = await request('/api/subscriptions', {
    method: 'POST',
    token,
    body: {
      name: 'Annual Suite',
      amount: 12000,
      category: 'Utilities',
      frequency: 'yearly',
      nextPaymentDate: '2026-07-10T00:00:00.000Z',
    },
  });
  assert.equal(subYearly.status, 201);

  const [pay1, pay2] = await Promise.all([
    request(`/api/subscriptions/${subYearly.data._id}/pay`, {
      method: 'POST',
      token,
      body: {
        scheduledPaymentDate: '2026-07-10T00:00:00.000Z',
        actualPaymentDate: '2026-07-10T10:00:00.000Z',
      },
    }),
    request(`/api/subscriptions/${subYearly.data._id}/pay`, {
      method: 'POST',
      token,
      body: {
        scheduledPaymentDate: '2026-07-10T00:00:00.000Z',
        actualPaymentDate: '2026-07-10T10:00:00.000Z',
      },
    }),
  ]);

  const statuses = [pay1.status, pay2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409]);

  const paymentsCount = await SubscriptionPayment.countDocuments({
    user: userId,
    subscription: subYearly.data._id,
  });
  assert.equal(paymentsCount, 1);

  const subTxsCount = await Transaction.countDocuments({
    user: userId,
    source: 'subscription',
  });
  assert.equal(subTxsCount, 1);

  // 3. Unpaid monthly subscription (500) + paid yearly subscription (12000) + paid Savings SIP (2000)
  await request('/api/subscriptions', {
    method: 'POST',
    token,
    body: {
      name: 'Music',
      amount: 500,
      category: 'Entertainment',
      frequency: 'monthly',
      nextPaymentDate: '2026-07-20T00:00:00.000Z',
    },
  });

  const subSip = await request('/api/subscriptions', {
    method: 'POST',
    token,
    body: {
      name: 'Index SIP',
      amount: 2000,
      category: 'Savings',
      frequency: 'monthly',
      nextPaymentDate: '2026-07-12T00:00:00.000Z',
    },
  });
  assert.equal(subSip.status, 201);
  await request(`/api/subscriptions/${subSip.data._id}/pay`, {
    method: 'POST',
    token,
    body: { actualPaymentDate: '2026-07-12T09:00:00.000Z' },
  });

  // Add income 50000 & manual savings 3000
  await request('/api/transactions', {
    method: 'POST',
    token,
    body: {
      amount: 50000,
      type: 'income',
      category: 'Salary',
      date: '2026-07-01T09:00:00.000Z',
    },
  });
  await request('/api/transactions', {
    method: 'POST',
    token,
    body: {
      amount: 3000,
      type: 'expense',
      category: 'Savings',
      date: '2026-07-02T09:00:00.000Z',
    },
  });

  const analytics = await request('/api/analytics/summary?month=7&year=2026', { token });
  assert.equal(analytics.status, 200);
  const { overview } = analytics.data;

  assert.equal(overview.monthlyIncome, 50000);
  assert.equal(overview.dailyExpenses, 400);
  // Active monthly commitments: 1000 (yearly) + 500 (monthly) + 2000 (SIP) = 3500
  assert.equal(overview.recurringCommitments, 3500);
  // Paid subscriptions: 12000 + 2000 = 14000
  assert.equal(overview.paidSubscriptionAmount, 14000);
  // Unpaid commitment: ONLY Music (500), not masked by Annual Suite's 12000 payment
  assert.equal(overview.unpaidRecurringCommitments, 500);
  // Manual savings only (3000), SIP (2000) is not double-counted
  assert.equal(overview.savingsContributions, 3000);
  // Unallocated: 50000 - 400 - (14000 + 500) - 3000 = 32100
  assert.equal(overview.unallocatedMoney, 32100);
});

test('Timezone consistency: Asia/Kolkata midnight boundaries and Dec->Jan year transition', async () => {
  // Unit check for Dec 2026 in Asia/Kolkata (UTC+05:30)
  const decRange = getMonthRangeInTimeZone(2026, 12, 'Asia/Kolkata');
  assert.equal(decRange.start.toISOString(), '2026-11-30T18:30:00.000Z');
  assert.equal(decRange.end.toISOString(), '2026-12-31T18:29:59.999Z');

  const janRange = getMonthRangeInTimeZone(2027, 1, 'Asia/Kolkata');
  assert.equal(janRange.start.toISOString(), '2026-12-31T18:30:00.000Z');
  assert.equal(janRange.end.toISOString(), '2027-01-31T18:29:59.999Z');

  const reg = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Dev', email: 'dev.ist@example.com', password: 'password123' },
  });
  assert.equal(reg.status, 201);
  const token = reg.data.token;

  await request('/api/daily-tracker/settings', {
    method: 'PUT',
    token,
    body: { monthlyTarget: 10000, timezone: 'Asia/Kolkata' },
  });

  // 1. Income at 2026-12-01 00:15 IST (= 2026-11-30T18:45:00Z, Nov 30 in UTC!) -> belongs to Dec 2026
  await request('/api/transactions', {
    method: 'POST',
    token,
    body: {
      amount: 40000,
      type: 'income',
      category: 'Salary',
      date: '2026-11-30T18:45:00.000Z',
    },
  });

  // 2. Manual daily expense at 2026-12-01 00:10 IST (= 2026-11-30T18:40:00Z) -> belongs to Dec 2026
  await request('/api/transactions', {
    method: 'POST',
    token,
    body: {
      amount: 500,
      type: 'expense',
      category: 'Food & Dining',
      date: '2026-11-30T18:40:00.000Z',
    },
  });

  // 3. Savings at 2026-12-31 23:45 IST (= 2026-12-31T18:15:00Z) -> belongs to Dec 2026
  await request('/api/transactions', {
    method: 'POST',
    token,
    body: {
      amount: 5000,
      type: 'expense',
      category: 'Savings',
      date: '2026-12-31T18:15:00.000Z',
    },
  });

  // 4. Subscription payment at 2027-01-01 00:05 IST (= 2026-12-31T18:35:00Z, Dec 31 in UTC!) -> belongs to Jan 2027
  const sub = await request('/api/subscriptions', {
    method: 'POST',
    token,
    body: {
      name: 'Cloud Host',
      amount: 1000,
      category: 'Utilities',
      frequency: 'monthly',
      nextPaymentDate: '2027-01-01T00:00:00.000Z',
    },
  });
  assert.equal(sub.status, 201);

  const payJan = await request(`/api/subscriptions/${sub.data._id}/pay`, {
    method: 'POST',
    token,
    body: {
      scheduledPaymentDate: '2027-01-01T00:00:00.000Z',
      actualPaymentDate: '2026-12-31T18:35:00.000Z',
    },
  });
  assert.equal(payJan.status, 201);

  // Check Nov 2026: should have 0 income and 0 expenses
  const nov = await request('/api/analytics/summary?month=11&year=2026', { token });
  assert.equal(nov.status, 200);
  assert.equal(nov.data.summary.income, 0);
  assert.equal(nov.data.overview.monthlyIncome, 0);
  assert.equal(nov.data.overview.dailyExpenses, 0);

  // Check Dec 2026: income=40000, dailyExpenses=500, savings=5000, paidSub=0, unpaidSub=1000
  const dec = await request('/api/analytics/summary?month=12&year=2026', { token });
  assert.equal(dec.status, 200);
  assert.equal(dec.data.summary.income, 40000);
  assert.equal(dec.data.summary.expense, 5500);
  assert.equal(dec.data.overview.monthlyIncome, 40000);
  assert.equal(dec.data.overview.dailyExpenses, 500);
  assert.equal(dec.data.overview.savingsContributions, 5000);
  assert.equal(dec.data.overview.paidSubscriptionAmount, 0);
  assert.equal(dec.data.overview.unpaidRecurringCommitments, 1000);
  assert.equal(dec.data.overview.unallocatedMoney, 33500);

  // Check Jan 2027: paidSub=1000, unpaidSub=0, income=0
  const jan = await request('/api/analytics/summary?month=1&year=2027', { token });
  assert.equal(jan.status, 200);
  assert.equal(jan.data.summary.income, 0);
  assert.equal(jan.data.overview.monthlyIncome, 0);
  assert.equal(jan.data.overview.paidSubscriptionAmount, 1000);
  assert.equal(jan.data.overview.unpaidRecurringCommitments, 0);

  // Check enhanced GET /api/transactions: search, source filter, sorting, and summary
  const searchRes = await request('/api/transactions?search=Cloud', { token });
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.data.total, 1);
  assert.equal(searchRes.data.transactions[0].source, 'subscription');

  const sourceRes = await request('/api/transactions?source=manual&sortBy=amount&sortOrder=desc', {
    token,
  });
  assert.equal(sourceRes.status, 200);
  assert.equal(sourceRes.data.total, 3);
  assert.equal(sourceRes.data.transactions[0].amount, 40000);
  assert.equal(sourceRes.data.summary.income, 40000);
  assert.equal(sourceRes.data.summary.expense, 5500);
  assert.equal(sourceRes.data.summary.net, 34500);

  // Check login, /me, budgets CRUD + live spent, transaction update/delete, and invalid ObjectId 400s
  const loginRes = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'dev.ist@example.com', password: 'password123' },
  });
  assert.equal(loginRes.status, 200);
  assert.ok(loginRes.data.token);

  const meRes = await request('/api/auth/me', { token: loginRes.data.token });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.data.email, 'dev.ist@example.com');

  const budgetCreate = await request('/api/budgets', {
    method: 'POST',
    token,
    body: { category: 'Food & Dining', monthlyLimit: 3000, month: 12, year: 2026 },
  });
  assert.equal(budgetCreate.status, 201);

  const budgetList = await request('/api/budgets?month=12&year=2026', { token });
  assert.equal(budgetList.status, 200);
  assert.equal(budgetList.data[0].spent, 500);

  const badTxId = await request('/api/transactions/not-an-id', {
    method: 'PUT',
    token,
    body: { amount: 100 },
  });
  assert.equal(badTxId.status, 400);

  const badBudgetId = await request('/api/budgets/not-an-id', {
    method: 'DELETE',
    token,
  });
  assert.equal(badBudgetId.status, 400);

  const txToEdit = sourceRes.data.transactions.find((t) => t.category === 'Food & Dining');
  const txUpdate = await request(`/api/transactions/${txToEdit._id}`, {
    method: 'PUT',
    token,
    body: { amount: 750 },
  });
  assert.equal(txUpdate.status, 200);
  assert.equal(txUpdate.data.amount, 750);

  const txDelete = await request(`/api/transactions/${txToEdit._id}`, {
    method: 'DELETE',
    token,
  });
  assert.equal(txDelete.status, 200);
});
