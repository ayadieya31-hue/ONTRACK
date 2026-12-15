// Values shared by several controllers (kept in one place so they never drift apart).

/** Demo accounts that get sample study sets and calendar events on first load. */
export const DEMO_EMAILS = new Set(['student@ontrack.study', 'demo@ontrack.study', 'alex.student@gmail.com']);

/** Number of study sets included in the Free plan. */
export const FREE_STUDY_SET_LIMIT = 6;

/** Length of the free Max trial every new account (and the demo account) gets, in minutes. */
export const TRIAL_MINUTES = Number(process.env.TRIAL_MINUTES) || 15;

/** A trial end date starting now. */
export function newTrialEndsAt(now = Date.now()) {
  return new Date(now + TRIAL_MINUTES * 60 * 1000);
}
