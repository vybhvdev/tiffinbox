const mongoose = require('mongoose');

// Fixed plan identities: ids, names and meal counts are constants.
// Only prices are editable through PUT /api/plans.
const DEFAULT_PLANS = [
  { id: '20meals', name: '20 Meals', meals: 20, price: 1999 },
  { id: '40meals', name: '40 Meals', meals: 40, price: 3499 },
  { id: 'monthly', name: 'Monthly', meals: 60, price: 4999 }
];

const PLAN_IDS = DEFAULT_PLANS.map((p) => p.id);

const planEntrySchema = new mongoose.Schema({
  id: { type: String, required: true, enum: PLAN_IDS },
  name: { type: String, required: true },
  meals: { type: Number, required: true, min: 1 },
  price: { type: Number, required: true, min: 1 }
}, { _id: false });

// Single settings document (key: 'default') holding the editable plan prices.
const planConfigSchema = new mongoose.Schema({
  key: { type: String, default: 'default', unique: true },
  plans: { type: [planEntrySchema], default: () => DEFAULT_PLANS.map((p) => ({ ...p })) }
}, { timestamps: true });

const PlanConfig = mongoose.model('PlanConfig', planConfigSchema);

const defaultPlans = () => DEFAULT_PLANS.map((p) => ({ ...p }));

// Always returns all fixed plans in canonical order, using the stored price
// where valid and the hardcoded default otherwise (unseeded / partial doc).
const resolvePlans = (storedPlans) => DEFAULT_PLANS.map((fixed) => {
  const stored = Array.isArray(storedPlans) ? storedPlans.find((p) => p && p.id === fixed.id) : null;
  const storedPrice = stored ? Number(stored.price) : NaN;
  const price = Number.isFinite(storedPrice) && storedPrice > 0 ? storedPrice : fixed.price;
  return { ...fixed, price };
});

const withPerMeal = (plans) => plans.map((p) => ({ ...p, perMeal: Math.round(p.price / p.meals) }));

// Reads the single settings doc, lazily seeding it with default prices on first use.
// Falls back to hardcoded defaults if the doc is unseeded or the read fails.
PlanConfig.getPlans = async () => {
  try {
    let doc = await PlanConfig.findOne({ key: 'default' }).lean();
    if (!doc) {
      try {
        doc = await PlanConfig.findOneAndUpdate(
          { key: 'default' },
          { $setOnInsert: { key: 'default', plans: defaultPlans() } },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        ).lean();
      } catch (err) {
        if (err && err.code === 11000) {
          doc = await PlanConfig.findOne({ key: 'default' }).lean();
        } else {
          throw err;
        }
      }
    }
    return resolvePlans(doc?.plans);
  } catch (err) {
    console.error('PlanConfig read failed, using fallback defaults:', err.message);
    return defaultPlans();
  }
};

// Shape used by payment/subscription controllers: { [planId]: { name, meals, price } }.
PlanConfig.getPlansMap = async () => {
  const plans = await PlanConfig.getPlans();
  return plans.reduce((acc, p) => {
    acc[p.id] = { name: p.name, meals: p.meals, price: p.price };
    return acc;
  }, {});
};

PlanConfig.resolvePlans = resolvePlans;
PlanConfig.withPerMeal = withPerMeal;
PlanConfig.defaultPlans = defaultPlans;
PlanConfig.DEFAULT_PLANS = DEFAULT_PLANS;
PlanConfig.PLAN_IDS = PLAN_IDS;

module.exports = PlanConfig;
