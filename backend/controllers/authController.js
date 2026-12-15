import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import User from '../models/User.js';
import { isDbReady, memoryStore } from '../config/db.js';
import { newTrialEndsAt } from '../config/constants.js';
import jwt from 'jsonwebtoken';
import { clearSession, issueSession, readCookie, safeUser, secret } from '../middleware/auth.js';

const hashResetToken = token => createHash('sha256').update(token).digest('hex');
const resetRequestBuckets = new Map();

export const requestPasswordReset = async (req, res) => {
  const email = String(req.body?.email || '')
    .trim()
    .toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  const genericMessage = 'If an account can reset its password with this email, a reset link will be sent.';
  const requestKey = String(req.ip || 'unknown');
  const nowMs = Date.now();
  const bucket = resetRequestBuckets.get(requestKey);
  if (bucket && nowMs - bucket.startedAt < 15 * 60 * 1000 && bucket.count >= 5) {
    return res.status(429).json({ error: 'Too many reset requests. Please wait 15 minutes and try again.' });
  }
  if (!bucket || nowMs - bucket.startedAt >= 15 * 60 * 1000)
    resetRequestBuckets.set(requestKey, { startedAt: nowMs, count: 1 });
  else bucket.count += 1;

  try {
    if (
      process.env.NODE_ENV === 'production' &&
      (!process.env.APP_BASE_URL || !process.env.RESEND_API_KEY || !process.env.EMAIL_FROM)
    ) {
      console.error('Password reset is unavailable: configure APP_BASE_URL, RESEND_API_KEY, and EMAIL_FROM.');
      return res.json({ message: genericMessage });
    }
    const origin = process.env.APP_BASE_URL || `${req.protocol}://${req.get('host')}`;
    const originUrl = new URL(origin);
    if (process.env.NODE_ENV === 'production' && originUrl.protocol !== 'https:') {
      console.error('Password reset requires an HTTPS APP_BASE_URL in production.');
      return res.json({ message: genericMessage });
    }
    let user = isDbReady()
      ? await User.findOne({ email, passwordHash: { $exists: true, $ne: null } })
      : [...memoryStore.users.values()].find(account => account.email === email && account.passwordHash);
    if (!user) return res.json({ message: genericMessage });

    const token = randomBytes(32).toString('hex');
    user.passwordResetTokenHash = hashResetToken(token);
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
    if (isDbReady()) await user.save();

    const resetUrl = new URL(`/reset-password?token=${encodeURIComponent(token)}`, originUrl).toString();
    if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) {
      const emailResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM,
          to: [email],
          subject: 'Reset your OnTrack password',
          html: `<p>We received a request to reset your OnTrack password.</p><p><a href="${resetUrl}">Choose a new password</a></p><p>This link expires in 1 hour and can only be used once. If you did not request it, you can ignore this email.</p>`
        })
      });
      if (!emailResponse.ok) throw new Error(`Password reset email provider returned ${emailResponse.status}.`);
      return res.json({ message: genericMessage });
    }

    return res.json({
      message: 'Email delivery is not configured locally. Use the reset link below.',
      devResetUrl: resetUrl
    });
  } catch (error) {
    console.error('Password reset request failed:', error.message);
    return res.json({ message: genericMessage });
  }
};

export const confirmPasswordReset = async (req, res) => {
  const token = String(req.body?.token || '');
  const password = String(req.body?.password || '');
  if (!/^[a-f0-9]{64}$/i.test(token))
    return res.status(400).json({ error: 'This reset link is invalid or expired. Request a new one.' });
  if (password.length < 8 || password.length > 128)
    return res.status(400).json({ error: 'Use a password between 8 and 128 characters.' });

  try {
    const passwordResetTokenHash = hashResetToken(token);
    const now = new Date();
    let user = isDbReady()
      ? await User.findOne({ passwordResetTokenHash, passwordResetExpires: { $gt: now } })
      : [...memoryStore.users.values()].find(
          account => account.passwordResetTokenHash === passwordResetTokenHash && account.passwordResetExpires > now
        );
    if (!user) return res.status(400).json({ error: 'This reset link is invalid or expired. Request a new one.' });

    user.passwordHash = await bcrypt.hash(password, 12);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpires = undefined;
    user.sessionVersion = (user.sessionVersion || 0) + 1;
    if (isDbReady()) await user.save();
    res.json({ message: 'Your password has been changed. Sign in with your new password.' });
  } catch (error) {
    console.error('Password reset confirmation failed:', error.message);
    res.status(500).json({ error: 'Could not change your password. Please try again.' });
  }
};

export const register = async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '')
    .trim()
    .toLowerCase();
  const password = String(req.body?.password || '');
  const confirmPassword = req.body?.confirmPassword !== undefined ? String(req.body.confirmPassword) : password;
  const preferredLanguage =
    String(req.body?.preferredLanguage || 'English')
      .trim()
      .slice(0, 40) || 'English';

  if (name.length < 2 || name.length > 80) return res.status(400).json({ error: 'Enter your name (2–80 characters).' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (password.length < 8 || password.length > 128)
    return res.status(400).json({ error: 'Use a password between 8 and 128 characters.' });
  if (confirmPassword !== password) return res.status(400).json({ error: 'Passwords do not match.' });

  try {
    if (isDbReady()) {
      const passwordHash = await bcrypt.hash(password, 12);
      const user = await User.create({
        name,
        email,
        passwordHash,
        role: 'student',
        plan: 'free',
        billingCycle: 'yearly',
        trialEndsAt: newTrialEndsAt(),
        googleCalendarSynced: false,
        preferredLanguage,
        studyLevel: '',
        specialty: '',
        onboardingCompleted: false
      });
      issueSession(res, user);
      return res.status(201).json({ user: safeUser(user) });
    } else {
      for (const u of memoryStore.users.values()) {
        if (u.email === email) return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      const id = String(++memoryStore.idCounter);
      const passwordHash = await bcrypt.hash(password, 8);
      const user = {
        id,
        _id: id,
        name,
        email,
        passwordHash,
        role: 'student',
        plan: 'free',
        billingCycle: 'yearly',
        trialEndsAt: newTrialEndsAt(),
        googleCalendarSynced: false,
        preferredLanguage,
        studyLevel: '',
        specialty: '',
        onboardingCompleted: false,
        createdAt: new Date()
      };
      memoryStore.users.set(id, user);
      issueSession(res, user);
      return res.status(201).json({ user: safeUser(user) });
    }
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'An account with this email already exists.' });
    console.error('Register error:', error);
    return res.status(500).json({ error: 'Registration failed.' });
  }
};

export const login = async (req, res) => {
  const email = String(req.body?.email || '')
    .trim()
    .toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) return res.status(400).json({ error: 'Enter your email and password.' });

  try {
    let user = null;
    if (isDbReady()) {
      user = await User.findOne({ email }).select('+googleCalendarRefreshToken');
    } else {
      for (const u of memoryStore.users.values()) {
        if (u.email === email) {
          user = u;
          break;
        }
      }
    }

    if (!user) return res.status(401).json({ error: 'The email or password is incorrect.' });
    if (user.isActive === false)
      return res.status(403).json({ error: 'This account is disabled. Contact an OnTrack administrator.' });
    if (!user.passwordHash)
      return res.status(401).json({ error: 'This account uses Google sign-in. Continue with Google to log in.' });
    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) return res.status(401).json({ error: 'The email or password is incorrect.' });

    issueSession(res, user);
    res.json({ user: safeUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed.' });
  }
};

export const demoLogin = async (_req, res) => {
  if (process.env.NODE_ENV === 'production' && process.env.ENABLE_DEMO_LOGIN !== 'true') {
    return res.status(403).json({ error: 'Demo login is disabled.' });
  }
  try {
    let user = null;
    const demoEmail = 'student@ontrack.study';
    if (isDbReady()) {
      user = await User.findOne({ email: demoEmail });
      if (!user) {
        user = await User.create({
          name: 'Alex Student',
          email: demoEmail,
          passwordHash: await bcrypt.hash('password123', 8),
          googleCalendarSynced: true,
          googleId: 'g_alex_demo',
          trialEndsAt: newTrialEndsAt()
        });
      } else if (!user.trialEndsAt) {
        user.trialEndsAt = newTrialEndsAt();
        await user.save();
      }
    } else {
      for (const u of memoryStore.users.values()) {
        if (u.email === demoEmail) {
          user = u;
          break;
        }
      }
      if (!user) {
        user = {
          id: 'demo_101',
          _id: 'demo_101',
          name: 'Alex Student',
          email: demoEmail,
          googleCalendarSynced: true,
          googleId: 'g_alex_demo',
          trialEndsAt: newTrialEndsAt(),
          createdAt: new Date()
        };
        memoryStore.users.set(user.id, user);
      } else if (!user.trialEndsAt) {
        user.trialEndsAt = newTrialEndsAt();
      }
    }

    issueSession(res, user);
    res.json({ user: safeUser(user) });
  } catch (err) {
    console.error('Demo login error:', err);
    res.status(500).json({ error: 'Demo login could not be completed.' });
  }
};

export const googleLogin = async (req, res) => {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const credential = String(req.body?.credential || '');
    if (!clientId) return res.status(503).json({ error: 'Google sign-in is not configured on this server yet.' });
    if (!credential || credential.length > 10000)
      return res.status(400).json({ error: 'A valid Google credential is required.' });
    const googleResponse = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );
    if (!googleResponse.ok)
      return res.status(401).json({ error: 'Google could not verify this sign-in. Please try again.' });
    const claims = await googleResponse.json();
    if (claims.aud !== clientId || claims.email_verified !== 'true' || !claims.sub || !claims.email) {
      return res.status(401).json({ error: 'This Google account could not be verified.' });
    }
    const email = String(claims.email).trim().toLowerCase();
    const googleId = String(claims.sub);
    const name = String(claims.name || email.split('@')[0])
      .trim()
      .slice(0, 80);
    const avatar = typeof claims.picture === 'string' ? claims.picture.slice(0, 2048) : '';

    let user = null;
    let isNewUser = false;
    if (isDbReady()) {
      const emailUser = await User.findOne({ email }).select('+googleCalendarRefreshToken');
      const googleUser = await User.findOne({ googleId }).select('+googleCalendarRefreshToken');
      if (emailUser && googleUser && emailUser.id !== googleUser.id) {
        return res
          .status(409)
          .json({ error: 'This email and Google account are already linked to different accounts.' });
      }
      user = emailUser || googleUser;
      if (user?.googleId && user.googleId !== googleId)
        return res.status(409).json({ error: 'This email is already linked to another Google account.' });
      if (!user) {
        isNewUser = true;
        user = await User.create({
          name,
          email,
          role: 'student',
          avatar,
          googleId,
          trialEndsAt: newTrialEndsAt(),
          googleCalendarSynced: false
        });
      } else {
        user.googleId = googleId;
        user.avatar = avatar || user.avatar;
        await user.save();
      }
    } else {
      const emailUser = [...memoryStore.users.values()].find(u => u.email === email);
      const googleUser = [...memoryStore.users.values()].find(u => u.googleId === googleId);
      if (emailUser && googleUser && emailUser.id !== googleUser.id) {
        return res
          .status(409)
          .json({ error: 'This email and Google account are already linked to different accounts.' });
      }
      user = emailUser || googleUser;
      if (user?.googleId && user.googleId !== googleId)
        return res.status(409).json({ error: 'This email is already linked to another Google account.' });
      if (!user) {
        isNewUser = true;
        const id = String(++memoryStore.idCounter);
        user = {
          id,
          _id: id,
          name,
          email,
          role: 'student',
          plan: 'free',
          billingCycle: 'yearly',
          trialEndsAt: newTrialEndsAt(),
          googleId,
          avatar,
          googleCalendarSynced: false,
          createdAt: new Date()
        };
        memoryStore.users.set(id, user);
      } else {
        user.googleId = googleId;
        user.avatar = avatar || user.avatar;
      }
    }

    if (user.isActive === false)
      return res.status(403).json({ error: 'This account is disabled. Contact an OnTrack administrator.' });
    issueSession(res, user);
    res.json({
      user: safeUser(user),
      isNewUser,
      message: 'Signed in with Google.'
    });
  } catch (err) {
    console.error('Google Auth Error:', err);
    res.status(500).json({ error: 'Google sign-in could not be completed.' });
  }
};

/**
 * Logout clears the cookie and bumps the user's sessionVersion, so the old JWT is
 * rejected by requireUser even if it was copied before logout.
 */
export const logout = async (req, res) => {
  try {
    const token = readCookie(req, 'ontrack_session');
    if (token) {
      const payload = jwt.verify(token, secret);
      if (isDbReady()) {
        await User.updateOne({ _id: payload.sub, sessionVersion: payload.ver || 0 }, { $inc: { sessionVersion: 1 } });
      } else {
        const user = memoryStore.users.get(payload.sub);
        if (user && (user.sessionVersion || 0) === (payload.ver || 0))
          user.sessionVersion = (user.sessionVersion || 0) + 1;
      }
    }
  } catch {
    // An invalid or expired token needs no revocation; the cookie is cleared below.
  }
  clearSession(res);
  res.json({ ok: true });
};

export const getCurrentUser = (req, res) => {
  res.json({ user: safeUser(req.user) });
};

export const updateCurrentUser = async (req, res) => {
  if (req.body?.name !== undefined) {
    const name = String(req.body.name || '').trim();
    if (name.length < 2 || name.length > 80)
      return res.status(400).json({ error: 'Enter a name between 2 and 80 characters.' });
    req.user.name = name;
  }
  if (req.body?.preferredLanguage !== undefined) {
    const lang = String(req.body.preferredLanguage || '')
      .trim()
      .slice(0, 40);
    if (lang) req.user.preferredLanguage = lang;
  }
  if (req.body?.studyLevel !== undefined) {
    req.user.studyLevel = String(req.body.studyLevel || '')
      .trim()
      .slice(0, 80);
  }
  if (req.body?.specialty !== undefined) {
    req.user.specialty = String(req.body.specialty || '')
      .trim()
      .slice(0, 140);
  }
  if (typeof req.body?.onboardingCompleted === 'boolean') {
    req.user.onboardingCompleted = req.body.onboardingCompleted;
  }
  if (isDbReady()) await req.user.save();
  else memoryStore.users.set(req.user._id || req.user.id, req.user);
  res.json({ user: safeUser(req.user) });
};
