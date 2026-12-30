import axios from 'axios';
import {
  isDemoUserSession,
  getStoredDemoUser,
  getDemoTodayMenu,
  getDemoOrders,
  toggleDemoPauseDate,
  updateDemoUserProfile
} from '../demo/demoData';
import { DEFAULT_PLANS, DEFAULT_SETTINGS } from '../utils/plans';

const demoResponse = (data) => Promise.resolve({ data });

// Production API base. Vercel preview deployments don't always inherit the
// REACT_APP_API_URL env var, so fall back to the live backend on Vercel hosts
// instead of calling relative '/api' on the preview domain (which has no backend).
const PRODUCTION_API_URL = 'https://tiffinbox-backend-sfpy.onrender.com/api';
const isVercelHost = typeof window !== 'undefined' && /\.vercel\.app$/i.test(window.location.hostname);
const configuredApiUrl = process.env.REACT_APP_API_URL;
const API_BASE_URL = isVercelHost
  ? (configuredApiUrl && /^https?:\/\//i.test(configuredApiUrl) ? configuredApiUrl : PRODUCTION_API_URL)
  : (configuredApiUrl || '/api');

const API = axios.create({
  baseURL: API_BASE_URL
});

// Attach token to every request
API.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Render's free tier sleeps after ~15 min of inactivity, and the first request
// while it wakes up can fail with a proxy 502/503/504 (usually without CORS
// headers, which browsers surface as a network error). Retry safe requests and
// auth attempts with backoff so a cold start doesn't look like "Server is offline".
const COLD_START_STATUSES = [502, 503, 504];
const COLD_START_RETRY_DELAYS = [4000, 7000, 10000, 15000, 20000];

const isRetryableRequest = (err) => {
  const status = err.response?.status;
  if (err.response && !COLD_START_STATUSES.includes(status)) return false;

  const config = err.config || {};
  const method = (config.method || 'get').toLowerCase();
  if (method === 'get' || method === 'head') return true;

  const url = config.url || '';
  return url.includes('/auth/login') || url.includes('/auth/admin-login') || url.includes('/auth/register');
};

// Handle cold-start retries and 401 globally
API.interceptors.response.use(
  res => res,
  err => {
    const config = err.config;
    if (config && isRetryableRequest(err)) {
      const retryCount = config.__coldStartRetry || 0;
      if (retryCount < COLD_START_RETRY_DELAYS.length) {
        config.__coldStartRetry = retryCount + 1;
        const delay = COLD_START_RETRY_DELAYS[retryCount];
        return new Promise((resolve, reject) => {
          setTimeout(() => {
            API(config).then(resolve, reject);
          }, delay);
        });
      }
    }

    const requestUrl = config?.url || '';
    const isAuthAttempt =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/admin-login') ||
      requestUrl.includes('/auth/register');

    if (err.response?.status === 401 && !isAuthAttempt) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('isAdmin');
      localStorage.removeItem('isDemo');
      window.location.href = '/';
    }
    return Promise.reject(err);
  }
);

// Fire-and-forget ping so a sleeping backend starts waking up as soon as the
// login screen opens (useful on Render's free tier).
export const warmUpServer = () => API.get('/health').catch(() => {});

// Auth
export const register = (data) => API.post('/auth/register', data);
export const login = (data) => API.post('/auth/login', data);
export const adminLogin = (data) => API.post('/auth/admin-login', data);
export const getMe = () =>
  isDemoUserSession()
    ? demoResponse({ success: true, user: getStoredDemoUser() })
    : API.get('/auth/me');

// Menu
export const getTodayMenu = () =>
  isDemoUserSession()
    ? demoResponse({ success: true, menu: getDemoTodayMenu() })
    : API.get('/menu/today');

// Subscriptions
export const getMySubscription = () =>
  isDemoUserSession()
    ? demoResponse({
        success: true,
        subscription: { plan: '40meals', planName: '40 Meals', totalMeals: 40, mealsLeft: getStoredDemoUser().mealsLeft, status: 'active' }
      })
    : API.get('/subscriptions/my');

export const pauseDate = (date) =>
  isDemoUserSession()
    ? demoResponse(toggleDemoPauseDate(date))
    : API.post('/subscriptions/pause', { date });

// Plans & pricing — public endpoint, single source of truth is backend PlanConfig.
// Demo Mode uses the hardcoded fallback and never calls the API (so it can't 401/logout).
export const getPlans = () =>
  isDemoUserSession()
    ? demoResponse({ success: true, plans: DEFAULT_PLANS, settings: DEFAULT_SETTINGS, demo: true })
    : API.get('/plans');

export const updatePlans = (plans) => API.put('/plans', { plans });
export const updateOperatorSettings = (settings) => API.put('/plans', { settings });

// Payments (Razorpay) — real accounts only, never call in demo mode
// (the demo token would 401 and the interceptor would log the demo user out).
export const createPaymentOrder = (plan) => API.post('/payments/create-order', { plan });
export const verifyPayment = (data) => API.post('/payments/verify', data);
export const reconcilePayment = (razorpay_order_id) =>
  API.post('/payments/reconcile', razorpay_order_id ? { razorpay_order_id } : {});
export const getMyPayments = () => API.get('/payments/my');

// Orders
export const getMyOrders = () =>
  isDemoUserSession()
    ? demoResponse({ success: true, orders: getDemoOrders() })
    : API.get('/orders/my');
export const generateTodayOrders = () => API.post('/orders/generate-today');
export const verifyOrderOtp = (id, otp) => API.post(`/orders/${id}/verify-otp`, { otp });

// User
export const updateProfile = (data) =>
  isDemoUserSession()
    ? demoResponse(updateDemoUserProfile(data))
    : API.put('/users/profile', data);

// Admin
export const getAdminDashboard = () => API.get('/admin/dashboard');
export const getAllUsers = () => API.get('/users');
export const getAllMenus = () => API.get('/menu');
export const createOrUpdateMenu = (data) => API.post('/menu', data);
export const deleteMenu = (id) => API.delete(`/menu/${id}`);
export const getAllSubscriptions = () => API.get('/subscriptions');
export const adminActivateSubscription = (userId, plan) => API.post('/subscriptions/admin-activate', { userId, plan });
export const adminUpdateSubscription = (id, data) => API.put(`/subscriptions/${id}`, data);
export const getAllOrders = () => API.get('/orders');
export const updateOrderStatus = (id, status) => API.put(`/orders/${id}`, { status });
export const adminUpdateUser = (id, data) => API.put(`/users/${id}`, data);
export const resetUserPassword = (id, password) => API.put(`/users/${id}/reset-password`, { password });

export default API;
