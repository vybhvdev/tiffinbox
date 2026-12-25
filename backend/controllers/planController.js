const PlanConfig = require('../models/PlanConfig');

// Public: returns the current plan prices (hardcoded fallback defaults if unseeded).
exports.getPlans = async (req, res) => {
  try {
    const plans = await PlanConfig.getPlans();
    res.json({ success: true, plans: PlanConfig.withPerMeal(plans) });
  } catch (error) {
    console.error('Get plans error:', error);
    res.json({ success: true, plans: PlanConfig.withPerMeal(PlanConfig.defaultPlans()), fallback: true });
  }
};

// Admin: updates prices only. Plan ids, names and meal counts are fixed.
exports.updatePlans = async (req, res) => {
  try {
    const incoming = req.body?.plans;
    if (!Array.isArray(incoming) || incoming.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Provide a non-empty plans array with { id, price } entries'
      });
    }

    const seen = new Set();
    const updates = {};
    for (const entry of incoming) {
      const id = entry && typeof entry.id === 'string' ? entry.id.trim() : '';
      if (!PlanConfig.PLAN_IDS.includes(id)) {
        return res.status(400).json({
          success: false,
          message: `Unknown plan id: ${id || '(missing)'}. Valid plans: ${PlanConfig.PLAN_IDS.join(', ')}`
        });
      }
      if (seen.has(id)) {
        return res.status(400).json({ success: false, message: `Duplicate plan id: ${id}` });
      }
      seen.add(id);

      const price = typeof entry.price === 'string' && entry.price.trim() !== ''
        ? Number(entry.price)
        : entry.price;
      if (typeof price !== 'number' || !Number.isFinite(price) || !Number.isInteger(price) || price < 1 || price > 1000000) {
        return res.status(400).json({
          success: false,
          message: `Price for ${id} must be a positive whole number (in INR)`
        });
      }
      updates[id] = price;
    }

    // Merge onto canonical fixed plan definitions so only prices can change.
    const current = await PlanConfig.getPlans();
    const merged = current.map((plan) => ({
      ...plan,
      price: updates[plan.id] !== undefined ? updates[plan.id] : plan.price
    }));

    await PlanConfig.findOneAndUpdate(
      { key: 'default' },
      { $set: { plans: merged } },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Plan prices updated',
      plans: PlanConfig.withPerMeal(merged)
    });
  } catch (error) {
    console.error('Update plans error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to update plan prices' });
  }
};
