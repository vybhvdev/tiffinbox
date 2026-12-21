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

// Marks a payment paid and activates its plan. Shared by signature
// verification and by reconciliation (below) so both paths behave identically.
const activatePaidPayment = async (payment, razorpayPaymentId, razorpaySignature) => {
  const planData = PLANS[payment.plan];
  if (!planData) {
    const err = new Error('Invalid plan on payment order');
    err.statusCode = 400;
    throw err;
  }

  await Payment.findByIdAndUpdate(payment._id, {
    razorpayPaymentId,
    ...(razorpaySignature ? { razorpaySignature } : {}),
    status: 'paid'
  });

  await Subscription.updateMany(
    { user: payment.user, status: 'active' },
    { status: 'completed' }
  );

  const subscription = await Subscription.create({
    user: payment.user,
    plan: payment.plan,
    planName: planData.name,
    totalMeals: planData.meals,
    mealsLeft: planData.meals,
    price: planData.price,
    paymentId: razorpayPaymentId,
    status: 'active'
  });

  await User.findByIdAndUpdate(payment.user, {
    mealsLeft: planData.meals,
    subscription: payment.plan
  });

  return { planData, subscription };
};

// Server-to-server lookup of an order's payments via Razorpay's API,
// authenticated with the key pair. This is authoritative: a payment only
// shows up here if Razorpay actually captured it for this order.
const fetchOrderPayments = async (orderId) => {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) {
    const err = new Error('Razorpay credentials are not configured');
    err.statusCode = 500;
    throw err;
  }
  const apiBase = process.env.RAZORPAY_API_BASE || 'https://api.razorpay.com';
  const auth = Buffer.from(`${key_id}:${key_secret}`).toString('base64');
  const response = await fetch(`${apiBase}/v1/orders/${orderId}/payments`, {
    headers: { Authorization: `Basic ${auth}` }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error?.description || 'Failed to fetch payment status from Razorpay');
    err.statusCode = response.status;
    throw err;
  }
  return data.items || [];
};

// Reconciliation: if the browser never delivered the checkout success
// callback (e.g. UPI app-switch, closed tab), the payment can still be
// captured at Razorpay while nothing activates. The client calls this on
// returning to the Plans page; we check Razorpay directly and activate
// only if a payment was actually captured for the user's order.
exports.reconcilePayment = async (req, res) => {
  try {
    const { razorpay_order_id } = req.body || {};
    const query = razorpay_order_id
      ? { razorpayOrderId: razorpay_order_id, user: req.user._id }
      : { user: req.user._id, status: 'created' };
    const payment = await Payment.findOne(query).sort({ createdAt: -1 });

    if (!payment) {
      return res.json({ success: true, activated: false, pending: false, message: 'No pending payment found' });
    }
    if (payment.status === 'paid') {
      // Payment row is marked paid, but a crash/interruption could have hit
      // before the subscription was created — only trust 'paid' if the
      // matching active subscription actually exists.
      const existing = payment.razorpayPaymentId
        ? await Subscription.findOne({ user: req.user._id, paymentId: payment.razorpayPaymentId, status: 'active' })
        : null;
      if (existing) {
        return res.json({
          success: true, activated: true, alreadyPaid: true,
          plan: payment.plan, planData: PLANS[payment.plan],
          message: 'Payment already verified and subscription activated!'
        });
      }
      const { planData } = await activatePaidPayment(payment, payment.razorpayPaymentId);
      return res.json({
        success: true, activated: true, recovered: true,
        plan: payment.plan, planData,
        message: 'Payment verified and subscription activated!'
      });
    }
    if (payment.status === 'failed') {
      return res.json({ success: true, activated: false, pending: false, message: 'Latest payment attempt failed' });
    }

    const items = await fetchOrderPayments(payment.razorpayOrderId);
    const captured = items.find((p) => p.status === 'captured') || items.find((p) => p.status === 'authorized');
    if (!captured) {
      return res.json({ success: true, activated: false, pending: true, message: 'Payment not captured yet' });
    }

    const { planData } = await activatePaidPayment(payment, captured.id);
    return res.json({
      success: true, activated: true,
      plan: payment.plan, planData,
      message: 'Payment verified and subscription activated!'
    });
  } catch (error) {
    console.error('Reconcile error:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.error?.description || error.message || 'Failed to reconcile payment'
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

    const { planData } = await activatePaidPayment(payment, razorpay_payment_id, razorpay_signature);

    res.json({
      success: true,
      message: 'Payment verified and subscription activated!',
      plan: payment.plan,
      planData
    });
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
