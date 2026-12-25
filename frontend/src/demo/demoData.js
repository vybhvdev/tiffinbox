/**
 * Client-side sample data and local persistence for TiffinBox User Demo Mode.
 * Admin endpoints intentionally never use demo data.
 */
import {
  getISTDate,
  toISODate,
  isPausedOnDate,
  isPastPauseCutoff,
  normalizePausedDates,
  removePausedDate,
  PAUSE_CUTOFF_LABEL
} from '../utils/istDate';

export const createInitialDemoUser = () => ({
  _id: 'demo-user-001',
  name: 'Aarav Sharma',
  phone: '9876543210',
  address: 'Flat 302, Green Park Residency, Sector 18',
  mealsLeft: 28,
  subscription: '40meals',
  pausedDates: []
});

export const getDemoTodayMenu = () => ({
  date: getISTDate(),
  mainDish: 'Paneer Butter Masala',
  sideDish: 'Dal Tadka',
  bread: 'Butter Roti (4 pcs)',
  extras: 'Jeera Rice, Green Salad, Pickle',
  deliveryTime: '12:00 PM - 2:00 PM',
  isAvailable: true
});

const daysAgoIso = (daysAgo) => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString();
};

export const getDemoOrders = () => [
  {
    _id: 'demo-order-1',
    date: daysAgoIso(0),
    status: 'out_for_delivery',
    deliveryTime: '12:00 PM - 2:00 PM',
    menuSnapshot: { mainDish: 'Paneer Butter Masala & Dal Tadka' }
  },
  {
    _id: 'demo-order-2',
    date: daysAgoIso(1),
    status: 'delivered',
    deliveryTime: '12:30 PM',
    menuSnapshot: { mainDish: 'Dal Makhani & Jeera Rice' }
  },
  {
    _id: 'demo-order-3',
    date: daysAgoIso(2),
    status: 'delivered',
    deliveryTime: '12:45 PM',
    menuSnapshot: { mainDish: 'Chole Masala & Bhature' }
  },
  {
    _id: 'demo-order-4',
    date: daysAgoIso(3),
    status: 'skipped',
    deliveryTime: '12:00 PM - 2:00 PM',
    menuSnapshot: { mainDish: 'Rajma Chawal & Raita' }
  },
  {
    _id: 'demo-order-5',
    date: daysAgoIso(4),
    status: 'delivered',
    deliveryTime: '1:05 PM',
    menuSnapshot: { mainDish: 'Aloo Gobhi & Tawa Roti' }
  }
];

export const isDemoUserSession = () =>
  localStorage.getItem('isDemo') === 'true' && localStorage.getItem('isAdmin') !== 'true';

export const getStoredDemoUser = () => {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : createInitialDemoUser();
  } catch {
    return createInitialDemoUser();
  }
};

export const saveStoredDemoUser = (user) => {
  localStorage.setItem('user', JSON.stringify(user));
  return user;
};

export const toggleDemoPauseDate = (date) => {
  const user = getStoredDemoUser();
  const today = getISTDate();
  const target = toISODate(date) || today;
  const pausedDates = normalizePausedDates(user.pausedDates || []);

  // Mirror the backend rule: today's delivery can only be paused/resumed before 09:30 AM IST.
  if (target === today && isPastPauseCutoff()) {
    return {
      success: false,
      message: `Today's delivery cut-off (${PAUSE_CUTOFF_LABEL}) has passed. You can no longer pause or resume today's delivery.`,
      isPaused: isPausedOnDate(pausedDates, today),
      pausedDates
    };
  }

  const isCurrentlyPaused = isPausedOnDate(pausedDates, target);
  const nextPausedDates = isCurrentlyPaused
    ? removePausedDate(pausedDates, target)
    : [...pausedDates, target];

  saveStoredDemoUser({ ...user, pausedDates: nextPausedDates });
  return {
    success: true,
    message: isCurrentlyPaused ? 'Delivery resumed' : 'Delivery paused',
    isPaused: !isCurrentlyPaused,
    pausedDates: nextPausedDates
  };
};

export const updateDemoUserProfile = ({ name, address }) => {
  const user = getStoredDemoUser();
  const updated = saveStoredDemoUser({
    ...user,
    name: typeof name === 'string' && name.trim() ? name.trim() : user.name,
    address: typeof address === 'string' ? address.trim() : user.address
  });
  return { success: true, user: updated };
};
