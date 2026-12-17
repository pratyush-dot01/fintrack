const cron = require('node-cron');
const DailySpending = require('../models/DailySpending');
const DailySpendingSettings = require('../models/DailySpendingSettings');
const PushSubscription = require('../models/PushSubscription');
const { isVapidConfigured, sendPushToUser } = require('./pushService');
const { getUserLocalDateParts, isValidTimeZone } = require('../utils/dateUtils');

const getUserLocalTimeHHmm = (date = new Date(), timeZone = 'UTC') => {
  const tz = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(date));

  const hour = parts.find((p) => p.type === 'hour').value;
  const minute = parts.find((p) => p.type === 'minute').value;
  return `${hour}:${minute}`;
};

/**
 * Execute one scheduler tick.
 * Safe for multi-instance deployments via atomic lastNotifiedDate claim.
 */
const runReminderTick = async ({ referenceDate = new Date(), sendFn } = {}) => {
  if (!sendFn && !isVapidConfigured()) {
    return { checked: 0, sentUsers: 0, sentDevices: 0, removedDevices: 0 };
  }

  const enabledSettings = await DailySpendingSettings.find({
    reminderEnabled: true,
  }).lean();

  let sentUsers = 0;
  let sentDevices = 0;
  let removedDevices = 0;

  for (const settings of enabledSettings) {
    const tz = settings.timezone || 'UTC';
    const localDate = getUserLocalDateParts(referenceDate, tz).dateString;
    const localHHmm = getUserLocalTimeHHmm(referenceDate, tz);

    // Skip if already notified today or reminder time has not yet arrived
    if (settings.lastNotifiedDate === localDate) continue;
    if (localHHmm < (settings.reminderTime || '21:00')) continue;

    // Skip if user already completed today's daily check-in
    const hasCheckedIn = await DailySpending.exists({
      user: settings.user,
      date: localDate,
    });
    if (hasCheckedIn) continue;

    // Skip if user has no subscribed devices
    const subCount = await PushSubscription.countDocuments({ user: settings.user });
    if (subCount === 0) continue;

    // Atomic multi-instance lock: only one instance can claim (user, localDate)
    const claimed = await DailySpendingSettings.findOneAndUpdate(
      {
        _id: settings._id,
        reminderEnabled: true,
        lastNotifiedDate: { $ne: localDate },
      },
      { $set: { lastNotifiedDate: localDate } },
      { new: true }
    );
    if (!claimed) continue;

    const pushResult = await sendPushToUser(
      settings.user,
      {
        title: 'FinTrack Daily Check-In',
        body: 'How much did you spend today?',
        url: '/?tab=daily-tracker',
        tag: `fintrack-daily-${localDate}`,
      },
      { sendFn }
    );

    if (pushResult.sent > 0) {
      sentUsers += 1;
      sentDevices += pushResult.sent;
    } else {
      // Total delivery failure: release claim so the next tick can safely retry
      await DailySpendingSettings.updateOne(
        { _id: settings._id, lastNotifiedDate: localDate },
        { $set: { lastNotifiedDate: settings.lastNotifiedDate || null } }
      ).catch(() => {});
    }
    removedDevices += pushResult.removed;
  }

  return {
    checked: enabledSettings.length,
    sentUsers,
    sentDevices,
    removedDevices,
  };
};

let scheduledTask = null;
let isTickRunning = false;

const startReminderScheduler = () => {
  if (scheduledTask) return scheduledTask;

  scheduledTask = cron.schedule('* * * * *', async () => {
    if (isTickRunning) return;
    isTickRunning = true;
    try {
      await runReminderTick();
    } catch (err) {
      console.error('Reminder scheduler tick failed:', err.message);
    } finally {
      isTickRunning = false;
    }
  });

  return scheduledTask;
};

module.exports = {
  getUserLocalTimeHHmm,
  runReminderTick,
  startReminderScheduler,
};
