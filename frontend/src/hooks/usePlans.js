import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getPlans } from '../services/api';
import { DEFAULT_PLANS, mergePlans } from '../utils/plans';

// Loads plan prices from the backend (single source of truth) with a hardcoded
// fallback for Demo Mode / offline so pricing UI never breaks or logs demo users out.
export default function usePlans() {
  const { isDemo } = useAuth();
  const [plans, setPlans] = useState(DEFAULT_PLANS);

  useEffect(() => {
    let cancelled = false;
    if (isDemo) {
      setPlans(DEFAULT_PLANS);
      return () => { cancelled = true; };
    }
    getPlans()
      .then((res) => {
        if (!cancelled) setPlans(mergePlans(res.data?.plans));
      })
      .catch(() => {
        if (!cancelled) setPlans(DEFAULT_PLANS);
      });
    return () => { cancelled = true; };
  }, [isDemo]);

  return plans;
}
