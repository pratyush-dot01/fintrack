const mongoose = require('mongoose');

const dailySpendingSettingsSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    monthlyTarget: {
      type: Number,
      min: [0, 'Monthly spending target cannot be negative'],
      default: 0,
    },
    reminderEnabled: {
      type: Boolean,
      default: false,
    },
    reminderTime: {
      type: String,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Reminder time must be in HH:mm 24-hour format'],
      default: '21:00',
    },
    timezone: {
      type: String,
      trim: true,
      default: 'UTC',
    },
    // User-local YYYY-MM-DD of the last nightly reminder sent (atomic multi-instance lock)
    lastNotifiedDate: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DailySpendingSettings', dailySpendingSettingsSchema);
