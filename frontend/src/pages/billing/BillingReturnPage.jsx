import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDT, formatDate } from '../../utils/billing.js';

/** Where Stripe Checkout sends the user back: confirms the payment with the server. */
export default function BillingReturnPage() {
  const { confirmCheckout } = useAuth();
  const [params] = useSearchParams();
  const checkoutId = params.get('checkout') || '';
  const canceled = params.get('canceled') === '1';
  const [state, setState] = useState(canceled ? 'canceled' : 'checking');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (canceled || !checkoutId || started.current) return;
    started.current = true;
    let attempts = 0;
    const check = async () => {
      attempts += 1;
      try {
        const data = await confirmCheckout(checkoutId);
        if (data.payment?.status === 'paid') {
          setResult(data);
          setState('paid');
        } else if (data.payment?.status === 'expired') {
          setState('canceled');
        } else if (attempts < 6) {
          window.setTimeout(check, 2000);
        } else {
          setState('pending');
        }
      } catch (err) {
        setError(err.message || 'Could not confirm your payment.');
        setState('error');
      }
    };
    check();
  }, [canceled, checkoutId, confirmCheckout]);

  return (
    <main className="receipt-page">
      <section className="receipt-sheet billing-return">
        {state === 'checking' && <h1>Confirming your payment…</h1>}
        {state === 'paid' && result && (
          <>
            <span className="checkout-success-icon" aria-hidden="true">
              ✓
            </span>
            <h1>Payment successful</h1>
            <p>{result.message}</p>
            <p className="checkout-muted">
              {formatDT(result.payment.amount)} · access until {formatDate(result.payment.periodEnd)} · receipt{' '}
              {result.payment.receiptNumber}
            </p>
            <div className="billing-return-actions">
              <Link className="upgrade-btn-primary checkout-link-btn" to="/app">
                Start studying
              </Link>
              <Link className="upgrade-btn-secondary checkout-link-btn" to={`/app/receipts/${result.payment.id}`}>
                View receipt
              </Link>
            </div>
          </>
        )}
        {state === 'canceled' && (
          <>
            <h1>Payment canceled</h1>
            <p>You were not charged. You can pick a plan again whenever you are ready.</p>
            <Link className="upgrade-btn-primary checkout-link-btn" to="/app/settings?tab=subscription">
              Back to plans
            </Link>
          </>
        )}
        {state === 'pending' && (
          <>
            <h1>Payment still processing</h1>
            <p>Stripe has not confirmed the payment yet. Refresh this page in a moment.</p>
          </>
        )}
        {state === 'error' && (
          <>
            <h1>We could not confirm your payment</h1>
            <p className="upgrade-error-banner">{error}</p>
            <Link className="upgrade-btn-secondary checkout-link-btn" to="/app/settings?tab=subscription">
              Back to billing
            </Link>
          </>
        )}
      </section>
    </main>
  );
}
