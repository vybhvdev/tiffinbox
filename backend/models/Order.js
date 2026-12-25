const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  subscription: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subscription'
  },
  menu: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Menu'
  },
  date: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'preparing', 'out_for_delivery', 'delivered', 'skipped', 'paused'],
    default: 'pending'
  },
  deliveryAddress: String,
  deliveryTime: String,
  menuSnapshot: {
    mainDish: String,
    sideDish: String,
    bread: String,
    extras: String
  },
  deliveryOtp: String,
  otpVerified: {
    type: Boolean,
    default: false
  },
  deliveredAt: Date,
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// One order per user per delivery date (IST YYYY-MM-DD) makes daily generation idempotent.
orderSchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Order', orderSchema);
