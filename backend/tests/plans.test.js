// The frontend plan helper must agree with the server's plan rules.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hasPlan as serverHasPlan } from '../middleware/auth.js';
import { hasPlan as clientHasPlan } from '../../frontend/src/utils/plans.js';

const users = [
  null,
  { role: 'student', plan: 'free' },
  { role: 'student', plan: 'premium' },
  { role: 'student', plan: 'max' },
  { role: 'admin', plan: 'free' },
  // A running trial and an ended one, as the server stores them and as the API returns them.
  trialUser(10 * 60 * 1000),
  trialUser(-60 * 1000)
];

function trialUser(msFromNow) {
  const endsAt = new Date(Date.now() + msFromNow);
  return {
    role: 'student',
    plan: 'free',
    trialEndsAt: endsAt,
    trial: { active: msFromNow > 0, endsAt: endsAt.toISOString() }
  };
}

describe('plan rules', () => {
  for (const required of ['premium', 'max']) {
    it(`client and server agree on "${required}" access`, () => {
      for (const user of users) assert.equal(clientHasPlan(user, required), serverHasPlan(user, required));
    });
  }
});
