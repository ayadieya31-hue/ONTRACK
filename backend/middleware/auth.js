import jwt from 'jsonwebtoken';
import { randomBytes } from 'node:crypto';
import User from '../models/User.js';
import { isDbReady, memoryStore } from '../config/db.js';

const configuredSecret = process.env.JWT_SECRET;
if (process.env.NODE_ENV === 'production' && (!configuredSecret || configuredSecret.length < 32)) {
  throw new Error('JWT_SECRET must be configured with at least 32 characters in production.');
}
if (!configuredSecret) {
  console.warn('JWT_SECRET is not set: using a random development secret. Sessions end when the server restarts.');
}
// No hard-coded fallback: without JWT_SECRET a random secret is generated per process (development only).
export const secret = configuredSecret || randomBytes(48).toString('hex');

/** True while a Free account's 15-minute Max trial is running. */
export function isTrialActive(user, now = Date.now()) {
  if (!user || user.role === 'admin' || (user.plan && user.plan !== 'free')) return false;
  return Boolean(user.trialEndsAt) && new Date(user.trialEndsAt).getTime() > now;
}

/**
 * A paid plan is prepaid for one period. Once that period is over the account drops back to
 * Free. Mutates the user and returns true when it changed (the caller saves it).
 */
export function lapseExpiredPlan(user, now = Date.now()) {
  if (!user || user.role === 'admin' || !user.plan || user.plan === 'free' || !user.currentPeriodEnd) return false;
  if (new Date(user.currentPeriodEnd).getTime() > now) return false;
  user.plan = 'free';
  user.subscriptionStatus = 'expired';
  user.cancelAtPeriodEnd = false;
  user.planUpdatedAt = new Date(now);
  return true;
}

/** The plan whose features the user can use right now (admins and trials get Max). */
export function effectivePlan(user) {
  if (!user) return 'free';
  if (user.role === 'admin' || isTrialActive(user)) return 'max';
  return user.plan || 'free';
}

function subscriptionStatusOf(user) {
  const paid = user.role === 'admin' || (user.plan && user.plan !== 'free');
  const stored = user.subscriptionStatus || 'none';
  if (paid) return stored === 'canceled' ? 'canceled' : 'active';
  return stored === 'expired' ? 'expired' : 'none';
}

export function safeUser(user) {
  lapseExpiredPlan(user);
  const role = user.role || 'student';
  const plan = role === 'admin' ? 'max' : user.plan || 'free';
  const trialActive = isTrialActive(user);
  return {
    id: user._id ? user._id.toString() : user.id,
    name: user.name,
    email: user.email,
    role,
    plan,
    // plan is the plan the user pays for; an active trial unlocks Max features on top of it.
    trial: {
      active: trialActive,
      endsAt: user.trialEndsAt ? new Date(user.trialEndsAt).toISOString() : null,
      expired: Boolean(user.trialEndsAt) && !trialActive && (user.plan || 'free') === 'free'
    },
    billingCycle: user.billingCycle || 'yearly',
    subscription: {
      status: subscriptionStatusOf(user),
      currentPeriodEnd: user.currentPeriodEnd ? new Date(user.currentPeriodEnd).toISOString() : null,
      cancelAtPeriodEnd: Boolean(user.cancelAtPeriodEnd),
      paymentMethod: user.paymentMethod?.last4
        ? {
            brand: user.paymentMethod.brand || 'card',
            last4: user.paymentMethod.last4,
            expMonth: user.paymentMethod.expMonth || null,
            expYear: user.paymentMethod.expYear || null
          }
        : null
    },
    isActive: user.isActive !== false,
    avatar: user.avatar || '',
    isGoogleUser: Boolean(user.googleId),
    googleCalendarSynced: Boolean(user.googleCalendarSynced && user.googleCalendarRefreshToken),
    preferredLanguage: user.preferredLanguage || 'English',
    studyLevel: user.studyLevel || '',
    specialty: user.specialty || '',
    onboardingCompleted: Boolean(user.onboardingCompleted),
    preferences: {
      marketingEmails: Boolean(user.preferences?.marketingEmails),
      uploadCompletionEmails: user.preferences?.uploadCompletionEmails !== false,
      streakReminders: user.preferences?.streakReminders !== false,
      weeklyDigest: user.preferences?.weeklyDigest !== false
    }
  };
}

const PLAN_RANK = { free: 0, premium: 1, max: 2 };

export function hasPlan(user, required = 'premium') {
  if (!user) return false;
  lapseExpiredPlan(user);
  const userRank = PLAN_RANK[effectivePlan(user)] ?? 0;
  const reqRank = PLAN_RANK[required] ?? 1;
  return userRank >= reqRank;
}

export function requirePlan(required = 'premium', featureLabel = 'This feature') {
  return (req, res, next) => {
    if (hasPlan(req.user, required)) return next();
    const tierName = required === 'max' ? 'OnTrack Max' : 'OnTrack Premium';
    const trialEnded = Boolean(req.user?.trialEndsAt) && (req.user?.plan || 'free') === 'free';
    return res.status(403).json({
      error: `${trialEnded ? 'Your free trial has ended. ' : ''}${featureLabel} requires ${tierName}. Upgrade your plan to unlock it.`,
      code: 'PLAN_REQUIRED',
      requiredPlan: required
    });
  };
}

const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/'
};

export function issueSession(res, user) {
  const userId = user._id ? user._id.toString() : user.id;
  const token = jwt.sign({ sub: userId, ver: user.sessionVersion || 0 }, secret, { expiresIn: '7d' });
  res.cookie('ontrack_session', token, { ...SESSION_COOKIE_OPTIONS, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

/** Removes the session cookie from the browser. */
export function clearSession(res) {
  res.clearCookie('ontrack_session', SESSION_COOKIE_OPTIONS);
}

export function readCookie(req, name) {
  const part = (req.headers.cookie || '')
    .split(';')
    .map(x => x.trim())
    .find(x => x.startsWith(`${name}=`));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : '';
}

export async function requireUser(req, res, next) {
  try {
    const token = readCookie(req, 'ontrack_session');
    if (!token) return res.status(401).json({ error: 'Please sign in to continue.' });

    const payload = jwt.verify(token, secret);
    let user = null;

    if (isDbReady()) {
      user = await User.findById(payload.sub).select(
        '+googleCalendarRefreshToken _id name email role plan billingCycle planUpdatedAt trialEndsAt subscriptionStatus currentPeriodEnd cancelAtPeriodEnd paymentMethod isActive avatar googleId googleCalendarSynced sessionVersion studyAvailability preferredLanguage studyLevel specialty onboardingCompleted preferences'
      );
    } else {
      user = memoryStore.users.get(payload.sub);
    }

    if (!user) return res.status(401).json({ error: 'Please sign in to continue.' });
    if (user.isActive === false)
      return res.status(401).json({ error: 'This account is disabled. Contact an OnTrack administrator.' });
    if ((payload.ver || 0) !== (user.sessionVersion || 0))
      return res.status(401).json({ error: 'Please sign in to continue.' });
    if (lapseExpiredPlan(user)) {
      if (isDbReady()) await user.save();
      else memoryStore.users.set(user._id || user.id, user);
    }
    req.user = user;
    req.userId = user._id ? user._id.toString() : user.id;
    next();
  } catch {
    res.status(401).json({ error: 'Please sign in to continue.' });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Administrator access is required.' });
  next();
}
