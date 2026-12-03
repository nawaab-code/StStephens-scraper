const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { Readable, Writable } = require('node:stream');
const { main, parseArgs } = require('../src/cli/main');
const { exitCodeForErrorCode, EXIT } = require('../src/cli/exitCodes');
const { parseCredentialsJson } = require('../src/cli/input');
const { startFakePortal } = require('./helpers/fakePortal');
const { FAKE_EMAIL, FAKE_PASSWORD } = require('./fixtures/loginPages');

const cleanup = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()(); });

function sink() {
  let text = '';
  const stream = new Writable({ write(chunk, _enc, done) { text += chunk; done(); } });
  return { stream, get text() { return text; } };
}

async function run(argv, { stdin = '', portalOptions } = {}) {
  const portal = await startFakePortal(portalOptions);
  cleanup.push(portal.close);
  const out = sink();
  const err = sink();
  const code = await main(argv, { stdin: Readable.from([stdin]), stdout: out.stream, stderr: err.stream, client: portal.client });
  return { code, stdout: out.text, stderr: err.text, portal };
}

const creds = (password = FAKE_PASSWORD) => JSON.stringify({ email: FAKE_EMAIL, password });

test('--help and --version', async () => {
  const help = await run(['--help']);
  assert.equal(help.code, 0);
  assert.match(help.stdout, /ststephens-scrape/);
  assert.equal((await run(['--version'])).code, 0);
});

test('no command and unknown input are usage errors', async () => {
  assert.equal((await run([])).code, EXIT.USAGE);
  assert.equal((await run(['frobnicate'])).code, EXIT.USAGE);
  assert.equal((await run(['login', '--nope'])).code, EXIT.USAGE);
  assert.equal((await run(['scrape', '--stage', 'nope'])).code, EXIT.USAGE);
  assert.equal((await run(['scrape', '--stage'])).code, EXIT.USAGE);
});

test('credentials are never accepted as arguments', async () => {
  const r = await run(['login', '--password', 'x']);
  assert.equal(r.code, EXIT.USAGE);
});

test('check prints a JSON report and sends no credentials', async () => {
  const r = await run(['check']);
  assert.equal(r.code, 0);
  assert.equal(JSON.parse(r.stdout).action, '/signin');
  assert.ok(r.portal.requests.every((q) => q.method === 'GET'));
});

test('login succeeds with piped credentials', async () => {
  const r = await run(['login'], { stdin: creds() });
  assert.equal(r.code, 0);
  assert.deepEqual(JSON.parse(r.stdout), { ok: true });
});

test('a wrong password exits 3 and prints no secret', async () => {
  const r = await run(['login'], { stdin: creds('wrong-password-for-tests') });
  assert.equal(r.code, EXIT.WRONG_CREDENTIALS);
  assert.ok(!(r.stdout + r.stderr).includes('wrong-password-for-tests'));
  assert.match(r.stderr, /auth_failed/);
});

test('unreadable stdin is a usage error that does not echo the input', async () => {
  const r = await run(['login'], { stdin: 'not json hunter2' });
  assert.equal(r.code, EXIT.USAGE);
  assert.ok(!r.stderr.includes('hunter2'));
});

test('scrape prints the result document and exits 7 while some readers are placeholders', async () => {
  const r = await run(['scrape', '--stage', 'dashboard,timetable'], { stdin: creds() });
  assert.equal(r.code, EXIT.NOT_IMPLEMENTED);
  const result = JSON.parse(r.stdout);
  assert.deepEqual(result.errors.map((e) => e.stage), ['timetable']);
  assert.equal(result.dashboard.student.name, 'Test Student');
});

test('exit codes by error code', () => {
  assert.equal(exitCodeForErrorCode('auth_failed'), 3);
  assert.equal(exitCodeForErrorCode('portal_challenge'), 4);
  assert.equal(exitCodeForErrorCode('rate_limited'), 5);
  assert.equal(exitCodeForErrorCode('portal_changed'), 6);
  assert.equal(exitCodeForErrorCode('something_else'), 1);
});

test('parseArgs handles --stage forms', () => {
  assert.deepEqual(parseArgs(['scrape', '--stage=a,b', '--stage', 'c']).stages, ['a', 'b', 'c']);
  assert.equal(parseCredentialsJson('{"email":"a","password":"b"}').email, 'a');
  assert.throws(() => parseCredentialsJson('[]'));
});
