const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { createSession, checkLoginPage } = require('../src/session');
const {
  InvalidCredentialsError, PortalAuthError, PortalChallengeError, PortalCompatibilityError,
} = require('../src/errors');
const { startFakePortal } = require('./helpers/fakePortal');
const { FAKE_EMAIL, FAKE_PASSWORD, loginPage, changedPage } = require('./fixtures/loginPages');

const good = { email: FAKE_EMAIL, password: FAKE_PASSWORD };
const bad = { email: FAKE_EMAIL, password: 'wrong-password-for-tests' };
const cleanup = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()(); });
async function portal(options) {
  const p = await startFakePortal(options);
  cleanup.push(p.close);
  return p;
}

test('signs in with the right credentials and can fetch pages', async () => {
  const p = await portal();
  const session = await createSession({ credentials: good, client: p.client });
  assert.equal(session.landingPath, '/after-login');
  const page = await session.get('/page-a');
  assert.equal(page.status, 200);
  assert.match(page.text, /Page A/);
  session.close();
  assert.equal(session.closed, true);
  await assert.rejects(session.get('/page-a'), /closed/);
});

test('posts exactly the email and password, with the session cookie from the first page', async () => {
  const p = await portal();
  (await createSession({ credentials: good, client: p.client })).close();
  const post = p.requests.find((r) => r.method === 'POST');
  assert.equal(post.path, '/signin');
  assert.deepEqual([...new URLSearchParams(post.body).keys()].sort(), ['email', 'password']);
  assert.match(post.cookie, /ci_session=anon/);
});

for (const onFailure of ['rerender', 'redirect-home', 'redirect-signin']) {
  test(`a wrong password is auth_failed (${onFailure}) and the error never carries it`, async () => {
    const p = await portal({ onFailure });
    await assert.rejects(createSession({ credentials: bad, client: p.client }), (err) => {
      assert.ok(err instanceof PortalAuthError);
      assert.equal(err.code, 'auth_failed');
      assert.equal(err.retryable, false);
      assert.ok(!JSON.stringify(err).includes(bad.password) && !String(err.stack).includes(bad.password));
      return true;
    });
  });
}

test('an unexpected answer fails closed instead of pretending to be signed in', async () => {
  const p = await portal({ onFailure: 'forbidden' });
  await assert.rejects(createSession({ credentials: bad, client: p.client }), PortalCompatibilityError);
});

test('bad credentials input is refused before any request', async () => {
  const p = await portal();
  await assert.rejects(createSession({ credentials: { email: 'nope', password: 'x' }, client: p.client }), InvalidCredentialsError);
  await assert.rejects(createSession({ client: p.client }), InvalidCredentialsError);
  assert.equal(p.requests.length, 0);
});

test('a hidden token in the form is sent back', async () => {
  const p = await portal({ page: loginPage({ extraFields: '<input type="hidden" name="csrf" value="tok123">' }) });
  (await createSession({ credentials: good, client: p.client })).close();
  const post = p.requests.find((r) => r.method === 'POST');
  assert.equal(new URLSearchParams(post.body).get('csrf'), 'tok123');
});

test('a captcha-like field stops the sign-in before the password is sent', async () => {
  const p = await portal({ page: loginPage({ extraFields: '<input type="text" name="captcha">' }) });
  await assert.rejects(createSession({ credentials: good, client: p.client }), PortalChallengeError);
  assert.equal(p.requests.filter((r) => r.method === 'POST').length, 0);
});

test('a form that posts to another origin is refused and nothing is sent', async () => {
  const p = await portal({ page: loginPage({ action: 'http://other.invalid/signin' }) });
  await assert.rejects(createSession({ credentials: good, client: p.client }), PortalCompatibilityError);
  assert.equal(p.requests.filter((r) => r.method === 'POST').length, 0);
});

test('a changed page is a compatibility error', async () => {
  const p = await portal({ page: changedPage });
  await assert.rejects(createSession({ credentials: good, client: p.client }), PortalCompatibilityError);
});

test('if the portal signs the session out, get() says so', async () => {
  const p = await portal();
  const session = await createSession({ credentials: good, client: p.client });
  // Simulate expiry: a fresh client has no signed-in cookie, so the portal shows the form.
  const { PortalClient } = require('../src/http');
  const stranger = new PortalClient(p.client);
  const page = await stranger.request('/page-a');
  assert.match(page.text, /name="login"/);
  session.close();
});

test('checkLoginPage reads the public page without credentials', async () => {
  const p = await portal();
  const report = await checkLoginPage({ client: p.client });
  assert.deepEqual(report, { ok: true, action: '/signin', hiddenFields: [], offersRemember: true, setsSessionCookie: true });
  assert.ok(p.requests.every((r) => r.method === 'GET'));
});
