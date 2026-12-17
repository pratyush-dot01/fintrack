const DailySpending = require('../models/DailySpending');
const DailySpendingSettings = require('../models/DailySpendingSettings');
const Subscription = require('../models/Subscription');
const SubscriptionPayment = require('../models/SubscriptionPayment');
const Transaction = require('../models/Transaction');
const {
  getMonthRangeInTimeZone,
  getUserLocalDateParts,
  countRemainingDaysInPeriod,
} = require('../utils/dateUtils');

const SAVINGS_CATEGORIES = ['Savings', 'Investment'];

const roundCurrency = (value) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

const getMonthlyEquivalent = (amount, frequency) => {
  const num = Number(amount || 0);
  if (frequency === 'weekly') return (num * 52) / 12;
  if (frequency === 'yearly') return num / 12;
  return num; // 'monthly'
};

const getAnnualEquivalent = (amount, frequency) => {
  const num = Number(amount || 0);
  if (frequency === 'weekly') return num * 52;
  if (frequency === 'monthly') return num * 12;
  return num; // 'yearly'
};

const computeSubscriptionTotals = (subscriptions = []) => {
  let monthlyTotal = 0;
  let annualTotal = 0;
  let activeCount = 0;
  let pausedCount = 0;

  for (const sub of subscriptions) {
    if (sub.status === 'active') {
      activeCount += 1;
      monthlyTotal += getMonthlyEquivalent(sub.amount, sub.frequency);
      annualTotal += getAnnualEquivalent(sub.amount, sub.frequency);
    } else {
      pausedCount += 1;
    }
  }

  return {
    monthlyTotal: roundCurrency(monthlyTotal),
    annualTotal: roundCurrency(annualTotal),
    activeCount,
    pausedCount,
  };
};

/**
 * Compute daily spending summary for a user & month without double-counting
 * reported daily check-ins and individual manual expense transactions.
 */
const computeDailySpendingSummary = async ({
  userId,
  year,
  month,
  referenceDate = new Date(),
  settingsDoc: providedSettings,
}) => {
  const settingsDoc =
    providedSettings !== undefined
      ? providedSettings
      : await DailySpendingSettings.findOne({ user: userId }).lean();
  const settings = {
    monthlyTarget: settingsDoc?.monthlyTarget ?? 0,
    reminderEnabled: settingsDoc?.reminderEnabled ?? false,
    reminderTime: settingsDoc?.reminderTime ?? '21:00',
    timezone: settingsDoc?.timezone ?? 'UTC',
  };

  const tz = settings.timezone;
  const localNow = getUserLocalDateParts(referenceDate, tz);
  const targetYear = year ? Number(year) : localNow.year;
  const targetMonth = month ? Number(month) : localNow.month;

  const { start, end, startStr, endStr, daysInMonth } = getMonthRangeInTimeZone(
    targetYear,
    targetMonth,
    tz
  );

  const [checkIns, manualExpenseTxs] = await Promise.all([
    DailySpending.find({
      user: userId,
      date: { $gte: startStr, $lte: endStr },
    })
      .sort({ date: 1 })
      .lean(),
    Transaction.find({
      user: userId,
      type: 'expense',
      source: { $ne: 'subscription' },
      category: { $nin: SAVINGS_CATEGORIES },
      date: { $gte: start, $lte: end },
    }).lean(),
  ]);

  const checkInByDate = new Map();
  let reportedTotal = 0;
  for (const ci of checkIns) {
    checkInByDate.set(ci.date, ci);
    reportedTotal += ci.amount;
  }

  const txByDate = new Map();
  let transactionDailyTotal = 0;
  for (const tx of manualExpenseTxs) {
    const localDate = getUserLocalDateParts(tx.date, tz).dateString;
    if (localDate >= startStr && localDate <= endStr) {
      txByDate.set(localDate, (txByDate.get(localDate) || 0) + tx.amount);
      transactionDailyTotal += tx.amount;
    }
  }

  // Reconcile per day: use max(reportedCheckIn, manualTransactions) to avoid double-counting
  let dailyExpenses = 0;
  const trend = [];
  const mm = String(targetMonth).padStart(2, '0');

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateStr = `${targetYear}-${mm}-${String(day).padStart(2, '0')}`;
    const checkIn = checkInByDate.get(dateStr);
    const txAmount = txByDate.get(dateStr) || 0;
    const reportedAmount = checkIn ? checkIn.amount : 0;
    const effectiveAmount = Math.max(reportedAmount, txAmount);

    dailyExpenses += effectiveAmount;

    if (checkIn || txAmount > 0) {
      trend.push({
        date: dateStr,
        amount: roundCurrency(effectiveAmount),
        reportedAmount: roundCurrency(reportedAmount),
        transactionAmount: roundCurrency(txAmount),
        checkedIn: Boolean(checkIn),
      });
    }
  }

  dailyExpenses = roundCurrency(dailyExpenses);
  reportedTotal = roundCurrency(reportedTotal);
  transactionDailyTotal = roundCurrency(transactionDailyTotal);

  const monthlyTarget = roundCurrency(settings.monthlyTarget);
  const remainingBudget =
    monthlyTarget > 0 ? roundCurrency(monthlyTarget - dailyExpenses) : 0;
  const remainingDays = countRemainingDaysInPeriod(
    targetYear,
    targetMonth,
    referenceDate,
    tz
  );
  const dailyAllowance =
    monthlyTarget > 0 && remainingDays > 0 && remainingBudget > 0
      ? roundCurrency(remainingBudget / remainingDays)
      : 0;
  const progressPercent =
    monthlyTarget > 0 ? Math.min(100, Math.round((dailyExpenses / monthlyTarget) * 100)) : 0;

  const todayCheckIn = checkInByDate.get(localNow.dateString) || null;

  return {
    month: targetMonth,
    year: targetYear,
    settings,
    monthlyTarget,
    dailyExpenses,
    reportedTotal,
    transactionDailyTotal,
    remainingBudget,
    remainingDays,
    dailyAllowance,
    progressPercent,
    todayDate: localNow.dateString,
    todayCheckIn,
    trend,
  };
};

/**
 * Compute unified monthly financial overview for analytics & dashboard.
 * Distinguishes actual paid subscriptions from unpaid recurring commitments
 * and keeps savings contributions separate from unallocated money.
 */
const computeUnifiedOverview = async ({
  userId,
  year,
  month,
  referenceDate = new Date(),
  settingsDoc: providedSettings,
}) => {
  const settingsDoc =
    providedSettings !== undefined
      ? providedSettings
      : await DailySpendingSettings.findOne({ user: userId }).lean();
  const tz = settingsDoc?.timezone || 'UTC';
  const { start, end } = getMonthRangeInTimeZone(year, month, tz);

  const [incomeAgg, savingsAgg, paidSubsAgg, activeSubscriptions, dailySummary] =
    await Promise.all([
      Transaction.aggregate([
        {
          $match: {
            user: userId,
            type: 'income',
            date: { $gte: start, $lte: end },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Transaction.aggregate([
        {
          $match: {
            user: userId,
            type: 'expense',
            source: { $ne: 'subscription' },
            category: { $in: SAVINGS_CATEGORIES },
            date: { $gte: start, $lte: end },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      SubscriptionPayment.aggregate([
        {
          $match: {
            user: userId,
            actualPaymentDate: { $gte: start, $lte: end },
          },
        },
        {
          $group: {
            _id: '$subscription',
            total: { $sum: '$amount' },
          },
        },
      ]),
      Subscription.find({ user: userId, status: 'active' }).lean(),
      computeDailySpendingSummary({
        userId,
        year,
        month,
        referenceDate,
        settingsDoc,
      }),
    ]);

  const monthlyIncome = roundCurrency(incomeAgg[0]?.total || 0);
  const savingsContributions = roundCurrency(savingsAgg[0]?.total || 0);

  const paidBySubId = new Map();
  let paidSubscriptionAmount = 0;
  for (const row of paidSubsAgg) {
    const subIdStr = String(row._id);
    paidBySubId.set(subIdStr, row.total);
    paidSubscriptionAmount += row.total;
  }
  paidSubscriptionAmount = roundCurrency(paidSubscriptionAmount);

  const subTotals = computeSubscriptionTotals(activeSubscriptions);
  const recurringCommitments = subTotals.monthlyTotal;

  // Compute unpaid commitments per subscription so an annual/large payment on one
  // subscription does not mask unpaid commitments on other active subscriptions.
  let unpaidRecurringCommitments = 0;
  for (const sub of activeSubscriptions) {
    const subMonthlyCommitment = getMonthlyEquivalent(sub.amount, sub.frequency);
    const paidForSub = paidBySubId.get(String(sub._id)) || 0;
    unpaidRecurringCommitments += Math.max(0, subMonthlyCommitment - paidForSub);
  }
  unpaidRecurringCommitments = roundCurrency(unpaidRecurringCommitments);

  const totalCommittedRecurring = roundCurrency(
    paidSubscriptionAmount + unpaidRecurringCommitments
  );

  const unallocatedMoney = roundCurrency(
    monthlyIncome -
      dailySummary.dailyExpenses -
      totalCommittedRecurring -
      savingsContributions
  );

  return {
    monthlyIncome,
    dailyExpenses: dailySummary.dailyExpenses,
    recurringCommitments,
    paidSubscriptionAmount,
    unpaidRecurringCommitments,
    savingsContributions,
    remainingBudget: dailySummary.remainingBudget,
    dailyAllowance: dailySummary.dailyAllowance,
    monthlyTarget: dailySummary.monthlyTarget,
    unallocatedMoney,
  };
};

module.exports = {
  SAVINGS_CATEGORIES,
  roundCurrency,
  getMonthlyEquivalent,
  getAnnualEquivalent,
  computeSubscriptionTotals,
  computeDailySpendingSummary,
  computeUnifiedOverview,
};
