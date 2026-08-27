const Transaction = require('../models/Transaction');

// @desc    Get analytics summary for the logged-in user
// @route   GET /api/analytics/summary
// @access  Private
// Query params: month (1-12), year (YYYY) — defaults to current month
const getSummary = async (req, res) => {
  try {
    const now = new Date();
    const month = req.query.month ? Number(req.query.month) : now.getMonth() + 1;
    const year = req.query.year ? Number(req.query.year) : now.getFullYear();

    const startOfMonth = new Date(year, month - 1, 1);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59);

    const userId = req.user._id;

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
    const sixMonthsAgo = new Date(year, month - 7, 1);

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
            year: { $year: '$date' },
            month: { $month: '$date' },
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
      categoryBreakdown,
      trend,
      recentTransactions,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch analytics summary' });
  }
};

module.exports = { getSummary };
