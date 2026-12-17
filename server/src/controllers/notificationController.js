const PushSubscription = require('../models/PushSubscription');
const {
  isVapidConfigured,
  getPublicVapidKey,
  sendPushToUser,
} = require('../services/pushService');

// @desc    Get public VAPID key for browser push subscription
// @route   GET /api/notifications/vapid-public-key
// @access  Private
const getVapidPublicKey = async (req, res) => {
  if (!isVapidConfigured()) {
    return res.status(503).json({ message: 'Web Push is not configured on the server' });
  }
  res.json({ publicKey: getPublicVapidKey() });
};

// @desc    Get push notification configuration & subscription count for user
// @route   GET /api/notifications/status
// @access  Private
const getNotificationStatus = async (req, res, next) => {
  try {
    const subscriptionCount = await PushSubscription.countDocuments({ user: req.user._id });
    res.json({
      configured: isVapidConfigured(),
      subscriptionCount,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Subscribe a browser/device for Web Push notifications
// @route   POST /api/notifications/subscribe
// @access  Private
const subscribePush = async (req, res, next) => {
  try {
    const { endpoint, keys } = req.body;

    if (
      !endpoint ||
      typeof endpoint !== 'string' ||
      !/^https?:\/\/.+/.test(endpoint)
    ) {
      return res.status(400).json({ message: 'Valid push subscription endpoint is required' });
    }

    if (
      !keys ||
      typeof keys.p256dh !== 'string' ||
      !keys.p256dh ||
      typeof keys.auth !== 'string' ||
      !keys.auth
    ) {
      return res.status(400).json({ message: 'Valid push subscription keys (p256dh, auth) are required' });
    }

    const userAgent = (req.get('user-agent') || '').slice(0, 300);

    const subscription = await PushSubscription.findOneAndUpdate(
      { endpoint },
      {
        $set: {
          user: req.user._id,
          endpoint,
          keys: {
            p256dh: keys.p256dh,
            auth: keys.auth,
          },
          userAgent,
        },
      },
      { new: true, upsert: true, runValidators: true }
    );

    res.status(201).json({
      message: 'Push subscription saved',
      id: subscription._id,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Unsubscribe a browser/device (or all user devices if no endpoint given)
// @route   POST /api/notifications/unsubscribe
// @access  Private
const unsubscribePush = async (req, res, next) => {
  try {
    const { endpoint } = req.body || {};

    if (endpoint) {
      const result = await PushSubscription.deleteOne({
        user: req.user._id,
        endpoint,
      });
      return res.json({
        message: 'Push subscription removed',
        deletedCount: result.deletedCount,
      });
    }

    const result = await PushSubscription.deleteMany({ user: req.user._id });
    res.json({
      message: 'All push subscriptions removed',
      deletedCount: result.deletedCount,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Send a test push notification to all of the user's subscribed devices
// @route   POST /api/notifications/test
// @access  Private
const sendTestNotification = async (req, res, next) => {
  try {
    if (!isVapidConfigured()) {
      return res.status(503).json({ message: 'Web Push is not configured on the server' });
    }

    const count = await PushSubscription.countDocuments({ user: req.user._id });
    if (count === 0) {
      return res.status(400).json({
        message: 'No subscribed devices found. Enable browser notifications first.',
      });
    }

    const result = await sendPushToUser(req.user._id, {
      title: 'FinTrack Test Notification',
      body: 'Nightly spending reminders are active on this device.',
      url: '/?tab=daily-tracker',
      tag: 'fintrack-test-notification',
    });

    if (result.sent === 0) {
      return res.status(502).json({
        message: 'Failed to deliver test notification to any device.',
        ...result,
      });
    }

    res.json({
      message: 'Test notification sent',
      ...result,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getVapidPublicKey,
  getNotificationStatus,
  subscribePush,
  unsubscribePush,
  sendTestNotification,
};
