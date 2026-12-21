import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { createPaymentOrder, verifyPayment, reconcilePayment } from '../services/api';

const PLANS = [
  { id: '20meals', name: '20 Meals', meals: 20, price: 1999, perMeal: 100, popular: false },
  { id: '40meals', name: '40 Meals', meals: 40, price: 3499, perMeal: 87, popular: true },
  { id: 'monthly', name: 'Monthly', meals: 60, price: 4999, perMeal: 83, popular: false }
];

const FEATURES = ['Free delivery', 'Skip anytime', 'Pause option'];

function loadCheckoutScript() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function PlansPage() {
  const { user, isDemo, updateUser } = useAuth();
  const currentPlan = user?.subscription;
  // { planId, status: 'creating'|'verifying'|'paid'|'cancelled'|'error', message }
  const [payState, setPayState] = useState(null);

  // If Razorpay captured a payment but the checkout success callback never
  // reached us (UPI app-switch, closed tab, app reload), the backend can
  // reconcile server-to-server and activate the plan. Check on mount and
  // whenever the tab regains focus.
  const checkReconcile = useCallback(async () => {
    if (isDemo) return;
    try {
      const res = await reconcilePayment();
      if (res.data?.activated && res.data.planData) {
        updateUser({ subscription: res.data.plan, mealsLeft: res.data.planData.meals });
        setPayState((prev) => prev?.status === 'paid' ? prev : {
          planId: res.data.plan, status: 'paid',
          message: 'Payment successful — your plan is now active!'
        });
      }
    } catch {
      // Silent: reconciliation is a background safety net, not user input.
    }
  }, [isDemo, updateUser]);

  useEffect(() => {
    checkReconcile();
    window.addEventListener('focus', checkReconcile);
    return () => window.removeEventListener('focus', checkReconcile);
  }, [checkReconcile]);

  const handlePay = async (plan) => {
    if (isDemo) {
      setPayState({ planId: plan.id, status: 'error', message: 'Demo mode — log in with a real account to pay.' });
      return;
    }
    setPayState({ planId: plan.id, status: 'creating' });
    try {
      const sdkReady = await loadCheckoutScript();
      if (!sdkReady || !window.Razorpay) {
        setPayState({ planId: plan.id, status: 'error', message: 'Unable to load Razorpay Checkout script. Please try again.' });
        return;
      }

      const orderRes = await createPaymentOrder(plan.id);
      const orderData = orderRes.data;
      const key = orderData.key || process.env.REACT_APP_RAZORPAY_KEY_ID;
      if (!orderData.success || !orderData.order?.id || !key) {
        setPayState({ planId: plan.id, status: 'error', message: orderData.message || 'Failed to create payment order.' });
        return;
      }
      const order = orderData.order;

      const rzp = new window.Razorpay({
        key,
        amount: order.amount,
        currency: order.currency,
        name: 'TiffinBox',
        description: `${plan.name} Subscription`,
        order_id: order.id,
        prefill: { name: user?.name || '', contact: user?.phone || '' },
        theme: { color: '#f97316' },
        handler: async (response) => {
          setPayState({ planId: plan.id, status: 'verifying' });
          try {
            const verifyRes = await verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            });
            if (!verifyRes.data.success) {
              setPayState({ planId: plan.id, status: 'error', message: verifyRes.data.message || 'Payment signature verification failed.' });
              return;
            }
            updateUser({ subscription: plan.id, mealsLeft: plan.meals });
            setPayState({ planId: plan.id, status: 'paid', message: 'Payment successful — your plan is now active!' });
          } catch (err) {
            // Surface the backend's actual message, and fall back to
            // server-side reconciliation in case verify was interrupted.
            try {
              const rec = await reconcilePayment(response.razorpay_order_id);
              if (rec.data?.activated && rec.data.planData) {
                updateUser({ subscription: rec.data.plan, mealsLeft: rec.data.planData.meals });
                setPayState({ planId: plan.id, status: 'paid', message: 'Payment successful — your plan is now active!' });
                return;
              }
            } catch { /* fall through to the error message below */ }
            setPayState({
              planId: plan.id, status: 'error',
              message: err.response?.data?.message || 'Network error while verifying payment.'
            });
          }
        },
        modal: {
          ondismiss: () => {
            setPayState((prev) =>
              prev?.status === 'creating'
                ? { planId: plan.id, status: 'cancelled', message: 'Payment cancelled. You can retry whenever you are ready.' }
                : prev
            );
          }
        }
      });

      rzp.on('payment.failed', (response) => {
        setPayState({
          planId: plan.id,
          status: 'error',
          message: response?.error?.description || 'Payment failed in Razorpay Checkout. Please try again.'
        });
      });

      rzp.open();
    } catch (err) {
      setPayState({
        planId: plan.id,
        status: 'error',
        message: err.response?.data?.message || 'Something went wrong starting Razorpay Checkout.'
      });
    }
  };

  return (
    <div className="animate-slide-up">
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <h2 style={{ fontSize: 26, fontWeight: 900, color: '#1f2937' }}>Choose Your Plan</h2>
        <p style={{ color: '#9ca3af', marginTop: 4, fontWeight: 600 }}>Fresh homemade meals delivered daily</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {PLANS.map(plan => {
          const isActive = currentPlan === plan.id;
          const busy = payState?.planId === plan.id && (payState.status === 'creating' || payState.status === 'verifying');
          const showMsg = payState?.planId === plan.id && payState.message;
          return (
            <div key={plan.id} style={{
              background: 'white', borderRadius: 20, padding: 20, position: 'relative',
              border: isActive ? '2.5px solid #16a34a' : plan.popular ? '2.5px solid #f97316' : '2px solid #f3f4f6',
              boxShadow: plan.popular ? '0 8px 32px rgba(249,115,22,0.15)' : '0 4px 12px rgba(0,0,0,0.05)'
            }}>
              {isActive && (
                <div style={{
                  position: 'absolute', top: -1, right: 16,
                  background: 'linear-gradient(135deg, #16a34a, #15803d)',
                  color: 'white', fontSize: 10, fontWeight: 900,
                  padding: '4px 12px', borderRadius: '0 0 10px 10px', letterSpacing: 1
                }}>✓ ACTIVE</div>
              )}
              {plan.popular && !isActive && (
                <div style={{
                  position: 'absolute', top: -1, right: 16,
                  background: 'linear-gradient(135deg, #f97316, #ea580c)',
                  color: 'white', fontSize: 10, fontWeight: 900,
                  padding: '4px 12px', borderRadius: '0 0 10px 10px', letterSpacing: 1
                }}>POPULAR</div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                <div>
                  <h3 style={{ fontWeight: 800, fontSize: 20, color: '#1f2937' }}>{plan.name}</h3>
                  <p style={{ color: '#9ca3af', fontSize: 14, marginTop: 2 }}>{plan.meals} meals</p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <p style={{ fontSize: 26, fontWeight: 900, color: '#f97316' }}>₹{plan.price.toLocaleString()}</p>
                  <p style={{ fontSize: 13, color: '#9ca3af' }}>₹{plan.perMeal}/meal</p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
                {FEATURES.map(f => (
                  <span key={f} style={{ fontSize: 13, color: '#6b7280', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ color: '#f97316' }}>✓</span> {f}
                  </span>
                ))}
              </div>

              <div style={{
                padding: '12px 16px', borderRadius: 12,
                background: isActive ? '#dcfce7' : '#fff7ed',
                border: isActive ? '1px solid #bbf7d0' : '1px solid #fed7aa'
              }}>
                <p style={{
                  fontSize: 13, fontWeight: 700, textAlign: 'center',
                  color: isActive ? '#16a34a' : '#92400e'
                }}>
                  {isActive
                    ? `✓ Currently active — ${user?.mealsLeft} meals remaining`
                    : 'Pay online and your plan activates instantly'}
                </p>
              </div>

              {!isActive && (
                <button
                  onClick={() => handlePay(plan)}
                  disabled={busy}
                  style={{
                    width: '100%', marginTop: 12, padding: '13px 16px', borderRadius: 12, border: 'none',
                    background: 'linear-gradient(135deg, #f97316, #ea580c)', color: 'white',
                    fontSize: 15, fontWeight: 800, cursor: busy ? 'not-allowed' : 'pointer',
                    opacity: busy ? 0.6 : 1
                  }}
                >
                  {busy
                    ? (payState.status === 'verifying' ? 'Verifying payment…' : 'Starting checkout…')
                    : `Pay ₹${plan.price.toLocaleString()} with Razorpay`}
                </button>
              )}

              {showMsg && (
                <p style={{
                  marginTop: 10, fontSize: 13, fontWeight: 600, textAlign: 'center', lineHeight: 1.5,
                  color: payState.status === 'paid' ? '#16a34a' : payState.status === 'cancelled' ? '#92400e' : '#dc2626'
                }}>
                  {payState.message}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div style={{
        marginTop: 20, padding: '16px', borderRadius: 16,
        background: 'white', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', textAlign: 'center'
      }}>
        <p style={{ fontSize: 14, fontWeight: 700, color: '#1f2937', marginBottom: 4 }}>
          🔒 Secure Payments by Razorpay
        </p>
        <p style={{ fontSize: 13, color: '#9ca3af', lineHeight: 1.6 }}>
          UPI, cards &amp; netbanking accepted. Your plan activates instantly after payment verification.
          Need help? Contact us on WhatsApp or call to place your order.
        </p>
        <p style={{ fontSize: 12, marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
          {[['/pricing', 'Pricing'], ['/terms', 'Terms'], ['/privacy', 'Privacy'], ['/refund', 'Refund Policy'], ['/contact', 'Contact']].map(([to, label]) => (
            <a key={to} href={to} style={{ color: '#ea580c', fontWeight: 700, textDecoration: 'none' }}>{label}</a>
          ))}
        </p>
      </div>
    </div>
  );
}
