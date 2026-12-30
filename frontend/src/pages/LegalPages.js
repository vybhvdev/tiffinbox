import React from 'react';
import { Link } from 'react-router-dom';
import usePlans from '../hooks/usePlans';
import { DEFAULT_PLANS, formatINR } from '../utils/plans';

// Mirrors the legal/pricing pages on vivahkundali (jyotix) — same operator
// details, adapted for TiffinBox meal subscriptions.
export const LEGAL_ENTITY_NAME = 'Jyotix';
export const BRAND_NAME = 'TiffinBox';
export const SITE_URL = 'https://tiffinbox-five.vercel.app';
export const SUPPORT_EMAIL = 'relyntstudio@gmail.com';
export const BUSINESS_LOCATION = 'Uttar Pradesh, India';
export const SUPPORT_HOURS = 'Mon–Sat, 10:00 AM – 6:00 PM IST (Replies within 24–48 hrs)';
export const LEGAL_LAST_UPDATED = '21 December 2026';

// Hardcoded fallback prices; live prices come from GET /api/plans (usePlans hook).
export const PLANS = DEFAULT_PLANS.map(({ id, name, meals, price, perMeal }) => ({ id, name, meals, price, perMeal }));

const pageStyle = {
  minHeight: '100vh', background: 'linear-gradient(135deg, #fef7f0 0%, #fef3c7 50%, #fff7ed 100%)',
  padding: '32px 16px 64px'
};
const shellStyle = { maxWidth: 760, margin: '0 auto' };
const cardStyle = {
  background: 'white', borderRadius: 24, padding: '28px 24px',
  boxShadow: '0 20px 60px rgba(0,0,0,0.08)', display: 'flex', flexDirection: 'column', gap: 28
};
const h1Style = { fontSize: 32, fontWeight: 900, color: '#1f2937', letterSpacing: -0.5, margin: '8px 0 0' };
const h2Style = { fontSize: 19, fontWeight: 800, color: '#1f2937', marginBottom: 8 };
const pStyle = { fontSize: 14, color: '#4b5563', lineHeight: 1.7, marginBottom: 8 };
const smallStyle = { fontSize: 11, fontWeight: 700, letterSpacing: 1.5, color: '#9ca3af', textTransform: 'uppercase' };
const aStyle = { color: '#ea580c', fontWeight: 700, textDecoration: 'none' };
const ulStyle = { paddingLeft: 20, fontSize: 14, color: '#4b5563', lineHeight: 1.7, marginBottom: 8 };
const liStyle = { marginBottom: 4 };

export function LegalShell({ title, subtitle, children }) {
  return (
    <div style={pageStyle}>
      <div style={shellStyle}>
        <Link to="/login" style={{ ...aStyle, fontSize: 14 }}>← Back to TiffinBox</Link>
        <p style={{ ...smallStyle, marginTop: 20 }}>{BRAND_NAME} · {LEGAL_ENTITY_NAME}</p>
        <h1 style={h1Style}>{title}</h1>
        <p style={{ ...pStyle, marginTop: 10 }}>{subtitle}</p>
        <p style={{ ...smallStyle, marginBottom: 20 }}>Last updated: {LEGAL_LAST_UPDATED}</p>
        <div style={cardStyle}>{children}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 20, justifyContent: 'center' }}>
          {[
            ['/pricing', 'Pricing'], ['/terms', 'Terms & Conditions'], ['/privacy', 'Privacy Policy'],
            ['/refund', 'Refund & Cancellation'], ['/contact', 'Contact Us']
          ].map(([to, label]) => (
            <Link key={to} to={to} style={{ ...aStyle, fontSize: 13 }}>{label}</Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section>
      <h2 style={h2Style}>{title}</h2>
      {children}
    </section>
  );
}

function List({ items }) {
  return (
    <ul style={ulStyle}>
      {items.map((item, i) => <li key={i} style={liStyle}>{item}</li>)}
    </ul>
  );
}

function MailLink() {
  return <a href={`mailto:${SUPPORT_EMAIL}`} style={aStyle}>{SUPPORT_EMAIL}</a>;
}

function ContactCard() {
  return (
    <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 16, padding: 16 }}>
      <p style={pStyle}>
        <strong style={{ color: '#1f2937' }}>{LEGAL_ENTITY_NAME}</strong> ({BRAND_NAME} brand)<br />
        {BUSINESS_LOCATION}<br />
        Email: <MailLink /><br />
        Support hours: {SUPPORT_HOURS}
      </p>
    </div>
  );
}

export function PricingPage() {
  const plans = usePlans();
  return (
    <LegalShell
      title="Pricing"
      subtitle="Simple, transparent pricing for homestyle tiffin subscriptions. You pay once per plan — meals are credited instantly after payment, with no auto-renewal and no hidden charges."
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
        {plans.map((plan) => (
          <div key={plan.id} style={{
            border: '2px solid #fed7aa', borderRadius: 20, padding: 20, background: '#fff7ed'
          }}>
            <h3 style={{ fontSize: 18, fontWeight: 800, color: '#1f2937', marginBottom: 4 }}>{plan.name}</h3>
            <p style={{ fontSize: 30, fontWeight: 900, color: '#f97316' }}>{formatINR(plan.price)}</p>
            <p style={pStyle}>{plan.meals} meals · ₹{plan.perMeal}/meal</p>
            <List items={['Free delivery', 'Skip anytime', 'Pause option', 'Daily homestyle menu']} />
          </div>
        ))}
      </div>

      <Section title="What you pay">
        <List items={[
          <>
            {plans.map((plan, index) => (
              <React.Fragment key={plan.id}>
                {index > 0 ? (index === plans.length - 1 ? ' and ' : ', ') : ''}
                <strong>{plan.name}</strong> ({plan.meals} meals) costs <strong>{formatINR(plan.price)}</strong>
              </React.Fragment>
            ))} — inclusive of applicable taxes.
          </>,
          <>There is <strong>no subscription auto-renewal or recurring charge</strong>. Each plan is a one-time prepaid bundle of meals.</>,
          <>Payments are collected securely through <strong>Razorpay</strong> via UPI, credit/debit cards and netbanking. We never receive or store your full card or UPI credentials.</>,
          <>Your meals are credited to your account immediately after payment is verified. Track remaining meals, today's menu and order history in the app.</>
        ]} />
        <div style={{ background: '#dcfce7', border: '1px solid #bbf7d0', borderRadius: 16, padding: 16 }}>
          <p style={{ ...pStyle, color: '#166534', marginBottom: 0 }}>
            Need help with a payment or refund? Read our{' '}
            <Link to="/refund" style={aStyle}>Refund &amp; Cancellation Policy</Link>{' '}(link below) or email <MailLink />.
          </p>
        </div>
      </Section>

      <Section title="Brand & operator details">
        <p style={pStyle}>
          {BRAND_NAME} is a homestyle meal (tiffin) subscription service operated under the name{' '}
          <strong style={{ color: '#1f2937' }}>{LEGAL_ENTITY_NAME}</strong> at {SITE_URL}.
        </p>
        <p style={pStyle}>
          By purchasing a plan you agree to our{' '}
          <Link to="/terms" style={aStyle}>Terms &amp; Conditions</Link>,{' '}
          <Link to="/privacy" style={aStyle}>Privacy Policy</Link> and{' '}
          <Link to="/refund" style={aStyle}>Refund &amp; Cancellation Policy</Link>.
        </p>
        <p style={{ marginTop: 16 }}>
          <Link to="/login" style={{
            display: 'inline-block', padding: '12px 20px', borderRadius: 12,
            background: 'linear-gradient(135deg, #f97316, #ea580c)', color: 'white',
            fontWeight: 800, fontSize: 14, textDecoration: 'none'
          }}>Log in &amp; Subscribe</Link>
        </p>
      </Section>
    </LegalShell>
  );
}

export function TermsPage() {
  const plans = usePlans();
  return (
    <LegalShell
      title="Terms & Conditions"
      subtitle={`These Terms govern your use of ${BRAND_NAME}, our homestyle tiffin subscription service. Please read them carefully.`}
    >
      <Section title="1. About Us and Acceptance">
        <p style={pStyle}>
          These Terms are a legal agreement between you and <strong style={{ color: '#1f2937' }}>{LEGAL_ENTITY_NAME}</strong> ('we'),
          operating <strong style={{ color: '#1f2937' }}>{BRAND_NAME}</strong> at <span>{SITE_URL}</span> (the 'Website' or 'Service').
          By creating an account or purchasing a plan, you agree to these Terms, our{' '}
          <Link to="/privacy" style={aStyle}>Privacy Policy</Link> and{' '}
          <Link to="/refund" style={aStyle}>Refund &amp; Cancellation Policy</Link>. If you do not agree, please do not use the Service.
        </p>
      </Section>

      <Section title="2. The Service">
        <p style={pStyle}>{BRAND_NAME} provides:</p>
        <List items={[
          'Daily homestyle tiffin menus (main course, side dish, bread and extras) with delivery status tracking.',
          `Meal subscription plans: ${plans.map((plan) => `${plan.name} (${plan.meals} meals, ${formatINR(plan.price)})`).join('; ')}.`,
          'One-tap pause/resume of a day\'s delivery, order history and remaining-meals tracking in your account.',
          'An interactive user demo with sample data that does not require payment.'
        ]} />
      </Section>

      <Section title="3. Eligibility and Accounts">
        <List items={[
          'You must be at least 18 years old, or use the Service with a parent/legal guardian\'s consent.',
          'Accounts are created with your name, a 10-digit phone number and a password. Provide accurate details and keep your credentials secure; you are responsible for activity under your account.',
          'Contact us immediately if you believe your account was used without permission.'
        ]} />
      </Section>

      <Section title="4. Pricing, Payments and Plan Activation">
        <List items={[
          'Plan prices are shown on the Pricing page and in the app before payment, inclusive of applicable taxes.',
          'There is no auto-renewal or recurring charge. Each plan is a one-time prepaid bundle of meals.',
          'Payments are processed by Razorpay. By completing a payment you authorise us and Razorpay to charge the displayed amount via your selected payment method.',
          'After payment is verified, the plan\'s meals are credited to your account instantly. No separate activation step is needed.',
          'Failed, duplicate or incorrect payments are handled under our Refund & Cancellation Policy.'
        ]} />
      </Section>

      <Section title="5. Acceptable Use">
        <p style={pStyle}>You agree not to:</p>
        <List items={[
          'Use another person\'s account or provide false registration or delivery details;',
          'Attempt to bypass payment, manipulate meal credits, or misuse pause/skip features;',
          'Interfere with the Website, probe or scan for vulnerabilities, or disrupt the Service;',
          'Use the Service for any unlawful purpose.'
        ]} />
      </Section>

      <Section title="6. Deliveries, Pausing and Skipping">
        <List items={[
          'Deliveries follow the daily menu published in the app. Menus may change by day.',
          'You may pause or skip a day\'s delivery from the app before that day\'s cut-off; skipped meals remain credited to your balance per your plan rules shown in the app.',
          'Please ensure the delivery address on your profile is accurate and someone is available to receive the tiffin during delivery hours.'
        ]} />
      </Section>

      <Section title="7. Intellectual Property">
        <p style={pStyle}>
          The {BRAND_NAME} name, logo, menus content and app design belong to {LEGAL_ENTITY_NAME} or its licensors.
          You may not copy, resell or create derivative works from the Service without written permission.
        </p>
      </Section>

      <Section title="8. Disclaimers and Limitation of Liability">
        <List items={[
          'The Service is provided "as is" without warranties of any kind. We work to keep menus, counts and delivery status accurate but do not guarantee uninterrupted availability.',
          'Food allergen information may not cover every ingredient. If you have allergies or medical dietary needs, please contact us before subscribing and mention them clearly.',
          'To the maximum extent permitted by law, our liability for any claim arising from the Service is limited to the amount you paid for the affected plan.'
        ]} />
      </Section>

      <Section title="9. Changes and Termination">
        <p style={pStyle}>
          We may update these Terms or plan prices with notice in the app or on this page; the version posted here applies to new purchases.
          We may suspend accounts that violate these Terms. Unused prepaid meals on a terminated-for-cause account are handled under the Refund Policy.
        </p>
      </Section>

      <Section title="10. Governing Law">
        <p style={pStyle}>
          These Terms are governed by the laws of India, and courts in Uttar Pradesh, India have jurisdiction over disputes,
          subject to applicable consumer-protection rights.
        </p>
      </Section>

      <Section title="11. Contact Us">
        <ContactCard />
      </Section>
    </LegalShell>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell
      title="Privacy Policy"
      subtitle={`How ${BRAND_NAME} collects, uses and protects your information when you use our tiffin subscription service.`}
    >
      <Section title="1. Who We Are">
        <p style={pStyle}>
          {BRAND_NAME} (at {SITE_URL}) is operated under the name{' '}
          <strong style={{ color: '#1f2937' }}>{LEGAL_ENTITY_NAME}</strong>, based in {BUSINESS_LOCATION}.
          Questions about this policy: <MailLink />.
        </p>
      </Section>

      <Section title="2. Information We Collect">
        <List items={[
          'Account details you provide: full name, 10-digit phone number, password (stored hashed), and delivery address on your profile.',
          'Subscription & order data: plan purchased, meals credited/remaining, paused dates, order history and delivery status.',
          'Payment references: Razorpay order ID, payment ID and plan/amount for reconciliation. We do NOT receive or store your full card, UPI or bank credentials — payments are handled directly by Razorpay.',
          'Technical data: device/browser information needed to run the app, and local storage on your device (auth token and, in demo mode, sample data).',
          'Communications: emails or messages you send us for support, refunds or feedback.'
        ]} />
      </Section>

      <Section title="3. How We Use Information">
        <List items={[
          'To create and secure your account, activate plans and credit meals after payment.',
          'To deliver tiffins to your address, manage pausing/skipping and show your remaining balance.',
          'To process payments and refunds through Razorpay and prevent fraud or misuse.',
          'To respond to support requests and improve menus and the app.'
        ]} />
      </Section>

      <Section title="4. How We Share Information">
        <List items={[
          'Razorpay: payment identifiers needed to process payments, verify signatures and issue refunds.',
          'Delivery operations: your name, phone number and address are used to deliver your tiffin.',
          'Service providers (hosting/database) that process data on our behalf under their own security terms.',
          'Legal requirements: when required by law, regulation or a valid legal request.',
          'We do not sell your personal information.'
        ]} />
      </Section>

      <Section title="5. Data Retention">
        <p style={pStyle}>
          We keep account, subscription and payment-reference records while your account is active and as needed for
          accounting, fraud prevention and legal obligations. You may ask us to delete your account and associated
          personal data by emailing <MailLink />; records we must retain by law may be kept in restricted form.
        </p>
      </Section>

      <Section title="6. Security">
        <List items={[
          'Passwords are stored hashed (bcrypt) and access uses signed tokens.',
          'Payment verification uses HMAC-SHA256 signature checks server-side before any plan is activated.',
          'No online system is perfectly secure; please keep your password private and tell us about suspected misuse.'
        ]} />
      </Section>

      <Section title="7. Your Choices and Rights">
        <List items={[
          'View and edit your name and delivery address anytime from your profile.',
          'Request a copy, correction or deletion of your personal data by emailing us — we usually respond within 24–48 hours.',
          'Opt out of non-essential communications by contacting us; account and payment emails may still be sent where necessary.'
        ]} />
      </Section>

      <Section title="8. Children">
        <p style={pStyle}>
          The Service is intended for adults (18+) or minors with a parent/guardian. We may delete accounts/data we
          learn were provided by a child without appropriate consent on request.
        </p>
      </Section>

      <Section title="9. Changes to This Policy">
        <p style={pStyle}>
          We may update this Privacy Policy on this page with a new "Last updated" date. Material changes will be
          highlighted in the app where practical.
        </p>
      </Section>

      <Section title="10. Contact Us">
        <ContactCard />
      </Section>
    </LegalShell>
  );
}

export function RefundPage() {
  const plans = usePlans();
  const priceList = plans.map((p) => formatINR(p.price)).join(' / ');
  const planSummary = plans.map((p) => `${p.name} (${p.meals} meals)`).join(', ');
  return (
    <LegalShell
      title="Refund & Cancellation Policy"
      subtitle={`How cancellations, refunds and payment issues are handled for ${BRAND_NAME} meal subscription plans (${priceList}) paid via Razorpay.`}
    >
      <Section title="1. Plans Are Prepaid Meal Bundles">
        <p style={pStyle}>
          {BRAND_NAME} plans are one-time prepaid bundles ({planSummary}). There is no auto-renewal or recurring charge,
          and nothing physical is shipped — meals are credited to your account after payment verification and used as daily tiffins are delivered.
        </p>
      </Section>

      <Section title="2. Cancellation Before Payment">
        <List items={[
          'You can cancel any time before paying by closing the Razorpay checkout window. If payment is not completed, you are not charged and no plan is activated.'
        ]} />
      </Section>

      <Section title="3. Full Refund — When You Are Eligible">
        <p style={pStyle}>We provide a full refund of the amount paid if:</p>
        <List items={[
          'Money was deducted but payment was not verified and no meals were credited to your account;',
          'You were charged twice for the same plan or were charged for a plan you did not purchase;',
          'You paid successfully but the plan/meals were not credited due to a technical error on our side and we cannot fix it within 3 business days;',
          'You paid and no meals from that plan have been delivered or otherwise used, and you request cancellation within 7 days of payment.'
        ]} />
        <p style={pStyle}>Refund requests must be made within <strong>7 days</strong> of the payment date.</p>
      </Section>

      <Section title="4. Partial Refund / Deductions">
        <List items={[
          'If some meals from the plan were already delivered, any approved refund is calculated on the unused balance of that plan (price less the value of meals delivered/used) and may be issued as a refund or account credit as agreed with you.',
          'Skipping or pausing a delivery does not by itself trigger a refund — skipped meals stay in your balance per plan rules; use pause/skip instead of cancelling.'
        ]} />
      </Section>

      <Section title="5. When Refunds Are Not Available">
        <List items={[
          'Meals from the plan have been substantially delivered/used and the 7-day window has passed;',
          'You changed your mind after meals were delivered;',
          'The issue was caused by an incorrect address/phone provided by you, or by non-availability at the delivery address — contact us and we will try to redeliver or adjust, but a refund may not apply;',
          'Dissatisfaction with taste or menu preferences alone (we will still try to help with menu/pause options).'
        ]} />
      </Section>

      <Section title="6. How to Request a Refund">
        <p style={pStyle}>
          Email <MailLink /> within 7 days of payment with the subject "Refund Request – [Payment ID]" and include:
        </p>
        <List items={[
          'the name and registered phone number used for the purchase;',
          'the plan purchased, payment date and amount;',
          'the Razorpay Payment ID and Order ID from your confirmation;',
          'a brief description of the problem and, if possible, a screenshot.'
        ]} />
        <p style={pStyle}>Support hours: {SUPPORT_HOURS}. Please contact us before raising a dispute with your bank so we can resolve it quickly.</p>
      </Section>

      <Section title="7. Refund Processing">
        <p style={pStyle}>
          We review requests within 2–3 business days. Once approved, the refund is initiated to the original payment
          method through Razorpay, usually within 2–3 business days, and typically reflects in your account within
          5–7 business days depending on your bank/card issuer/UPI provider. Refunds go only to the original payment
          method and cannot be redirected to another account.
        </p>
      </Section>

      <Section title="8. Failed or Pending Payments">
        <p style={pStyle}>
          If a payment fails, the order is not completed and no plan is activated. Amounts debited in failed
          transactions are usually reversed automatically by your bank/UPI provider within 5–7 business days; we do
          not receive money for failed payments. If not reversed after 7 business days, contact us with payment
          details and we will help follow up with Razorpay.
        </p>
      </Section>

      <Section title="9. Chargebacks and Disputes">
        <p style={pStyle}>
          If you are unhappy with a charge, please contact us first at <MailLink />. In a chargeback/dispute we may
          share relevant order and payment details with Razorpay or your bank. Please keep your payment confirmation for your records.
        </p>
      </Section>

      <Section title="10. Contact Us">
        <ContactCard />
      </Section>
    </LegalShell>
  );
}

export function ContactPage() {
  return (
    <LegalShell
      title="Contact Us"
      subtitle={`Questions about payments, refunds, plans, deliveries or your account? Email is the fastest way to reach ${BRAND_NAME} support.`}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 16, padding: 16 }}>
          <p style={smallStyle}>✉️ Email Support</p>
          <p style={{ ...pStyle, marginTop: 8 }}>
            <MailLink /><br />
            For payments, refunds, plan activation, deliveries and privacy requests.
          </p>
          <a href={`mailto:${SUPPORT_EMAIL}?subject=Support%20Request%20-%20${BRAND_NAME}`} style={{
            display: 'inline-block', marginTop: 8, padding: '10px 16px', borderRadius: 12,
            background: 'linear-gradient(135deg, #f97316, #ea580c)', color: 'white',
            fontWeight: 800, fontSize: 13, textDecoration: 'none'
          }}>Email Us</a>
        </div>
        <div style={{ background: '#f9fafb', border: '1px solid #f3f4f6', borderRadius: 16, padding: 16 }}>
          <p style={smallStyle}>🕙 Support Hours</p>
          <p style={{ ...pStyle, marginTop: 8 }}>{SUPPORT_HOURS}</p>
          <p style={smallStyle}>📍 Location</p>
          <p style={{ ...pStyle, marginTop: 4 }}>{BUSINESS_LOCATION}</p>
        </div>
      </div>

      <Section title="For payment or refund requests, please include">
        <List items={[
          'Razorpay Payment ID and Order ID (from your payment confirmation)',
          'Plan purchased, payment date and amount',
          'Name and registered phone number on the account',
          'A short description of the issue, with a screenshot if possible'
        ]} />
        <p style={pStyle}>
          Refund requests must be sent within 7 days of payment. See our{' '}
          <Link to="/refund" style={aStyle}>Refund &amp; Cancellation Policy</Link>.
        </p>
      </Section>

      <Section title="Operator Details">
        <p style={pStyle}>
          {BRAND_NAME} is a homestyle tiffin subscription service operated under the name{' '}
          <strong style={{ color: '#1f2937' }}>{LEGAL_ENTITY_NAME}</strong>, {BUSINESS_LOCATION}, at {SITE_URL}.
        </p>
        <ContactCard />
      </Section>
    </LegalShell>
  );
}
