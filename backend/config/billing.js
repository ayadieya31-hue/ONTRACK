// Plan prices and coupons. The server is the only place an amount is computed: the
// browser never sends a price.
export const CURRENCY = 'TND';
export const CURRENCY_LABEL = 'DT';

/** Monthly-equivalent price in DT for each plan and billing cycle (yearly is billed as 12 months up front). */
export const PLAN_PRICES = {
  yearly: { premium: 25, max: 59 },
  monthly: { premium: 59, max: 149 }
};

export const PLAN_NAMES = { premium: 'OnTrack Premium', max: 'OnTrack Max' };

export const COUPONS = {
  ONTRACK20: 0.2,
  STUDENT50: 0.5,
  SMU25: 0.25
};

const round3 = value => Math.round(value * 1000) / 1000;

/** The price breakdown for one checkout. Returns null for an unknown plan or cycle. */
export function quote(plan, billingCycle, couponCode = '') {
  const monthly = PLAN_PRICES[billingCycle]?.[plan];
  if (!monthly) return null;
  const months = billingCycle === 'yearly' ? 12 : 1;
  const code = String(couponCode || '')
    .trim()
    .toUpperCase();
  const rate = COUPONS[code] || 0;
  const subtotal = monthly * months;
  const discount = round3(subtotal * rate);
  return {
    plan,
    planName: PLAN_NAMES[plan],
    billingCycle,
    months,
    monthlyPrice: monthly,
    currency: CURRENCY,
    currencyLabel: CURRENCY_LABEL,
    coupon: rate ? code : '',
    couponRate: rate,
    couponValid: !code || Boolean(rate),
    subtotal,
    discount,
    amount: round3(subtotal - discount)
  };
}

/** The end of a billing period that starts at `start`. */
export function periodEndFrom(billingCycle, start = new Date()) {
  const end = new Date(start);
  if (billingCycle === 'yearly') end.setFullYear(end.getFullYear() + 1);
  else end.setMonth(end.getMonth() + 1);
  return end;
}

/** A human-readable receipt number such as OT-20261215-4F7A2C. */
export function newReceiptNumber(randomHex) {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `OT-${day}-${randomHex.toUpperCase()}`;
}
