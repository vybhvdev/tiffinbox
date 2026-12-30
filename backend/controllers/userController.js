const User = require('../models/User');
const Subscription = require('../models/Subscription');

exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ success: true, users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { name, address } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name, address },
      { new: true, runValidators: true }
    );
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.adminUpdateUser = async (req, res) => {
  try {
    const { mealsLeft, subscription, isActive } = req.body;
    const update = {};
    if (mealsLeft !== undefined) update.mealsLeft = mealsLeft;
    if (subscription !== undefined) update.subscription = subscription;
    if (isActive !== undefined) update.isActive = isActive;

    const user = await User.findByIdAndUpdate(
      req.params.id,
      update,
      { new: true }
    );
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    // Keep the user's latest active (or most recent) subscription in sync with mealsLeft.
    if (mealsLeft !== undefined) {
      const numericMeals = Number(mealsLeft);
      if (Number.isFinite(numericMeals)) {
        const activeSubscription = await Subscription.findOne({
          user: user._id,
          status: 'active'
        }).sort({ createdAt: -1 });
        const targetSubscription = activeSubscription || await Subscription.findOne({
          user: user._id
        }).sort({ createdAt: -1 });
        if (targetSubscription) {
          targetSubscription.mealsLeft = numericMeals;
          await targetSubscription.save();
        }
      }
    }

    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.resetUserPassword = async (req, res) => {
  try {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 4) {
      return res.status(400).json({ success: false, message: 'Password must be at least 4 characters' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    // Assigning and saving triggers the User model's bcrypt pre-save hook.
    user.password = password;
    await user.save();

    res.json({ success: true, message: 'Password reset successfully' });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getStats = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const activeSubscribers = await User.countDocuments({ subscription: { $ne: null }, mealsLeft: { $gt: 0 } });
    const Order = require('../models/Order');
    const Payment = require('../models/Payment');
    const totalOrders = await Order.countDocuments();
    const payments = await Payment.find({ status: 'paid' });
    const totalRevenue = payments.reduce((sum, p) => sum + p.amount, 0);
    res.json({ success: true, stats: { totalUsers, activeSubscribers, totalOrders, totalRevenue } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
