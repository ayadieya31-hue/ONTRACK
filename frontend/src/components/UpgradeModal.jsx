import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import CheckoutPanel from './CheckoutPanel.jsx';
import { COUPONS, PLAN_PRICES, formatCountdown, formatDate, useCountdown } from '../utils/billing.js';
import { isTrialActive } from '../utils/plans.js';
import './upgrade-modal.css';

const PLAN_FEATURES = [
  { label: 'All study tools', premium: 'check', max: 'check' },
  { label: 'Unlimited uploads, all file types', premium: 'check', max: 'check' },
  { label: 'Guided AI Tutor sessions', premium: 'check', max: 'check' },
  { label: 'Classic explainer videos', premium: 'Standard', max: 'More' },
  { label: 'Animated explainer videos', premium: 'dash', max: 'check' },
  { label: 'NCLEX and FNP question banks', premium: 'dash', max: 'check' },
  { label: 'Screen sharing and camera modes', premium: 'dash', max: 'check' },
  { label: 'Better sounding voices', premium: 'dash', max: 'check' }
];

const PRICING = {
  yearly: { ...PLAN_PRICES.yearly, label: 'Billed yearly (DT)' },
  monthly: { ...PLAN_PRICES.monthly, label: 'Billed monthly (DT)' }
};

const VALID_COUPONS = COUPONS;

function formatPrice(basePrice, discount) {
  const value = basePrice * (1 - discount);
  return Number.isInteger(value) ? `${value} DT/month` : `${value.toFixed(2)} DT/month`;
}

export default function UpgradeModal({ open, onClose, reason = '' }) {
  const { user, cancelPlan, resumePlan } = useAuth();
  const [checkoutPlan, setCheckoutPlan] = useState('');
  const [billing, setBilling] = useState('yearly');
  const [showCouponInput, setShowCouponInput] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponFeedback, setCouponFeedback] = useState('');
  const [busyPlan, setBusyPlan] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setSuccessMsg('');
    setCheckoutPlan('');
    if (user?.billingCycle === 'monthly' || user?.billingCycle === 'yearly') {
      setBilling(user.billingCycle);
    }
  }, [open, user?.billingCycle]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = event => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const trialActive = isTrialActive(user);
  const trialSecondsLeft = useCountdown(trialActive ? user.trial.endsAt : null);

  if (!open || user?.role === 'admin') return null;

  const currentPlan = user?.plan || 'free';
  const currentCycle = user?.billingCycle || 'yearly';
  const discount = appliedCoupon ? VALID_COUPONS[appliedCoupon] || 0 : 0;
  const priceSet = PRICING[billing];

  const handleApplyCoupon = event => {
    event.preventDefault();
    const normalized = couponCode.trim().toUpperCase();
    if (!normalized) {
      setCouponFeedback('Enter a promo or referral code first.');
      return;
    }
    if (VALID_COUPONS[normalized]) {
      setAppliedCoupon(normalized);
      setCouponFeedback(`${Math.round(VALID_COUPONS[normalized] * 100)}% discount applied (${normalized}).`);
    } else {
      setAppliedCoupon(null);
      setCouponFeedback('Invalid code. Try ONTRACK20 or STUDENT50.');
    }
  };

  const handleSelectPlan = plan => {
    setError('');
    setSuccessMsg('');
    setCheckoutPlan(plan);
  };

  const subscription = user?.subscription || {};
  const handleDowngrade = async () => {
    setBusyPlan('free');
    setError('');
    setSuccessMsg('');
    try {
      const result = subscription.cancelAtPeriodEnd ? await resumePlan() : await cancelPlan();
      setSuccessMsg(result.message || 'Your plan was updated.');
    } catch (err) {
      setError(err.message || 'Could not change your plan right now.');
    } finally {
      setBusyPlan('');
    }
  };

  const isCurrentPremium = currentPlan === 'premium' && currentCycle === billing;
  const isCurrentMax = currentPlan === 'max' && currentCycle === billing;

  return (
    <div
      className="upgrade-modal-backdrop"
      role="presentation"
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="upgrade-modal" role="dialog" aria-modal="true" aria-labelledby="upgrade-modal-title">
        <div className="upgrade-modal-left">
          <div className="upgrade-illustration-card">
            <img src="/assets/ontrack/upgrade-plan.svg" alt="Student studying on OnTrack with Sparky" />
          </div>
          <blockquote className="upgrade-testimonial-card">
            <p>
              “I knew OnTrack was fantastic for me when I could remember information without having to put a pen on
              paper at all.”
            </p>
            <footer>
              <div className="upgrade-testimonial-avatar" aria-hidden="true">
                NA
              </div>
              <div>
                <strong>Nana Agyakoma</strong>
                <span>Nursing at Emory University</span>
              </div>
            </footer>
          </blockquote>
        </div>

        {checkoutPlan ? (
          <div className="upgrade-modal-right">
            <CheckoutPanel
              plan={checkoutPlan}
              billingCycle={billing}
              coupon={appliedCoupon || ''}
              onBack={() => setCheckoutPlan('')}
              onClose={onClose}
            />
          </div>
        ) : (
          <div className="upgrade-modal-right">
            <div className="upgrade-modal-head">
              <h2 id="upgrade-modal-title">Choose your OnTrack plan</h2>
              <button type="button" className="upgrade-close-btn" onClick={onClose} aria-label="Close plan modal">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            {trialActive && trialSecondsLeft > 0 && (
              <p className="upgrade-reason-banner" role="note">
                Your free Max trial ends in {formatCountdown(trialSecondsLeft)}. Pick a plan to keep every feature.
              </p>
            )}
            {!trialActive && user?.trial?.expired && !reason && currentPlan === 'free' && (
              <p className="upgrade-reason-banner" role="note">
                Your 15-minute free trial has ended. Premium and Max features are locked until you choose a plan.
              </p>
            )}
            {subscription.cancelAtPeriodEnd && subscription.currentPeriodEnd && (
              <p className="upgrade-reason-banner" role="note">
                Your plan is canceled and ends on {formatDate(subscription.currentPeriodEnd)}.
              </p>
            )}
            {reason && <p className="upgrade-reason-banner">{reason}</p>}
            {error && <p className="upgrade-error-banner">{error}</p>}
            {successMsg && <p className="upgrade-success-banner">{successMsg}</p>}

            <div className="upgrade-billing-switch" role="tablist" aria-label="Billing interval">
              <button
                type="button"
                role="tab"
                aria-selected={billing === 'yearly'}
                className={billing === 'yearly' ? 'is-active' : ''}
                onClick={() => setBilling('yearly')}
              >
                <span className="upgrade-save-pill">Save up to 58%</span>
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

            <div className="upgrade-compare-table-wrap">
              <table className="upgrade-compare-table">
                <thead>
                  <tr>
                    <th>Compare plans</th>
                    <th>Premium</th>
                    <th className="is-max-col">Max</th>
                  </tr>
                </thead>
                <tbody>
                  {PLAN_FEATURES.map(item => (
                    <tr key={item.label}>
                      <td>{item.label}</td>
                      <td>
                        {item.premium === 'check' ? (
                          <span className="upgrade-cell-check" aria-label="Included">
                            ✓
                          </span>
                        ) : item.premium === 'dash' ? (
                          <span className="upgrade-cell-dash" aria-label="Not included">
                            —
                          </span>
                        ) : (
                          item.premium
                        )}
                      </td>
                      <td className="is-max-col">
                        {item.max === 'check' ? (
                          <span className="upgrade-cell-check" aria-label="Included">
                            ✓
                          </span>
                        ) : item.max === 'dash' ? (
                          <span className="upgrade-cell-dash" aria-label="Not included">
                            —
                          </span>
                        ) : (
                          item.max
                        )}
                      </td>
                    </tr>
                  ))}
                  <tr className="upgrade-cost-row">
                    <td>
                      <strong>Your cost</strong>
                      <small>{priceSet.label}</small>
                    </td>
                    <td className="upgrade-price-cell">{formatPrice(priceSet.premium, discount)}</td>
                    <td className="upgrade-price-cell is-max-col">{formatPrice(priceSet.max, discount)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="upgrade-cta-stack">
              <button
                type="button"
                className="upgrade-btn-primary"
                disabled={Boolean(busyPlan)}
                onClick={() => handleSelectPlan('premium')}
              >
                {isCurrentPremium
                  ? `Renew Premium ${billing === 'yearly' ? 'Yearly' : 'Monthly'}`
                  : `Continue with Premium ${billing === 'yearly' ? 'Yearly' : 'Monthly'}`}
              </button>

              <button
                type="button"
                className="upgrade-btn-secondary"
                disabled={Boolean(busyPlan)}
                onClick={() => handleSelectPlan('max')}
              >
                {isCurrentMax
                  ? `Renew Max ${billing === 'yearly' ? 'Yearly' : 'Monthly'}`
                  : `Continue with Max ${billing === 'yearly' ? 'Yearly' : 'Monthly'}`}
              </button>
            </div>

            {!showCouponInput ? (
              <div className="upgrade-coupon-toggle-row">
                <button type="button" className="upgrade-coupon-link" onClick={() => setShowCouponInput(true)}>
                  Have a coupon or referral code?
                </button>
              </div>
            ) : (
              <form className="upgrade-coupon-form" onSubmit={handleApplyCoupon}>
                <input
                  type="text"
                  placeholder="Enter coupon or referral code"
                  value={couponCode}
                  onChange={event => setCouponCode(event.target.value)}
                  aria-label="Coupon or referral code"
                />
                <button type="submit">Apply</button>
              </form>
            )}
            {couponFeedback && (
              <p className={`upgrade-coupon-feedback ${appliedCoupon ? 'is-valid' : ''}`}>{couponFeedback}</p>
            )}

            <p className="upgrade-secure-note">
              Tunisian Dinar (DT) billing · Secure checkout · Cancel anytime
              {currentPlan !== 'free' && (
                <>
                  {' · '}
                  <button
                    type="button"
                    className="upgrade-downgrade-link"
                    disabled={Boolean(busyPlan)}
                    onClick={handleDowngrade}
                  >
                    {busyPlan === 'free' ? 'Updating…' : subscription.cancelAtPeriodEnd ? 'Resume plan' : 'Cancel plan'}
                  </button>
                </>
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
