const express = require('express');
const router = express.Router();
const { getPlans, updatePlans } = require('../controllers/planController');
const { adminProtect } = require('../middleware/auth');

// Public plan pricing (single source of truth for subscription/payment controllers)
router.get('/', getPlans);
// Admin-only price updates (ids, names and meal counts are fixed)
router.put('/', adminProtect, updatePlans);

module.exports = router;
