import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import {
  cancelSubscription,
  confirmCheckout,
  createCheckout,
  getCheckout,
  getPlans,
  getQuote,
  getReceipt,
  listPayments,
  payCheckout,
  resumeSubscription
} from '../controllers/billingController.js';

// Mounted at /api/billing: plans, checkout, payments, receipts and the subscription itself
const router = Router();

const planBody = validateBody({
  plan: { type: 'string', required: true, oneOf: ['premium', 'max'], message: 'Choose either Premium or Max.' },
  billingCycle: { type: 'string', oneOf: ['monthly', 'yearly'] },
  coupon: { type: 'string', maxLength: 40 }
});
const payBody = validateBody({
  name: { type: 'string', required: true, maxLength: 80, message: 'Enter the name on the card.' },
  cardNumber: { type: 'string', required: true, maxLength: 30, message: 'Enter your card number.' },
  expMonth: { type: 'number', required: true, message: "Enter your card's expiration date." },
  expYear: { type: 'number', required: true, message: "Enter your card's expiration date." },
  cvc: { type: 'string', required: true, maxLength: 4, message: "Enter your card's security code." }
});
// Card attempts are limited per account, like a real payment form.
const paymentLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many payment attempts. Try again later.',
  name: 'payments'
});

router.get('/plans', getPlans);
router.use(requireUser);
router.post('/quote', planBody, getQuote);
router.post('/checkout', planBody, createCheckout);
router.get('/checkout/:id', getCheckout);
router.post('/checkout/:id/pay', paymentLimiter, payBody, payCheckout);
router.post('/checkout/:id/confirm', confirmCheckout);
router.get('/payments', listPayments);
router.get('/payments/:id', getReceipt);
router.post('/subscription/cancel', cancelSubscription);
router.post('/subscription/resume', resumeSubscription);

export default router;
