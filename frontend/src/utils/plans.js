// Hardcoded fallback plan prices. The backend PlanConfig (GET /api/plans) is the
// single source of truth; these defaults are used for Demo Mode and offline/errors.
export const DEFAULT_PLANS = [
  { id: '20meals', name: '20 Meals', meals: 20, price: 1999, perMeal: 100, popular: false },
  { id: '40meals', name: '40 Meals', meals: 40, price: 3499, perMeal: 87, popular: true },
  { id: 'monthly', name: 'Monthly', meals: 60, price: 4999, perMeal: 83, popular: false }
];

// Plan ids, names, meal counts and the "popular" badge stay fixed; only prices are dynamic.
export const mergePlans = (remotePlans) => {
  const list = Array.isArray(remotePlans) ? remotePlans : [];
  return DEFAULT_PLANS.map((fallback) => {
    const remote = list.find((p) => p && p.id === fallback.id);
    const remotePrice = remote ? Number(remote.price) : NaN;
    const price = Number.isFinite(remotePrice) && remotePrice > 0 ? remotePrice : fallback.price;
    return { ...fallback, price, perMeal: Math.round(price / fallback.meals) };
  });
};

export const formatINR = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;
