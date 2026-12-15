// Plan tiers, mirrored from backend/middleware/auth.js (the server stays the source of truth).
const PLAN_RANK = { free: 0, premium: 1, max: 2 };

/** True while the account's free Max trial is still running. */
export function isTrialActive(user, now = Date.now()) {
  if (!user?.trial?.active || !user.trial.endsAt) return false;
  return new Date(user.trial.endsAt).getTime() > now;
}

/** True when the user may use a feature that needs `required` ('premium' or 'max'). Admins have every feature. */
export function hasPlan(user, required = 'premium') {
  if (!user) return false;
  if (user.role === 'admin' || isTrialActive(user)) return true;
  return (PLAN_RANK[user.plan || 'free'] ?? 0) >= (PLAN_RANK[required] ?? 1);
}

/** True for paying subscribers (Premium or Max), not counting admins. */
export function isPaidPlan(plan) {
  return plan === 'premium' || plan === 'max';
}
