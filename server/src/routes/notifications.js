const express = require('express');
const router = express.Router();
const {
  getVapidPublicKey,
  getNotificationStatus,
  subscribePush,
  unsubscribePush,
  sendTestNotification,
} = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/vapid-public-key', getVapidPublicKey);
router.get('/status', getNotificationStatus);
router.post('/subscribe', subscribePush);
router.post('/unsubscribe', unsubscribePush);
router.post('/test', sendTestNotification);

module.exports = router;
