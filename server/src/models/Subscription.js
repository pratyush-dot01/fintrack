const mongoose = require('mongoose');
const { CATEGORIES } = require('./Transaction');

const subscriptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Subscription name is required'],
      trim: true,
      maxlength: [100, 'Subscription name cannot exceed 100 characters'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
    },
    category: {
      type: String,
      enum: {
        values: CATEGORIES,
        message: 'Invalid category',
      },
      required: [true, 'Category is required'],
    },
    frequency: {
      type: String,
      enum: {
        values: ['weekly', 'monthly', 'yearly'],
        message: 'Frequency must be weekly, monthly, or yearly',
      },
      required: [true, 'Billing frequency is required'],
    },
    nextPaymentDate: {
      type: Date,
      required: [true, 'Next payment date is required'],
    },
    // Anchor day of month (1-31) to preserve month-end dates across shorter months/leap years
    billingDayOfMonth: {
      type: Number,
      min: 1,
      max: 31,
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'paused'],
        message: 'Status must be active or paused',
      },
      default: 'active',
    },
  },
  { timestamps: true }
);

subscriptionSchema.index({ user: 1, status: 1, nextPaymentDate: 1 });

module.exports = mongoose.model('Subscription', subscriptionSchema);
