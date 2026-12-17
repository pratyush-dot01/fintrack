const DailySpending = require('../models/DailySpending');
const DailySpendingSettings = require('../models/DailySpendingSettings');
const { computeDailySpendingSummary } = require('../services/financeService');
const {
  isValidDateString,
  isValidTimeZone,
  getUserLocalDateParts,
} = require('../utils/dateUtils');

// @desc    Get daily spending summary for a month
// @route   GET /api/daily-tracker/summary
// @access  Private
const getDailySummary = async (req, res, next) => {
  try {
    const { month, year } = req.query;

    if (month !== undefined) {
      const m = Number(month);
      if (!Number.isInteger(m) || m < 1 || m > 12) {
        return res.status(400).json({ message: 'Month must be an integer between 1 and 12' });
      }
    }

    if (year !== undefined) {
      const y = Number(year);
      if (!Number.isInteger(y) || y < 2000 || y > 2100) {
        return res.status(400).json({ message: 'Year must be a valid integer between 2000 and 2100' });
      }
    }

    const summary = await computeDailySpendingSummary({
      userId: req.user._id,
      month: month !== undefined ? Number(month) : undefined,
      year: year !== undefined ? Number(year) : undefined,
    });

    res.json(summary);
  } catch (err) {
    next(err);
  }
};

// @desc    Get user's daily spending settings
// @route   GET /api/daily-tracker/settings
// @access  Private
const getSettings = async (req, res, next) => {
  try {
    const settings = await DailySpendingSettings.findOne({ user: req.user._id }).lean();

    if (!settings) {
      return res.json({
        monthlyTarget: 0,
        reminderEnabled: false,
        reminderTime: '21:00',
        timezone: 'UTC',
      });
    }

    res.json({
      monthlyTarget: settings.monthlyTarget,
      reminderEnabled: settings.reminderEnabled,
      reminderTime: settings.reminderTime,
      timezone: settings.timezone,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update user's daily spending settings
// @route   PUT /api/daily-tracker/settings
// @access  Private
const updateSettings = async (req, res, next) => {
  try {
    const { monthlyTarget, reminderEnabled, reminderTime, timezone } = req.body;
    const update = {};

    if (monthlyTarget !== undefined) {
      const targetNum = Number(monthlyTarget);
      if (Number.isNaN(targetNum) || targetNum < 0) {
        return res.status(400).json({ message: 'Monthly target must be a non-negative number' });
      }
      update.monthlyTarget = targetNum;
    }

    if (reminderEnabled !== undefined) {
      if (typeof reminderEnabled !== 'boolean') {
        return res.status(400).json({ message: 'reminderEnabled must be a boolean' });
      }
      update.reminderEnabled = reminderEnabled;
    }

    if (reminderTime !== undefined) {
      if (typeof reminderTime !== 'string' || !/^([01]\d|2[0-3]):([0-5]\d)$/.test(reminderTime)) {
        return res.status(400).json({ message: 'reminderTime must be in HH:mm 24-hour format' });
      }
      update.reminderTime = reminderTime;
    }

    if (timezone !== undefined) {
      if (!isValidTimeZone(timezone)) {
        return res.status(400).json({ message: 'Invalid IANA timezone identifier' });
      }
      update.timezone = timezone;
    }

    const settings = await DailySpendingSettings.findOneAndUpdate(
      { user: req.user._id },
      { $set: update, $setOnInsert: { user: req.user._id } },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    res.json({
      monthlyTarget: settings.monthlyTarget,
      reminderEnabled: settings.reminderEnabled,
      reminderTime: settings.reminderTime,
      timezone: settings.timezone,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create or update a daily spending check-in
// @route   POST /api/daily-tracker/checkin
// @access  Private
const upsertCheckIn = async (req, res, next) => {
  try {
    const { amount, date, note } = req.body;

    if (amount === undefined || amount === null || Number.isNaN(Number(amount))) {
      return res.status(400).json({ message: 'Reported daily spending amount is required' });
    }
    const numericAmount = Number(amount);
    if (numericAmount < 0) {
      return res.status(400).json({ message: 'Reported daily spending amount cannot be negative' });
    }

    const settings = await DailySpendingSettings.findOne({ user: req.user._id }).lean();
    const tz = settings?.timezone || 'UTC';

    let targetDate = date;
    if (targetDate !== undefined) {
      if (!isValidDateString(targetDate)) {
        return res.status(400).json({ message: 'Date must be a valid calendar date in YYYY-MM-DD format' });
      }
    } else {
      targetDate = getUserLocalDateParts(new Date(), tz).dateString;
    }

    if (note !== undefined && typeof note !== 'string') {
      return res.status(400).json({ message: 'Note must be a string' });
    }

    const existing = await DailySpending.findOne({ user: req.user._id, date: targetDate });

    const checkIn = await DailySpending.findOneAndUpdate(
      { user: req.user._id, date: targetDate },
      {
        $set: {
          amount: numericAmount,
          note: note !== undefined ? note.trim() : existing?.note || '',
          completedAt: new Date(),
        },
        $setOnInsert: {
          user: req.user._id,
          date: targetDate,
        },
      },
      { new: true, upsert: true, runValidators: true }
    );

    res.status(existing ? 200 : 201).json(checkIn);
  } catch (err) {
    next(err);
  }
};

// @desc    Get daily spending check-in history
// @route   GET /api/daily-tracker/history
// @access  Private
const getHistory = async (req, res, next) => {
  try {
    const { startDate, endDate, limit = 30, page = 1 } = req.query;

    const filter = { user: req.user._id };

    if (startDate || endDate) {
      filter.date = {};
      if (startDate) {
        if (!isValidDateString(startDate)) {
          return res.status(400).json({ message: 'startDate must be YYYY-MM-DD' });
        }
        filter.date.$gte = startDate;
      }
      if (endDate) {
        if (!isValidDateString(endDate)) {
          return res.status(400).json({ message: 'endDate must be YYYY-MM-DD' });
        }
        filter.date.$lte = endDate;
      }
    }

    const limitNum = Math.min(100, Math.max(1, Number(limit) || 30));
    const pageNum = Math.max(1, Number(page) || 1);
    const skip = (pageNum - 1) * limitNum;

    const [total, checkIns] = await Promise.all([
      DailySpending.countDocuments(filter),
      DailySpending.find(filter).sort({ date: -1 }).skip(skip).limit(limitNum).lean(),
    ]);

    res.json({
      checkIns,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDailySummary,
  getSettings,
  updateSettings,
  upsertCheckIn,
  getHistory,
};
