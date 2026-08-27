const express = require('express');
const router = express.Router();
const { getSummary } = require('../controllers/analyticsController');
const { protect } = require('../middleware/auth');

// GET /api/analytics/summary?month=&year=
router.get('/summary', protect, getSummary);

module.exports = router;
