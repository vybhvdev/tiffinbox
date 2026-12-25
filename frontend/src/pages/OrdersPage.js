import React, { useState, useEffect } from 'react';
import { getMyOrders } from '../services/api';

const STATUS_CONFIG = {
  pending: { label: 'Pending', color: '#f59e0b', bg: '#fef3c7' },
  preparing: { label: 'Preparing', color: '#3b82f6', bg: '#dbeafe' },
  out_for_delivery: { label: 'Out for Delivery', color: '#8b5cf6', bg: '#ede9fe' },
  delivered: { label: 'Delivered', color: '#16a34a', bg: '#dcfce7' },
  skipped: { label: 'Skipped', color: '#6b7280', bg: '#f3f4f6' },
  paused: { label: 'Paused', color: '#dc2626', bg: '#fee2e2' }
};

const OTP_VISIBLE_STATUSES = ['pending', 'out_for_delivery'];

const formatOrderDate = (value) => {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value || '')
    : date.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
};

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMyOrders()
      .then(res => setOrders(res.data.orders || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {[1,2,3].map(i => <div key={i} className="shimmer" style={{ height: 90, borderRadius: 16 }} />)}
    </div>
  );

  // Customer-facing delivery OTP: only shown when the backend provides deliveryOtp
  // on an active (pending / out_for_delivery) order. Demo Mode orders have no OTP.
  const activeOtpOrder = orders.find(
    (o) => o.deliveryOtp && OTP_VISIBLE_STATUSES.includes(o.status)
  );

  return (
    <div className="animate-slide-up">
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 24, fontWeight: 900, color: '#1f2937' }}>Order History</h2>
        <p style={{ color: '#9ca3af', fontSize: 14, marginTop: 2 }}>Your past deliveries</p>
      </div>

      {activeOtpOrder && (
        <div style={{
          background: 'linear-gradient(135deg, #f97316, #ea580c)', color: 'white',
          borderRadius: 20, padding: 20, marginBottom: 16,
          boxShadow: '0 8px 24px rgba(249,115,22,0.3)'
        }}>
          <p style={{ fontSize: 13, fontWeight: 700, opacity: 0.9 }}>🔐 Your Delivery OTP</p>
          <p style={{ fontSize: 36, fontWeight: 900, letterSpacing: 8, marginTop: 4 }}>{activeOtpOrder.deliveryOtp}</p>
          <p style={{ fontSize: 12, opacity: 0.9, marginTop: 4, lineHeight: 1.5 }}>
            Share this 4-digit OTP with the delivery partner when your tiffin arrives
            {activeOtpOrder.deliveryTime ? ` (ETA: ${activeOtpOrder.deliveryTime})` : ''}.
          </p>
        </div>
      )}

      {orders.length === 0 ? (
        <div style={{
          background: 'white', borderRadius: 20, padding: '48px 24px',
          textAlign: 'center', boxShadow: '0 4px 12px rgba(0,0,0,0.05)'
        }}>
          <div style={{ fontSize: 56, marginBottom: 12 }}>📋</div>
          <p style={{ fontWeight: 700, color: '#6b7280', fontSize: 16 }}>No orders yet</p>
          <p style={{ color: '#9ca3af', fontSize: 14, marginTop: 4 }}>Subscribe to a plan to start receiving meals</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {orders.map(order => {
            const s = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending;
            const showOtp = order.deliveryOtp && OTP_VISIBLE_STATUSES.includes(order.status);
            return (
              <div key={order._id} style={{
                background: 'white', borderRadius: 18, padding: '16px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.06)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <p style={{ fontWeight: 700, color: '#1f2937', fontSize: 15 }}>
                      {formatOrderDate(order.date)}
                    </p>
                    {order.menuSnapshot?.mainDish && (
                      <p style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>{order.menuSnapshot.mainDish}</p>
                    )}
                    {order.deliveryTime && (
                      <p style={{ fontSize: 12, color: '#9ca3af', marginTop: 2 }}>🕐 {order.deliveryTime}</p>
                    )}
                  </div>
                  <span style={{
                    padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700,
                    background: s.bg, color: s.color
                  }}>{s.label}</span>
                </div>

                {showOtp && (
                  <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    marginTop: 10, padding: '8px 12px', borderRadius: 12,
                    background: '#fff7ed', border: '1px solid #fed7aa'
                  }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#9a3412' }}>Delivery OTP</span>
                    <span style={{ fontSize: 16, fontWeight: 900, letterSpacing: 2, color: '#ea580c' }}>{order.deliveryOtp}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
