const Subscription = require('../models/Subscription');
const User = require('../models/User');
const PlanConfig = require('../models/PlanConfig');
const {
  PAUSE_CUTOFF,
  getISTDate,
  toISODate,
  isPausedOnDate,
  normalizePausedDates,
  isPastISTCutoff,
  formatCutoffLabel
} = require('../utils/istDate');

exports.getUserSubscription = async (req, res) => {
  try {
    const subscription = await Subscription.findOne({
      user: req.user._id,
      status: { $in: ['active', 'paused'] }
    }).sort({ createdAt: -1 });
    res.json({ success: true, subscription });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.pauseDate = async (req, res) => {
  try {
    const today = getISTDate();
    const requestedDate = toISODate(req.body?.date);
    if (!requestedDate) {
      return res.status(400).json({ success: false, message: 'Please provide a valid date (YYYY-MM-DD)' });
    }

    // Pausing/resuming today's delivery closes at the configured cutoff (default 09:30 AM IST).
    const settings = await PlanConfig.getSettings();
    const pauseCutoff = settings?.pauseCutoff || PAUSE_CUTOFF;
    if (requestedDate === today && isPastISTCutoff(pauseCutoff)) {
      return res.status(400).json({
        success: false,
        message: `Today's delivery cut-off (${formatCutoffLabel(pauseCutoff)}) has passed. You can no longer pause or resume today's delivery.`
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Normalize legacy toDateString() entries to IST YYYY-MM-DD, then toggle.
    const pausedDates = normalizePausedDates(user.pausedDates || []);
    const alreadyPaused = isPausedOnDate(pausedDates, requestedDate);

    if (alreadyPaused) {
      const updated = pausedDates.filter((d) => toISODate(d) !== requestedDate);
      await User.findByIdAndUpdate(req.user._id, { pausedDates: updated });
      return res.json({ success: true, message: 'Delivery resumed', isPaused: false, pausedDates: updated });
    }

    const updated = [...pausedDates, requestedDate];
    await User.findByIdAndUpdate(req.user._id, { pausedDates: updated });
    return res.json({ success: true, message: 'Delivery paused', isPaused: true, pausedDates: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAllSubscriptions = async (req, res) => {
  try {
    const subscriptions = await Subscription.find()
      .populate('user', 'name phone')
      .sort({ createdAt: -1 });
    res.json({ success: true, subscriptions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin manually activates a plan for a user
exports.adminActivateSubscription = async (req, res) => {
  try {
    const { userId, plan } = req.body;
    const plans = await PlanConfig.getPlansMap();
    const planData = plans[plan];
    if (!planData) {
      return res.status(400).json({ success: false, message: 'Invalid plan' });
    }

    await Subscription.updateMany(
      { user: userId, status: 'active' },
      { status: 'completed' }
    );

    const subscription = await Subscription.create({
      user: userId,
      plan,
      planName: planData.name,
      totalMeals: planData.meals,
      mealsLeft: planData.meals,
      price: planData.price,
      status: 'active'
    });

    await User.findByIdAndUpdate(userId, {
      mealsLeft: planData.meals,
      subscription: plan
    });

    res.json({ success: true, subscription });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.adminUpdateSubscription = async (req, res) => {
  try {
    const { mealsLeft, status } = req.body;
    const subscription = await Subscription.findByIdAndUpdate(
      req.params.id,
      { mealsLeft, status },
      { new: true }
    ).populate('user', 'name phone');

    if (subscription) {
      await User.findByIdAndUpdate(subscription.user._id, {
        mealsLeft,
        subscription: status === 'active' ? subscription.plan : null
      });
    }
    res.json({ success: true, subscription });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
