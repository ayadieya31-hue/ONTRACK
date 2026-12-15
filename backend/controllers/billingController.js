import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import Payment from '../models/Payment.js';
import { isDbReady, memoryStore } from '../config/db.js';
import { CURRENCY, CURRENCY_LABEL, PLAN_PRICES, newReceiptNumber, periodEndFrom, quote } from '../config/billing.js';
import { TRIAL_MINUTES } from '../config/constants.js';
import { safeUser } from '../middleware/auth.js';
import { createCheckoutSession, isStripeEnabled, retrieveCheckoutSession } from '../services/stripe.js';

// Built-in test checkout: like Stripe test mode, only published test card numbers are accepted,
// so a real card can never be entered by mistake. Nothing is charged.
const TEST_CARDS = {
  4242424242424242: { brand: 'visa', outcome: 'success' },
  5555555555554444: { brand: 'mastercard', outcome: 'success' },
  4000000000000002: { brand: 'visa', outcome: 'declined', message: 'Your card was declined.' },
  4000000000009995: { brand: 'visa', outcome: 'declined', message: 'Your card has insufficient funds.' },
  4000000000000069: { brand: 'visa', outcome: 'declined', message: 'Your card has expired.' }
};

export const TEST_CARD_HINTS = [
  { number: '4242 4242 4242 4242', result: 'Payment succeeds' },
  { number: '4000 0000 0000 0002', result: 'Card declined' },
  { number: '4000 0000 0000 9995', result: 'Insufficient funds' }
];

const provider = () => (isStripeEnabled() ? 'stripe' : 'test');

function luhnValid(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    let n = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

function serializePayment(payment) {
  return {
    id: String(payment._id || payment.id),
    plan: payment.plan,
    billingCycle: payment.billingCycle,
    currency: payment.currency,
    currencyLabel: CURRENCY_LABEL,
    subtotal: payment.subtotal,
    discount: payment.discount,
    amount: payment.amount,
    coupon: payment.coupon || '',
    status: payment.status,
    provider: payment.provider,
    failureReason: payment.failureReason || '',
    cardBrand: payment.cardBrand || '',
    cardLast4: payment.cardLast4 || '',
    billingName: payment.billingName || '',
    receiptNumber: payment.receiptNumber || '',
    periodStart: payment.periodStart || null,
    periodEnd: payment.periodEnd || null,
    paidAt: payment.paidAt || null,
    createdAt: payment.createdAt || null
  };
}

async function createPayment(data) {
  if (isDbReady()) return Payment.create(data);
  const id = `pay_${++memoryStore.idCounter}`;
  const payment = { id, _id: id, ...data, createdAt: new Date(), updatedAt: new Date() };
  memoryStore.payments.set(id, payment);
  return payment;
}

async function savePayment(payment) {
  if (isDbReady()) return payment.save();
  payment.updatedAt = new Date();
  memoryStore.payments.set(payment.id, payment);
  return payment;
}

async function findOwnPayment(req, id) {
  if (isDbReady()) {
    if (!mongoose.isValidObjectId(id)) return null;
    return Payment.findOne({ _id: id, user: req.user._id });
  }
  const payment = memoryStore.payments.get(id);
  return payment && String(payment.user) === String(req.userId) ? payment : null;
}

async function saveUser(user) {
  if (isDbReady()) return user.save();
  memoryStore.users.set(user._id || user.id, user);
  return user;
}

/** Marks a payment paid and starts (or extends) the user's prepaid plan period. */
async function activatePlan(user, payment, card = {}) {
  if (payment.status === 'paid') return payment;
  const now = new Date();
  const renewing =
    user.plan === payment.plan && user.currentPeriodEnd && new Date(user.currentPeriodEnd).getTime() > now.getTime();
  const periodStart = renewing ? new Date(user.currentPeriodEnd) : now;
  const periodEnd = periodEndFrom(payment.billingCycle, periodStart);

  payment.status = 'paid';
  payment.failureReason = '';
  payment.paidAt = now;
  payment.periodStart = periodStart;
  payment.periodEnd = periodEnd;
  payment.receiptNumber = newReceiptNumber(randomBytes(3).toString('hex'));
  if (card.brand) payment.cardBrand = card.brand;
  if (card.last4) payment.cardLast4 = card.last4;
  if (card.name) payment.billingName = card.name;
  await savePayment(payment);

  user.plan = payment.plan;
  user.billingCycle = payment.billingCycle;
  user.planUpdatedAt = now;
  user.subscriptionStatus = 'active';
  user.currentPeriodEnd = periodEnd;
  user.cancelAtPeriodEnd = false;
  if (card.last4) {
    user.paymentMethod = {
      brand: card.brand || 'card',
      last4: card.last4,
      expMonth: card.expMonth || null,
      expYear: card.expYear || null
    };
  }
  await saveUser(user);
  return payment;
}

function appUrl(req) {
  const configured = process.env.APP_URL || process.env.CLIENT_URL;
  if (configured) return configured.replace(/\/$/, '');
  return req.get('origin') || `${req.protocol}://${req.get('host')}`;
}

// GET /api/billing/plans
export const getPlans = (_req, res) => {
  const active = provider();
  res.json({
    currency: CURRENCY,
    currencyLabel: CURRENCY_LABEL,
    prices: PLAN_PRICES,
    provider: active,
    trialMinutes: TRIAL_MINUTES,
    testCards: active === 'test' ? TEST_CARD_HINTS : []
  });
};

// POST /api/billing/quote
export const getQuote = (req, res) => {
  const result = quote(req.body.plan, req.body.billingCycle || 'yearly', req.body.coupon);
  if (!result) return res.status(400).json({ error: 'Choose either Premium or Max.' });
  if (!result.couponValid)
    return res.status(400).json({ error: 'That coupon code is not valid.', code: 'INVALID_COUPON' });
  res.json({ quote: result });
};

// POST /api/billing/checkout
export const createCheckout = async (req, res) => {
  if (req.user.role === 'admin') {
    return res.status(400).json({ error: 'Administrator accounts already include full platform access.' });
  }
  const result = quote(req.body.plan, req.body.billingCycle || 'yearly', req.body.coupon);
  if (!result) return res.status(400).json({ error: 'Choose either Premium or Max.' });
  if (!result.couponValid)
    return res.status(400).json({ error: 'That coupon code is not valid.', code: 'INVALID_COUPON' });

  const payment = await createPayment({
    user: isDbReady() ? req.user._id : req.userId,
    plan: result.plan,
    billingCycle: result.billingCycle,
    currency: result.currency,
    subtotal: result.subtotal,
    discount: result.discount,
    amount: result.amount,
    coupon: result.coupon,
    status: 'pending',
    provider: provider()
  });

  if (payment.provider === 'stripe') {
    const base = appUrl(req);
    const id = String(payment._id || payment.id);
    const session = await createCheckoutSession({
      payment,
      quote: result,
      customerEmail: req.user.email,
      successUrl: `${base}/billing/return?checkout=${id}`,
      cancelUrl: `${base}/billing/return?checkout=${id}&canceled=1`
    });
    payment.providerSessionId = session.id;
    await savePayment(payment);
    return res.status(201).json({ provider: 'stripe', checkoutId: id, url: session.url, quote: result });
  }

  res.status(201).json({
    provider: 'test',
    checkoutId: String(payment._id || payment.id),
    quote: result,
    testCards: TEST_CARD_HINTS
  });
};

// GET /api/billing/checkout/:id
export const getCheckout = async (req, res) => {
  const payment = await findOwnPayment(req, req.params.id);
  if (!payment) return res.status(404).json({ error: 'Checkout not found.' });
  res.json({ payment: serializePayment(payment) });
};

// POST /api/billing/checkout/:id/pay  (built-in test checkout)
export const payCheckout = async (req, res) => {
  const payment = await findOwnPayment(req, req.params.id);
  if (!payment) return res.status(404).json({ error: 'Checkout not found.' });
  if (payment.provider !== 'test') return res.status(400).json({ error: 'This checkout is handled by Stripe.' });
  if (payment.status === 'paid') return res.json({ payment: serializePayment(payment), user: safeUser(req.user) });
  if (payment.status !== 'pending') return res.status(400).json({ error: 'This checkout is no longer open.' });

  const digits = String(req.body.cardNumber || '').replace(/\D/g, '');
  const name = String(req.body.name || '').trim();
  const expMonth = Number(req.body.expMonth);
  const rawYear = Number(req.body.expYear);
  const expYear = rawYear < 100 ? 2000 + rawYear : rawYear;
  const cvc = String(req.body.cvc || '');

  if (name.length < 2) return res.status(400).json({ error: 'Enter the name on the card.', field: 'name' });
  if (digits.length < 13 || digits.length > 19 || !luhnValid(digits)) {
    return res.status(400).json({ error: 'Your card number is invalid.', field: 'cardNumber' });
  }
  const now = new Date();
  if (
    !Number.isInteger(expMonth) ||
    expMonth < 1 ||
    expMonth > 12 ||
    !Number.isInteger(expYear) ||
    expYear < now.getFullYear() ||
    (expYear === now.getFullYear() && expMonth < now.getMonth() + 1)
  ) {
    return res.status(400).json({ error: "Your card's expiration date is invalid or in the past.", field: 'expiry' });
  }
  if (!/^\d{3,4}$/.test(cvc))
    return res.status(400).json({ error: "Your card's security code is invalid.", field: 'cvc' });

  const card = TEST_CARDS[digits];
  if (!card) {
    return res.status(400).json({
      error: 'Test mode: use a test card such as 4242 4242 4242 4242. Real cards are never charged here.',
      field: 'cardNumber',
      code: 'TEST_CARD_REQUIRED'
    });
  }
  if (card.outcome !== 'success') {
    payment.failureReason = card.message;
    await savePayment(payment);
    return res.status(402).json({ error: card.message, code: 'CARD_DECLINED' });
  }

  await activatePlan(req.user, payment, { brand: card.brand, last4: digits.slice(-4), expMonth, expYear, name });
  res.json({
    payment: serializePayment(payment),
    user: safeUser(req.user),
    message: `Payment received. You're now on ${payment.plan === 'max' ? 'OnTrack Max' : 'OnTrack Premium'}.`
  });
};

// POST /api/billing/checkout/:id/confirm  (after returning from Stripe Checkout)
export const confirmCheckout = async (req, res) => {
  const payment = await findOwnPayment(req, req.params.id);
  if (!payment) return res.status(404).json({ error: 'Checkout not found.' });
  if (payment.status === 'paid') return res.json({ payment: serializePayment(payment), user: safeUser(req.user) });
  if (payment.provider !== 'stripe' || !payment.providerSessionId) {
    return res.status(400).json({ error: 'This checkout was not started with Stripe.' });
  }
  const session = await retrieveCheckoutSession(payment.providerSessionId);
  if (session.payment_status !== 'paid') {
    if (session.status === 'expired') {
      payment.status = 'expired';
      await savePayment(payment);
    }
    return res.json({ payment: serializePayment(payment), user: safeUser(req.user) });
  }
  const cardInfo = session.payment_intent?.payment_method?.card || {};
  await activatePlan(req.user, payment, {
    brand: cardInfo.brand,
    last4: cardInfo.last4,
    expMonth: cardInfo.exp_month,
    expYear: cardInfo.exp_year,
    name: session.customer_details?.name || ''
  });
  res.json({
    payment: serializePayment(payment),
    user: safeUser(req.user),
    message: `Payment received. You're now on ${payment.plan === 'max' ? 'OnTrack Max' : 'OnTrack Premium'}.`
  });
};

// GET /api/billing/payments  (billing history: completed payments, newest first)
export const listPayments = async (req, res) => {
  let payments;
  if (isDbReady()) {
    payments = await Payment.find({ user: req.user._id, status: 'paid' }).sort({ paidAt: -1 }).limit(100);
  } else {
    payments = [...memoryStore.payments.values()]
      .filter(p => String(p.user) === String(req.userId) && p.status === 'paid')
      .sort((a, b) => new Date(b.paidAt) - new Date(a.paidAt));
  }
  res.json({ payments: payments.map(serializePayment) });
};

// GET /api/billing/payments/:id  (one receipt)
export const getReceipt = async (req, res) => {
  const payment = await findOwnPayment(req, req.params.id);
  if (!payment || payment.status !== 'paid') return res.status(404).json({ error: 'Receipt not found.' });
  res.json({
    receipt: {
      ...serializePayment(payment),
      customerName: req.user.name,
      customerEmail: req.user.email
    }
  });
};

// POST /api/billing/subscription/cancel  (also DELETE /api/users/me/subscription)
export const cancelSubscription = async (req, res) => {
  if (req.user.role === 'admin') {
    return res.status(400).json({ error: 'Administrator accounts cannot be downgraded through billing.' });
  }
  if (!req.user.plan || req.user.plan === 'free') {
    return res.status(400).json({ error: 'You are on the Free plan, so there is nothing to cancel.' });
  }
  if (!req.user.currentPeriodEnd) {
    // A plan granted without a payment period (for example by an administrator) ends right away.
    req.user.plan = 'free';
    req.user.subscriptionStatus = 'none';
    req.user.planUpdatedAt = new Date();
    await saveUser(req.user);
    return res.json({
      user: safeUser(req.user),
      message: 'Your subscription has been switched back to the Free plan.'
    });
  }
  req.user.cancelAtPeriodEnd = true;
  req.user.subscriptionStatus = 'canceled';
  await saveUser(req.user);
  const until = new Date(req.user.currentPeriodEnd).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
  res.json({
    user: safeUser(req.user),
    message: `Your plan is canceled. You keep every feature until ${until}, then the account moves to Free.`
  });
};

// POST /api/billing/subscription/resume
export const resumeSubscription = async (req, res) => {
  if (!req.user.plan || req.user.plan === 'free' || !req.user.cancelAtPeriodEnd) {
    return res.status(400).json({ error: 'There is no canceled plan to resume.' });
  }
  req.user.cancelAtPeriodEnd = false;
  req.user.subscriptionStatus = 'active';
  await saveUser(req.user);
  res.json({ user: safeUser(req.user), message: 'Your plan is active again.' });
};
