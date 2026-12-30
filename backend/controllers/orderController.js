const crypto = require('crypto');
const Order = require('../models/Order');
const User = require('../models/User');
const Menu = require('../models/Menu');
const Subscription = require('../models/Subscription');
const { getISTDate, isPausedOnDate } = require('../utils/istDate');
const { getDefaultMenuForDate } = require('./menuController');

const generateDeliveryOtp = () => String(crypto.randomInt(0, 10000)).padStart(4, '0');

exports.getUserOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('user', 'name phone')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    ).populate('user', 'name phone');
    res.json({ success: true, order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: generates today's (IST) pending orders for every active subscriber.
// Idempotent per user+date via findOneAndUpdate upsert with $setOnInsert and
// the unique { user, date } index on Order.
exports.generateTodayOrders = async (req, res) => {
  try {
    const today = getISTDate();
    const menuDoc = await Menu.findOne({ date: today }).lean();
    const menu = menuDoc || getDefaultMenuForDate(today);

    // Active subscribers: active user account, meals remaining, active plan set.
    const users = await User.find({
      isActive: { $ne: false },
      mealsLeft: { $gt: 0 },
      subscription: { $ne: null }
    }).select('name phone address mealsLeft subscription pausedDates');

    let created = 0;
    let existing = 0;
    const skipped = [];

    for (const user of users) {
      if (isPausedOnDate(user.pausedDates, today)) {
        skipped.push({ user: user._id, name: user.name, reason: 'paused' });
        continue;
      }

      const subscription = await Subscription.findOne({
        user: user._id,
        status: 'active',
        mealsLeft: { $gt: 0 }
      }).sort({ createdAt: -1 });
      if (!subscription) {
        skipped.push({ user: user._id, name: user.name, reason: 'no active subscription' });
        continue;
      }

      const insertDoc = {
        user: user._id,
        subscription: subscription._id,
        ...(menuDoc?._id ? { menu: menuDoc._id } : {}),
        date: today,
        status: 'pending',
        deliveryOtp: generateDeliveryOtp(),
        otpVerified: false,
        deliveryAddress: user.address || '',
        deliveryTime: menu.deliveryTime || '12:00 PM - 2:00 PM',
        menuSnapshot: {
          mainDish: menu.mainDish,
          sideDish: menu.sideDish,
          bread: menu.bread,
          extras: menu.extras
        }
      };

      try {
        const result = await Order.findOneAndUpdate(
          { user: user._id, date: today },
          { $setOnInsert: insertDoc },
          { upsert: true, new: true, setDefaultsOnInsert: true, includeResultMetadata: true }
        );
        if (result?.lastErrorObject?.upserted) {
          created += 1;
        } else {
          existing += 1;
        }
      } catch (err) {
        if (err && err.code === 11000) {
          // A concurrent run created today's order for this user first.
          existing += 1;
        } else {
          throw err;
        }
      }
    }

    const orders = await Order.find({ date: today })
      .populate('user', 'name phone')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      message: `Today (${today} IST): ${created} new order(s) generated`,
      date: today,
      created,
      existing,
      skipped: skipped.length,
      skippedDetails: skipped,
      orders
    });
  } catch (error) {
    console.error('Generate today orders error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: verifies a delivery OTP and atomically marks the order delivered while
// deducting 1 meal from both the User and the active Subscription.
// Claim order first (status != delivered + matching OTP), then guarded decrements;
// if any decrement fails, roll back the order claim (and any partial decrement).
exports.verifyDeliveryOtp = async (req, res) => {
  try {
    const rawOtp = req.body?.otp;
    const otp = rawOtp !== undefined && rawOtp !== null ? String(rawOtp).trim() : '';
    if (!otp) {
      return res.status(400).json({ success: false, message: 'Delivery OTP is required' });
    }
    if (!/^\d{4}$/.test(otp)) {
      return res.status(400).json({ success: false, message: 'Invalid OTP. Please enter the 4-digit delivery OTP.' });
    }

    let order;
    try {
      order = await Order.findById(req.params.id);
    } catch (err) {
      if (err.name === 'CastError') {
        return res.status(404).json({ success: false, message: 'Order not found' });
      }
      throw err;
    }
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (order.status === 'delivered') {
      return res.status(409).json({ success: false, message: 'Order is already delivered' });
    }
    if (!order.deliveryOtp) {
      return res.status(400).json({ success: false, message: 'No delivery OTP has been generated for this order' });
    }
    if (String(order.deliveryOtp) !== otp) {
      return res.status(400).json({ success: false, message: 'Invalid OTP. Please check the OTP and try again.' });
    }

    const previousStatus = order.status;
    const previousOtpVerified = Boolean(order.otpVerified);

    // 1. Atomically claim the order (only one concurrent request can claim it).
    const claimed = await Order.findOneAndUpdate(
      { _id: order._id, status: { $ne: 'delivered' }, deliveryOtp: otp },
      { $set: { status: 'delivered', otpVerified: true, deliveredAt: new Date() } },
      { new: true }
    );
    if (!claimed) {
      return res.status(409).json({
        success: false,
        message: 'Order is already delivered or the OTP is no longer valid'
      });
    }

    const rollbackOrder = async () => {
      await Order.updateOne(
        { _id: order._id },
        { $set: { status: previousStatus, otpVerified: previousOtpVerified }, $unset: { deliveredAt: 1 } }
      );
    };

    // 2. Guarded decrement of the user's meal balance.
    let userUpdated;
    try {
      userUpdated = await User.findOneAndUpdate(
        { _id: order.user, mealsLeft: { $gt: 0 } },
        { $inc: { mealsLeft: -1 } },
        { new: true }
      );
    } catch (err) {
      await rollbackOrder();
      throw err;
    }
    if (!userUpdated) {
      await rollbackOrder();
      return res.status(409).json({
        success: false,
        message: 'Cannot verify delivery: user has no meals remaining. Order was not marked delivered.'
      });
    }

    // 3. Guarded decrement of the active subscription (prefer the order's linked
    //    subscription; fall back to the user's latest active subscription if the
    //    plan changed after the order was generated).
    const decrementSubscription = async () => {
      if (order.subscription) {
        const linked = await Subscription.findOneAndUpdate(
          { _id: order.subscription, user: order.user, status: 'active', mealsLeft: { $gt: 0 } },
          { $inc: { mealsLeft: -1 } },
          { new: true }
        );
        if (linked) return linked;
      }
      return Subscription.findOneAndUpdate(
        { user: order.user, status: 'active', mealsLeft: { $gt: 0 } },
        { $inc: { mealsLeft: -1 } },
        { new: true, sort: { createdAt: -1 } }
      );
    };

    let subscriptionUpdated = null;
    try {
      subscriptionUpdated = await decrementSubscription();
    } catch (err) {
      console.error('Subscription decrement error:', err);
      subscriptionUpdated = null;
    }

    if (!subscriptionUpdated) {
      // Roll back the user meal decrement and the order claim.
      await User.updateOne({ _id: order.user }, { $inc: { mealsLeft: 1 } });
      await rollbackOrder();
      return res.status(409).json({
        success: false,
        message: 'Cannot verify delivery: no active subscription with meals remaining. Order was not marked delivered.'
      });
    }

    // Mark the subscription completed once its last meal is delivered.
    if (subscriptionUpdated.mealsLeft <= 0) {
      try {
        await Subscription.updateOne(
          { _id: subscriptionUpdated._id, status: 'active' },
          { $set: { status: 'completed' } }
        );
      } catch (err) {
        console.error('Failed to mark subscription completed:', err);
      }
    }

    const updatedOrder = await Order.findById(order._id).populate('user', 'name phone');
    return res.json({
      success: true,
      message: 'Delivery verified, OTP confirmed and 1 meal deducted',
      order: updatedOrder,
      mealsLeft: userUpdated.mealsLeft
    });
  } catch (error) {
    console.error('Verify delivery OTP error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
