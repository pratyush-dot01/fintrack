const mongoose = require('mongoose');
const Subscription = require('../models/Subscription');
const SubscriptionPayment = require('../models/SubscriptionPayment');
const Transaction = require('../models/Transaction');
const {
  getMonthlyEquivalent,
  getAnnualEquivalent,
  computeSubscriptionTotals,
  roundCurrency,
} = require('../services/financeService');
const { advanceBillingDate, toUtcDateString } = require('../utils/dateUtils');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const isUnsupportedTransactionError = (err) => {
  const msg = err?.message || '';
  return (
    err?.code === 20 ||
    err?.codeName === 'IllegalOperation' ||
    msg.includes('Transaction numbers are only allowed on a replica set member or mongos')
  );
};

// @desc    Get all subscriptions for logged-in user
// @route   GET /api/subscriptions
// @access  Private
const getSubscriptions = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = { user: req.user._id };

    if (status) {
      if (!['active', 'paused'].includes(status)) {
        return res.status(400).json({ message: 'Status must be active or paused' });
      }
      filter.status = status;
    }

    const subscriptions = await Subscription.find(filter)
      .sort({ nextPaymentDate: 1, name: 1 })
      .lean();

    const now = new Date();
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const enriched = subscriptions.map((sub) => ({
      ...sub,
      monthlyEquivalent: roundCurrency(getMonthlyEquivalent(sub.amount, sub.frequency)),
      annualEquivalent: roundCurrency(getAnnualEquivalent(sub.amount, sub.frequency)),
      isDueSoon:
        sub.status === 'active' &&
        new Date(sub.nextPaymentDate) <= sevenDaysFromNow,
    }));

    const allForSummary = status
      ? await Subscription.find({ user: req.user._id }).lean()
      : subscriptions;
    const summary = computeSubscriptionTotals(allForSummary);

    res.json({
      subscriptions: enriched,
      summary,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create a new subscription
// @route   POST /api/subscriptions
// @access  Private
const createSubscription = async (req, res, next) => {
  try {
    const { name, amount, category, frequency, nextPaymentDate, status } = req.body;

    if (!name || !category || !frequency || !nextPaymentDate) {
      return res.status(400).json({
        message: 'Please provide name, amount, category, frequency, and nextPaymentDate',
      });
    }

    const parsedDate = new Date(nextPaymentDate);
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ message: 'Invalid nextPaymentDate' });
    }

    const subscription = await Subscription.create({
      user: req.user._id,
      name,
      amount,
      category,
      frequency,
      nextPaymentDate: parsedDate,
      billingDayOfMonth: parsedDate.getUTCDate(),
      status: status || 'active',
    });

    res.status(201).json({
      ...subscription.toObject(),
      monthlyEquivalent: roundCurrency(getMonthlyEquivalent(subscription.amount, subscription.frequency)),
      annualEquivalent: roundCurrency(getAnnualEquivalent(subscription.amount, subscription.frequency)),
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update a subscription
// @route   PUT /api/subscriptions/:id
// @access  Private
const updateSubscription = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid subscription ID' });
    }

    const subscription = await Subscription.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!subscription) {
      return res.status(404).json({ message: 'Subscription not found' });
    }

    const { name, amount, category, frequency, nextPaymentDate, status } = req.body;
    if (name !== undefined) subscription.name = name;
    if (amount !== undefined) subscription.amount = amount;
    if (category !== undefined) subscription.category = category;
    if (frequency !== undefined) subscription.frequency = frequency;
    if (status !== undefined) subscription.status = status;
    if (nextPaymentDate !== undefined) {
      const parsedDate = new Date(nextPaymentDate);
      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({ message: 'Invalid nextPaymentDate' });
      }
      subscription.nextPaymentDate = parsedDate;
      subscription.billingDayOfMonth = parsedDate.getUTCDate();
    }

    const updated = await subscription.save();
    res.json({
      ...updated.toObject(),
      monthlyEquivalent: roundCurrency(getMonthlyEquivalent(updated.amount, updated.frequency)),
      annualEquivalent: roundCurrency(getAnnualEquivalent(updated.amount, updated.frequency)),
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Toggle subscription status (active <-> paused)
// @route   PATCH /api/subscriptions/:id/toggle
// @access  Private
const toggleSubscription = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid subscription ID' });
    }

    const subscription = await Subscription.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!subscription) {
      return res.status(404).json({ message: 'Subscription not found' });
    }

    subscription.status = subscription.status === 'active' ? 'paused' : 'active';
    const updated = await subscription.save();

    res.json(updated);
  } catch (err) {
    next(err);
  }
};

// @desc    Record a subscription payment idempotently and create the corresponding transaction
// @route   POST /api/subscriptions/:id/pay
// @access  Private
const paySubscription = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid subscription ID' });
    }

    const subscription = await Subscription.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!subscription) {
      return res.status(404).json({ message: 'Subscription not found' });
    }

    const scheduledDate = req.body.scheduledPaymentDate
      ? new Date(req.body.scheduledPaymentDate)
      : new Date(subscription.nextPaymentDate);
    if (Number.isNaN(scheduledDate.getTime())) {
      return res.status(400).json({ message: 'Invalid scheduledPaymentDate' });
    }

    const actualDate = req.body.actualPaymentDate
      ? new Date(req.body.actualPaymentDate)
      : new Date();
    if (Number.isNaN(actualDate.getTime())) {
      return res.status(400).json({ message: 'Invalid actualPaymentDate' });
    }

    const payAmount =
      req.body.amount !== undefined ? Number(req.body.amount) : subscription.amount;
    if (Number.isNaN(payAmount) || payAmount <= 0) {
      return res.status(400).json({ message: 'Payment amount must be greater than 0' });
    }

    const occurrenceKey = `${subscription._id}:${toUtcDateString(scheduledDate)}`;

    // Fast pre-check for idempotency
    const existingPayment = await SubscriptionPayment.findOne({
      user: req.user._id,
      occurrenceKey,
    }).lean();

    if (existingPayment) {
      return res.status(409).json({
        message: 'Payment already recorded for this billing cycle',
        payment: existingPayment,
      });
    }

    const executePayment = async (session = null) => {
      const sessionOpt = session ? { session } : {};
      let createdTx = null;
      let createdPayment = null;

      try {
        [createdTx] = await Transaction.create(
          [
            {
              user: req.user._id,
              amount: payAmount,
              type: 'expense',
              category: subscription.category,
              description: `Subscription: ${subscription.name}`,
              date: actualDate,
              source: 'subscription',
            },
          ],
          sessionOpt
        );

        [createdPayment] = await SubscriptionPayment.create(
          [
            {
              subscription: subscription._id,
              user: req.user._id,
              scheduledPaymentDate: scheduledDate,
              actualPaymentDate: actualDate,
              amount: payAmount,
              occurrenceKey,
              transaction: createdTx._id,
            },
          ],
          sessionOpt
        );

        createdTx.subscriptionPayment = createdPayment._id;
        await createdTx.save(sessionOpt);

        // Advance nextPaymentDate if paying the current or upcoming scheduled cycle
        const scheduledDay = toUtcDateString(scheduledDate);
        const currentNextDay = toUtcDateString(subscription.nextPaymentDate);
        if (scheduledDay >= currentNextDay) {
          subscription.nextPaymentDate = advanceBillingDate(
            scheduledDate,
            subscription.frequency,
            subscription.billingDayOfMonth
          );
          await subscription.save(sessionOpt);
        }

        return { payment: createdPayment, transaction: createdTx, subscription };
      } catch (err) {
        // Compensating rollback for standalone MongoDB when multi-doc transactions are unavailable
        if (!session) {
          if (createdPayment?._id) {
            await SubscriptionPayment.deleteOne({ _id: createdPayment._id }).catch(() => {});
          }
          if (createdTx?._id) {
            await Transaction.deleteOne({ _id: createdTx._id }).catch(() => {});
          }
        }
        throw err;
      }
    };

    let result;
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        result = await executePayment(session);
      });
    } catch (txErr) {
      if (isUnsupportedTransactionError(txErr)) {
        // Standalone MongoDB fallback (e.g. local single-node dev or mongodb-memory-server)
        result = await executePayment(null);
      } else {
        throw txErr;
      }
    } finally {
      await session.endSession();
    }

    res.status(201).json(result);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: 'Payment already recorded for this billing cycle',
      });
    }
    next(err);
  }
};

// @desc    Delete a subscription
// @route   DELETE /api/subscriptions/:id
// @access  Private
const deleteSubscription = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid subscription ID' });
    }

    const subscription = await Subscription.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!subscription) {
      return res.status(404).json({ message: 'Subscription not found' });
    }

    res.json({ message: 'Subscription deleted', id: req.params.id });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getSubscriptions,
  createSubscription,
  updateSubscription,
  toggleSubscription,
  paySubscription,
  deleteSubscription,
};
