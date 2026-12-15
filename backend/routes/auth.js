import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import {
  requestPasswordReset,
  confirmPasswordReset,
  register,
  login,
  demoLogin,
  googleLogin,
  logout,
  getCurrentUser
} from '../controllers/authController.js';

// Mounted at /api/auth: session lifecycle (sign up, sign in, sign out, password reset)
const router = Router();

const loginBody = validateBody({
  email: { type: 'string', required: true, maxLength: 254, message: 'Enter your email and password.' },
  password: { type: 'string', required: true, maxLength: 128, message: 'Enter your email and password.' }
});
const registerBody = validateBody({
  name: { type: 'string', required: true, message: 'Enter your name (2–80 characters).' },
  email: { type: 'string', required: true, maxLength: 254, message: 'Enter a valid email address.' },
  password: { type: 'string', required: true, maxLength: 128, message: 'Use a password between 8 and 128 characters.' }
});

router.post(
  '/password-reset/request',
  authLimiter,
  validateBody({ email: { type: 'string', required: true, maxLength: 254, message: 'Enter a valid email address.' } }),
  requestPasswordReset
);
router.post('/password-reset/confirm', authLimiter, confirmPasswordReset);
router.post('/register', authLimiter, registerBody, register);
router.post('/login', authLimiter, loginBody, login);
router.post('/demo', authLimiter, demoLogin);
router.post('/google', authLimiter, googleLogin);
router.post('/logout', logout);
router.get('/me', requireUser, getCurrentUser);

export default router;
