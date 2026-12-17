const Transaction = require('../models/Transaction');
const DailySpendingSettings = require('../models/DailySpendingSettings');
const { computeUnifiedOverview } = require('../services/financeService');
const { getMonthRangeInTimeZone, getUserLocalDateParts } = require('../utils/dateUtils');

// @desc    Get analytics summary for the logged-in user
// @route   GET /api/analytics/summary
// @access  Private
// Query params: month (1-12), year (YYYY) — defaults to current month in user's timezone
const getSummary = async (req, res) => {
  try {
    const userId = req.user._id;
    const settingsDoc = await DailySpendingSettings.findOne({ user: userId }).lean();
    const tz = settingsDoc?.timezone || 'UTC';
    const localNow = getUserLocalDateParts(new Date(), tz);

    const month = req.query.month ? Number(req.query.month) : localNow.month;
    const year = req.query.year ? Number(req.query.year) : localNow.year;

    if (!Number.isInteger(month) || month < 1 || month > 12) {
      return res.status(400).json({ message: 'Month must be an integer between 1 and 12' });
    }
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      return res.status(400).json({ message: 'Year must be a valid integer between 2000 and 2100' });
    }

    const { start: startOfMonth, end: endOfMonth } = getMonthRangeInTimeZone(year, month, tz);

    // ── 1. Monthly totals (income vs expense) ──────────────────────────────
    const monthlyTotals = await Transaction.aggregate([
      {
        $match: {
          user: userId,
          date: { $gte: startOfMonth, $lte: endOfMonth },
        },
      },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]);

    const income = monthlyTotals.find((t) => t._id === 'income')?.total || 0;
    const expense = monthlyTotals.find((t) => t._id === 'expense')?.total || 0;
    const incomeCount = monthlyTotals.find((t) => t._id === 'income')?.count || 0;
    const expenseCount = monthlyTotals.find((t) => t._id === 'expense')?.count || 0;

    // ── 2. Spending by category (expenses only, current month) ─────────────
    const categoryBreakdown = await Transaction.aggregate([
      {
        $match: {
          user: userId,
          type: 'expense',
          date: { $gte: startOfMonth, $lte: endOfMonth },
        },
      },
      {
        $group: {
          _id: '$category',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { total: -1 } },
      {
        $project: {
          _id: 0,
          category: '$_id',
          total: 1,
          count: 1,
        },
      },
    ]);

    // ── 3. Monthly trend (last 6 months) ───────────────────────────────────
    let trendStartMonth = month - 5;
    let trendStartYear = year;
    while (trendStartMonth <= 0) {
      trendStartMonth += 12;
      trendStartYear -= 1;
    }
    const { start: sixMonthsAgo } = getMonthRangeInTimeZone(trendStartYear, trendStartMonth, tz);

    const monthlyTrend = await Transaction.aggregate([
      {
        $match: {
          user: userId,
          date: { $gte: sixMonthsAgo, $lte: endOfMonth },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: { date: '$date', timezone: tz } },
            month: { $month: { date: '$date', timezone: tz } },
            type: '$type',
          },
          total: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    // Shape trend data into [{month, income, expense}]
    const trendMap = {};
    for (const item of monthlyTrend) {
      const key = `${item._id.year}-${String(item._id.month).padStart(2, '0')}`;
      if (!trendMap[key]) {
        trendMap[key] = {
          month: key,
          label: new Date(item._id.year, item._id.month - 1).toLocaleString('default', {
            month: 'short',
            year: '2-digit',
          }),
          income: 0,
          expense: 0,
        };
      }
      trendMap[key][item._id.type] = item.total;
    }
    const trend = Object.values(trendMap);

    // ── 4. Recent transactions (last 5) ────────────────────────────────────
    const recentTransactions = await Transaction.find({ user: userId })
      .sort({ date: -1 })
      .limit(5)
      .lean();

    // ── 5. Unified financial overview ──────────────────────────────────────
    const overview = await computeUnifiedOverview({
      userId,
      year,
      month,
      settingsDoc,
    });

    res.json({
      month,
      year,
      summary: {
        income,
        expense,
        balance: income - expense,
        incomeCount,
        expenseCount,
      },
      overview,
      categoryBreakdown,
      trend,
      recentTransactions,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch analytics summary' });
  }
};

module.exports = { getSummary };
