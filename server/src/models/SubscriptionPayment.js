const mongoose = require('mongoose');

const subscriptionPaymentSchema = new mongoose.Schema(
  {
    subscription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subscription',
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    scheduledPaymentDate: {
      type: Date,
      required: [true, 'Scheduled payment date is required'],
    },
    actualPaymentDate: {
      type: Date,
      required: [true, 'Actual payment date is required'],
      default: Date.now,
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [0.01, 'Payment amount must be greater than 0'],
    },
    // Deterministic key: "<subscriptionId>:<YYYY-MM-DD>" to guarantee idempotency
    occurrenceKey: {
      type: String,
      required: true,
    },
    transaction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
      required: true,
    },
  },
  { timestamps: true }
);

subscriptionPaymentSchema.index({ user: 1, occurrenceKey: 1 }, { unique: true });
subscriptionPaymentSchema.index({ user: 1, actualPaymentDate: -1 });

module.exports = mongoose.model('SubscriptionPayment', subscriptionPaymentSchema);
