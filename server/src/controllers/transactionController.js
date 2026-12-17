const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// @desc    Get all transactions for logged-in user
// @route   GET /api/transactions
// @access  Private
const getTransactions = async (req, res) => {
  try {
    const {
      type,
      category,
      source,
      search,
      startDate,
      endDate,
      sortBy = 'date',
      sortOrder = 'desc',
      limit = 50,
      page = 1,
    } = req.query;

    const filter = { user: req.user._id };

    if (type) {
      if (!['income', 'expense'].includes(type)) {
        return res.status(400).json({ message: 'Type must be income or expense' });
      }
      filter.type = type;
    }
    if (category) filter.category = category;
    if (source) {
      if (!['manual', 'subscription'].includes(source)) {
        return res.status(400).json({ message: 'Source must be manual or subscription' });
      }
      filter.source = source;
    }
    if (search && typeof search === 'string' && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ description: regex }, { category: regex }];
    }
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }

    const allowedSortFields = { date: 'date', amount: 'amount' };
    const sortField = allowedSortFields[sortBy] || 'date';
    const sortDir = sortOrder === 'asc' ? 1 : -1;

    const limitNum = Math.min(100, Math.max(1, Number(limit) || 50));
    const pageNum = Math.max(1, Number(page) || 1);
    const skip = (pageNum - 1) * limitNum;

    const [total, transactions, summaryAgg] = await Promise.all([
      Transaction.countDocuments(filter),
      Transaction.find(filter)
        .sort({ [sortField]: sortDir, _id: -1 })
        .skip(skip)
        .limit(limitNum),
      Transaction.aggregate([
        { $match: filter },
        {
          $group: {
            _id: '$type',
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const income = summaryAgg.find((s) => s._id === 'income')?.total || 0;
    const expense = summaryAgg.find((s) => s._id === 'expense')?.total || 0;

    res.json({
      transactions,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      summary: {
        income: Math.round((income + Number.EPSILON) * 100) / 100,
        expense: Math.round((expense + Number.EPSILON) * 100) / 100,
        net: Math.round((income - expense + Number.EPSILON) * 100) / 100,
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch transactions' });
  }
};

// @desc    Create a new transaction
// @route   POST /api/transactions
// @access  Private
const createTransaction = async (req, res) => {
  try {
    const { amount, type, category, description, date } = req.body;

    const transaction = await Transaction.create({
      user: req.user._id,
      amount,
      type,
      category,
      description,
      date: date || Date.now(),
    });

    res.status(201).json(transaction);
  } catch (err) {
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    res.status(500).json({ message: 'Failed to create transaction' });
  }
};

// @desc    Update a transaction
// @route   PUT /api/transactions/:id
// @access  Private
const updateTransaction = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid transaction ID' });
    }
    const transaction = await Transaction.findOne({
      _id: req.params.id,
      user: req.user._id, // enforce ownership
    });

    if (!transaction) {
      return res.status(404).json({ message: 'Transaction not found' });
    }

    const { amount, type, category, description, date } = req.body;
    if (amount !== undefined) transaction.amount = amount;
    if (type !== undefined) transaction.type = type;
    if (category !== undefined) transaction.category = category;
    if (description !== undefined) transaction.description = description;
    if (date !== undefined) transaction.date = date;

    const updated = await transaction.save();
    res.json(updated);
  } catch (err) {
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({ message: messages.join(', ') });
    }
    res.status(500).json({ message: 'Failed to update transaction' });
  }
};

// @desc    Delete a transaction
// @route   DELETE /api/transactions/:id
// @access  Private
const deleteTransaction = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid transaction ID' });
    }
    const transaction = await Transaction.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id, // enforce ownership
    });

    if (!transaction) {
      return res.status(404).json({ message: 'Transaction not found' });
    }

    res.json({ message: 'Transaction deleted', id: req.params.id });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete transaction' });
  }
};

module.exports = {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
};
