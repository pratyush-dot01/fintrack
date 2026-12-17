const webpush = require('web-push');
const PushSubscription = require('../models/PushSubscription');

const getVapidConfig = () => ({
  publicKey: process.env.VAPID_PUBLIC_KEY || '',
  privateKey: process.env.VAPID_PRIVATE_KEY || '',
  subject: process.env.VAPID_SUBJECT || 'mailto:notifications@fintrack.local',
});

const isVapidConfigured = () => {
  const { publicKey, privateKey, subject } = getVapidConfig();
  return Boolean(publicKey && privateKey && subject);
};

const getPublicVapidKey = () => getVapidConfig().publicKey;

const ensureVapidDetails = () => {
  const { publicKey, privateKey, subject } = getVapidConfig();
  if (!publicKey || !privateKey || !subject) {
    throw new Error('VAPID keys are not configured');
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
};

/**
 * Send a Web Push payload to all subscribed devices for a user.
 * Automatically removes expired/invalid subscriptions (HTTP 404 or 410).
 */
const sendPushToUser = async (userId, payload, options = {}) => {
  const sendFn =
    options.sendFn ||
    ((sub, jsonPayload) => {
      ensureVapidDetails();
      return webpush.sendNotification(sub, jsonPayload);
    });

  const subscriptions = await PushSubscription.find({ user: userId }).lean();
  if (subscriptions.length === 0) {
    return { sent: 0, removed: 0, failed: 0 };
  }

  const jsonPayload = JSON.stringify(payload);
  let sent = 0;
  let removed = 0;
  let failed = 0;

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await sendFn(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.keys.p256dh,
              auth: sub.keys.auth,
            },
          },
          jsonPayload
        );
        sent += 1;
      } catch (err) {
        const statusCode = err?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await PushSubscription.deleteOne({ _id: sub._id }).catch(() => {});
          removed += 1;
        } else {
          failed += 1;
        }
      }
    })
  );

  return { sent, removed, failed };
};

module.exports = {
  isVapidConfigured,
  getPublicVapidKey,
  sendPushToUser,
};
