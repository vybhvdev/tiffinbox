const express = require('express');
const router = express.Router();
const { getPlans, updatePlans } = require('../controllers/planController');
const { adminProtect } = require('../middleware/auth');

// Public plan details + operator settings (single source of truth for controllers)
router.get('/', getPlans);
// Admin-only updates (plan names/meals/prices and operator settings; ids stay fixed)
router.put('/', adminProtect, updatePlans);

module.exports = router;
