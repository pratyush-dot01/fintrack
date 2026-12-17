const mongoose = require('mongoose');
const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');

// @desc    Get all budgets for logged-in user (optionally filtered by month/year)
// @route   GET /api/budgets
// @access  Private
const getBudgets = async (req, res) => {
  try {
    const { month, year } = req.query;
    const filter = { user: req.user._id };

    if (month) filter.month = Number(month);
    if (year) filter.year = Number(year);

    const budgets = await Budget.find(filter).sort({ category: 1 });

    // Enrich each budget with actual spending for that month/year
    const enriched = await Promise.all(
      budgets.map(async (budget) => {
        const startDate = new Date(budget.year, budget.month - 1, 1);
        const endDate = new Date(budget.year, budget.month, 0, 23, 59, 59);

        const [result] = await Transaction.aggregate([
          {
            $match: {
              user: req.user._id,
              type: 'expense',
              category: budget.category,
              date: { $gte: startDate, $lte: endDate },
            },
          },
          { $group: { _id: null, spent: { $sum: '$amount' } } },
        ]);

        return {
          ...budget.toObject(),
          spent: result ? result.spent : 0,
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch budgets' });
  }
};

// @desc    Create a new budget
// @route   POST /api/budgets
// @access  Private
const createBudget = async (req, res) => {
  try {
    const { category, monthlyLimit, month, year } = req.body;

    const budget = await Budget.create({
      user: req.user._id,
      category,
      monthlyLimit,
      month,
      year,
    });

    res.status(201).json({ ...budget.toObject(), spent: 0 });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: 'A budget for this category already exists for the selected month/year',
      });
    }
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    res.status(500).json({ message: 'Failed to create budget' });
  }
};

// @desc    Update a budget
// @route   PUT /api/budgets/:id
// @access  Private
const updateBudget = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid budget ID' });
    }
    const budget = await Budget.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!budget) {
      return res.status(404).json({ message: 'Budget not found' });
    }

    const { monthlyLimit, category, month, year } = req.body;
    if (monthlyLimit !== undefined) budget.monthlyLimit = monthlyLimit;
    if (category !== undefined) budget.category = category;
    if (month !== undefined) budget.month = month;
    if (year !== undefined) budget.year = year;

    const updated = await budget.save();
    res.json(updated);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: 'A budget for this category already exists for the selected month/year',
      });
    }
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    res.status(500).json({ message: 'Failed to update budget' });
  }
};

// @desc    Delete a budget
// @route   DELETE /api/budgets/:id
// @access  Private
const deleteBudget = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid budget ID' });
    }
    const budget = await Budget.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!budget) {
      return res.status(404).json({ message: 'Budget not found' });
    }

    res.json({ message: 'Budget deleted', id: req.params.id });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete budget' });
  }
};

module.exports = { getBudgets, createBudget, updateBudget, deleteBudget };
