const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { PortalClient, DEFAULT_USER_AGENT } = require('../src/http');
const { PortalCompatibilityError, PortalUnreachableError, RateLimitedError } = require('../src/errors');
const { startFakePortal } = require('./helpers/fakePortal');

let portal;
before(async () => { portal = await startFakePortal(); });
after(async () => { await portal.close(); });

test('keeps cookies between requests and identifies itself honestly', async () => {
  const client = new PortalClient(portal.client);
  await client.request('/');
  assert.equal(client.cookieCount, 1);
  await client.request('/page-a');
  const last = portal.requests.at(-1);
  assert.match(last.cookie, /^ci_session=anon\d+$/);
  assert.equal(last.userAgent, DEFAULT_USER_AGENT);
  assert.match(DEFAULT_USER_AGENT, /^ststephens-scraper\/\S+ \(\+https:\/\/github\.com\/nawaab-code\/StStephens-scraper\)$/);
  client.close();
  assert.equal(client.cookieCount, 0);
});

test('refuses a redirect to another origin', async () => {
  const client = new PortalClient(portal.client);
  await assert.rejects(client.request('/leave'), PortalCompatibilityError);
});

test('refuses a path that leaves the origin', async () => {
  const client = new PortalClient(portal.client);
  await assert.rejects(client.request('https://other.invalid/x'), TypeError);
});

test('stops a redirect loop', async () => {
  const client = new PortalClient({ ...portal.client, maxRedirects: 3 });
  await assert.rejects(client.request('/loop'), PortalCompatibilityError);
});

test('429 is rate limited, 503 is unreachable, 500 is a compatibility error', async () => {
  const client = new PortalClient(portal.client);
  await assert.rejects(client.request('/limited'), (e) => e instanceof RateLimitedError && e.rateLimited);
  await assert.rejects(client.request('/down'), PortalUnreachableError);
  await assert.rejects(client.request('/broken'), PortalCompatibilityError);
});

test('a refused connection is "unreachable" and says back off', async () => {
  const gone = await startFakePortal();
  const baseUrl = gone.baseUrl;
  await gone.close();
  const client = new PortalClient({ baseUrl, minIntervalMs: 0 });
  await assert.rejects(client.request('/'), (e) => e instanceof PortalUnreachableError && e.rateLimited && e.retryable);
});

test('plain http is refused except on loopback', () => {
  assert.throws(() => new PortalClient({ baseUrl: 'http://apf.example.test' }), TypeError);
  assert.doesNotThrow(() => new PortalClient({ baseUrl: 'http://127.0.0.1:1' }));
});

test('the default origin is the college portal over https', () => {
  assert.equal(new PortalClient().origin, 'https://apf.ststephens.edu');
});

test('requests are spaced by minIntervalMs', async () => {
  const client = new PortalClient({ ...portal.client, minIntervalMs: 120 });
  const start = Date.now();
  await client.request('/');
  await client.request('/');
  assert.ok(Date.now() - start >= 110, `took ${Date.now() - start}ms`);
});
