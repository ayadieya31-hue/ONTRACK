// API integration tests. They run against the in-memory store (no MongoDB needed):
//   npm test
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
const { default: app } = await import('../app.js');
const { memoryStore } = await import('../config/db.js');

let server;
let baseUrl;

before(() => {
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

/** Small client that keeps the session cookie between calls, like a browser. */
function createClient() {
  let cookie = '';
  return async function call(method, path, body) {
    const response = await fetch(baseUrl + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    const data = response.status === 204 ? null : await response.json().catch(() => null);
    return { status: response.status, data, headers: response.headers };
  };
}

/** Ends a test account's free trial right away (the trial normally lasts 15 minutes). */
function endTrial(userId) {
  memoryStore.users.get(userId).trialEndsAt = new Date(Date.now() - 1000);
}

async function signUp(email = `user${Date.now()}${Math.random().toString(36).slice(2, 6)}@test.io`) {
  const call = createClient();
  const res = await call('POST', '/api/auth/register', { name: 'Test Student', email, password: 'password123' });
  assert.equal(res.status, 201);
  return { call, user: res.data.user, email };
}

describe('health and security', () => {
  it('reports health', async () => {
    const { status, data, headers } = await createClient()('GET', '/api/health');
    assert.equal(status, 200);
    assert.equal(data.status, 'ok');
    assert.equal(headers.get('x-content-type-options'), 'nosniff');
    assert.equal(headers.get('x-powered-by'), null);
  });

  it('returns JSON 404 for unknown API routes', async () => {
    const { status, data } = await createClient()('GET', '/api/does-not-exist');
    assert.equal(status, 404);
    assert.equal(data.code, 'NOT_FOUND');
  });
});

describe('authentication (JWT in httpOnly cookie)', () => {
  it('rejects protected routes without a session', async () => {
    const { status } = await createClient()('GET', '/api/study-sets');
    assert.equal(status, 401);
  });

  it('validates registration input', async () => {
    const call = createClient();
    assert.equal((await call('POST', '/api/auth/register', { name: 'A', email: 'bad', password: 'x' })).status, 400);
    assert.equal((await call('POST', '/api/auth/login', { email: 'a@b.io' })).status, 400);
  });

  it('registers, reads the profile, logs out and revokes the token', async () => {
    const { call, email } = await signUp();
    const me = await call('GET', '/api/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, email);
    assert.equal(me.data.user.role, 'student');
    assert.equal(me.data.user.passwordHash, undefined, 'password hash must never be sent');

    // A second sign-in gives a copy of a valid token (as if it had been stolen).
    const copyResponse = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'password123' })
    });
    const copiedCookie = copyResponse.headers.get('set-cookie').split(';')[0];

    assert.equal((await call('POST', '/api/auth/logout')).status, 200);
    const after = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: copiedCookie } });
    assert.equal(after.status, 401, 'tokens issued before logout must stop working');
  });

  it('rejects a wrong password', async () => {
    const { email } = await signUp();
    const { status } = await createClient()('POST', '/api/auth/login', { email, password: 'wrong-password' });
    assert.equal(status, 401);
  });
});

describe('role-based access control', () => {
  it('blocks students from the admin API', async () => {
    const { call } = await signUp();
    const { status } = await call('GET', '/api/admin/overview');
    assert.equal(status, 403);
  });

  it('blocks premium-only features once the free trial has ended', async () => {
    const { call, user } = await signUp();
    endTrial(user.id);
    const { status, data } = await call('POST', '/api/tutor/plan', { goal: 'exam' });
    assert.equal(status, 403);
    assert.equal(data.code, 'PLAN_REQUIRED');
    assert.match(data.error, /trial has ended/);
  });

  it('has no free self-upgrade endpoint', async () => {
    const { call } = await signUp();
    const res = await call('PUT', '/api/users/me/subscription', { plan: 'max', simulatedPayment: true });
    assert.equal(res.status, 404);
  });
});

describe('15-minute free trial', () => {
  it('gives every new account Max features for 15 minutes', async () => {
    const { call, user } = await signUp();
    assert.equal(user.plan, 'free');
    assert.equal(user.trial.active, true);
    const minutesLeft = (new Date(user.trial.endsAt) - Date.now()) / 60000;
    assert.ok(minutesLeft > 14 && minutesLeft <= 15, `trial should last 15 minutes, got ${minutesLeft}`);
    const usage = await call('GET', '/api/settings/usage');
    assert.equal(usage.data.unlimited, true);
  });

  it('locks paid features on the server when the trial ends', async () => {
    const { call, user } = await signUp();
    endTrial(user.id);
    const me = await call('GET', '/api/users/me');
    assert.equal(me.data.user.trial.active, false);
    assert.equal(me.data.user.trial.expired, true);
    const usage = await call('GET', '/api/settings/usage');
    assert.equal(usage.data.unlimited, false);
  });

  it('starts the trial for the demo account', async () => {
    const call = createClient();
    const { status, data } = await call('POST', '/api/auth/demo');
    assert.equal(status, 200);
    assert.ok(data.user.trial.endsAt);
  });
});

describe('billing and checkout', () => {
  it('prices plans on the server and validates coupons', async () => {
    const { call } = await signUp();
    const quote = await call('POST', '/api/billing/quote', {
      plan: 'premium',
      billingCycle: 'yearly',
      coupon: 'student50'
    });
    assert.equal(quote.status, 200);
    assert.equal(quote.data.quote.subtotal, 300);
    assert.equal(quote.data.quote.amount, 150);
    const bad = await call('POST', '/api/billing/quote', { plan: 'premium', coupon: 'FREE100' });
    assert.equal(bad.status, 400);
    const plans = await call('GET', '/api/billing/plans');
    assert.equal(plans.data.provider, 'test');
  });

  it('runs the test checkout: declines, then pays and activates the plan with a receipt', async () => {
    const { call, user } = await signUp();
    endTrial(user.id);
    const checkout = await call('POST', '/api/billing/checkout', { plan: 'max', billingCycle: 'monthly', amount: 1 });
    assert.equal(checkout.status, 201);
    assert.equal(checkout.data.provider, 'test');
    assert.equal(checkout.data.quote.amount, 149);
    const path = `/api/billing/checkout/${checkout.data.checkoutId}/pay`;
    const card = { name: 'Test Student', expMonth: 12, expYear: new Date().getFullYear() + 2, cvc: '123' };

    const realCard = await call('POST', path, { ...card, cardNumber: '4111 1111 1111 1111' });
    assert.equal(realCard.status, 400);
    assert.equal(realCard.data.code, 'TEST_CARD_REQUIRED');
    const invalid = await call('POST', path, { ...card, cardNumber: '4242 4242 4242 4241' });
    assert.equal(invalid.status, 400);
    const declined = await call('POST', path, { ...card, cardNumber: '4000 0000 0000 0002' });
    assert.equal(declined.status, 402);
    assert.equal(declined.data.code, 'CARD_DECLINED');

    const paid = await call('POST', path, { ...card, cardNumber: '4242 4242 4242 4242' });
    assert.equal(paid.status, 200);
    assert.equal(paid.data.payment.status, 'paid');
    assert.equal(paid.data.payment.cardLast4, '4242');
    assert.match(paid.data.payment.receiptNumber, /^OT-\d{8}-[0-9A-F]{6}$/);
    assert.equal(paid.data.user.plan, 'max');
    assert.equal(paid.data.user.subscription.status, 'active');
    assert.equal(paid.data.user.subscription.paymentMethod.last4, '4242');
    assert.equal(
      JSON.stringify(paid.data).includes('4242424242424242'),
      false,
      'the full card number is never returned'
    );

    const history = await call('GET', '/api/billing/payments');
    assert.equal(history.data.payments.length, 1);
    const receipt = await call('GET', `/api/billing/payments/${paid.data.payment.id}`);
    assert.equal(receipt.status, 200);
    assert.equal(receipt.data.receipt.amount, 149);

    const other = await signUp();
    const stolen = await other.call('GET', `/api/billing/payments/${paid.data.payment.id}`);
    assert.equal(stolen.status, 404);
  });

  it('cancels at the end of the paid period, can resume, and lapses to Free when the period is over', async () => {
    const { call, user } = await signUp();
    const checkout = await call('POST', '/api/billing/checkout', { plan: 'premium', billingCycle: 'yearly' });
    await call('POST', `/api/billing/checkout/${checkout.data.checkoutId}/pay`, {
      name: 'Test Student',
      cardNumber: '5555555555554444',
      expMonth: 1,
      expYear: new Date().getFullYear() + 3,
      cvc: '321'
    });
    const canceled = await call('DELETE', '/api/users/me/subscription');
    assert.equal(canceled.status, 200);
    assert.equal(canceled.data.user.plan, 'premium');
    assert.equal(canceled.data.user.subscription.cancelAtPeriodEnd, true);
    const resumed = await call('POST', '/api/billing/subscription/resume');
    assert.equal(resumed.data.user.subscription.cancelAtPeriodEnd, false);

    endTrial(user.id);
    memoryStore.users.get(user.id).currentPeriodEnd = new Date(Date.now() - 1000);
    const me = await call('GET', '/api/users/me');
    assert.equal(me.data.user.plan, 'free');
    assert.equal(me.data.user.subscription.status, 'expired');
  });
});

describe('study sets CRUD', () => {
  it('creates, reads, updates, lists and soft-deletes a study set', async () => {
    const { call } = await signUp();
    const created = await call('POST', '/api/study-sets', { title: 'Cell Biology', course: 'Biology' });
    assert.equal(created.status, 201);
    const id = created.data._id || created.data.id;

    assert.equal((await call('GET', `/api/study-sets/${id}`)).data.title, 'Cell Biology');
    assert.equal(
      (await call('PATCH', `/api/study-sets/${id}`, { title: 'Cell Biology II' })).data.title,
      'Cell Biology II'
    );

    const summary = await call('GET', '/api/study-sets?view=summary&page=1&limit=10');
    assert.equal(summary.headers.get('x-total-count'), '1');
    assert.equal(summary.data[0].notes, undefined, 'summary view leaves out heavy fields');

    assert.equal((await call('DELETE', `/api/study-sets/${id}`)).status, 200);
    assert.equal((await call('GET', `/api/study-sets/${id}`)).status, 404);
  });

  it('keeps users from reading each other’s study sets', async () => {
    const owner = await signUp();
    const other = await signUp();
    const created = await owner.call('POST', '/api/study-sets', { title: 'Private set' });
    const id = created.data._id || created.data.id;
    assert.equal((await other.call('GET', `/api/study-sets/${id}`)).status, 404);
  });
});

describe('courses CRUD', () => {
  it('creates, renames and deletes a course group', async () => {
    const { call } = await signUp();
    const created = await call('POST', '/api/courses', { name: 'Chemistry' });
    assert.equal(created.status, 201);
    assert.equal((await call('POST', '/api/courses', { name: 'Chemistry' })).status, 409);
    const renamed = await call('PUT', `/api/courses/${created.data.id}`, { name: 'Organic Chemistry' });
    assert.equal(renamed.data.name, 'Organic Chemistry');
    assert.equal((await call('DELETE', `/api/courses/${created.data.id}`)).status, 204);
  });
});

describe('materials CRUD', () => {
  it('uploads, renames and deletes a material', async () => {
    const { call } = await signUp();
    const created = await call('POST', '/api/materials', { filename: 'notes.txt', content: 'Mitochondria make ATP.' });
    assert.equal(created.status, 201);
    const renamed = await call('PATCH', `/api/materials/${created.data.id}`, { filename: 'lecture-1.txt' });
    assert.equal(renamed.data.filename, 'lecture-1.txt');
    assert.equal((await call('GET', `/api/materials/${created.data.id}`)).data.content, 'Mitochondria make ATP.');
    assert.equal((await call('DELETE', `/api/materials/${created.data.id}`)).status, 200);
  });
});
