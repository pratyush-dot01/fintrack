const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const webpush = require('web-push');

const vapid = webpush.generateVAPIDKeys();
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_fintrack';
process.env.NODE_ENV = 'test';
process.env.VAPID_PUBLIC_KEY = vapid.publicKey;
process.env.VAPID_PRIVATE_KEY = vapid.privateKey;
process.env.VAPID_SUBJECT = 'mailto:test@fintrack.local';

const app = require('../src/app');
const PushSubscription = require('../src/models/PushSubscription');
const DailySpendingSettings = require('../src/models/DailySpendingSettings');
const { sendPushToUser } = require('../src/services/pushService');
const { runReminderTick } = require('../src/services/reminderScheduler');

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
  const localTestUri = `mongodb://127.0.0.1:27017/fintrack_push_test_${Date.now()}`;
  await mongoose.connect(localTestUri, { serverSelectionTimeoutMS: 3000 });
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
});

test('Push subscription CRUD, validation, multiple devices, and expired subscription cleanup', async () => {
  const regA = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'PushAlice', email: 'push.alice@example.com', password: 'password123' },
  });
  assert.equal(regA.status, 201);
  const tokenA = regA.data.token;
  const userAId = regA.data._id;

  const regB = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'PushBob', email: 'push.bob@example.com', password: 'password123' },
  });
  const tokenB = regB.data.token;

  // 1. Public VAPID key returned (private key never exposed)
  const keyRes = await request('/api/notifications/vapid-public-key', { token: tokenA });
  assert.equal(keyRes.status, 200);
  assert.equal(keyRes.data.publicKey, vapid.publicKey);
  assert.equal(keyRes.data.privateKey, undefined);

  // 2. Invalid subscription rejected
  const badSub = await request('/api/notifications/subscribe', {
    method: 'POST',
    token: tokenA,
    body: { endpoint: 'not-a-url', keys: { p256dh: 'a', auth: 'b' } },
  });
  assert.equal(badSub.status, 400);

  // 3. Subscribe two devices for Alice + re-subscribe same endpoint (no duplicate)
  const dev1 = {
    endpoint: 'https://push.example.com/device-1',
    keys: { p256dh: 'key1', auth: 'auth1' },
  };
  const dev2 = {
    endpoint: 'https://push.example.com/device-2',
    keys: { p256dh: 'key2', auth: 'auth2' },
  };

  assert.equal((await request('/api/notifications/subscribe', { method: 'POST', token: tokenA, body: dev1 })).status, 201);
  assert.equal((await request('/api/notifications/subscribe', { method: 'POST', token: tokenA, body: dev1 })).status, 201);
  assert.equal((await request('/api/notifications/subscribe', { method: 'POST', token: tokenA, body: dev2 })).status, 201);

  const statusRes = await request('/api/notifications/status', { token: tokenA });
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.data.subscriptionCount, 2);

  // 4. Bob cannot unsubscribe Alice's endpoint
  const bobUnsub = await request('/api/notifications/unsubscribe', {
    method: 'POST',
    token: tokenB,
    body: { endpoint: dev1.endpoint },
  });
  assert.equal(bobUnsub.status, 200);
  assert.equal(bobUnsub.data.deletedCount, 0);

  // 5. Expired subscription (410 Gone) is automatically removed
  const deliveredEndpoints = [];
  const pushResult = await sendPushToUser(
    userAId,
    { title: 'Test', body: 'Hello' },
    {
      sendFn: async (sub) => {
        if (sub.endpoint === dev2.endpoint) {
          const err = new Error('Gone');
          err.statusCode = 410;
          throw err;
        }
        deliveredEndpoints.push(sub.endpoint);
      },
    }
  );
  assert.equal(pushResult.sent, 1);
  assert.equal(pushResult.removed, 1);
  assert.deepEqual(deliveredEndpoints, [dev1.endpoint]);

  const remaining = await PushSubscription.countDocuments({ user: userAId });
  assert.equal(remaining, 1);

  // 6. Unsubscribe remaining device
  const unsubRes = await request('/api/notifications/unsubscribe', {
    method: 'POST',
    token: tokenA,
    body: { endpoint: dev1.endpoint },
  });
  assert.equal(unsubRes.status, 200);
  assert.equal(unsubRes.data.deletedCount, 1);
});

test('Reminder scheduler: timezone awareness, missed ticks, check-in skip, and multi-instance deduplication', async () => {
  const reg = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'SchedUser', email: 'sched@example.com', password: 'password123' },
  });
  const token = reg.data.token;
  const userId = reg.data._id;

  await request('/api/daily-tracker/settings', {
    method: 'PUT',
    token,
    body: {
      monthlyTarget: 12000,
      reminderEnabled: true,
      reminderTime: '21:30',
      timezone: 'Asia/Kolkata', // UTC+05:30 -> 21:30 IST = 16:00 UTC
    },
  });

  await request('/api/notifications/subscribe', {
    method: 'POST',
    token,
    body: { endpoint: 'https://push.example.com/sched-1', keys: { p256dh: 'k1', auth: 'a1' } },
  });
  await request('/api/notifications/subscribe', {
    method: 'POST',
    token,
    body: { endpoint: 'https://push.example.com/sched-2', keys: { p256dh: 'k2', auth: 'a2' } },
  });

  const sentPayloads = [];
  const mockSend = async (sub, payload) => {
    sentPayloads.push({ endpoint: sub.endpoint, payload: JSON.parse(payload) });
  };

  // 1. Before 21:30 IST (15:59 UTC = 21:29 IST) -> should NOT send
  const beforeTick = await runReminderTick({
    referenceDate: new Date('2026-08-10T15:59:00.000Z'),
    sendFn: mockSend,
  });
  assert.equal(beforeTick.sentUsers, 0);
  assert.equal(sentPayloads.length, 0);

  // 2. Concurrent multi-instance tick at 21:45 IST (16:15 UTC, simulating delayed tick) -> sends ONCE to user (2 devices)
  const [tick1, tick2] = await Promise.all([
    runReminderTick({ referenceDate: new Date('2026-08-10T16:15:00.000Z'), sendFn: mockSend }),
    runReminderTick({ referenceDate: new Date('2026-08-10T16:15:00.000Z'), sendFn: mockSend }),
  ]);
  assert.equal(tick1.sentUsers + tick2.sentUsers, 1);
  assert.equal(sentPayloads.length, 2);
  assert.equal(sentPayloads[0].payload.body, 'How much did you spend today?');
  assert.equal(sentPayloads[0].payload.url, '/?tab=daily-tracker');

  // 3. Subsequent tick same local day -> already notified, does NOT send again
  const repeatTick = await runReminderTick({
    referenceDate: new Date('2026-08-10T17:00:00.000Z'),
    sendFn: mockSend,
  });
  assert.equal(repeatTick.sentUsers, 0);
  assert.equal(sentPayloads.length, 2);

  // 4. Next day (2026-08-11), user completes check-in before 21:30 IST -> skipped!
  await request('/api/daily-tracker/checkin', {
    method: 'POST',
    token,
    body: { date: '2026-08-11', amount: 250 },
  });
  const checkedInTick = await runReminderTick({
    referenceDate: new Date('2026-08-11T16:05:00.000Z'),
    sendFn: mockSend,
  });
  assert.equal(checkedInTick.sentUsers, 0);
  assert.equal(sentPayloads.length, 2);

  const settings = await DailySpendingSettings.findOne({ user: userId }).lean();
  assert.equal(settings.lastNotifiedDate, '2026-08-10');

  // 5. Total delivery failure (e.g. 503) releases lock so next tick can safely retry without duplicates
  const failTick = await runReminderTick({
    referenceDate: new Date('2026-08-12T16:05:00.000Z'),
    sendFn: async () => {
      const err = new Error('Push service unavailable');
      err.statusCode = 503;
      throw err;
    },
  });
  assert.equal(failTick.sentUsers, 0);

  const afterFail = await DailySpendingSettings.findOne({ user: userId }).lean();
  assert.equal(afterFail.lastNotifiedDate, '2026-08-10');

  const retryTick = await runReminderTick({
    referenceDate: new Date('2026-08-12T16:06:00.000Z'),
    sendFn: mockSend,
  });
  assert.equal(retryTick.sentUsers, 1);
  assert.equal(sentPayloads.length, 4);

  const afterRetry = await DailySpendingSettings.findOne({ user: userId }).lean();
  assert.equal(afterRetry.lastNotifiedDate, '2026-08-12');

  // Subsequent tick on 2026-08-12 does NOT duplicate
  const afterRetryRepeat = await runReminderTick({
    referenceDate: new Date('2026-08-12T16:10:00.000Z'),
    sendFn: mockSend,
  });
  assert.equal(afterRetryRepeat.sentUsers, 0);
  assert.equal(sentPayloads.length, 4);
});
