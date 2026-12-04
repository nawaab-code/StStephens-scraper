const { test } = require('node:test');
const assert = require('node:assert/strict');
const util = require('node:util');
const { validateCredentials } = require('../src/credentials');
const { InvalidCredentialsError } = require('../src/errors');
const { FAKE_EMAIL, FAKE_PASSWORD } = require('./fixtures/loginPages');

test('accepts an email and a password, trimming the email', () => {
  const c = validateCredentials({ email: `  ${FAKE_EMAIL} `, password: FAKE_PASSWORD });
  assert.equal(c.email, FAKE_EMAIL);
  assert.equal(c.password, FAKE_PASSWORD);
});

test('the password does not appear in JSON, inspect, spread or string output', () => {
  const c = validateCredentials({ email: FAKE_EMAIL, password: FAKE_PASSWORD });
  for (const text of [JSON.stringify(c), util.inspect(c), `${JSON.stringify({ ...c })}`, util.format('%o', c)]) {
    assert.ok(!text.includes(FAKE_PASSWORD), text);
  }
  assert.ok(!Object.keys(c).includes('password'));
});

test('is frozen', () => {
  assert.ok(Object.isFrozen(validateCredentials({ email: FAKE_EMAIL, password: FAKE_PASSWORD })));
});

for (const [name, input] of [
  ['nothing', undefined],
  ['a string', 'x'],
  ['no email', { password: 'p' }],
  ['a blank email', { email: '  ', password: 'p' }],
  ['not an email', { email: 'nope', password: 'p' }],
  ['no password', { email: FAKE_EMAIL }],
  ['an empty password', { email: FAKE_EMAIL, password: '' }],
  ['a non-string password', { email: FAKE_EMAIL, password: 12 }],
  ['a huge password', { email: FAKE_EMAIL, password: 'x'.repeat(1000) }],
]) {
  test(`rejects ${name}, without echoing the input`, () => {
    assert.throws(() => validateCredentials(input), (err) => err instanceof InvalidCredentialsError && err.code === 'invalid_credentials' && !err.message.includes('xxxx'));
  });
}
