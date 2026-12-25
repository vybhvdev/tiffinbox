const express = require('express');
const router = express.Router();
const {
  getUserOrders,
  getAllOrders,
  updateOrderStatus,
  generateTodayOrders,
  verifyDeliveryOtp
} = require('../controllers/orderController');
const { protect, adminProtect } = require('../middleware/auth');

router.get('/my', protect, getUserOrders);
router.get('/', adminProtect, getAllOrders);
router.post('/generate-today', adminProtect, generateTodayOrders);
router.post('/:id/verify-otp', adminProtect, verifyDeliveryOtp);
router.put('/:id', adminProtect, updateOrderStatus);

module.exports = router;
