const mongoose = require('mongoose');

const dailySpendingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    // User-local calendar date in YYYY-MM-DD format
    date: {
      type: String,
      required: [true, 'Date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'],
    },
    amount: {
      type: Number,
      required: [true, 'Reported daily spending amount is required'],
      min: [0, 'Reported daily spending amount cannot be negative'],
    },
    note: {
      type: String,
      trim: true,
      maxlength: [300, 'Note cannot exceed 300 characters'],
      default: '',
    },
    completedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Enforce one daily check-in per user per calendar date
dailySpendingSchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('DailySpending', dailySpendingSchema);
