import React, { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { STUDY_LEVELS } from '../data/translations.js';
import Icon from '../components/Icon.jsx';
import '../styles/onboarding.css';

import { apiFetch } from '../api/client.js';
import CheckoutPanel from '../components/CheckoutPanel.jsx';
import { COUPONS, PLAN_PRICES } from '../utils/billing.js';
const PLAN_FEATURES = [
  { label: 'All study tools', premium: 'check', max: 'check' },
  { label: 'Unlimited uploads, all file types', premium: 'check', max: 'check' },
  { label: 'Tutor Me & Guided AI sessions', premium: 'check', max: 'check' },
  { label: 'Classic explainer videos', premium: 'Standard', max: 'More' },
  { label: 'Animated explainer videos', premium: 'dash', max: 'check' },
  { label: 'NCLEX, Med & verified question banks', premium: 'dash', max: 'check' },
  { label: 'Live lecture AI enhancement & voices', premium: 'check', max: 'check' }
];

// Prices and coupons shown here; the server computes the amount actually charged.
export const ONTRACK_PRICING_DT = PLAN_PRICES;

const VALID_COUPONS = COUPONS;

const TESTIMONIALS = [
  {
    initials: 'NM',
    name: 'Nathan M.',
    meta: 'KINESIOLOGY · MED SCHOOL PREP',
    quote: "I recently graduated and made the Dean's List. That's pretty far from almost losing my scholarship.",
    color: 'lilac'
  },
  {
    initials: 'AR',
    name: 'Akshay R.',
    meta: 'COMPUTER SCIENCE · MEDTECH',
    quote: "OnTrack's live lectures and flashcards kept all my engineering & algorithms courses structured every week.",
    color: 'green'
  },
  {
    initials: 'SB',
    name: 'Serenity B.',
    meta: 'NURSING & HEALTH · MSH',
    quote: 'My exam averages jumped from 76% to 94% once I switched to guided quizzes and active recall.',
    color: 'peach'
  }
];

function formatDtPrice(basePrice, discount = 0) {
  const val = basePrice * (1 - discount);
  return `${Number.isInteger(val) ? val : val.toFixed(2)} DT`;
}

export default function OnboardingPage() {
  const { user, refresh } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  // Step 1: What are you studying for? (+ personalizable track/speciality)
  // Step 2: Choose your OnTrack plan (Tunisian Dinar)
  const [step, setStep] = useState(1);
  const [studyLevel, setStudyLevel] = useState(user?.studyLevel || '');
  const [customLevel, setCustomLevel] = useState('');
  const [specialty, setSpecialty] = useState(user?.specialty || '');
  const [billing, setBilling] = useState('yearly');
  const [couponOpen, setCouponOpen] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponFeedback, setCouponFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [checkoutPlan, setCheckoutPlan] = useState('');
  const [paid, setPaid] = useState(false);

  // Sign-in is guarded by <ProtectedRoute> in App.jsx; admins have no onboarding.
  if (user.role === 'admin') return <Navigate to="/admin" replace />;

  const nextPath = params.get('next') || '/app';
  const discount = appliedCoupon ? VALID_COUPONS[appliedCoupon] || 0 : 0;
  const currentRates = ONTRACK_PRICING_DT[billing];

  const resolvedStudyLevel =
    studyLevel === 'Other' && customLevel.trim() ? customLevel.trim() : studyLevel || customLevel.trim() || 'College';

  const handleSaveStudyTrack = async levelId => {
    const finalLevel =
      levelId === 'Other' && customLevel.trim()
        ? customLevel.trim()
        : levelId || customLevel.trim() || studyLevel || 'College';
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch('/api/users/me', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studyLevel: finalLevel, specialty: specialty.trim() })
      });
      if (!response.ok) throw new Error('Could not save your study profile.');
      await refresh();
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const completeOnboarding = async () => {
    await apiFetch('/api/users/me', {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studyLevel: resolvedStudyLevel,
        specialty: specialty.trim(),
        onboardingCompleted: true
      })
    });
    await refresh();
    navigate(nextPath, { replace: true });
  };

  const handleSkipPlan = async () => {
    setBusy(true);
    try {
      await completeOnboarding();
    } catch {
      navigate(nextPath, { replace: true });
    } finally {
      setBusy(false);
    }
  };

  // Opens the checkout; onboarding finishes once the payment succeeds and the checkout is closed.
  const handleChoosePlan = plan => {
    setError('');
    setCheckoutPlan(plan);
  };

  const closeCheckout = async () => {
    setCheckoutPlan('');
    if (!paid) return;
    setBusy(true);
    try {
      await completeOnboarding();
    } catch (err) {
      setError(err.message || 'Could not finish onboarding.');
      setBusy(false);
    }
  };

  const applyCoupon = e => {
    e.preventDefault();
    const norm = couponCode.trim().toUpperCase();
    if (VALID_COUPONS[norm]) {
      setAppliedCoupon(norm);
      setCouponFeedback(`${Math.round(VALID_COUPONS[norm] * 100)}% discount applied (${norm}).`);
    } else {
      setAppliedCoupon(null);
      setCouponFeedback('Try ONTRACK20, SMU25, or STUDENT50.');
    }
  };

  if (step === 1) {
    return (
      <main className="onb-page onb-level-page">
        <div className="onb-level-wrap">
          <h1>What are you studying for?</h1>
          <p className="onb-subtitle">
            This helps Sparky &amp; OnTrack tailor explanations, AI notes, and quizzes to your academic level &amp;
            speciality.
          </p>

          <div className="onb-level-list">
            {STUDY_LEVELS.map(level => {
              const selected = studyLevel === level.id;
              return (
                <button
                  key={level.id}
                  type="button"
                  className={`onb-level-card ${selected ? 'is-selected' : ''}`}
                  onClick={() => setStudyLevel(level.id)}
                >
                  <span className={`onb-level-icon tone-${level.tone}`}>
                    <Icon name={level.icon} size={18} />
                  </span>
                  <span className="onb-level-copy">
                    <strong>{level.label}</strong>
                    <small>{level.desc}</small>
                  </span>
                  {selected && <span className="onb-level-check">✓</span>}
                </button>
              );
            })}
          </div>

          {studyLevel === 'Other' && (
            <div className="onb-specialty-box">
              <label htmlFor="onb-custom-level">Specify your custom study track</label>
              <input
                id="onb-custom-level"
                type="text"
                maxLength={80}
                value={customLevel}
                onChange={e => setCustomLevel(e.target.value)}
                placeholder="e.g. Preparatory Engineering (Prepa), Pharmacy, Law Bar…"
              />
            </div>
          )}

          <div className="onb-specialty-box">
            <label htmlFor="onb-specialty">Your speciality, major, or target exam (personalizable)</label>
            <input
              id="onb-specialty"
              type="text"
              maxLength={140}
              value={specialty}
              onChange={e => setSpecialty(e.target.value)}
              placeholder="e.g. Software Engineering, Corporate Finance, Cardiology, Bac Math…"
            />
          </div>

          {error && <p className="auth-error">{error}</p>}

          <div className="onb-actions-row">
            <button
              type="button"
              className="onb-primary-btn"
              disabled={busy}
              onClick={() => handleSaveStudyTrack(studyLevel)}
            >
              {busy ? 'Saving…' : 'Continue'} →
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="onb-plan-split">
      <section className="onb-plan-left">
        <button type="button" className="onb-back-pill" onClick={() => setStep(1)}>
          ← Back
        </button>

        <div className="onb-showcase">
          <h2>
            Your <em>All-In-One</em> Study Platform
          </h2>
          <p className="onb-grade-note">
            <em>92% of students</em> improved their grades with <img src="/assets/ontrack/mascot-mark.svg" alt="" />{' '}
            <b>OnTrack</b>
          </p>

          <div className="onb-float-mosaic" aria-hidden="true">
            <span className="mosaic-tile tone-yellow">
              <Icon name="fileText" size={28} />
            </span>
            <span className="mosaic-tile tone-aqua">
              <Icon name="quizCircle" size={32} />
            </span>
            <span className="mosaic-tile tone-green is-main">
              <Icon name="cards" size={36} />
            </span>
            <span className="mosaic-tile tone-lilac is-main">
              <Icon name="chat" size={38} />
            </span>
            <span className="mosaic-tile tone-yellow is-main">
              <Icon name="microphone" size={36} />
            </span>
            <span className="mosaic-tile tone-lilac">
              <Icon name="videoFrame" size={32} />
            </span>
          </div>

          <div className="onb-highlights-row">
            <span>
              <Icon name="edit" size={14} /> Note-taking <em>you would expect</em>
            </span>
            <span>
              <Icon name="sparkles" size={14} /> Personalized <em>AI Tutoring</em>
            </span>
            <span>
              <Icon name="gamepad" size={14} /> Interactive <em>ways to learn</em>
            </span>
          </div>
        </div>

        <div className="onb-testimonials-strip">
          {TESTIMONIALS.map(item => (
            <article className={`onb-quote-card tone-${item.color}`} key={item.name}>
              <p>{item.quote}</p>
              <footer>
                <span className="onb-avatar">{item.initials}</span>
                <div>
                  <strong>{item.name}</strong>
                  <small>{item.meta}</small>
                </div>
              </footer>
            </article>
          ))}
        </div>
      </section>

      <section className="onb-plan-right">
        <div className="onb-skip-row">
          <button type="button" className="onb-skip-link" disabled={busy} onClick={handleSkipPlan}>
            Skip
          </button>
        </div>

        <div className="onb-plan-card-inner">
          <h1>Choose your OnTrack plan</h1>

          <div className="onb-billing-switch" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={billing === 'yearly'}
              className={billing === 'yearly' ? 'is-active' : ''}
              onClick={() => setBilling('yearly')}
            >
              <span className="onb-save-pill">Save up to 58%</span>
              <span>Yearly</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={billing === 'monthly'}
              className={billing === 'monthly' ? 'is-active' : ''}
              onClick={() => setBilling('monthly')}
            >
              <span>Monthly</span>
            </button>
          </div>

          <div className="onb-compare-wrap">
            <table className="onb-compare-table">
              <thead>
                <tr>
                  <th>Compare plans</th>
                  <th>Premium</th>
                  <th className="is-max-col">Max</th>
                </tr>
              </thead>
              <tbody>
                {PLAN_FEATURES.map(row => (
                  <tr key={row.label}>
                    <td>{row.label}</td>
                    <td>{row.premium === 'check' ? '✓' : row.premium === 'dash' ? '—' : row.premium}</td>
                    <td className="is-max-col">{row.max === 'check' ? '✓' : row.max === 'dash' ? '—' : row.max}</td>
                  </tr>
                ))}
                <tr className="onb-cost-row">
                  <td>
                    <strong>Your cost</strong>
                    <small>{billing === 'yearly' ? 'Billed yearly' : 'Billed monthly'}</small>
                  </td>
                  <td className="onb-price">
                    {formatDtPrice(currentRates.premium, discount)}
                    <small>/mo</small>
                  </td>
                  <td className="onb-price is-max-col">
                    {formatDtPrice(currentRates.max, discount)}
                    <small>/mo</small>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {error && <p className="auth-error">{error}</p>}

          <div className="onb-cta-stack">
            <button
              type="button"
              className="onb-cta-primary"
              disabled={busy}
              onClick={() => handleChoosePlan('premium')}
            >
              Continue with Premium {billing === 'yearly' ? 'Yearly' : 'Monthly'}
            </button>
            <button type="button" className="onb-cta-secondary" disabled={busy} onClick={() => handleChoosePlan('max')}>
              Continue with Max {billing === 'yearly' ? 'Yearly' : 'Monthly'}
            </button>
          </div>

          {!couponOpen ? (
            <button type="button" className="onb-coupon-link" onClick={() => setCouponOpen(true)}>
              Have a coupon or referral code?
            </button>
          ) : (
            <form className="onb-coupon-form" onSubmit={applyCoupon}>
              <input
                value={couponCode}
                onChange={e => setCouponCode(e.target.value)}
                placeholder="Enter coupon (e.g. ONTRACK20, SMU25)"
              />
              <button type="submit">Apply</button>
            </form>
          )}
          {couponFeedback && <p className="onb-coupon-feedback">{couponFeedback}</p>}
          <p className="onb-secure-note">Tunisian Dinar (DT) billing · Secure checkout · Cancel anytime</p>
          {user?.trial?.active && (
            <p className="onb-secure-note">Skip to keep exploring: your free 15-minute Max trial is already running.</p>
          )}
        </div>
      </section>
      {checkoutPlan && (
        <div
          className="upgrade-modal-backdrop"
          role="presentation"
          onClick={event => {
            if (event.target === event.currentTarget && !paid) closeCheckout();
          }}
        >
          <div
            className="upgrade-modal checkout-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="upgrade-modal-title"
          >
            <div className="upgrade-modal-right">
              <CheckoutPanel
                plan={checkoutPlan}
                billingCycle={billing}
                coupon={appliedCoupon || ''}
                onBack={paid ? undefined : closeCheckout}
                onClose={closeCheckout}
                onPaid={() => setPaid(true)}
                showReceiptLink={false}
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
