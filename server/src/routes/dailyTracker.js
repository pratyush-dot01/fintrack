const express = require('express');
const router = express.Router();
const {
  getDailySummary,
  getSettings,
  updateSettings,
  upsertCheckIn,
  getHistory,
} = require('../controllers/dailyTrackerController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/summary', getDailySummary);
router.route('/settings').get(getSettings).put(updateSettings);
router.post('/checkin', upsertCheckIn);
router.get('/history', getHistory);

module.exports = router;
