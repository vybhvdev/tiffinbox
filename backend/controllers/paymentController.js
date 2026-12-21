const Razorpay = require('razorpay');
const crypto = require('crypto');
const Payment = require('../models/Payment');
const User = require('../models/User');
const Subscription = require('../models/Subscription');

const PLANS = {
  '20meals': { name: '20 Meals', meals: 20, price: 1999 },
  '40meals': { name: '40 Meals', meals: 40, price: 3499 },
  'monthly': { name: 'Monthly', meals: 60, price: 4999 }
};

const getRazorpay = () => {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) {
    const err = new Error('Razorpay credentials are not configured');
    err.statusCode = 500;
    throw err;
  }
  return new Razorpay({ key_id, key_secret });
};

const isValidSignature = (orderId, paymentId, signature) => {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret || !signature) return false;
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(signature), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
};

exports.createOrder = async (req, res) => {
  try {
    const { plan } = req.body;
    const planData = PLANS[plan];
    if (!planData) {
      return res.status(400).json({ success: false, message: 'Invalid plan selected' });
    }

    const razorpay = getRazorpay();
    const options = {
      amount: planData.price * 100, // in paise
      currency: 'INR',
      receipt: `tiffinbox_${Date.now()}`,
      notes: { plan, userId: req.user._id.toString() }
    };

    const order = await razorpay.orders.create(options);

    await Payment.create({
      user: req.user._id,
      razorpayOrderId: order.id,
      plan,
      amount: planData.price,
      status: 'created'
    });

    res.json({
      success: true,
      order,
      key: process.env.RAZORPAY_KEY_ID,
      plan: planData
    });
  } catch (error) {
    console.error('Payment create error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.error?.description || error.message || 'Failed to create payment order'
    });
  }
};

exports.verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Missing required Razorpay verification fields' });
    }
    if (!process.env.RAZORPAY_KEY_SECRET) {
      return res.status(500).json({ success: false, message: 'Razorpay secret is not configured' });
    }

    // Plan comes from the stored Payment record (set at order creation),
    // never from client input — otherwise a cheaper order could activate
    // a pricier plan.
    const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id });
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment order not found' });
    }
    if (payment.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Payment order does not belong to this user' });
    }
    if (payment.status === 'paid') {
      return res.json({ success: true, message: 'Payment already verified and subscription activated!' });
    }

    if (!isValidSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
      await Payment.findByIdAndUpdate(payment._id, { status: 'failed' });
      return res.status(400).json({ success: false, message: 'Payment verification failed' });
    }

    const plan = payment.plan;
    const planData = PLANS[plan];
    if (!planData) {
      return res.status(400).json({ success: false, message: 'Invalid plan on payment order' });
    }

    // Update payment record
    await Payment.findByIdAndUpdate(payment._id, {
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      status: 'paid'
    });

    // Activate subscription
    await Subscription.updateMany(
      { user: req.user._id, status: 'active' },
      { status: 'completed' }
    );

    await Subscription.create({
      user: req.user._id,
      plan,
      planName: planData.name,
      totalMeals: planData.meals,
      mealsLeft: planData.meals,
      price: planData.price,
      paymentId: razorpay_payment_id,
      status: 'active'
    });

    await User.findByIdAndUpdate(req.user._id, {
      mealsLeft: planData.meals,
      subscription: plan
    });

    res.json({ success: true, message: 'Payment verified and subscription activated!' });
  } catch (error) {
    console.error('Verify error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPayments = async (req, res) => {
  try {
    const payments = await Payment.find()
      .populate('user', 'name phone')
      .sort({ createdAt: -1 });
    res.json({ success: true, payments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getUserPayments = async (req, res) => {
  try {
    const payments = await Payment.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json({ success: true, payments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
