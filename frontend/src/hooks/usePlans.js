import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getPlans } from '../services/api';
import { DEFAULT_PLANS, DEFAULT_SETTINGS, mergePlans, mergeSettings } from '../utils/plans';

// Loads plan details + operator settings from the backend (single source of truth)
// with hardcoded fallbacks for Demo Mode / offline so UI never breaks or logs demo users out.
export function usePlansConfig() {
  const { isDemo } = useAuth();
  const [config, setConfig] = useState({ plans: DEFAULT_PLANS, settings: DEFAULT_SETTINGS });

  useEffect(() => {
    let cancelled = false;
    if (isDemo) {
      setConfig({ plans: DEFAULT_PLANS, settings: DEFAULT_SETTINGS });
      return () => { cancelled = true; };
    }
    getPlans()
      .then((res) => {
        if (!cancelled) {
          setConfig({
            plans: mergePlans(res.data?.plans),
            settings: mergeSettings(res.data?.settings)
          });
        }
      })
      .catch(() => {
        if (!cancelled) setConfig({ plans: DEFAULT_PLANS, settings: DEFAULT_SETTINGS });
      });
    return () => { cancelled = true; };
  }, [isDemo]);

  return config;
}

export default function usePlans() {
  return usePlansConfig().plans;
}
