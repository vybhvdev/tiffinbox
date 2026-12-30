const mongoose = require('mongoose');

// Fixed plan identities: ids are constants. Names, meal counts and prices are
// editable through PUT /api/plans.
const DEFAULT_PLANS = [
  { id: '20meals', name: '20 Meals', meals: 20, price: 1999 },
  { id: '40meals', name: '40 Meals', meals: 40, price: 3499 },
  { id: 'monthly', name: 'Monthly', meals: 60, price: 4999 }
];

const PLAN_IDS = DEFAULT_PLANS.map((p) => p.id);

const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const isValidCutoff = (value) => typeof value === 'string' && HHMM_RE.test(value);

const DEFAULT_SETTINGS = {
  pauseCutoff: '09:30',
  businessName: 'TiffinBox',
  supportPhone: '',
  defaultDeliveryTime: '12:00 PM - 2:00 PM'
};

const planEntrySchema = new mongoose.Schema({
  id: { type: String, required: true, enum: PLAN_IDS },
  name: { type: String, required: true, trim: true, maxlength: 40 },
  meals: { type: Number, required: true, min: 1, max: 365 },
  price: { type: Number, required: true, min: 1, max: 1000000 }
}, { _id: false });

const settingsSchema = new mongoose.Schema({
  pauseCutoff: { type: String, default: DEFAULT_SETTINGS.pauseCutoff, match: HHMM_RE },
  businessName: { type: String, default: DEFAULT_SETTINGS.businessName, trim: true, maxlength: 60 },
  supportPhone: { type: String, default: DEFAULT_SETTINGS.supportPhone, trim: true, maxlength: 25 },
  defaultDeliveryTime: { type: String, default: DEFAULT_SETTINGS.defaultDeliveryTime, trim: true, maxlength: 60 }
}, { _id: false });

// Single settings document (key: 'default') holding editable plan details and operator settings.
const planConfigSchema = new mongoose.Schema({
  key: { type: String, default: 'default', unique: true },
  plans: { type: [planEntrySchema], default: () => DEFAULT_PLANS.map((p) => ({ ...p })) },
  settings: { type: settingsSchema, default: () => ({ ...DEFAULT_SETTINGS }) }
}, { timestamps: true });

const PlanConfig = mongoose.model('PlanConfig', planConfigSchema);

const defaultPlans = () => DEFAULT_PLANS.map((p) => ({ ...p }));
const defaultSettings = () => ({ ...DEFAULT_SETTINGS });

// Always returns all fixed plan ids in canonical order, using stored name/meals/price
// values where valid and the hardcoded defaults otherwise (unseeded / partial doc).
const resolvePlans = (storedPlans) => DEFAULT_PLANS.map((fixed) => {
  const stored = Array.isArray(storedPlans) ? storedPlans.find((p) => p && p.id === fixed.id) : null;
  const rawName = stored && typeof stored.name === 'string' ? stored.name.trim() : '';
  const name = rawName ? rawName.slice(0, 40) : fixed.name;
  const storedMeals = stored ? Number(stored.meals) : NaN;
  const meals = Number.isInteger(storedMeals) && storedMeals >= 1 && storedMeals <= 365
    ? storedMeals
    : fixed.meals;
  const storedPrice = stored ? Number(stored.price) : NaN;
  const price = Number.isInteger(storedPrice) && storedPrice >= 1 && storedPrice <= 1000000
    ? storedPrice
    : fixed.price;
  return { id: fixed.id, name, meals, price };
});

const resolveSettings = (storedSettings) => {
  const stored = storedSettings && typeof storedSettings === 'object' ? storedSettings : {};
  const businessName = typeof stored.businessName === 'string' ? stored.businessName.trim() : '';
  const supportPhone = typeof stored.supportPhone === 'string' ? stored.supportPhone.trim() : '';
  const defaultDeliveryTime = typeof stored.defaultDeliveryTime === 'string' ? stored.defaultDeliveryTime.trim() : '';
  return {
    pauseCutoff: isValidCutoff(stored.pauseCutoff) ? stored.pauseCutoff : DEFAULT_SETTINGS.pauseCutoff,
    businessName: businessName ? businessName.slice(0, 60) : DEFAULT_SETTINGS.businessName,
    supportPhone: supportPhone.slice(0, 25),
    defaultDeliveryTime: defaultDeliveryTime ? defaultDeliveryTime.slice(0, 60) : DEFAULT_SETTINGS.defaultDeliveryTime
  };
};

const withPerMeal = (plans) => plans.map((p) => ({ ...p, perMeal: Math.round(p.price / p.meals) }));

// Reads the single settings doc, lazily seeding it on first use.
const readConfig = async () => {
  let doc = await PlanConfig.findOne({ key: 'default' }).lean();
  if (!doc) {
    try {
      doc = await PlanConfig.findOneAndUpdate(
        { key: 'default' },
        { $setOnInsert: { key: 'default', plans: defaultPlans(), settings: defaultSettings() } },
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
  return doc;
};

// Returns { plans, settings } with fallback defaults if the doc is unseeded or read fails.
PlanConfig.getConfig = async () => {
  try {
    const doc = await readConfig();
    return { plans: resolvePlans(doc?.plans), settings: resolveSettings(doc?.settings) };
  } catch (err) {
    console.error('PlanConfig read failed, using fallback defaults:', err.message);
    return { plans: defaultPlans(), settings: defaultSettings() };
  }
};

PlanConfig.getPlans = async () => (await PlanConfig.getConfig()).plans;
PlanConfig.getSettings = async () => (await PlanConfig.getConfig()).settings;

// Shape used by payment/subscription controllers: { [planId]: { name, meals, price } }.
PlanConfig.getPlansMap = async () => {
  const plans = await PlanConfig.getPlans();
  return plans.reduce((acc, p) => {
    acc[p.id] = { name: p.name, meals: p.meals, price: p.price };
    return acc;
  }, {});
};

PlanConfig.resolvePlans = resolvePlans;
PlanConfig.resolveSettings = resolveSettings;
PlanConfig.withPerMeal = withPerMeal;
PlanConfig.defaultPlans = defaultPlans;
PlanConfig.defaultSettings = defaultSettings;
PlanConfig.isValidCutoff = isValidCutoff;
PlanConfig.DEFAULT_PLANS = DEFAULT_PLANS;
PlanConfig.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
PlanConfig.PLAN_IDS = PLAN_IDS;

module.exports = PlanConfig;
