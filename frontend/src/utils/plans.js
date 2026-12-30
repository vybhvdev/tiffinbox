// Hardcoded fallback plan data. The backend PlanConfig (GET /api/plans) is the
// single source of truth; these defaults are used for Demo Mode and offline/errors.
export const DEFAULT_PLANS = [
  { id: '20meals', name: '20 Meals', meals: 20, price: 1999, perMeal: 100, popular: false },
  { id: '40meals', name: '40 Meals', meals: 40, price: 3499, perMeal: 87, popular: true },
  { id: 'monthly', name: 'Monthly', meals: 60, price: 4999, perMeal: 83, popular: false }
];

export const DEFAULT_SETTINGS = {
  pauseCutoff: '09:30',
  businessName: 'TiffinBox',
  supportPhone: '',
  defaultDeliveryTime: '12:00 PM - 2:00 PM'
};

// Plan ids and the "popular" badge stay fixed; name, meals and price are dynamic.
export const mergePlans = (remotePlans) => {
  const list = Array.isArray(remotePlans) ? remotePlans : [];
  return DEFAULT_PLANS.map((fallback) => {
    const remote = list.find((p) => p && p.id === fallback.id);
    const remoteName = remote && typeof remote.name === 'string' ? remote.name.trim() : '';
    const name = remoteName ? remoteName.slice(0, 40) : fallback.name;
    const remoteMeals = remote ? Number(remote.meals) : NaN;
    const meals = Number.isInteger(remoteMeals) && remoteMeals >= 1 && remoteMeals <= 365
      ? remoteMeals
      : fallback.meals;
    const remotePrice = remote ? Number(remote.price) : NaN;
    const price = Number.isFinite(remotePrice) && remotePrice > 0 ? remotePrice : fallback.price;
    return { ...fallback, name, meals, price, perMeal: Math.round(price / meals) };
  });
};

const CUTOFF_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export const mergeSettings = (remoteSettings) => {
  const remote = remoteSettings && typeof remoteSettings === 'object' ? remoteSettings : {};
  const pauseCutoff = typeof remote.pauseCutoff === 'string' && CUTOFF_RE.test(remote.pauseCutoff)
    ? remote.pauseCutoff
    : DEFAULT_SETTINGS.pauseCutoff;
  const businessName = typeof remote.businessName === 'string' && remote.businessName.trim()
    ? remote.businessName.trim().slice(0, 60)
    : DEFAULT_SETTINGS.businessName;
  const supportPhone = typeof remote.supportPhone === 'string'
    ? remote.supportPhone.trim().slice(0, 25)
    : DEFAULT_SETTINGS.supportPhone;
  const defaultDeliveryTime = typeof remote.defaultDeliveryTime === 'string' && remote.defaultDeliveryTime.trim()
    ? remote.defaultDeliveryTime.trim().slice(0, 60)
    : DEFAULT_SETTINGS.defaultDeliveryTime;
  return { pauseCutoff, businessName, supportPhone, defaultDeliveryTime };
};

export const formatINR = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;
