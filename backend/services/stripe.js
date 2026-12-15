// Minimal Stripe Checkout client over the REST API (no SDK needed).
// Active only when STRIPE_SECRET_KEY is set; use a test-mode key (sk_test_...) for $0 testing.
const STRIPE_API = 'https://api.stripe.com/v1';

export function isStripeEnabled() {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

function encodeForm(data, prefix = '', out = new URLSearchParams()) {
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined || value === null) continue;
    const name = prefix ? `${prefix}[${key}]` : key;
    if (typeof value === 'object') encodeForm(value, name, out);
    else out.append(name, String(value));
  }
  return out;
}

async function stripeRequest(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${STRIPE_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: body ? encodeForm(body) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data?.error?.message || 'The payment provider rejected the request.');
    error.status = 502;
    throw error;
  }
  return data;
}

/** Stripe expects TND in millimes (3 decimals) rounded to a multiple of 10. */
export function toMinorUnits(amount, currency) {
  if (currency === 'TND') return Math.round((amount * 1000) / 10) * 10;
  return Math.round(amount * 100);
}

export function createCheckoutSession({ payment, quote, customerEmail, successUrl, cancelUrl }) {
  return stripeRequest('/checkout/sessions', {
    method: 'POST',
    body: {
      mode: 'payment',
      customer_email: customerEmail,
      client_reference_id: String(payment._id || payment.id),
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: { paymentId: String(payment._id || payment.id), plan: quote.plan, billingCycle: quote.billingCycle },
      line_items: {
        0: {
          quantity: 1,
          price_data: {
            currency: quote.currency.toLowerCase(),
            unit_amount: toMinorUnits(quote.amount, quote.currency),
            product_data: {
              name: `${quote.planName} (${quote.billingCycle === 'yearly' ? '12 months' : '1 month'})`
            }
          }
        }
      }
    }
  });
}

export function retrieveCheckoutSession(sessionId) {
  return stripeRequest(`/checkout/sessions/${encodeURIComponent(sessionId)}?expand[]=payment_intent.payment_method`);
}
