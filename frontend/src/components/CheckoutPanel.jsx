import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  PLAN_NAMES,
  cardBrandLabel,
  detectBrand,
  formatCardNumber,
  formatDT,
  formatDate,
  formatExpiry
} from '../utils/billing.js';

/**
 * Checkout for one plan: order summary, card payment and confirmation with a receipt.
 * With Stripe configured on the server it hands off to Stripe Checkout (test mode);
 * otherwise it uses OnTrack's built-in test checkout, which accepts test cards only.
 */
export default function CheckoutPanel({
  plan,
  billingCycle,
  coupon = '',
  onBack,
  onClose,
  onPaid,
  showReceiptLink = true
}) {
  const { user, startCheckout, payCheckout } = useAuth();
  const [phase, setPhase] = useState('loading');
  const [checkout, setCheckout] = useState(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [form, setForm] = useState({ name: user?.name || '', cardNumber: '', expiry: '', cvc: '' });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    startCheckout({ plan, billingCycle, coupon })
      .then(data => {
        setCheckout(data);
        setPhase('form');
      })
      .catch(err => {
        setError(err.message || 'Could not start checkout.');
        setPhase('error');
      });
  }, [plan, billingCycle, coupon, startCheckout]);

  const quote = checkout?.quote;
  const digits = form.cardNumber.replace(/\D/g, '');
  const brand = detectBrand(digits);
  const planName = PLAN_NAMES[plan];
  const cycleLabel = billingCycle === 'yearly' ? '12 months' : '1 month';

  const update = field => event => {
    let value = event.target.value;
    if (field === 'cardNumber') value = formatCardNumber(value);
    if (field === 'expiry') value = formatExpiry(value);
    if (field === 'cvc') value = value.replace(/\D/g, '').slice(0, 4);
    setForm(current => ({ ...current, [field]: value }));
  };

  const handlePay = async event => {
    event.preventDefault();
    setError('');
    const [month, year] = form.expiry.split('/').map(part => Number(part.trim()));
    if (!form.name.trim()) return setError('Enter the name on the card.');
    if (digits.length < 13) return setError('Your card number is incomplete.');
    if (!month || !year) return setError("Enter your card's expiration date as MM / YY.");
    if (form.cvc.length < 3) return setError("Your card's security code is incomplete.");
    setPhase('paying');
    try {
      const data = await payCheckout(checkout.checkoutId, {
        name: form.name.trim(),
        cardNumber: digits,
        expMonth: month,
        expYear: year,
        cvc: form.cvc
      });
      setResult(data);
      setPhase('success');
      onPaid?.(data);
    } catch (err) {
      setError(err.message || 'Your payment could not be completed.');
      setPhase('form');
    }
  };

  const handleStripe = () => {
    setPhase('redirect');
    window.location.assign(checkout.url);
  };

  const head = (
    <div className="upgrade-modal-head">
      {phase !== 'success' && onBack ? (
        <button type="button" className="checkout-back-btn" onClick={onBack} disabled={phase === 'paying'}>
          ← Plans
        </button>
      ) : (
        <span />
      )}
      {onClose && (
        <button type="button" className="upgrade-close-btn" onClick={onClose} aria-label="Close checkout">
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
      )}
    </div>
  );

  if (phase === 'success' && result) {
    const payment = result.payment;
    return (
      <div className="checkout-panel">
        {head}
        <div className="checkout-success">
          <span className="checkout-success-icon" aria-hidden="true">
            ✓
          </span>
          <h2 id="upgrade-modal-title">Payment successful</h2>
          <p>{result.message}</p>
        </div>
        <dl className="checkout-summary checkout-receipt-lines">
          <div>
            <dt>Receipt</dt>
            <dd>{payment.receiptNumber}</dd>
          </div>
          <div>
            <dt>Amount paid</dt>
            <dd>{formatDT(payment.amount)}</dd>
          </div>
          <div>
            <dt>Paid with</dt>
            <dd>
              {cardBrandLabel(payment.cardBrand)} ···· {payment.cardLast4}
            </dd>
          </div>
          <div>
            <dt>Access until</dt>
            <dd>{formatDate(payment.periodEnd)}</dd>
          </div>
        </dl>
        <div className="upgrade-cta-stack">
          <button type="button" className="upgrade-btn-primary" onClick={onClose}>
            Start studying
          </button>
          {showReceiptLink && (
            <Link
              className="upgrade-btn-secondary checkout-link-btn"
              to={`/app/receipts/${payment.id}`}
              onClick={onClose}
            >
              View receipt
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-panel">
      {head}
      <h2 id="upgrade-modal-title" className="checkout-title">
        Checkout
      </h2>

      {phase === 'loading' && <p className="checkout-muted">Preparing your secure checkout…</p>}
      {phase === 'error' && <p className="upgrade-error-banner">{error}</p>}

      {quote && (
        <dl className="checkout-summary">
          <div>
            <dt>
              <strong>{planName}</strong>
              <small>
                {billingCycle === 'yearly' ? 'Yearly' : 'Monthly'} · {formatDT(quote.monthlyPrice)}/month ×{' '}
                {quote.months}
              </small>
            </dt>
            <dd>{formatDT(quote.subtotal)}</dd>
          </div>
          {quote.discount > 0 && (
            <div className="is-discount">
              <dt>Coupon {quote.coupon}</dt>
              <dd>−{formatDT(quote.discount)}</dd>
            </div>
          )}
          <div className="is-total">
            <dt>Total due today</dt>
            <dd>{formatDT(quote.amount)}</dd>
          </div>
          <p className="checkout-terms">
            One payment covers {cycleLabel} of {planName}. Nothing renews automatically: you can renew or cancel from
            Settings.
          </p>
        </dl>
      )}

      {checkout?.provider === 'stripe' && (phase === 'form' || phase === 'redirect') && (
        <>
          <p className="upgrade-reason-banner" role="note">
            Stripe test mode: you finish paying on Stripe&apos;s secure page. Use the test card 4242 4242 4242 4242.
          </p>
          {error && <p className="upgrade-error-banner">{error}</p>}
          <button type="button" className="upgrade-btn-primary" disabled={phase === 'redirect'} onClick={handleStripe}>
            {phase === 'redirect' ? 'Opening Stripe…' : `Continue to secure payment · ${formatDT(quote.amount)}`}
          </button>
        </>
      )}

      {checkout?.provider === 'test' && (phase === 'form' || phase === 'paying') && (
        <form className="checkout-form" onSubmit={handlePay} noValidate>
          <div className="upgrade-reason-banner checkout-test-note" role="note">
            <strong>Test mode: no real money moves.</strong> Use a test card with any future date and any CVC.
            <ul>
              {(checkout.testCards || []).map(card => (
                <li key={card.number}>
                  <button
                    type="button"
                    className="checkout-test-card"
                    onClick={() => setForm(current => ({ ...current, cardNumber: card.number }))}
                  >
                    {card.number}
                  </button>
                  <span>{card.result}</span>
                </li>
              ))}
            </ul>
          </div>

          <label className="checkout-field">
            <span>Name on card</span>
            <input value={form.name} onChange={update('name')} autoComplete="cc-name" maxLength={80} />
          </label>
          <label className="checkout-field">
            <span>Card number</span>
            <div className="checkout-card-input">
              <input
                value={form.cardNumber}
                onChange={update('cardNumber')}
                inputMode="numeric"
                autoComplete="cc-number"
                placeholder="1234 1234 1234 1234"
              />
              {brand && <span className="checkout-brand">{cardBrandLabel(brand)}</span>}
            </div>
          </label>
          <div className="checkout-field-row">
            <label className="checkout-field">
              <span>Expiry</span>
              <input
                value={form.expiry}
                onChange={update('expiry')}
                inputMode="numeric"
                autoComplete="cc-exp"
                placeholder="MM / YY"
              />
            </label>
            <label className="checkout-field">
              <span>CVC</span>
              <input
                value={form.cvc}
                onChange={update('cvc')}
                inputMode="numeric"
                autoComplete="cc-csc"
                placeholder="123"
              />
            </label>
          </div>

          {error && <p className="upgrade-error-banner">{error}</p>}

          <button type="submit" className="upgrade-btn-primary" disabled={phase === 'paying'}>
            {phase === 'paying' ? 'Processing payment…' : `Pay ${formatDT(quote.amount)}`}
          </button>
          <p className="upgrade-secure-note">
            🔒 Secure test checkout · Only the card brand and last 4 digits are kept on your account.
          </p>
        </form>
      )}
    </div>
  );
}
