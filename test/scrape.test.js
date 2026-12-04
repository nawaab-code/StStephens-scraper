const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { scrape, STAGES, readers, ReaderNotImplementedError } = require('../src');
const { startFakePortal } = require('./helpers/fakePortal');
const { FAKE_EMAIL, FAKE_PASSWORD } = require('./fixtures/loginPages');
const { validate } = require('./helpers/schemas');

const cleanup = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()(); });
async function portal(options) {
  const p = await startFakePortal(options);
  cleanup.push(p.close);
  return p;
}

test('the stages are the five data sets', () => {
  assert.deepEqual([...STAGES], ['dashboard', 'academics', 'timetable', 'calendar', 'academic_history']);
});

test('readers without a recorded page are placeholders that say so', async () => {
  for (const stage of STAGES.filter((s) => !['dashboard', 'academics'].includes(s))) {
    await assert.rejects(readers[stage]({}), (err) => err instanceof ReaderNotImplementedError && err.stage === stage && err.code === 'reader_not_implemented');
  }
});

test('the dashboard stage reads the profile and the semester list', async () => {
  const p = await portal();
  const result = await scrape({ credentials: { email: FAKE_EMAIL, password: FAKE_PASSWORD }, stages: ['dashboard'], client: p.client });
  assert.deepEqual(result.errors, []);
  assert.equal(result.dashboard.student.name, 'Test Student');
  assert.deepEqual(result.dashboard.semesters, [{ number: 1, label: 'Semester 1' }, { number: 2, label: 'Semester 2' }]);
  assert.ok(p.requests.every((r) => r.method !== 'POST' || r.path === '/signin'), 'only the sign-in is ever posted');
  validate('dashboard', result.dashboard);
  validate('result', result);
});

test('a scrape signs in, reports every unbuilt stage as an error, and validates against the result schema', async () => {
  const p = await portal();
  const result = await scrape({ credentials: { email: FAKE_EMAIL, password: FAKE_PASSWORD }, client: p.client });
  assert.equal(result.schema_version, 0);
  assert.deepEqual(result.errors.map((e) => e.stage), STAGES.filter((s) => !['dashboard', 'academics'].includes(s)));
  assert.ok(result.dashboard);
  assert.ok(result.academics);
  assert.ok(result.errors.every((e) => e.code === 'reader_not_implemented'));
  validate('result', result);
});

test('a failed sign-in becomes a login error in the document, not an exception', async () => {
  const p = await portal();
  const result = await scrape({ credentials: { email: FAKE_EMAIL, password: 'wrong-password-for-tests' }, client: p.client });
  assert.deepEqual(result.errors.map((e) => [e.stage, e.code]), [['login', 'auth_failed']]);
  assert.ok(!JSON.stringify(result).includes('wrong-password-for-tests'));
  validate('result', result);
});

test('an unknown stage is a programming error', async () => {
  await assert.rejects(scrape({ credentials: {}, stages: ['nope'] }), TypeError);
});
