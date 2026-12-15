import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../../api/client.js';
import { PLAN_NAMES, cardBrandLabel, formatDT, formatDate } from '../../utils/billing.js';

/** A printable receipt for one paid checkout (Print / Save as PDF from the browser). */
export default function ReceiptPage() {
  const { paymentId } = useParams();
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest(`/api/billing/payments/${encodeURIComponent(paymentId)}`)
      .then(data => setReceipt(data.receipt))
      .catch(err => setError(err.message || 'Receipt not found.'));
  }, [paymentId]);

  return (
    <main className="receipt-page">
      <div className="receipt-toolbar">
        <Link to="/app/settings?tab=subscription" className="receipt-back">
          ← Back to billing
        </Link>
        {receipt && (
          <button type="button" className="upgrade-btn-primary receipt-print" onClick={() => window.print()}>
            Print or save as PDF
          </button>
        )}
      </div>

      {error && <p className="upgrade-error-banner receipt-sheet">{error}</p>}
      {!receipt && !error && <p className="receipt-sheet receipt-loading">Loading receipt…</p>}

      {receipt && (
        <article className="receipt-sheet" aria-labelledby="receipt-title">
          <header className="receipt-head">
            <div className="receipt-brand">
              <img src="/assets/ontrack/mascot-mark.svg" alt="" />
              <strong>OnTrack</strong>
            </div>
            <div className="receipt-meta">
              <h1 id="receipt-title">Receipt</h1>
              <span className="billing-paid-pill">Paid</span>
            </div>
          </header>

          <dl className="receipt-facts">
            <div>
              <dt>Receipt number</dt>
              <dd>{receipt.receiptNumber}</dd>
            </div>
            <div>
              <dt>Date paid</dt>
              <dd>{formatDate(receipt.paidAt)}</dd>
            </div>
            <div>
              <dt>Payment method</dt>
              <dd>{receipt.cardLast4 ? `${cardBrandLabel(receipt.cardBrand)} ···· ${receipt.cardLast4}` : 'Card'}</dd>
            </div>
            <div>
              <dt>Billed to</dt>
              <dd>
                {receipt.billingName || receipt.customerName}
                <small>{receipt.customerEmail}</small>
              </dd>
            </div>
          </dl>

          <table className="receipt-lines">
            <thead>
              <tr>
                <th>Description</th>
                <th>Period</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  {PLAN_NAMES[receipt.plan]} · {receipt.billingCycle === 'yearly' ? 'Yearly' : 'Monthly'}
                </td>
                <td>
                  {formatDate(receipt.periodStart)} – {formatDate(receipt.periodEnd)}
                </td>
                <td>{formatDT(receipt.subtotal)}</td>
              </tr>
              {receipt.discount > 0 && (
                <tr>
                  <td>Coupon {receipt.coupon}</td>
                  <td />
                  <td>−{formatDT(receipt.discount)}</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2}>Amount paid</td>
                <td>{formatDT(receipt.amount)}</td>
              </tr>
            </tfoot>
          </table>

          <p className="receipt-note">
            {receipt.provider === 'stripe'
              ? 'Processed by Stripe in test mode.'
              : 'Processed by the OnTrack test checkout.'}{' '}
            Test-mode payment: no real money was charged. Prices in Tunisian Dinar (DT).
          </p>
        </article>
      )}
    </main>
  );
}
